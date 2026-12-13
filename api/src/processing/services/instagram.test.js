import assert from "node:assert/strict";
import test from "node:test";
import { env } from "../../config.js";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { refreshUpstreamPool } from "../upstream/pool.js";
import { loadFromFile } from "../cookie/manager.js";

const setup = async (t, upstream = false) => {
    const keys = ["apiURL", "upstreamURLs", "upstreamGlobalURLs", "upstreamCnURLs", "instagramUpstreamURLs"];
    const previous = Object.fromEntries(keys.map((key) => [key, env[key]]));
    const role = process.env.IS_UPSTREAM_SERVER;
    const originalFetch = globalThis.fetch;
    t.after(() => {
        Object.assign(env, previous);
        if (role === undefined) delete process.env.IS_UPSTREAM_SERVER;
        else process.env.IS_UPSTREAM_SERVER = role;
        globalThis.fetch = originalFetch;
        refreshUpstreamPool();
    });
    env.apiURL = "http://localhost:9000/";
    env.upstreamURLs = env.upstreamGlobalURLs = env.upstreamCnURLs = env.instagramUpstreamURLs = [];
    refreshUpstreamPool();
    env.upstreamGlobalURLs = ["https://api7.example.com"];
    refreshUpstreamPool();
    process.env.IS_UPSTREAM_SERVER = String(upstream);
    return (await import(`./instagram.js?test=${upstream}-${Date.now()}`)).default;
};

test("main API delegates after anonymous GraphQL failure before slow local fallbacks", async (t) => {
    const instagram = await setup(t);
    const called = [];
    globalThis.fetch = async (url) => {
        called.push(String(url));
        if (new URL(url).hostname === "api7.example.com") {
            return Response.json({ status: "redirect", url: "https://cdn.example/video.mp4" });
        }
        assert.equal(new URL(url).pathname, "/graphql/query");
        return Response.json({ data: null });
    };
    const result = await instagram({ postId: "example" });
    assert.equal(result.urls, "https://cdn.example/video.mp4");
    assert.equal(called.length, 2);
});

test("public Instagram posts retain the local fast path", async (t) => {
    const instagram = await setup(t);
    let calls = 0;
    globalThis.fetch = async (url) => {
        calls++;
        assert.equal(new URL(url).hostname, "www.instagram.com");
        return Response.json({ data: { xdt_api__v1__media__shortcode__web_info: { items: [{
            video_versions: [{ width: 720, height: 1280, url: "https://cdn.example/public.mp4" }],
        }] } } });
    };
    assert.equal((await instagram({ postId: "example" })).urls, "https://cdn.example/public.mp4");
    assert.equal(calls, 1);
});

test("upstream servers retain local mobile extraction before consulting other nodes", async (t) => {
    const instagram = await setup(t, true);
    const called = [];
    globalThis.fetch = async (url) => {
        const parsed = new URL(url);
        called.push(parsed.pathname);
        assert.notEqual(parsed.hostname, "api7.example.com");
        if (parsed.pathname === "/graphql/query") return Response.json({ data: null });
        if (parsed.pathname === "/api/v1/oembed/") return Response.json({ media_id: "123" });
        assert.equal(parsed.pathname, "/api/v1/media/123/info/");
        return Response.json({ items: [{ video_versions: [
            { width: 720, height: 1280, url: "https://cdn.example/mobile.mp4" },
        ] }] });
    };
    assert.equal((await instagram({ postId: "example" })).urls, "https://cdn.example/mobile.mp4");
    assert.deepEqual(called, ["/graphql/query", "/api/v1/oembed/", "/api/v1/media/123/info/"]);
});

test("all upstream failures retain local fallback without querying the pool twice", async (t) => {
    const instagram = await setup(t);
    let upstreamCalls = 0;
    let localFallbackCalls = 0;
    globalThis.fetch = async (url) => {
        const parsed = new URL(url);
        if (parsed.hostname === "api7.example.com") {
            upstreamCalls++;
            return Response.json({ status: "error", error: { code: "error.api.fetch.empty" } }, { status: 400 });
        }
        if (parsed.pathname === "/graphql/query") return Response.json({ data: null });
        localFallbackCalls++;
        return new Response("");
    };
    assert.ok((await instagram({ postId: "example" })).error);
    assert.equal(upstreamCalls, 1);
    assert.ok(localFallbackCalls > 0);
});

