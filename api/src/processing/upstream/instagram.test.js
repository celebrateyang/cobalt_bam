import assert from "node:assert/strict";
import test from "node:test";
import { env } from "../../config.js";
import { getUpstreamNodes, refreshUpstreamPool } from "./pool.js";
import { requestInstagramUpstream } from "./instagram.js";
import { getInstagramUpstreamPicker, isInstagramUpstreamMedia } from "./instagram-media.js";
import instagram from "../services/instagram.js";

const setup = (t) => {
    const keys = ["apiURL", "upstreamURLs", "upstreamGlobalURLs", "upstreamCnURLs", "instagramUpstreamURLs"];
    const previous = Object.fromEntries(keys.map((key) => [key, env[key]]));
    const originalFetch = globalThis.fetch;
    t.after(() => {
        Object.assign(env, previous);
        globalThis.fetch = originalFetch;
        refreshUpstreamPool();
    });
    env.upstreamURLs = env.upstreamGlobalURLs = env.upstreamCnURLs = env.instagramUpstreamURLs = [];
    refreshUpstreamPool();
    env.apiURL = "http://localhost:9000/";
    env.upstreamGlobalURLs = [3, 5, 7].map((n) => `https://api${n}.freesavevideo.online`);
    env.upstreamCnURLs = ["https://api2.freesavevideo.online"];
    refreshUpstreamPool();
    return env.upstreamGlobalURLs;
};
const payload = { url: "https://www.instagram.com/reel/example/" };

const album = { status: "picker", picker: [
    { type: "photo", url: "https://cdn.example/photo.jpg", thumb: "https://cdn.example/thumb.jpg" },
    { type: "video", url: "https://cdn.example/video.mp4" },
] };

test("a mixed album wins the upstream race and preserves item order", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => new URL(url).origin === nodes[1]
        ? Response.json(album) : Response.json({ status: "picker", picker: [] });
    const result = await requestInstagramUpstream({ payload });
    assert.equal(result.upstreamOrigin, nodes[1]);
    assert.deepEqual(getInstagramUpstreamPicker(result.body), album.picker);
});

test("extractor forwards an upstream album when local GraphQL has no media", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => nodes.includes(new URL(url).origin)
        ? Response.json(album) : Response.json({ status: "ok", data: null });
    const result = await instagram({ postId: "ExampleAlbum", quality: "720" });
    assert.deepEqual(result.picker, album.picker);
    assert.equal(result.error, undefined);
});

test("empty, malformed and unsafe albums are rejected intact", () => {
    for (const picker of [[], null, [{}], [{ type: "photo", url: "javascript:alert(1)" }],
        [{ type: "video", url: "https://user:secret@cdn.example/video.mp4" }],
        [album.picker[0], { type: "audio", url: "https://cdn.example/audio.mp3" }]]) {
        assert.equal(isInstagramUpstreamMedia({ status: "picker", picker }), false);
        assert.equal(getInstagramUpstreamPicker({ status: "picker", picker }), null);
    }
    assert.equal(isInstagramUpstreamMedia({ status: "redirect", url: "javascript:bad" }), false);
    assert.equal(isInstagramUpstreamMedia({ status: "redirect", url: "https://cdn.example/video.mp4" }), true);
});

test("a working session wins without waiting for slow nodes; cancellations preserve health", async (t) => {
    const nodes = setup(t);
    const called = [];
    const cancelled = [];
    globalThis.fetch = async (url, { signal }) => {
        const origin = new URL(url).origin;
        called.push(origin);
        if (origin === nodes[2]) {
            assert.deepEqual(called, nodes);
            return Response.json({ status: "redirect", url: "https://cdn.example/video.mp4" });
        }
        return new Promise((resolve, reject) => {
            signal.addEventListener("abort", () => {
                cancelled.push(origin);
                reject(signal.reason);
            }, { once: true });
        });
    };
    const result = await requestInstagramUpstream({ payload, timeoutMs: 1000 });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(result.upstreamOrigin, nodes[2]);
    assert.deepEqual(cancelled, nodes.slice(0, 2));
    for (const node of getUpstreamNodes()) {
        assert.equal(node.inFlight, 0);
        assert.equal(node.consecutiveFailures, 0);
    }
});

test("another node can win after a business error and a malformed redirect", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => {
        const origin = new URL(url).origin;
        if (origin === nodes[0]) return Response.json({ status: "redirect" });
        if (origin === nodes[2]) return Response.json({ status: "error", error: { code: "error.api.fetch.empty" } }, { status: 400 });
        return Response.json({ status: "redirect", url: "https://cdn.example/other.mp4" });
    };
    const result = await requestInstagramUpstream({ payload });
    assert.equal(result.upstreamOrigin, nodes[1]);
});

test("parallel fallback finishes when all nodes time out", async (t) => {
    const nodes = setup(t);
    const called = [];
    globalThis.fetch = async (url, { signal }) => {
        called.push(new URL(url).origin);
        return new Promise((resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        });
    };
    assert.equal(await requestInstagramUpstream({ payload, timeoutMs: 10 }), null);
    assert.deepEqual(called, nodes);
    assert.ok(getUpstreamNodes().every((node) => node.inFlight === 0));
});

