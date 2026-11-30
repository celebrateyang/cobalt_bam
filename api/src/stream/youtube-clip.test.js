import test from "node:test";
import assert from "node:assert/strict";

import { buildClipArgs, chunkRanges, createChunkedSource, parseByteRange, parseFirstPacketSeconds } from "./youtube-clip.js";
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

const serverBody = (overrides = {}) => ({
    status: "tunnel", type: "youtube-clip", service: "youtube",
    url: "https://api2.example.com/tunnel?id=x", filename: "clip.webm", duration: 600,
    youtubeClip: { version: 3, start: 3600, end: 4200, sourceDuration: 14398, height: 720 },
    ...overrides,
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
