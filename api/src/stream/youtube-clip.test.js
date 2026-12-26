import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";

import youtubeClipStream, { buildAudioClipArgs, buildClipArgs, chunkRanges, createChunkedSource, createClipUrls, parseByteRange, parseFirstPacketSeconds } from "./youtube-clip.js";
import { acquireClipSlot, hasFreeClipSlot } from "./youtube-clip-slots.js";
import { hasVerifiedYoutubeClip } from "../processing/upstream/youtube.js";
import { isBrowserQueuedDownload } from "../core/browser-queue.js";

test("parses open-ended and bounded ranges", () => {
    assert.deepEqual(parseByteRange(undefined, 100), { start: 0, end: 99 });
    assert.deepEqual(parseByteRange("bytes=10-", 100), { start: 10, end: 99 });
    assert.deepEqual(parseByteRange("bytes=10-500", 100), { start: 10, end: 99 });
    assert.equal(parseByteRange("bytes=100-", 100), null);
    assert.equal(parseByteRange("bytes=-10", 100), null);
});

test("splits a range into bounded chunks", () => {
    assert.deepEqual(chunkRanges(5, 29, 10), [[5, 14], [15, 24], [25, 29]]);
    assert.deepEqual(chunkRanges(0, 29, 10, 4), [[0, 3], [4, 13], [14, 23], [24, 29]]);
});

test("reads the first packet time from framecrc output", () => {
    const out = "#tb 0: 1/1000\n#media_type 0: video\n0,    3597000,    3597000,       16,     8309, 0xf9291be2\n";
    assert.equal(parseFirstPacketSeconds(out), 3597);
    assert.equal(parseFirstPacketSeconds("#tb 0: 1/1000\n"), null);
    // H.264 with B-frames: dts is one frame before pts, and -ss seeks by pts.
    const h264 = "#tb 0: 1/15360\n0,   55295488,   55296000,      512,    34745, 0x667e02db\n";
    assert.equal(parseFirstPacketSeconds(h264), 3600);
});

test("cuts a progressive MP4 from one input into fragmented MP4", () => {
    const args = buildClipArgs({ videoInput: "p", cutStart: 3600, end: 3660 });
    assert.deepEqual(args.slice(0, 7), ["-nostdin", "-ss", "3600.000", "-i", "p", "-t", "60.000"]);
    assert.equal(args.filter(arg => arg === "-i").length, 1);
    assert.deepEqual(args.slice(args.indexOf("-map"), args.indexOf("-map") + 4), ["-map", "0:v:0", "-map", "0:a:0"]);
    assert.equal(args[args.indexOf("-c:v") + 1], "copy");
    assert.equal(args[args.indexOf("-f") + 1], "mp4");
});

test("cuts both tracks from the keyframe with stream copy", () => {
    const args = buildClipArgs({ videoInput: "v", audioInput: "a", cutStart: 3597, end: 4200 });
    assert.deepEqual(args.slice(0, 11), ["-nostdin", "-ss", "3597.000", "-i", "v", "-ss", "3597.000", "-i", "a", "-t", "603.000"]);
    assert.equal(args[args.indexOf("-c:v") + 1], "copy");
    assert.ok(!args.includes("libvpx-vp9"));
});

test("cuts a single progressive MP4 into fragmented MP4", () => {
    const args = buildClipArgs({ videoInput: "v", cutStart: 10, end: 70 });
    assert.deepEqual(args.slice(0, 7), ["-nostdin", "-ss", "10.000", "-i", "v", "-t", "60.000"]);
    assert.equal(args.filter(arg => arg === "-i").length, 1);
    assert.deepEqual(args.slice(args.indexOf("-map"), args.indexOf("-map") + 4), ["-map", "0:v:0", "-map", "0:a:0"]);
    assert.equal(args[args.indexOf("-c:v") + 1], "copy");
    assert.equal(args[args.indexOf("-c:a") + 1], "aac");
    assert.equal(args[args.indexOf("-f") + 1], "mp4");
    assert.match(args[args.indexOf("-movflags") + 1], /frag_keyframe/);
});

