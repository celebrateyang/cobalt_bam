// Checks that the Instagram login credentials in this node's cookies file
// (the `instagram` cookies and `instagram_bearer` tokens) are still signed
// in, and emails an alert when they are not. Instagram revokes sessions on
// its side, so unlike yuanbao:probe this cannot refresh anything: it only
// reports. It never writes the cookies file, which the API itself owns.
// Run on each upstream node (api3/api5/api7), e.g. every 6 hours from
// Windows Task Scheduler:
//   pnpm -C api instagram:probe [--dry-run] [--test-mail] [--cookie-file <path>]
// Exit code: 0 ok, 1 login expired/missing (all or some), 2 other failure.
import { readFile } from "node:fs/promises";
import { hostname } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

import {
    defaultProbeStateDir,
    deliverProbeNotice,
    nextProbeState as nextSharedProbeState,
    readProbeState,
    saveProbeRun,
    sendProbeMail,
} from "./probe-alerts.js";

const apiDir = fileURLToPath(new URL("../../", import.meta.url));

// The web current_user API answers 302/400 even to a working cookie, so web
// cookies are checked with the account settings page instead.
const WEB_ACCOUNT_PAGE = "https://www.instagram.com/accounts/edit/";
const MOBILE_CURRENT_USER = "https://i.instagram.com/api/v1/accounts/current_user/?edit=true";
const IG_APP_ID = "936619743392459";
const REQUEST_TIMEOUT_MS = 20000;

const webHeaders = {
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "accept-language": "en-US,en;q=0.9",
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "none",
};

const mobileHeaders = {
    "user-agent": "Instagram 275.0.0.27.98 Android (33/13; 280dpi; 720x1423; Xiaomi; Redmi 7; onclite; qcom; en_US; 458229237)",
    "accept-language": "en-US",
    "x-ig-app-id": IG_APP_ID,
    "x-ig-app-locale": "en_US",
    "x-ig-device-locale": "en_US",
};

// Consecutive results needed before alerting. A dead login alerts at once;
// transient trouble has to persist so one network blip does not send mail.
export const ALERT_THRESHOLDS = Object.freeze({
    expired: 1,
    partial: 1,
    rate_limited: 2,
    error: 2,
});

export const nextProbeState = (previous = {}, status, now = new Date()) =>
    nextSharedProbeState(previous, status, now, ALERT_THRESHOLDS);

const cookieValue = (cookie, name) => {
    for (const part of String(cookie || "").split(";")) {
        const index = part.indexOf("=");
        if (index > 0 && part.slice(0, index).trim() === name) {
            return part.slice(index + 1).trim();
        }
    }
    return "";
};

// The page Instagram renders names the viewer as actorID; "0" means logged out.
export const pageViewerId = (html) => /"actorID":"(\d+)"/.exec(String(html || ""))?.[1] || "";

// Maps the account settings page to a probe status. A signed-in session gets
// 200 with a non-zero actorID; a revoked one is redirected (to / or to the
// login page).
export const classifyAccountPage = (httpStatus, html = "") => {
    if (httpStatus >= 300 && httpStatus < 400) return "expired";
    if (httpStatus === 429) return "rate_limited";
    if (httpStatus === 401 || httpStatus === 403) return "expired";
    if (httpStatus !== 200) return "error";

    const viewer = pageViewerId(html);
    if (viewer && viewer !== "0") return "ok";
    return viewer === "0" ? "expired" : "error";
};

// Maps one mobile current_user response to a probe status. A signed-in token
// gets 200 with `user`; a revoked one gets a redirect or 401/403 with
// require_login (Instagram words that one as "Please wait a few minutes").
export const classifyResponse = (httpStatus, body = {}) => {
    if (httpStatus >= 300 && httpStatus < 400) return "expired";
    if (httpStatus === 429) return "rate_limited";
    if (httpStatus === 200 && body?.user) return "ok";

    const message = String(body?.message || "");
    if (
        httpStatus === 401
        || httpStatus === 403
        || body?.require_login
        || /login_required|checkpoint_required|challenge_required/i.test(message)
    ) {
        return "expired";
    }
    return "error";
};

