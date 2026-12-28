import assert from "node:assert/strict";
import test from "node:test";
import { env } from "../../config.js";
import { getUpstreamNodes, refreshUpstreamPool } from "./pool.js";
import { hasVerifiedYoutubeClip, requestYoutubeUpstream } from "./youtube.js";

const setup = (t, count = 3) => {
    const keys = ["apiURL", "upstreamURLs", "upstreamGlobalURLs", "upstreamCnURLs", "upstreamMaxAttempts"];
    const previous = Object.fromEntries(keys.map((key) => [key, env[key]]));
    const originalFetch = globalThis.fetch;
    t.after(() => {
        Object.assign(env, previous);
        globalThis.fetch = originalFetch;
        refreshUpstreamPool();
    });
    env.upstreamURLs = env.upstreamGlobalURLs = env.upstreamCnURLs = [];
    refreshUpstreamPool();
    env.apiURL = "http://localhost:9000/";
    env.upstreamMaxAttempts = 2;
    env.upstreamGlobalURLs = Array.from({ length: count }, (_, i) => `https://api${i * 2 + 3}.example.com`);
    env.upstreamCnURLs = ["https://api2.example.com"];
    refreshUpstreamPool();
    return env.upstreamGlobalURLs;
};
const payload = { url: new URL("https://www.youtube.com/watch?v=abcdefghijk"), videoQuality: "1080" };
const download = { status: "tunnel", url: "https://cdn.example/video.mp4" };
const clipRequest = { start: 100, end: 130 };
const clipResponse = { status: "local-processing", type: "merge", service: "youtube",
    tunnel: [], source: { kind: 'direct', urls: ['https://v.googlevideo.com/a', 'https://a.googlevideo.com/b'] },
    output: { filename: "clip.webm", type: "video/webm" },
    duration: 30, youtubeClip: { version: 2, start: 100, end: 130, sourceDuration: 1000, height: 720 } };
const pendingFetch = (signal, onAbort = () => {}) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => {
        onAbort();
        reject(signal.reason);
    }, { once: true });
});

test("clip acknowledgment must match validated boundaries, source duration and local limit", () => {
    assert.equal(hasVerifiedYoutubeClip(clipResponse, clipRequest, 30), true);
    for (const body of [download,
        { ...clipResponse, duration: 31 },
        { ...clipResponse, status: "redirect" },
        { ...clipResponse, youtubeClip: { ...clipResponse.youtubeClip, version: 0 } },
        { ...clipResponse, youtubeClip: { ...clipResponse.youtubeClip, version: 1 } },
        { ...clipResponse, tunnel: ['https://node.example/tunnel'] },
        { ...clipResponse, fallback: { type: 'tunnel', url: 'https://node.example/tunnel' } },
        { ...clipResponse, source: { kind: 'direct', urls: ['https://evil.test/a', 'https://a.googlevideo.com/b'] } },
        { ...clipResponse, youtubeClip: { ...clipResponse.youtubeClip, start: 101 } },
        { ...clipResponse, youtubeClip: { ...clipResponse.youtubeClip, sourceDuration: 129 } },
        { ...clipResponse, youtubeClip: { ...clipResponse.youtubeClip, sourceDuration: undefined } },
    ]) assert.equal(hasVerifiedYoutubeClip(body, clipRequest, 30), false);
    assert.equal(hasVerifiedYoutubeClip(clipResponse, clipRequest, 29), false);
});

test("legacy full download cannot win a clip race", async t => {
    const nodes = setup(t, 2);
    globalThis.fetch = async url => {
        if (new URL(url).origin === nodes[0]) return Response.json(download);
        await new Promise(resolve => setImmediate(resolve));
        return Response.json(clipResponse);
    };
    const result = await requestYoutubeUpstream({ payload: { ...payload, youtubeClip: clipRequest }, returnFailureResponse: true });
    assert.deepEqual(result.body, clipResponse);
});

test("clip race fails closed when all nodes return legacy downloads", async t => {
    setup(t, 2);
    globalThis.fetch = async () => Response.json(download);
    const result = await requestYoutubeUpstream({ payload: { ...payload, youtubeClip: clipRequest }, returnFailureResponse: true });
    assert.equal(result.body.status, "error");
    assert.equal(result.body.error.code, "error.api.upstream.incomplete");
});

test("full-360 race ignores legacy nodes and returns only a verified direct MP4", async t => {
    const nodes = setup(t, 2);
    const url = 'https://rr1.googlevideo.com/videoplayback?id=sample';
    const direct = { status: 'redirect', service: 'youtube', url, directUrl: url, filename: 'video.mp4',
        duration: env.durationLimit + 100, youtubeFull360: { version: 1, height: 360, sourceDuration: env.durationLimit + 100 } };
    globalThis.fetch = async (source, options) => {
        assert.equal(JSON.parse(options.body).youtubeFull360, true);
        if (new URL(source).origin === nodes[0]) return Response.json(download);
        await new Promise(resolve => setImmediate(resolve));
        return Response.json(direct);
    };
    const result = await requestYoutubeUpstream({ payload: { ...payload, youtubeFull360: true }, returnFailureResponse: true });
    assert.deepEqual(result.body, direct);
});

