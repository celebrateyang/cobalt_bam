// Checks that the SOOP login (`sooplive` in this node's cookies file) can
// still open age-restricted videos, and emails an alert when it cannot. It
// only reports: it never refreshes or writes the cookies file, which the API
// itself owns. Run on the node that serves SOOP (api7), every 6 hours from
// Windows Task Scheduler:
//   pnpm -C api soop:probe [--dry-run] [--test-mail] [--cookie-file <path>]
// Exit code: 0 ok, 1 login expired/missing, 2 other failure.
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

// Same metadata endpoint as processing/services/sooplive.js.
const VIDEO_API = "https://api.m.sooplive.com/station/video/a/view";
const REQUEST_TIMEOUT_MS = 20000;

// Public age-restricted (grade 19) videos from different channels. Several,
// so that a deleted one does not look like an expired login. Override with
// SOOP_PROBE_VIDEO_IDS (comma separated).
export const DEFAULT_VIDEO_IDS = Object.freeze([
    "194369017",
    "209840699",
    "214946591",
    "216225801",
    "216237187",
]);

// Consecutive results needed before alerting. A dead login alerts at once;
// transient trouble has to persist so one network blip does not send mail.
export const ALERT_THRESHOLDS = Object.freeze({
    expired: 1,
    no_sample: 2,
    error: 2,
});

export const nextProbeState = (previous = {}, status, now = new Date()) =>
    nextSharedProbeState(previous, status, now, ALERT_THRESHOLDS);

// Maps one metadata response to ok, expired, unusable (this video cannot tell)
// or error. Only grade 19 videos count: SOOP answers adult_status "pass" for
// ordinary videos even without a login.
export const classifyVideo = (httpStatus, body) => {
    if (httpStatus === 401) return "expired";
    if (httpStatus !== 200 || !body || typeof body !== "object") return "error";

    const data = body.data;
    if (!data || typeof data !== "object") return "error";
    if (data.code !== undefined && data.grade === undefined) return "unusable";
    if (Number(data.grade) !== 19) return "unusable";
    if (!data.adult_status) return "error";
    if (data.adult_status !== "pass") return "expired";
    return Array.isArray(data.files) && data.files.length ? "ok" : "unusable";
};