test("loopback source only issues bounded upstream ranges", async () => {
    const data = Buffer.from(Array.from({ length: 95 }, (_, i) => i));
    const requested = [];
    const fetchImpl = async (_url, { headers }) => {
        requested.push(headers.Range);
        const [, s, e] = /^bytes=(\d+)-(\d+)$/.exec(headers.Range).map(Number);
        return new Response(data.subarray(s, e + 1), { status: 206,
            headers: { "content-range": `bytes ${s}-${e}/${data.length}` } });
    };
    const source = await createChunkedSource("https://example.googlevideo.com/v", data.length, { fetchImpl, chunkBytes: 40 });
    try {
        const res = await fetch(source.url, { headers: { Range: "bytes=10-" } });
        assert.equal(res.status, 206);
        assert.deepEqual(Buffer.from(await res.arrayBuffer()), data.subarray(10));
        assert.deepEqual(requested, ["bytes=10-49", "bytes=50-89", "bytes=90-94"]);
        assert.equal(source.stats.upstreamBytes, 85);
    } finally { source.close(); }
});

const rangeResponse = (data, header, size = data.length) => {
    const [, s, e] = /^bytes=(\d+)-(\d+)$/.exec(header).map(Number);
    return new Response(data.subarray(s, e + 1), { status: 206,
        headers: { "content-range": `bytes ${s}-${Math.min(e, data.length - 1)}/${size}` } });
};

test("a rejected chunk is retried, then read from a refreshed URL", async () => {
    const data = Buffer.from(Array.from({ length: 95 }, (_, i) => i));
    const requests = [];
    let refreshes = 0;
    const fetchImpl = async (url, { headers }) => {
        requests.push(url);
        // The old URL stops working after the first chunk.
        if (url === "old" && !headers.Range.startsWith("bytes=0-")) return new Response("", { status: 403 });
        return rangeResponse(data, headers.Range);
    };
    const urls = createClipUrls(["old"], async () => { refreshes++; return ["new"]; });
    const source = await createChunkedSource("old", data.length, { fetchImpl, chunkBytes: 40, urls, retryDelayMs: 1 });
    try {
        const res = await fetch(source.url);
        assert.deepEqual(Buffer.from(await res.arrayBuffer()), data);
        assert.equal(refreshes, 1);
        assert.deepEqual(requests, ["old", "old", "old", "new", "new"]);
        assert.equal(source.stats.failed, false);
    } finally { source.close(); }
});

test("a temporary error is retried without a new URL", async () => {
    const data = Buffer.alloc(50, 7);
    let calls = 0;
    const urls = createClipUrls(["u"], async () => assert.fail("must not refresh"));
    const fetchImpl = async (_url, { headers }) => {
        calls++;
        if (calls === 1) return new Response("", { status: 403 });
        if (calls === 2) throw new Error("socket closed");
        if (calls === 3) return new Response("", { status: 503 });
        return rangeResponse(data, headers.Range);
    };
    const source = await createChunkedSource("u", data.length, { fetchImpl, urls, retryDelayMs: 1 });
    try {
        assert.deepEqual(Buffer.from(await (await fetch(source.url)).arrayBuffer()), data);
    } finally { source.close(); }
});

test("a refreshed URL for another encoding is never joined", async () => {
    const data = Buffer.alloc(95, 1);
    const urls = createClipUrls(["old"], async () => ["new"]);
    const fetchImpl = async (url, { headers }) => url === "new" ? rangeResponse(data, headers.Range, 200)
        : headers.Range.startsWith("bytes=0-") ? rangeResponse(data, headers.Range) : new Response("", { status: 403 });
    const source = await createChunkedSource("old", data.length, { fetchImpl, chunkBytes: 40, urls, retryDelayMs: 1 });
    try {
        await assert.rejects(async () => (await fetch(source.url)).arrayBuffer());
        assert.equal(source.stats.failed, true);
    } finally { source.close(); }
});