test("a redirecting session cookie is detected without following it and then skipped", async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "ig-cookie-"));
    const cookiePath = join(dir, "cookies.json");
    await writeFile(cookiePath, JSON.stringify({
        instagram: ["sessionid=expired-session-value-0000000000; csrftoken=abcdefghijklmnopqrstuvwxyz012345"],
    }));
    await loadFromFile(cookiePath);
    t.after(async () => {
        await writeFile(cookiePath, "{}");
        await loadFromFile(cookiePath);
    });

    await setup(t, true);
    env.upstreamURLs = env.upstreamGlobalURLs = env.upstreamCnURLs = [];
    refreshUpstreamPool();
    const module = await import(`./instagram.js?test=bench-${Date.now()}`);
    module.resetBenchedCookies();

    const cookieDocuments = [];
    globalThis.fetch = async (url, options = {}) => {
        const parsed = new URL(url);
        const withCookie = /sessionid=/.test(String(options.headers?.cookie || ""));
        if (withCookie && !parsed.pathname.startsWith("/graphql") && !parsed.pathname.startsWith("/api/")) {
            cookieDocuments.push({ path: parsed.pathname, redirect: options.redirect });
            return new Response(null, { status: 302, headers: { location: "https://www.instagram.com/accounts/login/" } });
        }
        if (parsed.pathname === "/graphql/query") return Response.json({ data: null }, { status: 401 });
        if (parsed.pathname.startsWith("/api/")) return Response.json({}, { status: 401 });
        return new Response("<html></html>");
    };

    const result = await module.default({ postId: "example" });
    assert.ok(result.error);
    // Only the first cookie document request is made, and it is not followed.
    assert.deepEqual(cookieDocuments, [{ path: "/p/example/", redirect: "manual" }]);
});

test("main API reports a retryable timeout when every upstream times out", async (t) => {
    const instagram = await setup(t);
    const previousTimeout = env.upstreamTimeoutMs;
    t.after(() => { env.upstreamTimeoutMs = previousTimeout; });
    env.upstreamTimeoutMs = 20;
    globalThis.fetch = async (url, { signal } = {}) => {
        const parsed = new URL(url);
        if (parsed.hostname === "api7.example.com") {
            return new Promise((resolve, reject) => {
                signal.addEventListener("abort", () => reject(signal.reason), { once: true });
            });
        }
        if (parsed.pathname === "/graphql/query") return Response.json({ data: null });
        return new Response("");
    };
    assert.deepEqual(await instagram({ postId: "example" }), { error: "upstream.timeout" });
});

test("a signed-in cookie reads non-embeddable posts from the web media info API", async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "ig-cookie-"));
    const cookiePath = join(dir, "cookies.json");
    await writeFile(cookiePath, JSON.stringify({
        instagram: ["sessionid=valid-session-value-00000000000000; csrftoken=abcdefghijklmnopqrstuvwxyz012345"],
    }));
    await loadFromFile(cookiePath);
    t.after(async () => {
        await writeFile(cookiePath, "{}");
        await loadFromFile(cookiePath);
    });

    await setup(t, true);
    env.upstreamURLs = env.upstreamGlobalURLs = env.upstreamCnURLs = [];
    refreshUpstreamPool();
    const module = await import(`./instagram.js?test=webinfo-${Date.now()}`);
    module.resetBenchedCookies();

    const video = { width: 720, height: 1280, url: "https://cdn.example/reel.mp4" };
    const webInfoCalls = [];
    globalThis.fetch = async (url, options = {}) => {
        const parsed = new URL(url);
        const withCookie = /sessionid=/.test(String(options.headers?.cookie || ""));
        if (parsed.pathname === "/api/v1/oembed/") return Response.json({ media_id: "123_456" });
        if (parsed.hostname === "www.instagram.com" && parsed.pathname === "/api/v1/media/123_456/info/") {
            webInfoCalls.push({ withCookie, csrf: options.headers?.["x-csrftoken"] });
            return withCookie
                ? Response.json({ items: [{ video_versions: [video], video_duration: 12 }], status: "ok" })
                : Response.json({ message: "login_required" }, { status: 401 });
        }
        if (parsed.hostname === "i.instagram.com") {
            // The mobile API rejects a web cookie (and anonymous calls).
            return Response.json({ message: "We're sorry, but something went wrong.", status: "fail" });
        }
        if (parsed.pathname.startsWith("/graphql")) return Response.json({ data: null }, { status: 401 });
        return new Response("<html></html>");
    };

    const result = await module.default({ postId: "example" });
    assert.equal(result.urls, video.url);
    assert.equal(result.filename, "instagram_example.mp4");
    assert.deepEqual(webInfoCalls, [{ withCookie: true, csrf: "abcdefghijklmnopqrstuvwxyz012345" }]);
});
