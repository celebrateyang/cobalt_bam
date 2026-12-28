import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildDownloadProblemReport,
    dropReplayedAttempts,
    buildYoutubeStats,
    classifyAttempt,
    getReportWindow,
} from "./download-problem-report.js";

const HOUR = 60 * 60 * 1000;
const now = 100 * HOUR;
let seq = 0;
const attempt = (fields) => ({
    request_id: `r${++seq}`, user_id: 1, source_url: "https://www.youtube.com/watch?v=a", service: "youtube",
    status: "success", body_status: "local-processing", error_code: null, submitted_at: now - 5 * HOUR,
    metadata: {}, hold_status: null, hold_expires_at: null, hold_finalized_at: null, hold_released_at: null,
    ...fields,
});
const user = (fields) => ({ id: 1, primary_email: "a@test", points: 20, download_success_count: 0, created_at: now - 6 * HOUR, ...fields });

test("report window is the 24 hours ending one hour before the run", () => {
    assert.deepEqual(getReportWindow(now), { windowStart: now - 25 * HOUR, windowEnd: now - HOUR });
});

test("attempts are classified from browser outcome, hold settlement and API errors", () => {
    const cases = [
        [{ metadata: { browserOutcome: { state: "processed" } } }, "processed"],
        [{ hold_status: "finalized", hold_finalized_at: now - HOUR }, "processed"],
        [{ metadata: { browserOutcome: { state: "failed", errorCode: "queue.generic_error" } } }, "browser_failed"],
        [{ metadata: { browserOutcome: { state: "released", source: "hold_release" } } }, "browser_failed"],
        [{ metadata: { browserOutcome: { state: "cancelled" } } }, "cancelled"],
        [{ hold_status: "held", hold_expires_at: now - 1 }, "expired"],
        [{ hold_status: "released", hold_expires_at: now - 10, hold_released_at: now - 5 }, "expired"],
        [{ hold_status: "held", hold_expires_at: now + HOUR }, "in_progress"],
        [{}, "unconfirmed"],
        [{ metadata: { browserLifecycle: [{ queueState: "waiting" }, { queueState: "waiting", event: "pagehide" }] } }, "queued_abandoned"],
        [{ metadata: { browserLifecycle: [{ queueState: "waiting" }, { queueState: "running" }] } }, "unconfirmed"],
        [{ body_status: "redirect" }, "delivered"],
        [{ status: "failed", error_code: "error.api.points.insufficient" }, "points_insufficient"],
        [{ status: "failed", error_code: "error.api.content.too_long" }, "too_long"],
        [{ status: "failed", error_code: "error.api.youtube.link.unsupported" }, "invalid_link"],
        [{ status: "failed", error_code: "error.api.fetch.fail" }, "api_failed"],
        [{ status: "failed", error_code: "error.api.youtube.long_video" }, "guided"],
        [{ status: "failed", error_code: "error.api.xinpianchang.browser_required" }, "guided"],
        [{ status: "failed", error_code: "error.api.magnific.browser_required" }, "guided"],
        ...["video.age", "video.unavailable", "video.live", "video.region", "video.private", "video.members",
            "post.age", "post.private", "post.unavailable", "platform_restricted", "paid", "region"]
            .map((code) => [{ status: "failed", error_code: `error.api.content.${code}` }, "content_restricted"]),
        [{ status: "failed", error_code: "error.api.youtube.login" }, "api_failed"],
        [{ status: "failed", error_code: "error.api.content.video.unknown" }, "api_failed"],
    ];
    for (const [fields, expected] of cases) assert.equal(classifyAttempt(attempt(fields), now), expected, JSON.stringify(fields));
});