test("full-360 reports unsupported when only old nodes reject the long video", async t => {
    setup(t, 2);
    globalThis.fetch = async () => Response.json({ status: 'error', error: { code: 'error.api.content.too_long' } }, { status: 400 });
    const result = await requestYoutubeUpstream({ payload: { ...payload, youtubeFull360: true }, returnFailureResponse: true });
    assert.equal(result.body.error.code, 'error.api.youtube.full360.unsupported');
});

test("main matcher permits only acknowledged full-360 responses above the duration limit", async t => {
    setup(t, 1);
    const previousRole = process.env.IS_UPSTREAM_SERVER;
    process.env.IS_UPSTREAM_SERVER = 'false';
    t.after(() => { if (previousRole === undefined) delete process.env.IS_UPSTREAM_SERVER; else process.env.IS_UPSTREAM_SERVER = previousRole; });
    const { default: match } = await import('../match.js');
    const url = 'https://rr1.googlevideo.com/videoplayback?id=sample';
    const body = { status: 'redirect', service: 'youtube', url, directUrl: url, filename: 'video.mp4',
        duration: env.durationLimit + 100, youtubeFull360: { version: 1, height: 360, sourceDuration: env.durationLimit + 100 } };
    globalThis.fetch = async (_, options) => {
        assert.equal(JSON.parse(options.body).youtubeFull360, true);
        return Response.json(body);
    };
    const result = await match({ host: 'youtube', patternMatch: { id: 'abcdefghijk' },
        params: { ...payload, youtubeFull360: true }, authType: 'key' });
    assert.equal(result.body.status, 'redirect');
    assert.equal(result.body.youtubeFull360.version, 1);
    assert.equal(result.body.url, url);
});

test("main YouTube matcher forwards and validates clip acknowledgment before exposing tracks", async t => {
    const nodes = setup(t, 2);
    const previousRole = process.env.IS_UPSTREAM_SERVER;
    process.env.IS_UPSTREAM_SERVER = "false";
    t.after(() => {
        if (previousRole === undefined) delete process.env.IS_UPSTREAM_SERVER;
        else process.env.IS_UPSTREAM_SERVER = previousRole;
    });
    const { default: match } = await import('../match.js');
    const body = clipResponse;
    globalThis.fetch = async (url, options) => {
        assert.deepEqual(JSON.parse(options.body).youtubeClip, clipRequest);
        if (new URL(url).origin === nodes[0]) return Response.json(download);
        return Response.json(body);
    };
    const result = await match({ host: 'youtube', patternMatch: { id: 'abcdefghijk' },
        params: { ...payload, youtubeClip: clipRequest }, authType: 'key' });
    assert.equal(result.body.status, 'local-processing');
    assert.equal(result.body.duration, 30);
    assert.deepEqual(result.body.tunnel, []);
    assert.deepEqual(result.body.source.urls, body.source.urls);
});

test("a busy node is reported over other failures, but never over a usable clip", async t => {
    setup(t, 3);
    const errors = ["error.api.fetch.fail", "error.api.youtube.clip.busy", "error.api.fetch.fail"];
    let count = 0;
    globalThis.fetch = async () => Response.json({ status: "error", error: { code: errors[count++ % 3] } }, { status: 400 });
    const request = { payload: { ...payload, youtubeClip: clipRequest }, returnFailureResponse: true };
    assert.equal((await requestYoutubeUpstream(request)).body.error.code, "error.api.youtube.clip.busy");
    count = 0;
    globalThis.fetch = async () => count++ === 0
        ? Response.json({ status: "error", error: { code: "error.api.youtube.clip.busy" } }, { status: 400 })
        : Response.json(clipResponse);
    assert.deepEqual((await requestYoutubeUpstream(request)).body, clipResponse);
});

