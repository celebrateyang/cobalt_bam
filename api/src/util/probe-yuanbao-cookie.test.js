import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
    buildMail,
    classifyProbeError,
    nextProbeState,
    runProbe,
} from "./probe-yuanbao-cookie.js";
import { getYuanbaoParseResult } from "./resolve-wechat-channel.js";
import { applySetCookies } from "./yuanbao-cookie.js";

const PROBE_URL = "https://weixin.qq.com/sph/Probe123";

const withFetch = async (handler, fn) => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = handler;
    try {
        return await fn();
    } finally {
        globalThis.fetch = originalFetch;
    }
};

const yuanbaoOk = (setCookies = []) => {
    const headers = new Headers({ "content-type": "application/json" });
    for (const value of setCookies) headers.append("set-cookie", value);
    return new Response(
        JSON.stringify({ data: { wx_export_id: "eid", playable_url: "" } }),
        { status: 200, headers }
    );
};

test("applySetCookies takes re-issued values and ignores Max-Age=0 deletions", () => {
    const result = applySetCookies("a=1; hy_user=u; hy_token=old", [
        "hy_token=; Path=/; Max-Age=0",
        "hy_token=new; Path=/; Max-Age=5184000; HttpOnly",
        "hy_user=; Max-Age=0",
        "hy_user=u; Max-Age=5184000",
    ]);
    assert.equal(result.cookie, "a=1; hy_user=u; hy_token=new");
    assert.equal(result.changed, true);

    const unchanged = applySetCookies("hy_user=u", ["hy_user=u; Max-Age=60", "hy_user=; Max-Age=0"]);
    assert.equal(unchanged.changed, false);
    assert.equal(applySetCookies("x=1", ["x=; Max-Age=0"]).cookie, "x=1");
});

test("Yuanbao 401 and 429 get dedicated error codes", async () => {
    for (const [status, code] of [[401, "YUANBAO_AUTH_EXPIRED"], [403, "YUANBAO_AUTH_EXPIRED"], [429, "YUANBAO_RATE_LIMITED"]]) {
        await withFetch(
            async () => new Response(JSON.stringify({ msg: "token invalid" }), { status }),
            () => assert.rejects(getYuanbaoParseResult(PROBE_URL, { cookie: "hy_token=x" }), { code })
        );
    }
});

test("classifyProbeError maps resolver errors to probe statuses", () => {
    assert.equal(classifyProbeError({ code: "YUANBAO_AUTH_EXPIRED" }), "expired");
    assert.equal(classifyProbeError({ code: "ENOENT" }), "expired");
    assert.equal(classifyProbeError({ code: "YUANBAO_RATE_LIMITED" }), "rate_limited");
    assert.equal(classifyProbeError({ code: "YUANBAO_EMPTY_PARSE_RESULT" }), "empty");
    assert.equal(classifyProbeError(new TypeError("fetch failed")), "error");
});

test("nextProbeState alerts once per streak and sends one recovery", () => {
    const t = (minutes) => new Date(Date.UTC(2026, 11, 8, 0, minutes));

    let step = nextProbeState({}, "ok", t(0));
    assert.equal(step.notify, null);

    step = nextProbeState(step.state, "expired", t(1));
    assert.equal(step.notify, "alert");
    step.state.alerted = true;
    step.state.alertOpen = true;

    step = nextProbeState(step.state, "expired", t(2));
    assert.equal(step.notify, null);
    assert.equal(step.state.consecutive, 2);

    step = nextProbeState(step.state, "ok", t(3));
    assert.equal(step.notify, "recovered");
    assert.equal(step.state.alertOpen, false);

    step = nextProbeState(step.state, "ok", t(4));
    assert.equal(step.notify, null);
});

test("nextProbeState needs two network errors before alerting", () => {
    let step = nextProbeState({}, "error");
    assert.equal(step.notify, null);
    step = nextProbeState(step.state, "error");
    assert.equal(step.notify, "alert");

    // A single blip that recovers before alerting sends nothing.
    const blip = nextProbeState(nextProbeState({}, "error").state, "ok");
    assert.equal(blip.notify, null);
});

test("expired mail explains how to fix it without the cookie value", () => {
    const { state } = nextProbeState({}, "expired");
    const mail = buildMail("alert", state, "YUANBAO_AUTH_EXPIRED: HTTP 401");
    assert.match(mail.subject, /EXPIRED/);
    assert.match(mail.text, /yuanbao-cookie\.txt/);
});

test("runProbe verifies the re-issued token and then replaces the cookie file", async () => {
    const dir = await mkdtemp(join(tmpdir(), "yuanbao-probe-"));
    const cookieFile = join(dir, "yuanbao-cookie.txt");
    await writeFile(cookieFile, "Cookie: hy_user=u; hy_token=old\n", "utf8");
    const sentCookies = [];

    try {
        const result = await withFetch(async (_url, options) => {
            sentCookies.push(options.headers.cookie);
            return yuanbaoOk(["hy_token=; Max-Age=0", "hy_token=new; Max-Age=5184000"]);
        }, () => runProbe({ url: PROBE_URL, cookieFile }));

        assert.equal(result.refreshed, true);
        assert.deepEqual(sentCookies, ["hy_user=u; hy_token=old", "hy_user=u; hy_token=new"]);
        assert.equal((await readFile(cookieFile, "utf8")).trim(), "hy_user=u; hy_token=new");
        assert.match(await readFile(`${cookieFile}.bak`, "utf8"), /hy_token=old/);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test("runProbe keeps the old cookie when the re-issued one fails verification", async () => {
    const dir = await mkdtemp(join(tmpdir(), "yuanbao-probe-"));
    const cookieFile = join(dir, "yuanbao-cookie.txt");
    await writeFile(cookieFile, "hy_user=u; hy_token=old", "utf8");

    try {
        const result = await withFetch(async (_url, options) => (
            options.headers.cookie.includes("hy_token=old")
                ? yuanbaoOk(["hy_token=new; Max-Age=5184000"])
                : new Response(JSON.stringify({ msg: "token invalid" }), { status: 401 })
        ), () => runProbe({ url: PROBE_URL, cookieFile }));

        assert.equal(result.refreshed, false);
        assert.equal(result.refreshError, "YUANBAO_AUTH_EXPIRED");
        assert.equal(await readFile(cookieFile, "utf8"), "hy_user=u; hy_token=old");
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});