test("a single browser failure with no success flags the user, even without repeats", () => {
    const report = buildDownloadProblemReport({
        users: [user()],
        attempts: [attempt({ metadata: { browserOutcome: { state: "failed", errorCode: "queue.generic_error", diagnostic: { workerStage: "encoding" } } } })],
        windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(report.cohort.download_failed, 1);
    const [flagged] = report.users;
    assert.equal(flagged.category, "download_failed");
    assert.equal(flagged.youtube, true);
    assert.deepEqual(flagged.groups[0].errorCodes, ["queue.generic_error"]);
    assert.deepEqual(flagged.groups[0].workerStages, ["encoding"]);
});

test("users who succeeded are only flagged for repeated failures on one link or for the paywall", () => {
    const repeated = buildDownloadProblemReport({
        users: [user({ download_success_count: 1 })],
        attempts: [
            attempt({ source_url: "https://youtu.be/ok", metadata: { browserOutcome: { state: "processed" } } }),
            attempt({ metadata: { browserOutcome: { state: "failed" } } }),
            attempt({ hold_status: "held", hold_expires_at: now - 1 }),
        ],
        windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(repeated.users[0].category, "repeated_failure");

    const paywall = buildDownloadProblemReport({
        users: [user({ points: 0, download_success_count: 4 })],
        attempts: [
            attempt({ metadata: { browserOutcome: { state: "processed" } } }),
            attempt({ status: "failed", error_code: "error.api.points.insufficient" }),
            attempt({ status: "failed", error_code: "error.api.points.insufficient" }),
        ],
        windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(paywall.users[0].category, "paywall");
    assert.equal(paywall.cohort.paywall, 1);

    const ordered = buildDownloadProblemReport({
        users: [user({ download_success_count: 2 })],
        attempts: [
            attempt({ source_url: "https://www.douyin.com/", status: "failed", error_code: "error.api.link.unsupported" }),
            attempt({ source_url: "https://www.douyin.com/", status: "failed", error_code: "error.api.link.unsupported" }),
            attempt({ status: "failed", error_code: "error.api.points.insufficient" }),
        ],
        windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(ordered.users[0].groups[0].url, "https://www.youtube.com/watch?v=a");
});

test("invalid links, length limits, cancellations and in-progress downloads are not flagged", () => {
    const report = buildDownloadProblemReport({
        users: [user(), user({ id: 2 }), user({ id: 3 })],
        attempts: [
            attempt({ status: "failed", error_code: "error.api.link.unsupported" }),
            attempt({ status: "failed", error_code: "error.api.link.unsupported" }),
            attempt({ user_id: 2, status: "failed", error_code: "error.api.content.too_long" }),
            attempt({ user_id: 3, metadata: { browserOutcome: { state: "cancelled" } } }),
            attempt({ user_id: 3, hold_status: "held", hold_expires_at: now + HOUR }),
        ],
        windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(report.users.length, 0);
    assert.equal(report.cohort.registered, 3);
    assert.equal(report.cohort.withAttempts, 3);
});

test("youtube success rate counts settled downloads only", () => {
    const stats = buildYoutubeStats([
        attempt({ metadata: { browserOutcome: { state: "processed" } } }),
        attempt({ metadata: { browserOutcome: { state: "processed" } } }),
        attempt({ metadata: { browserOutcome: { state: "processed" } } }),
        attempt({ metadata: { browserOutcome: { state: "failed", errorCode: "queue.fetch.crashed" } } }),
        attempt({ hold_status: "held", hold_expires_at: now + HOUR }),
        attempt({ status: "failed", error_code: "error.api.points.insufficient" }),
        attempt({ service: "tiktok", body_status: "redirect" }),
    ], now);
    assert.equal(stats.attempts, 6);
    assert.equal(stats.succeeded, 3);
    assert.equal(stats.failed, 1);
    assert.equal(stats.inProgress, 1);
    assert.equal(stats.pointsInsufficient, 1);
    assert.equal(stats.successRate, 0.75);
    assert.deepEqual(stats.topErrors, [{ code: "queue.fetch.crashed", count: 1 }]);
});

test("guided prompts and restricted content are counted apart from failures", () => {
    const attempts = [
        attempt({ metadata: { browserOutcome: { state: "processed" } } }),
        attempt({ status: "failed", error_code: "error.api.fetch.fail" }),
        attempt({ status: "failed", error_code: "error.api.youtube.long_video" }),
        attempt({ status: "failed", error_code: "error.api.youtube.long_video" }),
        attempt({ status: "failed", error_code: "error.api.content.video.members" }),
    ];
    const stats = buildYoutubeStats(attempts, now);
    assert.equal(stats.attempts, 5);
    assert.equal(stats.failed, 1);
    assert.equal(stats.guided, 2);
    assert.equal(stats.contentRestricted, 1);
    assert.equal(stats.successRate, 0.5);
    assert.deepEqual(stats.topErrors, [{ code: "error.api.fetch.fail", count: 1 }]);

    const report = buildDownloadProblemReport({
        users: [user()], attempts: attempts.slice(2), windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(report.users.length, 0);
    assert.equal(report.cohort.withAttempts, 1);
});

test("replayed queue tasks count once and tasks left in the queue are not failures", () => {
    const older = attempt({ submitted_at: now - 5 * HOUR, metadata: { queueId: "q1" } });
    const newer = attempt({ submitted_at: now - 5 * HOUR + 1000, metadata: { queueId: "q1", browserOutcome: { state: "processed" } } });
    const failedRetry = attempt({ submitted_at: now - 4 * HOUR, metadata: { queueId: "q2", browserOutcome: { state: "failed" } } });
    const retrySuccess = attempt({ submitted_at: now - 4 * HOUR + 1000, metadata: { queueId: "q2", browserOutcome: { state: "processed" } } });
    const waiting = attempt({ metadata: { queueId: "q3", browserLifecycle: [{ queueState: "waiting", event: "pagehide" }] } });
    assert.deepEqual(dropReplayedAttempts([older, newer, failedRetry, retrySuccess, waiting], now),
        [newer, failedRetry, retrySuccess, waiting]);

    const stats = buildYoutubeStats([older, newer, waiting], now);
    assert.equal(stats.attempts, 2);
    assert.equal(stats.failed, 0);
    assert.equal(stats.queuedAbandoned, 1);
    assert.equal(stats.successRate, 1);

    const report = buildDownloadProblemReport({
        users: [user({})], attempts: [older, newer], windowAttempts: [], windowStart: 0, windowEnd: now, now,
    });
    assert.equal(report.users.length, 0);
});