test("an offline or hanging node neither delays the length answer nor a waiting clip", async t => {
    const nodes = setup(t, 3);
    const hang = signal => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
    for (const code of ["error.api.youtube.long_video", "error.api.content.too_long"]) {
        globalThis.fetch = async (url, { signal }) => {
            if (new URL(url).origin === nodes[0]) return hang(signal);
            return Response.json({ status: "error", error: { code, context: { sourceDuration: 8553, limit: 180 } } }, { status: 400 });
        };
        const result = await requestYoutubeUpstream({ payload: { ...payload, youtubeOfferSplit: true }, returnFailureResponse: true });
        assert.equal(result.body.error.code, code);
        assert.equal(result.body.error.context.sourceDuration, 8553);
    }
    // One node offline, the others full: the browser must wait, not fail.
    globalThis.fetch = async url => {
        if (new URL(url).origin === nodes[0]) return new Response("offline", { status: 530 });
        return Response.json({ status: "error", error: { code: "error.api.youtube.clip.busy" } }, { status: 400 });
    };
    const busy = await requestYoutubeUpstream({ payload: { ...payload, youtubeClip: clipRequest }, returnFailureResponse: true });
    assert.equal(busy.body.error.code, "error.api.youtube.clip.busy");
    // Two nodes offline: the remaining one still serves the clip.
    refreshUpstreamPool();
    globalThis.fetch = async url => new URL(url).origin === nodes[2]
        ? Response.json(clipResponse) : new Response("offline", { status: 530 });
    assert.deepEqual((await requestYoutubeUpstream({ payload: { ...payload, youtubeClip: clipRequest },
        returnFailureResponse: true })).body, clipResponse);
});

test("three nodes start together; first complete download wins and cancels healthy losers", async (t) => {
    const nodes = setup(t);
    const called = [];
    const cancelled = [];
    const traces = [];
    globalThis.fetch = async (url, { signal, headers, body }) => {
        const origin = new URL(url).origin;
        called.push(origin);
        traces.push(headers["X-FSV-Trace-ID"]);
        assert.equal(JSON.parse(body).videoQuality, "1080");
        if (origin === nodes[2]) {
            assert.deepEqual(called, nodes);
            return Response.json(download);
        }
        return pendingFetch(signal, () => cancelled.push(origin));
    };
    const result = await requestYoutubeUpstream({ payload, timeoutMs: 1000 });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(result.upstreamOrigin, nodes[2]);
    assert.deepEqual(cancelled, nodes.slice(0, 2));
    assert.equal(new Set(traces).size, 1);
    assert.ok(getUpstreamNodes().every((node) => node.inFlight === 0 && node.consecutiveFailures === 0));
});

test("fast business errors and malformed successes cannot beat a later download", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => {
        const origin = new URL(url).origin;
        if (origin === nodes[0]) return Response.json({ status: "error", error: { code: "error.api.youtube.timeout" } });
        if (origin === nodes[1]) return Response.json({ status: "tunnel" });
        await new Promise((resolve) => setImmediate(resolve));
        return Response.json(download);
    };
    assert.equal((await requestYoutubeUpstream({ payload })).upstreamOrigin, nodes[2]);
});

test("a duration error cannot beat a later usable download", async (t) => {
    const nodes = setup(t, 2);
    globalThis.fetch = async (url) => {
        if (new URL(url).origin === nodes[0]) {
            return Response.json({ status: "error", error: { code: "error.api.content.too_long", context: { limit: 180 } } });
        }
        await new Promise((resolve) => setImmediate(resolve));
        return Response.json(download);
    };
    assert.deepEqual((await requestYoutubeUpstream({ payload })).body, download);
});

test("a node timing out does not cancel a peer still reading a valid response body", async (t) => {
    const nodes = setup(t, 2);
    globalThis.fetch = async (url, { signal }) => {
        if (new URL(url).origin === nodes[0]) return pendingFetch(signal);
        return {
            ok: true, status: 200, headers: new Headers(),
            json: async () => {
                await new Promise((resolve) => setTimeout(resolve, 30));
                assert.equal(signal.aborted, false);
                return download;
            },
        };
    };
    const result = await requestYoutubeUpstream({ payload, timeoutMs: 10, bodyTimeoutMs: 1000 });
    assert.equal(result.upstreamOrigin, nodes[1]);
});

test("all failures preserve a business error instead of a transport error", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => {
        const origin = new URL(url).origin;
        if (origin === nodes[0]) throw new TypeError("network failed");
        if (origin === nodes[1]) return Response.json({ status: "error", error: { code: "error.api.youtube.login" } }, { status: 400 });
        return Response.json({ status: "error", error: { code: "error.api.youtube.timeout" } });
    };
    const result = await requestYoutubeUpstream({ payload, returnFailureResponse: true });
    assert.equal(result.status, 400);
    assert.equal(result.body.error.code, "error.api.youtube.login");
});

test("all failures prefer a confirmed duration limit over another extraction error", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => {
        const origin = new URL(url).origin;
        if (origin === nodes[0]) return Response.json({ status: "error", error: { code: "error.api.fetch.fail" } });
        if (origin === nodes[1]) return Response.json({ status: "error", error: { code: "error.api.content.too_long", context: { limit: 180 } } });
        throw new TypeError("network failed");
    };
    const result = await requestYoutubeUpstream({ payload, returnFailureResponse: true });
    assert.deepEqual(result.body.error, { code: "error.api.content.too_long", context: { limit: 180 } });
});