test("a post that times out on every node reports a timeout and leaves circuits closed", async (t) => {
    setup(t);
    const previous = env.upstreamCircuitFailures;
    t.after(() => { env.upstreamCircuitFailures = previous; });
    env.upstreamCircuitFailures = 1;
    globalThis.fetch = async (url, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
    const outcome = {};
    assert.equal(await requestInstagramUpstream({ payload, timeoutMs: 10, outcome }), null);
    assert.equal(outcome.timedOut, true);
    for (const node of getUpstreamNodes()) {
        assert.equal(node.consecutiveFailures, 0);
        assert.equal(node.circuitOpenUntil, 0);
    }
});

test("a business error on some nodes is not reported as a timeout", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url, { signal }) => new URL(url).origin === nodes[0]
        ? Response.json({ status: "error", error: { code: "error.api.fetch.empty" } }, { status: 400 })
        : new Promise((resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        });
    const outcome = {};
    assert.equal(await requestInstagramUpstream({ payload, timeoutMs: 10, outcome }), null);
    assert.equal(outcome.timedOut, false);
});

test("circuit-open nodes are skipped and an empty eligible pool returns null", async (t) => {
    const nodes = setup(t);
    getUpstreamNodes().find((node) => node.origin === nodes[0]).circuitOpenUntil = Date.now() + 60000;
    const called = [];
    globalThis.fetch = async (url) => {
        called.push(new URL(url).origin);
        return Response.json({ status: "error", error: { code: "error.api.fetch.empty" } }, { status: 400 });
    };
    assert.equal(await requestInstagramUpstream({ payload }), null);
    assert.deepEqual(called, nodes.slice(1));
    for (const node of getUpstreamNodes()) node.circuitOpenUntil = Date.now() + 60000;
    called.length = 0;
    assert.equal(await requestInstagramUpstream({ payload }), null);
    assert.deepEqual(called, []);
});

test("a single photo served via the upstream tunnel is forwarded, pinned to the answering node", async (t) => {
    const nodes = setup(t);
    globalThis.fetch = async (url) => new URL(url).origin === nodes[1]
        ? Response.json({ status: "tunnel", type: "proxy", filename: "instagram_Example.jpg",
            url: "https://api2.freesavevideo.online/tunnel?id=abc&exp=1&sig=s&sec=k&iv=i" })
        : Response.json({ status: "error" });
    const result = await instagram({ postId: "ExamplePhoto", quality: "720" });
    assert.equal(result.isPhoto, true);
    assert.equal(result.filename, "instagram_Example.jpg");
    assert.equal(result.urls, `${nodes[1]}/tunnel?id=abc&exp=1&sig=s&sec=k&iv=i`);
});

test("upstream tunnels that are not single images are still rejected", () => {
    const url = "https://api5.freesavevideo.online/tunnel?id=abc";
    assert.equal(isInstagramUpstreamMedia({ status: "tunnel", url, filename: "a.jpg" }), true);
    assert.equal(isInstagramUpstreamMedia({ status: "tunnel", url, filename: "a.mp4" }), false);
    assert.equal(isInstagramUpstreamMedia({ status: "tunnel", url: "https://cdn.example/a.jpg", filename: "a.jpg" }), false);
});

test("INSTAGRAM_UPSTREAM_URLS pins extraction to the listed node only", async (t) => {
    const nodes = setup(t);
    const previousRole = process.env.IS_UPSTREAM_SERVER;
    t.after(() => { process.env.IS_UPSTREAM_SERVER = previousRole ?? ""; });
    process.env.IS_UPSTREAM_SERVER = "false";
    env.instagramUpstreamURLs = ["https://api7.freesavevideo.online/"];
    const called = [];
    globalThis.fetch = async (url) => {
        called.push(new URL(url).origin);
        return Response.json({ status: "redirect", url: "https://cdn.example/video.mp4" });
    };
    const result = await requestInstagramUpstream({ payload });
    assert.equal(result.upstreamOrigin, nodes[2]);
    assert.deepEqual(called, [nodes[2]]);
});

test("a pinned node outside the pool, or the server itself, leaves nothing to call", async (t) => {
    setup(t);
    const called = [];
    globalThis.fetch = async (url) => {
        called.push(new URL(url).origin);
        return Response.json({ status: "redirect", url: "https://cdn.example/video.mp4" });
    };
    env.instagramUpstreamURLs = ["https://api9.freesavevideo.online"];
    assert.equal(await requestInstagramUpstream({ payload }), null);

    // On api7 itself (API_URL is api2, the same machine) the pin must not
    // chain to api3/api5 or loop back to itself through api7.
    const previousRole = process.env.IS_UPSTREAM_SERVER;
    t.after(() => { process.env.IS_UPSTREAM_SERVER = previousRole ?? ""; });
    process.env.IS_UPSTREAM_SERVER = "true";
    env.instagramUpstreamURLs = ["https://api7.freesavevideo.online"];
    env.apiURL = "https://api2.freesavevideo.online/";
    assert.equal(await requestInstagramUpstream({ payload }), null);
    assert.deepEqual(called, []);
});

test("with a pinned upstream, stories are forwarded there instead of using a local login", async (t) => {
    const nodes = setup(t);
    env.instagramUpstreamURLs = [nodes[2]];
    const previousRole = process.env.IS_UPSTREAM_SERVER;
    t.after(() => { process.env.IS_UPSTREAM_SERVER = previousRole ?? ""; });
    process.env.IS_UPSTREAM_SERVER = "false";
    const bodies = [];
    globalThis.fetch = async (url, options) => {
        assert.equal(new URL(url).origin, nodes[2]);
        bodies.push(JSON.parse(options.body));
        return Response.json({ status: "redirect", url: "https://cdn.example/story.mp4", filename: "story.mp4" });
    };
    const result = await instagram({ username: "someone", storyId: "123" });
    assert.equal(result.urls, "https://cdn.example/story.mp4");
    assert.equal(bodies[0].url, "https://www.instagram.com/stories/someone/123/");
});
