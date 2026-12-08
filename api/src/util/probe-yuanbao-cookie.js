// Checks that the Yuanbao login cookie used for WeChat Channels still works,
// writes back the hy_token Yuanbao re-issues on every call (keeping the login
// fresh), and emails an alert when it expires. Run on the machine that serves
// WeChat Channels (api2), e.g. every 6 hours from Windows Task Scheduler:
//   pnpm -C api yuanbao:probe [--dry-run] [--no-refresh] [--test-mail]
// Exit code: 0 ok, 1 cookie expired/missing, 2 other failure.
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

import { getYuanbaoParseResult } from "./resolve-wechat-channel.js";
import {
    applySetCookies,
    readYuanbaoCookieFile,
    resolveYuanbaoCookieFile,
    writeYuanbaoCookieFile,
} from "./yuanbao-cookie.js";

const DEFAULT_PROBE_URL = "https://weixin.qq.com/sph/A3N74mAIPN";

// Consecutive results needed before alerting. A dead login alerts at once;
// transient trouble has to persist so one network blip does not send mail.
export const ALERT_THRESHOLDS = Object.freeze({
    expired: 1,
    empty: 2,
    rate_limited: 2,
    error: 2,
});

export const classifyProbeError = (error) => {
    if (error?.code === "ENOENT" || error?.code === "YUANBAO_COOKIE_MISSING") return "expired";
    if (error?.code === "YUANBAO_AUTH_EXPIRED") return "expired";
    if (error?.code === "YUANBAO_RATE_LIMITED") return "rate_limited";
    if (error?.code === "YUANBAO_EMPTY_PARSE_RESULT") return "empty";
    return "error";
};

// Returns the next persisted state and which mail (if any) to send.
// `alertOpen` stays set from the first alert until a successful probe, so the
// recovery mail goes out once and only after something was reported.
export const nextProbeState = (previous = {}, status, now = new Date()) => {
    const at = now.toISOString();
    const sameStatus = previous.status === status;
    const state = {
        status,
        since: sameStatus && previous.since ? previous.since : at,
        consecutive: sameStatus ? (previous.consecutive || 0) + 1 : 1,
        alerted: sameStatus ? Boolean(previous.alerted) : false,
        alertOpen: Boolean(previous.alertOpen),
        lastCheckedAt: at,
        lastOkAt: status === "ok" ? at : previous.lastOkAt || null,
        lastRefreshedAt: previous.lastRefreshedAt || null,
    };

    if (status === "ok") {
        state.alerted = false;
        if (state.alertOpen) {
            state.alertOpen = false;
            return { state, notify: "recovered" };
        }
        return { state, notify: null };
    }

    if (!state.alerted && state.consecutive >= (ALERT_THRESHOLDS[status] || 1)) {
        return { state, notify: "alert" };
    }
    return { state, notify: null };
};

const describe = {
    expired: "The Yuanbao login cookie is invalid or missing (HTTP 401/403). WeChat Channels downloads are failing.",
    empty: "Yuanbao accepted the cookie but could not parse the probe video. The probe URL may be deleted; set YUANBAO_PROBE_URL to another video.",
    rate_limited: "Yuanbao keeps answering HTTP 429 (rate limited / risk control).",
    error: "The Yuanbao probe keeps failing with a network or unexpected error.",
};

export const buildMail = (kind, state, detail) => {
    if (kind === "recovered") {
        return {
            subject: "[freesavevideo] Yuanbao cookie OK again",
            text: `The Yuanbao probe succeeded at ${state.lastCheckedAt}. WeChat Channels downloads should work again.`,
        };
    }

    const lines = [
        describe[state.status] || describe.error,
        "",
        `Status: ${state.status} (${state.consecutive} consecutive, since ${state.since})`,
        `Last successful probe: ${state.lastOkAt || "never recorded"}`,
        `Detail: ${detail || "-"}`,
    ];
    if (state.status === "expired") {
        lines.push(
            "",
            "Fix: log in at https://yuanbao.tencent.com, export the cookie, and replace api/yuanbao-cookie.txt",
            "on the WeChat Channels machine. No API restart is needed. Then run: pnpm -C api yuanbao:probe"
        );
    }
    return {
        subject: `[freesavevideo] Yuanbao cookie ${state.status === "expired" ? "EXPIRED" : `problem: ${state.status}`}`,
        text: lines.join("\n"),
    };
};

const probeOnce = async (url, cookie) => {
    let setCookies = [];
    await getYuanbaoParseResult(url, {
        cookie,
        onSetCookie: (headers) => { setCookies = headers; },
    });
    return setCookies;
};

