import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import test from "node:test";

import {
    buildMail,
    classifyAccountPage,
    classifyResponse,
    nextProbeState,
    overallStatus,
    resolveCookieFile,
    runProbe,
} from "./probe-instagram-cookie.js";

const withFetch = async (handler, fn) => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = handler;
    try {
        return await fn();
    } finally {
        globalThis.fetch = originalFetch;
    }
};

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
});

const withCookieFile = async (data, fn) => {
    const dir = await mkdtemp(join(tmpdir(), "instagram-probe-"));
    const file = join(dir, "cookies.json");
    await writeFile(file, JSON.stringify(data), "utf8");
    try {
        return await fn(file);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
};

const page = (actorId) => `<script>{"USER_ID":"0","actorID":"${actorId}","userID":"${actorId}"}</script>`;

test("classifyAccountPage reads the viewer from the settings page", () => {
    assert.equal(classifyAccountPage(200, page("12345")), "ok");
    assert.equal(classifyAccountPage(200, page("0")), "expired");
    assert.equal(classifyAccountPage(302, ""), "expired");
    assert.equal(classifyAccountPage(429, ""), "rate_limited");
    assert.equal(classifyAccountPage(200, "<html></html>"), "error");
    assert.equal(classifyAccountPage(500, ""), "error");
});

test("classifyResponse tells signed-in, revoked and throttled sessions apart", () => {
    assert.equal(classifyResponse(200, { user: { pk: "1" }, status: "ok" }), "ok");
    assert.equal(classifyResponse(302, {}), "expired");
    assert.equal(classifyResponse(401, {
        message: "Please wait a few minutes before you try again.",
        require_login: true,
        status: "fail",
    }), "expired");
    assert.equal(classifyResponse(400, { message: "checkpoint_required" }), "expired");
    assert.equal(classifyResponse(429, {}), "rate_limited");
    assert.equal(classifyResponse(200, {}), "error");
    assert.equal(classifyResponse(500, {}), "error");
});

test("overallStatus separates fully and partly expired pools", () => {
    const r = (...statuses) => statuses.map((status) => ({ status }));
    assert.equal(overallStatus(r("ok", "ok")), "ok");
    assert.equal(overallStatus(r("expired", "expired")), "expired");
    assert.equal(overallStatus(r("ok", "expired")), "partial");
    assert.equal(overallStatus(r("error", "rate_limited")), "rate_limited");
    assert.equal(overallStatus(r("error")), "error");
    assert.equal(overallStatus([]), "expired");
});

test("runProbe sends each cookie and bearer and never follows redirects", async () => {
    const calls = [];
    await withCookieFile({
        instagram: ["csrftoken=csrf0; sessionid=s0", "csrftoken=csrf1; sessionid=s1"],
        instagram_bearer: ["token=IGT:abc"],
        reddit: ["x=1"],
    }, async (file) => {
        const results = await withFetch(async (url, options) => {
            calls.push({ url: String(url), options });
            if (options.headers.cookie?.includes("sessionid=s1")) {
                return new Response("", { status: 302, headers: { location: "https://www.instagram.com/" } });
            }
            if (options.headers.cookie) return new Response(page("12345"), { status: 200 });
            return json(200, { user: { pk: "1" }, status: "ok" });
        }, () => runProbe(file));

        assert.deepEqual(results.map((r) => `${r.label}:${r.status}`), [
            "instagram[0]:ok",
            "instagram[1]:expired",
            "instagram_bearer[0]:ok",
        ]);
        assert.equal(overallStatus(results), "partial");
    });

    assert.equal(calls.length, 3);
    assert.ok(calls.every((call) => call.options.redirect === "manual"));
    assert.equal(calls[0].url, "https://www.instagram.com/accounts/edit/");
    assert.match(calls[2].url, /^https:\/\/i\.instagram\.com\//);
    assert.equal(calls[2].options.headers.authorization, "Bearer IGT:abc");
});

test("runProbe reports a network failure as error, not expired", async () => {
    await withCookieFile({ instagram: ["sessionid=s0"] }, async (file) => {
        const results = await withFetch(async () => {
            throw new TypeError("fetch failed");
        }, () => runProbe(file));
        assert.equal(results[0].status, "error");
        assert.equal(overallStatus(results), "error");
    });
});

test("nextProbeState alerts at once on expiry but waits for two errors", () => {
    let step = nextProbeState({}, "expired");
    assert.equal(step.notify, "alert");

    step = nextProbeState({}, "error");
    assert.equal(step.notify, null);
    step = nextProbeState(step.state, "error");
    assert.equal(step.notify, "alert");
});

test("alert mail names the node and dead credentials but no cookie values", () => {
    const { state } = nextProbeState({}, "partial");
    const mail = buildMail("alert", state, {
        node: "api7",
        cookieFile: "D:/x/cookies.json",
        results: [
            { label: "instagram[0]", status: "ok", detail: "HTTP 200" },
            { label: "instagram[1]", status: "expired", detail: "HTTP 401 Please wait a few minutes" },
        ],
    });
    assert.match(mail.subject, /partly expired on api7/);
    assert.match(mail.text, /instagram\[1\]: expired/);
    assert.match(mail.text, /instagram:probe/);
    assert.doesNotMatch(mail.text, /sessionid/);
});

test("resolveCookieFile prefers the flag, then env, and resolves against api/", () => {
    assert.equal(resolveCookieFile(["--cookie-file", "C:/abs/c.json"], {}), "C:/abs/c.json");
    const fromEnv = resolveCookieFile([], { COOKIE_PATH: "src/cookies.json" });
    assert.ok(isAbsolute(fromEnv));
    assert.match(fromEnv.replace(/\\/g, "/"), /api\/src\/cookies\.json$/);
    assert.match(
        resolveCookieFile([], { INSTAGRAM_PROBE_COOKIE_FILE: "other.json", COOKIE_PATH: "src/cookies.json" }).replace(/\\/g, "/"),
        /api\/other\.json$/
    );
});
