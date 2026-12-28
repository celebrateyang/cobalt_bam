// Daily report of new users who probably could not download what they wanted.
// Pure logic: rows come from db/download-problem-reports.js.

export const REPORT_WINDOW_HOURS = 24;
export const REPORT_LAG_HOURS = 1;
const HOUR_MS = 60 * 60 * 1000;

export const getReportWindow = (now = Date.now()) => {
    const windowEnd = now - REPORT_LAG_HOURS * HOUR_MS;
    return { windowStart: windowEnd - REPORT_WINDOW_HOURS * HOUR_MS, windowEnd };
};

const INVALID_LINK_CODES = new Set([
    "error.api.link.unsupported",
    "error.api.platform.unsupported",
    "error.api.youtube.link.unsupported",
    "error.api.link.invalid",
]);

// These answers open a dialog that continues the download another way (episodes,
// browser handoff), so they are not failures by themselves.
const GUIDED_CODES = new Set([
    "error.api.youtube.long_video",
    "error.api.xinpianchang.browser_required",
    "error.api.magnific.browser_required",
]);

// The platform or the author does not let us download this content.
const CONTENT_RESTRICTED = /^error\.api\.content\.(?:(?:video|post)\.(?:age|live|members|private|region|unavailable)|paid|platform_restricted|region)$/;

const FAILURE_CLASSES = new Set(["browser_failed", "expired", "api_failed", "unconfirmed"]);
const SUCCESS_CLASSES = new Set(["processed", "delivered"]);

const isBrowserQueued = (attempt) =>
    attempt.body_status === "local-processing" || attempt.metadata?.isBrowserQueued === true
    || attempt.metadata?.isBrowserQueued === "true";

const holdExpired = (attempt, now) => {
    const expiresAt = Number(attempt.hold_expires_at);
    if (attempt.hold_finalized_at != null || !Number.isFinite(expiresAt)) return false;
    if (attempt.hold_status === "held") return expiresAt <= now;
    return attempt.hold_status === "released" && attempt.hold_released_at != null
        && Number(attempt.hold_released_at) >= expiresAt;
};

// The browser queue runs one task at a time. A task whose page lifecycle reports
// show it only ever waiting never started: the user left while an earlier task
// was still running (2026-12-12: 7 of 17 "unconfirmed" YouTube attempts).
const onlyEverQueued = (attempt) => {
    const lifecycle = attempt.metadata?.browserLifecycle;
    return Array.isArray(lifecycle) && lifecycle.length > 0
        && lifecycle.every((entry) => entry?.queueState === "waiting");
};

// One of: processed, delivered, browser_failed, expired, cancelled, in_progress,
// queued_abandoned, unconfirmed, points_insufficient, too_long, invalid_link, guided,
// content_restricted, api_failed.
export const classifyAttempt = (attempt, now = Date.now()) => {
    if (attempt.status !== "success") {
        const code = attempt.error_code || "";
        if (code === "error.api.points.insufficient") return "points_insufficient";
        if (code === "error.api.content.too_long") return "too_long";
        if (INVALID_LINK_CODES.has(code)) return "invalid_link";
        if (GUIDED_CODES.has(code)) return "guided";
        if (CONTENT_RESTRICTED.test(code)) return "content_restricted";
        return "api_failed";
    }
    const state = attempt.metadata?.browserOutcome?.state;
    if (state === "processed" || attempt.hold_status === "finalized") return "processed";
    if (state === "failed" || state === "released") return "browser_failed";
    if (state === "cancelled" || state === "superseded") return "cancelled";
    if (state === "expired" || holdExpired(attempt, now)) return "expired";
    if (!isBrowserQueued(attempt)) return "delivered";
    if (attempt.hold_status === "held") return "in_progress";
    if (onlyEverQueued(attempt)) return "queued_abandoned";
    return "unconfirmed";
};

// A retried or replayed queue task records a new attempt with the same queueId,
// and its browser outcome is saved on the newest one only. Older attempts that
// would otherwise count as "unconfirmed" are dropped; settled ones are kept.
export const dropReplayedAttempts = (attempts, now = Date.now()) => {
    const newestByQueue = new Map();
    for (const attempt of attempts) {
        const queueId = attempt.metadata?.queueId;
        if (!queueId) continue;
        const current = newestByQueue.get(queueId);
        if (!current || Number(attempt.submitted_at) > Number(current.submitted_at)) newestByQueue.set(queueId, attempt);
    }
    return attempts.filter((attempt) => {
        const queueId = attempt.metadata?.queueId;
        if (!queueId || newestByQueue.get(queueId) === attempt) return true;
        return classifyAttempt(attempt, now) !== "unconfirmed";
    });
};

const failureCode = (attempt) => attempt.metadata?.browserOutcome?.errorCode || attempt.error_code || null;

const sourceKey = (url) => String(url || "").trim().replace(/^"|"$/g, "");

