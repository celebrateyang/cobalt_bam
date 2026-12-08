import { copyFile, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const defaultYuanbaoCookieFile = fileURLToPath(
    new URL("../../yuanbao-cookie.txt", import.meta.url)
);

export const resolveYuanbaoCookieFile = (cookieFile) =>
    cookieFile || process.env.WECHAT_CHANNELS_YUANBAO_COOKIE_FILE || defaultYuanbaoCookieFile;

export const normalizeCookieHeader = (value) =>
    String(value || "").trim().replace(/^cookie\s*:\s*/i, "");

export const readYuanbaoCookieFile = async (cookieFile) =>
    normalizeCookieHeader(await readFile(resolveYuanbaoCookieFile(cookieFile), "utf8"));

const parsePairs = (cookieHeader) => {
    const pairs = [];
    for (const part of normalizeCookieHeader(cookieHeader).split(";")) {
        const index = part.indexOf("=");
        if (index <= 0) continue;
        pairs.push([part.slice(0, index).trim(), part.slice(index + 1).trim()]);
    }
    return pairs;
};

// Applies Set-Cookie headers from a Yuanbao response to a Cookie header.
// Yuanbao answers each authenticated call by clearing (Max-Age=0) and then
// re-issuing hy_user/hy_token/hy_source, so only the last non-expiring value
// of each name counts. Deletions alone never remove a cookie we already have.
export const applySetCookies = (cookieHeader, setCookies = []) => {
    const pairs = parsePairs(cookieHeader);
    const issued = new Map();

    for (const header of setCookies) {
        const [first, ...attributes] = String(header).split(";");
        const index = first.indexOf("=");
        if (index <= 0) continue;

        const name = first.slice(0, index).trim();
        const value = first.slice(index + 1).trim();
        const expired = attributes.some((attribute) => {
            const [key, raw] = attribute.split("=");
            return key.trim().toLowerCase() === "max-age" && Number(raw) <= 0;
        });

        if (expired || !value) continue;
        issued.set(name, value);
    }

    let changed = false;
    const merged = pairs.map(([name, value]) => {
        if (!issued.has(name)) return [name, value];
        const next = issued.get(name);
        issued.delete(name);
        if (next !== value) changed = true;
        return [name, next];
    });

    for (const [name, value] of issued) {
        merged.push([name, value]);
        changed = true;
    }

    return {
        cookie: merged.map(([name, value]) => `${name}=${value}`).join("; "),
        changed,
    };
};

// Atomic replace so the API never reads a half-written file; the previous
// cookie is kept next to it as .bak.
export const writeYuanbaoCookieFile = async (cookie, cookieFile) => {
    const target = resolveYuanbaoCookieFile(cookieFile);
    const temp = `${target}.tmp-${process.pid}`;

    await writeFile(temp, `${cookie}\n`, "utf8");
    await copyFile(target, `${target}.bak`).catch(() => {});
    try {
        await rename(temp, target);
    } catch (error) {
        await unlink(temp).catch(() => {});
        throw error;
    }
};