const checkOnce = async (label, url, headers, kind = "json") => {
    let res;
    try {
        res = await fetch(url, {
            headers,
            redirect: "manual",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch (error) {
        return { label, status: "error", detail: `${error?.name || "Error"}: ${error?.message || error}` };
    }

    const text = await res.text().catch(() => "");
    if (kind === "page") {
        const status = classifyAccountPage(res.status, text);
        const location = res.headers.get("location");
        return {
            label,
            status,
            detail: `HTTP ${res.status}${location ? ` -> ${location.split("?")[0]}` : ""}${status === "error" ? " (no actorID)" : ""}`,
        };
    }

    let body = {};
    try {
        body = JSON.parse(text);
    } catch {}

    const status = classifyResponse(res.status, body);
    const message = String(body?.message || "").slice(0, 120);
    return { label, status, detail: `HTTP ${res.status}${message ? ` ${message}` : ""}` };
};

export const checkCookie = (cookie, idx) => checkOnce(`instagram[${idx}]`, WEB_ACCOUNT_PAGE, {
    ...webHeaders,
    cookie,
}, "page");

export const checkBearer = (bearer, idx) => checkOnce(`instagram_bearer[${idx}]`, MOBILE_CURRENT_USER, {
    ...mobileHeaders,
    authorization: `Bearer ${cookieValue(bearer, "token")}`,
});

// All signed in -> ok; none signed in -> expired; a mix -> partial (the API
// benches dead cookies, so downloads still work, but the pool is shrinking).
// Without any expired credential, rate limiting outranks other errors.
export const overallStatus = (results) => {
    if (!results.length) return "expired";
    const statuses = results.map((result) => result.status);
    if (statuses.every((status) => status === "ok")) return "ok";
    if (statuses.includes("expired")) {
        return statuses.includes("ok") ? "partial" : "expired";
    }
    return statuses.includes("rate_limited") ? "rate_limited" : "error";
};

export const resolveCookieFile = (args = [], env = process.env) => {
    const flag = args.indexOf("--cookie-file");
    const raw = (flag >= 0 && args[flag + 1])
        || env.INSTAGRAM_PROBE_COOKIE_FILE
        || env.COOKIE_PATH
        || "src/cookies.json";
    return isAbsolute(raw) ? raw : join(apiDir, raw);
};

export const runProbe = async (cookieFile) => {
    const data = JSON.parse(await readFile(cookieFile, "utf8"));
    const cookies = Array.isArray(data.instagram) ? data.instagram : [];
    const bearers = Array.isArray(data.instagram_bearer) ? data.instagram_bearer : [];

    const results = [];
    // Sequential on purpose: a probe should look like one quiet client.
    for (const [idx, cookie] of cookies.entries()) results.push(await checkCookie(cookie, idx));
    for (const [idx, bearer] of bearers.entries()) results.push(await checkBearer(bearer, idx));
    return results;
};

const describe = {
    expired: "No Instagram login in the cookies file works any more (HTTP 302/401/403). Posts that disable embedding (many Reels) fail to download; embeddable posts still work.",
    partial: "Some Instagram logins in the cookies file are no longer signed in. Downloads still work with the remaining ones.",
    rate_limited: "Instagram keeps answering HTTP 429 (rate limited) to the probe.",
    error: "The Instagram probe keeps failing with a network or unexpected error.",
};

export const buildMail = (kind, state, { node, cookieFile, results = [], detail = "" } = {}) => {
    if (kind === "recovered") {
        return {
            subject: `[freesavevideo] Instagram login OK again on ${node}`,
            text: `The Instagram probe on ${node} succeeded at ${state.lastCheckedAt}. Downloads of non-embeddable posts should work again.`,
        };
    }

    const lines = [
        describe[state.status] || describe.error,
        "",
        `Node: ${node}`,
        `Cookies file: ${cookieFile}`,
        `Status: ${state.status} (${state.consecutive} consecutive, since ${state.since})`,
        `Last successful probe: ${state.lastOkAt || "never recorded"}`,
    ];
    if (results.length) {
        lines.push("", "Credentials:");
        for (const result of results) lines.push(`  ${result.label}: ${result.status} (${result.detail})`);
    }
    if (detail) lines.push("", `Detail: ${detail}`);
    if (state.status === "expired" || state.status === "partial") {
        lines.push(
            "",
            "Fix: log in to Instagram in a browser, copy the full Cookie request header from DevTools,",
            "replace the dead entry in the \"instagram\" array of the cookies file above and restart the API",
            `on ${node}. Then run: pnpm -C api instagram:probe`
        );
    }

    const label = state.status === "expired" ? "EXPIRED"
        : state.status === "partial" ? "partly expired"
        : `problem: ${state.status}`;
    return {
        subject: `[freesavevideo] Instagram login ${label} on ${node}`,
        text: lines.join("\n"),
    };
};

const main = async (args) => {
    dotenv.config({ path: join(apiDir, ".env") });

    const dryRun = args.includes("--dry-run");
    const node = process.env.INSTAGRAM_PROBE_NODE || hostname();
    const to = process.env.INSTAGRAM_PROBE_MAIL_TO || process.env.YUANBAO_PROBE_MAIL_TO;

    if (args.includes("--test-mail")) {
        await sendProbeMail({
            to,
            subject: `[freesavevideo] Instagram probe test mail from ${node}`,
            text: "If you can read this, Instagram login alerts will reach you.",
        });
        console.log("[instagram-probe] test mail sent");
        return 0;
    }

    const cookieFile = resolveCookieFile(args);
    const dir = process.env.INSTAGRAM_PROBE_STATE_DIR || defaultProbeStateDir("instagram-probe");
    const previous = await readProbeState(join(dir, "state.json"));

    let results = [];
    let detail = "";
    let status;
    try {
        results = await runProbe(cookieFile);
        status = overallStatus(results);
        if (!results.length) detail = "no instagram or instagram_bearer entries in the cookies file";
    } catch (error) {
        status = error?.code === "ENOENT" ? "expired" : "error";
        detail = `${error?.code || error?.name || "Error"}: ${String(error?.message || "").slice(0, 300)}`;
    }

    const { state, notify } = nextProbeState(previous, status);
    const mailError = await deliverProbeNotice({
        notify,
        state,
        mail: notify && buildMail(notify, state, { node, cookieFile, results, detail }),
        dryRun,
        to,
    });

    const line = [
        state.lastCheckedAt,
        `node=${node}`,
        `status=${status}`,
        `consecutive=${state.consecutive}`,
        results.length ? `results=${results.map((r) => `${r.label}:${r.status}`).join(",")}` : "",
        notify ? `notify=${notify}${mailError ? "(failed)" : dryRun ? "(dry-run)" : ""}` : "",
        detail ? `detail=${JSON.stringify(detail)}` : "",
        results.some((r) => r.status !== "ok")
            ? `details=${JSON.stringify(results.filter((r) => r.status !== "ok").map((r) => `${r.label} ${r.detail}`))}`
            : "",
        mailError ? `mailError=${JSON.stringify(mailError)}` : "",
    ].filter(Boolean).join(" ");
    console.log(`[instagram-probe] ${line}`);

    if (!dryRun) await saveProbeRun(dir, state, line);

    if (status === "ok") return 0;
    return status === "expired" || status === "partial" ? 1 : 2;
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
    main(process.argv.slice(2))
        .then((code) => { process.exitCode = code; })
        .catch((error) => {
            console.error(`[instagram-probe] fatal: ${error?.message || error}`);
            process.exitCode = 2;
        });
}