const summarizeGroup = (attempts, now) => {
    const classes = {};
    const errorCodes = new Set();
    const workerStages = new Set();
    for (const attempt of attempts) {
        const cls = classifyAttempt(attempt, now);
        classes[cls] = (classes[cls] || 0) + 1;
        if (FAILURE_CLASSES.has(cls)) {
            const code = failureCode(attempt);
            if (code) errorCodes.add(code);
            const stage = attempt.metadata?.browserOutcome?.diagnostic?.workerStage;
            if (stage) workerStages.add(stage);
        }
    }
    const sorted = [...attempts].sort((a, b) => Number(b.submitted_at) - Number(a.submitted_at));
    return {
        url: sourceKey(sorted[0].source_url),
        service: sorted[0].service || null,
        attempts: attempts.length,
        classes,
        succeeded: Object.keys(classes).some((cls) => SUCCESS_CLASSES.has(cls)),
        failed: Object.keys(classes).some((cls) => FAILURE_CLASSES.has(cls)),
        errorCodes: [...errorCodes].slice(0, 5),
        workerStages: [...workerStages].slice(0, 5),
        requestIds: sorted.slice(0, 3).map((attempt) => attempt.request_id),
        lastAt: Number(sorted[0].submitted_at),
    };
};

// Category priority: download_failed > repeated_failure > paywall.
const categorizeUser = (user, groups) => {
    const anySuccess = Number(user.download_success_count ?? 0) > 0 || groups.some((group) => group.succeeded);
    if (!anySuccess && groups.some((group) => group.failed)) return "download_failed";
    if (groups.some((group) => group.failed && !group.succeeded && group.attempts >= 2)) return "repeated_failure";
    if (groups.some((group) => group.classes.points_insufficient)) return "paywall";
    return null;
};

const emptyYoutubeStats = () => ({
    attempts: 0, succeeded: 0, failed: 0, inProgress: 0, cancelled: 0,
    pointsInsufficient: 0, tooLong: 0, invalidLink: 0, queuedAbandoned: 0,
    guided: 0, contentRestricted: 0, successRate: null, topErrors: [],
});

export const buildYoutubeStats = (attempts, now = Date.now()) => {
    const stats = emptyYoutubeStats();
    const errors = {};
    for (const attempt of dropReplayedAttempts(attempts, now)) {
        if (attempt.service !== "youtube") continue;
        stats.attempts += 1;
        const cls = classifyAttempt(attempt, now);
        if (SUCCESS_CLASSES.has(cls)) stats.succeeded += 1;
        else if (FAILURE_CLASSES.has(cls)) {
            stats.failed += 1;
            const code = failureCode(attempt) || cls;
            errors[code] = (errors[code] || 0) + 1;
        } else if (cls === "in_progress") stats.inProgress += 1;
        else if (cls === "cancelled") stats.cancelled += 1;
        else if (cls === "points_insufficient") stats.pointsInsufficient += 1;
        else if (cls === "too_long") stats.tooLong += 1;
        else if (cls === "invalid_link") stats.invalidLink += 1;
        else if (cls === "queued_abandoned") stats.queuedAbandoned += 1;
        else if (cls === "guided") stats.guided += 1;
        else if (cls === "content_restricted") stats.contentRestricted += 1;
    }
    const settled = stats.succeeded + stats.failed;
    stats.successRate = settled ? Math.round((stats.succeeded / settled) * 1000) / 1000 : null;
    stats.topErrors = Object.entries(errors).sort((a, b) => b[1] - a[1]).slice(0, 8)
        .map(([code, count]) => ({ code, count }));
    return stats;
};

export const buildDownloadProblemReport = ({ users, attempts, windowAttempts, windowStart, windowEnd, now = Date.now() }) => {
    const byUser = new Map(users.map((user) => [Number(user.id), { user, attempts: [] }]));
    for (const attempt of dropReplayedAttempts(attempts, now)) byUser.get(Number(attempt.user_id))?.attempts.push(attempt);

    const flagged = [];
    const counts = { download_failed: 0, repeated_failure: 0, paywall: 0 };
    let withAttempts = 0;
    let withSuccess = 0;
    for (const { user, attempts: userAttempts } of byUser.values()) {
        if (Number(user.download_success_count ?? 0) > 0) withSuccess += 1;
        if (!userAttempts.length) continue;
        withAttempts += 1;
        const grouped = new Map();
        for (const attempt of userAttempts) {
            const key = sourceKey(attempt.source_url);
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(attempt);
        }
        // Problem links first: failed without success, then blocked by points.
        const rank = (group) => (group.failed && !group.succeeded ? 0 : group.classes.points_insufficient ? 1 : 2);
        const groups = [...grouped.values()].map((group) => summarizeGroup(group, now))
            .sort((a, b) => (rank(a) - rank(b)) || (b.attempts - a.attempts));
        const category = categorizeUser(user, groups);
        if (!category) continue;
        counts[category] += 1;
        flagged.push({
            userId: Number(user.id),
            email: user.primary_email || null,
            registeredAt: Number(user.created_at),
            points: Number(user.points ?? 0),
            successCount: Number(user.download_success_count ?? 0),
            category,
            youtube: groups.some((group) => group.service === "youtube" && (group.failed || group.classes.points_insufficient)),
            groups: groups.slice(0, 10),
        });
    }

    const order = { download_failed: 0, repeated_failure: 1, paywall: 2 };
    flagged.sort((a, b) => (order[a.category] - order[b.category])
        || (Number(b.youtube) - Number(a.youtube))
        || (b.groups[0]?.attempts ?? 0) - (a.groups[0]?.attempts ?? 0));

    return {
        windowStart,
        windowEnd,
        generatedAt: now,
        cohort: { registered: users.length, withAttempts, withSuccess, ...counts },
        youtube: buildYoutubeStats(windowAttempts, now),
        users: flagged,
    };
};