test("all timeouts finish and release in-flight counters", async (t) => {
    const nodes = setup(t);
    const called = [];
    globalThis.fetch = async (url, { signal }) => {
        called.push(new URL(url).origin);
        return pendingFetch(signal);
    };
    const result = await requestYoutubeUpstream({ payload, timeoutMs: 10 });
    assert.deepEqual(called, nodes);
    assert.equal(result.body.error.code, "error.api.upstream.timeout");
    assert.ok(getUpstreamNodes().every((node) => node.inFlight === 0));
});

test("at most three global nodes are used even if configured attempts is two", async (t) => {
    const nodes = setup(t, 4);
    const called = [];
    globalThis.fetch = async (url) => {
        called.push(new URL(url).origin);
        return Response.json(download);
    };
    await requestYoutubeUpstream({ payload });
    assert.deepEqual(called, nodes.slice(0, 3));
    called.length = 0;
    await requestYoutubeUpstream({ payload });
    assert.deepEqual(called, [nodes[3], nodes[0], nodes[1]]);
});

test("circuit-open and self nodes are skipped; no available nodes preserves circuit error", async (t) => {
    const nodes = setup(t);
    getUpstreamNodes()[0].circuitOpenUntil = Date.now() + 60000;
    env.apiURL = nodes[1];
    const called = [];
    globalThis.fetch = async (url) => {
        called.push(new URL(url).origin);
        return Response.json(download);
    };
    assert.equal((await requestYoutubeUpstream({ payload })).upstreamOrigin, nodes[2]);
    assert.deepEqual(called, [nodes[2]]);
    getUpstreamNodes()[2].circuitOpenUntil = Date.now() + 60000;
    called.length = 0;
    const result = await requestYoutubeUpstream({ payload, returnFailureResponse: true });
    assert.equal(result.body.error.code, "error.api.upstream.circuit_open");
    assert.deepEqual(called, []);
});

test("redirect and local processing downloads are supported", async (t) => {
    setup(t, 1);
    for (const body of [
        { status: "redirect", url: "https://cdn.example/audio.mp3" },
        { status: "local-processing", tunnel: ["https://cdn.example/video", "https://cdn.example/audio"] },
    ]) {
        globalThis.fetch = async () => Response.json(body);
        assert.deepEqual((await requestYoutubeUpstream({ payload })).body, body);
    }
});

test("an empty global pool returns unavailable without calling domestic nodes", async (t) => {
    setup(t, 0);
    globalThis.fetch = async () => assert.fail("domestic node must not be called");
    const result = await requestYoutubeUpstream({ payload, returnFailureResponse: true });
    assert.equal(result.body.error.code, "error.api.upstream.unavailable");
});

test("YouTube API entry races three nodes while retaining duration checks", async (t) => {
    const nodes = setup(t);
    const previousRole = process.env.IS_UPSTREAM_SERVER;
    process.env.IS_UPSTREAM_SERVER = "false";
    t.after(() => {
        if (previousRole === undefined) delete process.env.IS_UPSTREAM_SERVER;
        else process.env.IS_UPSTREAM_SERVER = previousRole;
    });
    const { default: match } = await import("../match.js");
    let duration = 15;
    const called = [];
    globalThis.fetch = async (url, { signal }) => {
        const origin = new URL(url).origin;
        called.push(origin);
        if (origin !== nodes[2]) return pendingFetch(signal);
        assert.equal(called.length, 3);
        return Response.json({ status: "redirect", url: download.url, duration });
    };
    const request = { host: "youtube", patternMatch: { id: "abcdefghijk" }, params: payload };
    assert.equal((await match(request)).body.url, download.url);
    await new Promise((resolve) => setImmediate(resolve));
    called.length = 0;
    duration = env.durationLimit + 1;
    assert.equal((await match(request)).body.error.code, "error.api.content.too_long");
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(getUpstreamNodes().every((node) => node.inFlight === 0));
});

test("a members-only answer beats a generic failure, but never a usable download", async t => {
    setup(t, 3);
    const fail = code => Response.json({ status: "error", error: { code } }, { status: 400 });
    let count = 0;
    globalThis.fetch = async () => fail(["error.api.fetch.fail", "error.api.fetch.fail", "error.api.content.video.members"][count++ % 3]);
    const request = { payload, returnFailureResponse: true };
    assert.equal((await requestYoutubeUpstream(request)).body.error.code, "error.api.content.video.members");
    count = 0;
    const usable = { status: "tunnel", url: "https://node.example/tunnel?id=1" };
    globalThis.fetch = async () => count++ === 0 ? fail("error.api.content.video.members") : Response.json(usable);
    assert.equal((await requestYoutubeUpstream(request)).body.status, "tunnel");
});
