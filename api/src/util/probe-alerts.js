// Shared pieces of the credential probes (yuanbao:probe, instagram:probe, soop:probe):
// the alert state machine, Gmail SMTP mail and the state/log files kept
// outside the repository.
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

// Returns the next persisted state and which mail (if any) to send.
// `thresholds` maps a status to the consecutive results needed before
// alerting. `alertOpen` stays set from the first alert until a successful
// probe, so the recovery mail goes out once and only after something was
// reported.
export const nextProbeState = (previous = {}, status, now = new Date(), thresholds = {}) => {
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

    if (!state.alerted && state.consecutive >= (thresholds[status] || 1)) {
        return { state, notify: "alert" };
    }
    return { state, notify: null };
};

// SMTP settings come from PROBE_SMTP_*; the older YUANBAO_PROBE_SMTP_* names
// still work so one Gmail app password serves every probe.
const smtpEnv = (name) => process.env[`PROBE_SMTP_${name}`] || process.env[`YUANBAO_PROBE_SMTP_${name}`];

export const sendProbeMail = async ({ subject, text, to }) => {
    const user = smtpEnv("USER");
    const pass = smtpEnv("PASS");
    if (!user || !pass) {
        throw new Error("PROBE_SMTP_USER / PROBE_SMTP_PASS (or YUANBAO_PROBE_SMTP_*) are not set");
    }

    const { default: nodemailer } = await import("nodemailer");
    const transport = nodemailer.createTransport({
        host: smtpEnv("HOST") || "smtp.gmail.com",
        port: Number(smtpEnv("PORT") || 465),
        secure: true,
        auth: { user, pass: pass.replace(/\s+/g, "") },
    });
    await transport.sendMail({ from: user, to: to || user, subject, text });
};

export const defaultProbeStateDir = (name) => join(homedir(), ".codex", "task-artifacts", name);

export const readProbeState = async (file) => {
    try {
        return JSON.parse(await readFile(file, "utf8"));
    } catch {
        return {};
    }
};

export const saveProbeRun = async (dir, state, line) => {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "state.json"), `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await appendFile(join(dir, "probe.log"), `${line}\n`, "utf8");
};

// Sends the mail `notify` asks for and updates the alert flags. A failed
// alert leaves `alerted` unset so the next run retries it.
export const deliverProbeNotice = async ({ notify, state, mail, dryRun, to }) => {
    if (!notify || dryRun) return "";
    try {
        await sendProbeMail({ ...mail, to });
        if (notify === "alert") {
            state.alerted = true;
            state.alertOpen = true;
        }
        return "";
    } catch (error) {
        if (notify === "recovered") state.alertOpen = true;
        return error?.message || String(error);
    }
};