// Probes with the current cookie and, when Yuanbao re-issued tokens, verifies
// the new cookie with a second call before replacing the file.
export const runProbe = async ({ url, cookieFile, refresh = true, write = true } = {}) => {
    const cookie = await readYuanbaoCookieFile(cookieFile);
    if (!cookie) {
        const error = new Error("cookie file is empty");
        error.code = "YUANBAO_COOKIE_MISSING";
        throw error;
    }

    const setCookies = await probeOnce(url, cookie);
    if (!refresh) return { refreshed: false };

    const next = applySetCookies(cookie, setCookies);
    if (!next.changed) return { refreshed: false };

    try {
        await probeOnce(url, next.cookie);
    } catch (error) {
        return { refreshed: false, refreshError: error?.code || error?.message };
    }

    if (write) await writeYuanbaoCookieFile(next.cookie, cookieFile);
    return { refreshed: write };
};

const sendMail = async ({ subject, text }) => {
    const user = process.env.YUANBAO_PROBE_SMTP_USER;
    const pass = process.env.YUANBAO_PROBE_SMTP_PASS;
    if (!user || !pass) {
        throw new Error("YUANBAO_PROBE_SMTP_USER / YUANBAO_PROBE_SMTP_PASS are not set");
    }

    const { default: nodemailer } = await import("nodemailer");
    const transport = nodemailer.createTransport({
        host: process.env.YUANBAO_PROBE_SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.YUANBAO_PROBE_SMTP_PORT || 465),
        secure: true,
        auth: { user, pass: pass.replace(/\s+/g, "") },
    });
    await transport.sendMail({
        from: user,
        to: process.env.YUANBAO_PROBE_MAIL_TO || user,
        subject,
        text,
    });
};

const stateDir = () => process.env.YUANBAO_PROBE_STATE_DIR
    || join(homedir(), ".codex", "task-artifacts", "yuanbao-probe");

const readState = async (file) => {
    try {
        return JSON.parse(await readFile(file, "utf8"));
    } catch {
        return {};
    }
};

const main = async (args) => {
    dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

    const dryRun = args.includes("--dry-run");
    if (args.includes("--test-mail")) {
        await sendMail({
            subject: "[freesavevideo] Yuanbao probe test mail",
            text: "If you can read this, Yuanbao cookie alerts will reach you.",
        });
        console.log("[yuanbao-probe] test mail sent");
        return 0;
    }

    const url = process.env.YUANBAO_PROBE_URL || DEFAULT_PROBE_URL;
    const cookieFile = resolveYuanbaoCookieFile();
    const dir = stateDir();
    const stateFile = join(dir, "state.json");
    const previous = await readState(stateFile);

    let status = "ok";
    let detail = "";
    let result = {};
    try {
        result = await runProbe({
            url,
            cookieFile,
            refresh: !args.includes("--no-refresh"),
            write: !dryRun,
        });
    } catch (error) {
        status = classifyProbeError(error);
        detail = `${error?.code || error?.name || "Error"}: ${String(error?.message || "").slice(0, 300)}`;
    }

    const { state, notify } = nextProbeState(previous, status);
    if (result.refreshed) state.lastRefreshedAt = state.lastCheckedAt;

    let mailError = "";
    if (notify && !dryRun) {
        try {
            await sendMail(buildMail(notify, state, detail));
            if (notify === "alert") {
                state.alerted = true;
                state.alertOpen = true;
            }
        } catch (error) {
            // Leave alerted unset so the next run retries the mail.
            mailError = error?.message || String(error);
            if (notify === "recovered") state.alertOpen = true;
        }
    }

    const line = [
        state.lastCheckedAt,
        `status=${status}`,
        `consecutive=${state.consecutive}`,
        `refreshed=${Boolean(result.refreshed)}`,
        result.refreshError ? `refreshError=${result.refreshError}` : "",
        notify ? `notify=${notify}${mailError ? "(failed)" : dryRun ? "(dry-run)" : ""}` : "",
        detail ? `detail=${JSON.stringify(detail)}` : "",
        mailError ? `mailError=${JSON.stringify(mailError)}` : "",
    ].filter(Boolean).join(" ");
    console.log(`[yuanbao-probe] ${line}`);

    if (!dryRun) {
        await mkdir(dir, { recursive: true });
        await writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`, "utf8");
        await appendFile(join(dir, "probe.log"), `${line}\n`, "utf8");
    }

    if (status === "ok") return 0;
    return status === "expired" ? 1 : 2;
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
    main(process.argv.slice(2))
        .then((code) => { process.exitCode = code; })
        .catch((error) => {
            console.error(`[yuanbao-probe] fatal: ${error?.message || error}`);
            process.exitCode = 2;
        });
}
