// Prefixes every console line with an ISO-8601 UTC time. Local upstream nodes
// run under `pnpm start` or plain `docker logs`, which show no time on their
// own. Set LOG_TIMESTAMPS=0 to turn this off (for example when a log
// collector already adds times).
const METHODS = ["log", "info", "warn", "error", "debug"];
const INSTALLED = Symbol.for("cobalt.logTimestamps");

export const isLogTimestampsEnabled = (value = process.env.LOG_TIMESTAMPS) => (
    !["0", "false", "no", "off"].includes(String(value ?? "").trim().toLowerCase())
);

export const withTimestamp = (args, now = new Date()) => {
    const stamp = `[${now.toISOString()}]`;
    // Keep the stamp in the first string so format specifiers still apply.
    return typeof args[0] === "string"
        ? [`${stamp} ${args[0]}`, ...args.slice(1)]
        : [stamp, ...args];
};

export const installLogTimestamps = (target = console) => {
    if (target[INSTALLED]) return false;
    for (const method of METHODS) {
        const original = target[method]?.bind(target);
        if (!original) continue;
        target[method] = (...args) => original(...withTimestamp(args));
    }
    Object.defineProperty(target, INSTALLED, { value: true });
    return true;
};

if (isLogTimestampsEnabled()) {
    installLogTimestamps();
}