export const checkVideo = async (id, cookie) => {
    let res;
    try {
        res = await fetch(VIDEO_API, {
            method: "POST",
            headers: {
                "accept": "application/json, text/plain, */*",
                "origin": "https://vod.sooplive.com",
                "referer": `https://vod.sooplive.com/player/${id}`,
                "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                cookie,
            },
            body: new URLSearchParams({ nTitleNo: id, nApiLevel: "10" }),
            redirect: "error",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch (error) {
        return { id, status: "error", detail: `${error?.name || "Error"}: ${error?.message || error}` };
    }

    const body = await res.json().catch(() => null);
    const data = body?.data || {};
    return {
        id,
        status: classifyVideo(res.status, body),
        detail: `HTTP ${res.status} grade=${data.grade ?? "-"} adult_status=${data.adult_status ?? "-"} code=${data.code ?? "-"}`,
    };
};

// Stops at the first video that gives a definite answer.
export const runProbe = async (cookie, videoIds = DEFAULT_VIDEO_IDS) => {
    const results = [];
    for (const id of videoIds) {
        const result = await checkVideo(id, cookie);
        results.push(result);
        if (result.status === "ok" || result.status === "expired") {
            return { status: result.status, results };
        }
    }
    return {
        status: results.some((result) => result.status === "error") ? "error" : "no_sample",
        results,
    };
};

export const readSoopCookie = async (cookieFile) => {
    const data = JSON.parse(await readFile(cookieFile, "utf8"));
    const cookie = Array.isArray(data.sooplive) ? data.sooplive[0] : "";
    return typeof cookie === "string" ? cookie.trim() : "";
};

export const resolveCookieFile = (args = [], env = process.env) => {
    const flag = args.indexOf("--cookie-file");
    const raw = (flag >= 0 && args[flag + 1]) || env.COOKIE_PATH || "src/cookies.json";
    return isAbsolute(raw) ? raw : join(apiDir, raw);
};

const describe = {
    expired: "The SOOP login in the cookies file is missing, signed out or no longer age-verified. Age-restricted SOOP videos fail to download; ordinary videos still work.",
    no_sample: "None of the probe's sample videos can test the login any more (deleted, private or no longer age-restricted). The login itself may be fine.",
    error: "The SOOP probe keeps failing with a network or unexpected error.",
};

export const buildMail = (kind, state, { node, cookieFile, results = [], detail = "" } = {}) => {
    if (kind === "recovered") {
        return {
            subject: `[freesavevideo] SOOP login OK again on ${node}`,
            text: `The SOOP probe on ${node} succeeded at ${state.lastCheckedAt}. Age-restricted videos should download again.`,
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
        lines.push("", "Videos checked:");
        for (const result of results) lines.push(`  ${result.id}: ${result.status} (${result.detail})`);
    }
    if (detail) lines.push("", `Detail: ${detail}`);
    if (state.status === "expired") {
        lines.push(
            "",
            "Fix: log in to SOOP in a browser with the age-verified account, open an age-restricted video,",
            "copy the full Cookie request header sent to api.m.sooplive.com from DevTools, stop the API on",
            `${node}, replace the entry in the "sooplive" array of the cookies file above and start the API`,
            "again. Then run: pnpm -C api soop:probe"
        );
    } else if (state.status === "no_sample") {
        lines.push("", "Fix: set SOOP_PROBE_VIDEO_IDS in api/.env to a few current age-restricted video ids.");
    }

    return {
        subject: `[freesavevideo] SOOP login ${state.status === "expired" ? "EXPIRED" : `probe problem: ${state.status}`} on ${node}`,
        text: lines.join("\n"),
    };
};

const main = async (args) => {
    dotenv.config({ path: join(apiDir, ".env") });

    const dryRun = args.includes("--dry-run");
    const node = process.env.SOOP_PROBE_NODE || hostname();
    const to = process.env.SOOP_PROBE_MAIL_TO || process.env.YUANBAO_PROBE_MAIL_TO;

    if (args.includes("--test-mail")) {
        await sendProbeMail({
            to,
            subject: `[freesavevideo] SOOP probe test mail from ${node}`,
            text: "If you can read this, SOOP login alerts will reach you.",
        });
        console.log("[soop-probe] test mail sent");
        return 0;
    }

    const cookieFile = resolveCookieFile(args);
    const videoIds = (process.env.SOOP_PROBE_VIDEO_IDS || "").split(",").map((id) => id.trim()).filter(Boolean);
    const dir = process.env.SOOP_PROBE_STATE_DIR || defaultProbeStateDir("soop-probe");
    const previous = await readProbeState(join(dir, "state.json"));

    let results = [];
    let detail = "";
    let status;
    try {
        const cookie = await readSoopCookie(cookieFile);
        if (cookie) {
            ({ status, results } = await runProbe(cookie, videoIds.length ? videoIds : undefined));
        } else {
            status = "expired";
            detail = "no sooplive entry in the cookies file";
        }
    } catch (error) {
        status = error?.code === "ENOENT" ? "expired" : "error";
        // Only the error type: a JSON parse message can quote cookie text.
        detail = `cookies file could not be read (${error?.code || error?.name || "Error"})`;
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
        results.length ? `results=${JSON.stringify(results.map((r) => `${r.id}:${r.status} ${r.detail}`))}` : "",
        notify ? `notify=${notify}${mailError ? "(failed)" : dryRun ? "(dry-run)" : ""}` : "",
        detail ? `detail=${JSON.stringify(detail)}` : "",
        mailError ? `mailError=${JSON.stringify(mailError)}` : "",
    ].filter(Boolean).join(" ");
    console.log(`[soop-probe] ${line}`);

    if (!dryRun) await saveProbeRun(dir, state, line);

    if (status === "ok") return 0;
    return status === "expired" ? 1 : 2;
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
    main(process.argv.slice(2))
        .then((code) => { process.exitCode = code; })
        .catch((error) => {
            console.error(`[soop-probe] fatal: ${error?.message || error}`);
            process.exitCode = 2;
        });
}