test("tracks that fail together share one refresh, and refreshes are limited", async () => {
    let refreshes = 0;
    const urls = createClipUrls(["v0", "a0"], async () => { refreshes++; return [`v${refreshes}`, `a${refreshes}`]; }, 2);
    assert.deepEqual(await Promise.all([urls.renew(0, "v0"), urls.renew(1, "a0")]), [true, true]);
    assert.equal(refreshes, 1);
    assert.equal(await urls.renew(0, "v0"), true, "a stale URL just moves on to the current one");
    assert.equal(refreshes, 1);
    assert.equal(await urls.renew(0, "v1"), true);
    assert.equal(await urls.renew(0, "v2"), false);
    assert.equal(refreshes, 2);
    // A successful read shows that refreshing helps, so more are allowed.
    urls.confirm(0, "v1");
    assert.equal(await urls.renew(0, "v2"), false, "an old URL proves nothing");
    urls.confirm(0, "v2");
    assert.equal(await urls.renew(0, "v2"), true);
});

test("a client that disconnects mid-read does not leave an unhandled rejection", async () => {
    const size = 40_000_000, unhandled = [];
    const onUnhandled = error => unhandled.push(error);
    process.on("unhandledRejection", onUnhandled);
    let prefetching;
    const prefetchStarted = new Promise(resolve => { prefetching = resolve; });
    const fetchImpl = async (_url, { headers, signal }) => {
        const [, s, e] = /^bytes=(\d+)-(\d+)$/.exec(headers.Range).map(Number);
        if (s > 0) {
            prefetching();
            await new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
        }
        return new Response(Buffer.alloc(e - s + 1), { status: 206, headers: { "content-range": `bytes ${s}-${e}/${size}` } });
    };
    const source = await createChunkedSource("https://example.googlevideo.com/v", size, { fetchImpl, chunkBytes: 20_000_000 });
    try {
        const controller = new AbortController();
        await fetch(source.url, { signal: controller.signal });
        await prefetchStarted;
        controller.abort();
        await new Promise(resolve => setTimeout(resolve, 200));
        assert.deepEqual(unhandled, []);
    } finally { source.close(); process.off("unhandledRejection", onUnhandled); }
});

test("a busy node refuses a clip until a slot is released", async () => {
    const releases = [];
    for (let release; (release = acquireClipSlot()); ) releases.push(release);
    assert.ok(releases.length > 0);
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end() { this.ended = true; }, on() {} };
    await youtubeClipStream({}, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.ended, true);
    releases[0](); releases[0]();
    const again = acquireClipSlot();
    assert.ok(again);
    assert.equal(acquireClipSlot(), null, "a double release must not free two slots");
    again();
    releases.forEach(release => release());
    assert.equal(hasFreeClipSlot(), true);
});

const serverBody = (overrides = {}) => ({
    status: "tunnel", type: "youtube-clip", service: "youtube",
    url: "https://api2.example.com/tunnel?id=x", filename: "clip.webm", duration: 600,
    youtubeClip: { version: 3, start: 3600, end: 4200, sourceDuration: 14398, height: 720 },
    ...overrides,
});

test("a copied link neither takes over nor restarts a running clip", async () => {
    const chunk = Buffer.alloc(100_000);
    for (let i = 0; i < chunk.length; i += 4) chunk.writeUInt32LE(i, i);
    let renders = 0, produced = 0;
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const deps = {
        // Only the last bytes stay available, as in a clip beyond the window.
        output: { windowBytes: 2 * chunk.length },
        fetchImpl: async () => new Response(Buffer.alloc(1), { status: 206, headers: { "content-range": "bytes 0-0/1000" } }),
        findKeyframe: async () => 0,
        render: async res => {
            renders++;
            for (let i = 0; i < 10; i++) {
                if (i === 8) await held;
                if (res.destroyed) return;
                await new Promise(resolve => res.write(Buffer.from(chunk), resolve));
                produced += chunk.length;
            }
            res.end();
        },
    };
    const server = createServer((req, res) => youtubeClipStream({
        tunnelId: "copied-link", service: "youtube", type: "youtube-clip", urls: ["https://a.test/v"],
        youtubeClip: { version: 3, start: 0, end: 10, sourceDuration: 10 },
        clipOffset: new URL(req.url, "http://x").searchParams.get("clip_offset"),
        clientUserAgent: req.headers["user-agent"],
    }, res, deps));
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${server.address().port}/`;
    const warn = console.warn;
    const warnings = [];
    console.warn = (...args) => warnings.push(args);
    try {
        const controller = new AbortController();
        const page = await fetch(base, { signal: controller.signal });
        const reader = page.body.getReader();
        const parts = [];
        let received = 0;
        const readUntil = async limit => {
            while (received < limit) {
                const { done, value } = await reader.read();
                if (done) break;
                parts.push(value); received += value.length;
            }
        };
        await readUntil(8 * chunk.length);
        assert.equal(produced, 8 * chunk.length);

        // While the page is connected.
        const copy = await fetch(base, { headers: { "user-agent": "copier" } });
        assert.equal(copy.status, 409);
        assert.equal((await copy.arrayBuffer()).byteLength, 0);

        // While the page is between two connections.
        controller.abort();
        await reader.closed.catch(() => undefined);
        await new Promise(resolve => setTimeout(resolve, 100));
        assert.equal((await fetch(base)).status, 409);

        const rest = await fetch(`${base}?clip_offset=${received}`);
        assert.equal(rest.status, 200);
        assert.equal(rest.headers.get("x-clip-offset"), String(received));
        release();
        parts.push(new Uint8Array(await rest.arrayBuffer()));
        assert.ok(Buffer.concat(parts).equals(Buffer.concat(Array(10).fill(chunk))));
        assert.equal(renders, 1);
        const refused = warnings.filter(([message]) => message.includes("duplicate request refused"));
        assert.deepEqual(refused.map(([, info]) => info.connected), [true, false]);
        assert.equal(refused[0][1].userAgent, "copier");
    } finally {
        console.warn = warn;
        release();
        server.closeAllConnections();
        server.close();
    }
});

test("accepts only a verified server clip for a server clip request", () => {
    const requested = { start: 3600, end: 4200, mode: "server" };
    assert.equal(hasVerifiedYoutubeClip(serverBody(), requested, 10800), true);
    // An old node that ignored the clip request and returned a complete download.
    assert.equal(hasVerifiedYoutubeClip(serverBody({ type: "merge", youtubeClip: undefined, duration: 14398 }), requested, 10800), false);
    assert.equal(hasVerifiedYoutubeClip(serverBody({ duration: 14398 }), requested, 10800), false);
    assert.equal(hasVerifiedYoutubeClip(serverBody({ youtubeClip: { ...serverBody().youtubeClip, end: 4300 } }), requested, 10800), false);
    assert.equal(hasVerifiedYoutubeClip(serverBody({ url: "https://rr1.googlevideo.com/videoplayback" }), requested, 10800), false);
    // Browser-mode (v2) and server-mode responses are never interchangeable.
    assert.equal(hasVerifiedYoutubeClip(serverBody(), { start: 3600, end: 4200 }, 10800), false);
    // Progressive-MP4 fallback clips are MP4; other extensions are not clips.
    assert.equal(hasVerifiedYoutubeClip(serverBody({ filename: "clip.mp4" }), requested, 10800), true);
    assert.equal(hasVerifiedYoutubeClip(serverBody({ filename: "clip.mkv" }), requested, 10800), false);
});

test("server clip tunnels defer billing to the clip dialog", () => {
    assert.equal(isBrowserQueuedDownload({ request: {}, response: serverBody() }), true);
});

test("audio and video clip responses are never interchangeable", () => {
    const requested = { start: 3600, end: 4200, mode: "server" };
    const audio = serverBody({ filename: "clip.mp3",
        youtubeClip: { version: 3, start: 3600, end: 4200, sourceDuration: 14398, audioOnly: true } });
    assert.equal(hasVerifiedYoutubeClip(audio, requested, 10800, "audio"), true);
    assert.equal(hasVerifiedYoutubeClip(audio, requested, 10800, "auto"), false);
    assert.equal(hasVerifiedYoutubeClip(serverBody(), requested, 10800, "audio"), false);
    assert.equal(hasVerifiedYoutubeClip({ ...audio, filename: "clip.webm" }, requested, 10800, "audio"), false);
});

// Runs the real FFmpeg against a local source for every output format.
for (const format of ["mp3", "ogg", "wav", "opus", "m4a"]) {
    test(`cuts an exact ${format} audio clip`, async () => {
        const dir = await mkdtemp(join(tmpdir(), "fsv-clip-"));
        try {
            const input = join(dir, "in.webm");
            const made = spawnSync(ffmpeg, ["-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=60",
                "-c:a", "libopus", "-b:a", "64k", input]);
            assert.equal(made.status, 0, String(made.stderr));
            const data = await readFile(input);
            const fetchImpl = async (_url, { headers }) => {
                const [, s, e] = /^bytes=(\d+)-(\d+)$/.exec(headers.Range).map(Number);
                return new Response(data.subarray(s, e + 1), { status: 206,
                    headers: { "content-range": `bytes ${s}-${Math.min(e, data.length - 1)}/${data.length}` } });
            };
            const server = createServer((_req, res) => youtubeClipStream({
                type: "youtube-clip", service: "youtube", filename: `clip.${format}`, urls: ["https://x.googlevideo.com/a"],
                audioFormat: format, audioBitrate: "128",
                youtubeClip: { version: 3, start: 20, end: 30, sourceDuration: 60, audioOnly: true },
            }, res, { fetchImpl }));
            await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
            const output = join(dir, `out.${format}`);
            try {
                const res = await fetch(`http://127.0.0.1:${server.address().port}/`);
                assert.equal(res.status, 200);
                assert.equal(res.headers.get("x-clip-start"), "20.000");
                await writeFile(output, Buffer.from(await res.arrayBuffer()));
            } finally { server.closeAllConnections(); server.close(); }
            const decoded = spawnSync(ffmpeg, ["-i", output, "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1"], { maxBuffer: 1e8 });
            assert.equal(decoded.status, 0, String(decoded.stderr));
            const seconds = decoded.stdout.length / 16000;
            assert.ok(Math.abs(seconds - 10) < 0.15, `decoded ${seconds}s`);
        } finally { await rm(dir, { recursive: true, force: true }); }
    });
}

// FFmpeg reads past a broken source and still exits with 0.
test("a source that breaks off never ends as a complete clip", async () => {
    const dir = await mkdtemp(join(tmpdir(), "fsv-clip-"));
    try {
        const input = join(dir, "in.webm");
        const made = spawnSync(ffmpeg, ["-loglevel", "error", "-f", "lavfi", "-i", "anoisesrc=duration=600",
            "-c:a", "libopus", "-b:a", "128k", input]);
        assert.equal(made.status, 0, String(made.stderr));
        const data = await readFile(input);
        assert.ok(data.length > 3_000_000);
        const run = async recovers => {
            let refreshes = 0;
            const fetchImpl = async (url, { headers }) => {
                const start = Number(/^bytes=(\d+)/.exec(headers.Range)[1]);
                return start >= 1_000_000 && start < data.length - 100_000 && url !== "https://x.googlevideo.com/new"
                    ? new Response("", { status: 403 }) : rangeResponse(data, headers.Range);
            };
            const server = createServer((_req, res) => youtubeClipStream({
                type: "youtube-clip", service: "youtube", filename: "clip.mp3", urls: ["https://x.googlevideo.com/old"],
                audioFormat: "mp3", audioBitrate: "128",
                youtubeClip: { version: 3, start: 0, end: 600, sourceDuration: 600, audioOnly: true },
            }, res, { fetchImpl, retryDelayMs: 1,
                refreshUrls: async () => { refreshes++; return recovers ? ["https://x.googlevideo.com/new"] : undefined; } }));
            await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
            try {
                const res = await fetch(`http://127.0.0.1:${server.address().port}/`);
                const body = res.ok ? await res.arrayBuffer().catch(() => null) : null;
                return { bytes: body?.byteLength ?? null, refreshes };
            } finally { server.closeAllConnections(); server.close(); }
        };
        const [broken, recovered] = [await run(false), await run(true)];
        assert.equal(broken.bytes, null, "a truncated clip must fail for the browser");
        assert.ok(broken.refreshes > 0);
        assert.equal(recovered.refreshes, 1);
        assert.ok(recovered.bytes > 9_000_000, `received ${recovered.bytes}`);
    } finally { await rm(dir, { recursive: true, force: true }); }
});

test("low-bitrate MP3 clips lower the sample rate", () => {
    const args = buildAudioClipArgs({ input: "a", start: 1, end: 2, format: "mp3", bitrate: "8" });
    assert.equal(args[args.indexOf("-ar") + 1], "12000");
});
