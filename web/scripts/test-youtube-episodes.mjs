import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { File } from "node:buffer";
import { createServer } from "node:http";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const load = (path, dependencies = {}, globals = {}) => {
    const compiled = ts.transpileModule(readFileSync(new URL(path, root), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    vm.runInNewContext(compiled, { exports, File, URL, AbortController, performance, console: { warn() {} }, ...globals,
        require: name => {
            assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
            return dependencies[name];
        } });
    return exports;
};
const plain = value => JSON.parse(JSON.stringify(value));

const { splitIntoEpisodes, addFilenameSuffix, isAudioDownload } = load("src/lib/youtube-clip/episodes.ts");

test("audio is recognised from the chosen mode or a YouTube Music link", () => {
    const video = "https://www.youtube.com/watch?v=x";
    assert.equal(isAudioDownload(video, "audio"), true);
    assert.equal(isAudioDownload(video, "auto"), false);
    assert.equal(isAudioDownload(video, undefined), false);
    for (const url of ["https://music.youtube.com/watch?v=x", " music.youtube.com/watch?v=x"]) {
        assert.equal(isAudioDownload(url, undefined), true, url);
    }
    assert.equal(isAudioDownload("https://example.com/?u=music.youtube.com/", undefined), false);
});

test("audio never asks for episodes up front; video still does", () => {
    const source = readFileSync(new URL("src/lib/api/saving-handler.ts", root), "utf8").replaceAll("\r\n", "\n");
    const from = source.indexOf("    const mayOpenEpisodes =");
    const code = source.slice(from, source.indexOf(";\n", source.indexOf("const offerSplit =", from)) + 1);
    const offer = (url, downloadMode, extra = {}) => vm.runInNewContext(
        `(() => { ${ts.transpile(code)} return [offerSplit, mayOpenEpisodes]; })()`, {
            preFetchedResponse: undefined, oldTaskId: undefined, skipSplitOffer: false, suppressErrors: undefined,
            selectedRequest: { url, downloadMode }, isAudioDownload, isYouTubeUrl: () => true, ...extra }).join();
    assert.equal(offer("https://youtu.be/x", undefined), "true,true");
    assert.equal(offer("https://youtu.be/x", "auto"), "true,true");
    assert.equal(offer("https://youtu.be/x", "audio"), "false,true");
    assert.equal(offer("https://music.youtube.com/watch?v=x", "auto"), "false,true");
    assert.equal(offer("https://youtu.be/x", "mute"), "false,false");
    assert.equal(offer("https://youtu.be/x", "auto", { skipSplitOffer: true }), "false,false");
});

test("splits into one-hour episodes without gaps and without a tiny last file", () => {
    const ends = duration => plain(splitIntoEpisodes(duration)).map(item => item.end);
    assert.deepEqual(ends(5 * 3600), [3600, 7200, 10800, 14400, 18000]);
    assert.deepEqual(ends(2 * 3600 + 599), [3600, 7799]);
    assert.deepEqual(ends(2 * 3600 + 600.9), [3600, 7200, 7800]);
    assert.deepEqual(ends(3601), [3601]);
    assert.equal(splitIntoEpisodes(10 * 3600).length, 10);
    assert.deepEqual(ends(0), []);
    for (const duration of [3700, 9000, 11750, 35999]) {
        const list = plain(splitIntoEpisodes(duration));
        list.forEach((item, i) => assert.equal(item.start, i ? list[i - 1].end : 0));
        assert.equal(list.at(-1).end, duration);
        // The API accepts at most three hours per clip.
        assert.ok(list.every(item => item.end - item.start < 3 * 3600));
    }
});

test("numbers the file before its extension", () => {
    assert.equal(addFilenameSuffix("a.b.mp3", "Part 1"), "a.b - Part 1.mp3");
    assert.equal(addFilenameSuffix("name", "Part 1"), "name - Part 1");
});

const range = { start: 0, end: 3600 };
const clipResponse = (extra = {}) => ({ status: "tunnel", type: "youtube-clip", service: "youtube", filename: "talk.mp3",
    url: "https://api3.example.com/tunnel?id=1", duration: 3600, points: { outcome: "held", holdId: "h1" },
    youtubeClip: { version: 3, ...range, sourceDuration: 18000, audioOnly: true }, ...extra });
const errorResponse = code => ({ status: "error", error: { code } });

const fixture = (responses, messages = [{ stage: "start" }, { stage: "done", received: 3 }], connectionStatus) => {
    const log = { requests: [], settled: [], removed: [], workers: [] };
    let settleOk = true;
    class Worker {
        constructor() { log.workers.push(this); }
        postMessage({ filename }) {
            queueMicrotask(() => {
                for (const data of messages) {
                    if (this.terminated) return;
                    this.onmessage({ data: data.stage === "done"
                        ? { ...data, storageName: "opfs-1", file: new File(["abc"], filename) } : data });
                }
            });
        }
        terminate() { this.terminated = true; }
    }
    const settle = status => async holdId => { log.settled.push([holdId, status]); return { ok: settleOk, status }; };
    const module = load("src/lib/youtube-clip/clip-download.ts", {
        "svelte/store": { get: value => value },
        "$lib/api/api": { default: { request: async body => { log.requests.push(body); return responses.shift(); } } },
        "$lib/state/settings": { default: { save: { savingMethod: "download" } } },
        "$lib/device": { device: { is: {}, supports: { directDownload: true } } },
        "$lib/download": { downloadFile: async () => "download" },
        "$lib/api/saving-handler": { buildSaveRequest: url => ({ url, audioFormat: "best" }) },
        "$lib/api/points": { finalizePointsHold: settle("finalized"), releasePointsHold: settle("released") },
        "$lib/storage/opfs": { removeFromFileStorage: async name => { log.removed.push(name); } },
        "$lib/youtube-clip/download-worker?worker": { default: Worker },
        "$lib/youtube-clip/connection-status": connectionStatus ?? load("src/lib/youtube-clip/connection-status.ts", {}, { setTimeout, clearTimeout }),
    }, { crypto: { randomUUID: () => `q${log.requests.length}` },
        setTimeout: fn => setTimeout(fn, 0), clearTimeout });
    const progress = [];
    const run = (signal = new AbortController().signal) => module.downloadClip({ sourceUrl: "https://youtu.be/x", ...range,
        audioOnly: true, quality: "720", rename: name => addFilenameSuffix(name, "Part 1") }, signal, item => progress.push(item));
    return { log, run, progress, failSettlement: value => { settleOk = !value; } };
};

test("downloads a clip, names it and finalizes the points hold", async () => {
    const { log, run } = fixture([clipResponse()]);
    const result = await run();
    assert.equal(result.state, "ready");
    assert.equal(result.file.name, "talk - Part 1.mp3");
    assert.deepEqual(log.settled, [["h1", "finalized"]]);
    assert.equal(log.requests[0].downloadMode, "audio");
});

test("waits for a free server with a new queue id, then downloads", async () => {
    const busy = errorResponse("error.api.youtube.clip.busy");
    const { log, run, progress } = fixture([busy, busy, clipResponse()]);
    assert.equal((await run()).state, "ready");
    assert.equal(new Set(log.requests.map(item => item.queueId)).size, 3);
    assert.equal(progress.filter(item => item.waiting).length, 2);
});

test("missing points report the balance and price for the purchase offer", async () => {
    const error = context => ({ status: "error", error: { code: "error.api.points.insufficient", context } });
    const known = fixture([error({ current: 2, required: 120 })]);
    assert.deepEqual(plain(await known.run()), { state: "failed", errorKey: "points", shortage: { current: 2, required: 120 } });
    assert.equal(known.log.requests.length, 1);
    for (const context of [undefined, { current: null, required: 120 }]) {
        assert.deepEqual(plain(await fixture([error(context)]).run()), { state: "failed", errorKey: "points" });
    }
});

test("a failed transfer or an unexpected response releases the hold", async () => {
    // Three transfers fail: each reservation is released before the next request.
    const failed = fixture(["h1", "h2", "h3"].map(holdId => clipResponse({ points: { outcome: "held", holdId } })),
        [{ stage: "start" }, { stage: "error", error: "http_502" }]);
    assert.deepEqual(plain(await failed.run()), { state: "failed", errorKey: "failure" });
    assert.deepEqual(failed.log.settled, [["h1", "released"], ["h2", "released"], ["h3", "released"]]);
    assert.equal(failed.log.requests.length, 3);
    const complete = fixture([clipResponse({ type: "merge" })]);
    assert.equal((await complete.run()).state, "failed");
    assert.equal(complete.log.workers.length, 0);
    assert.deepEqual(complete.log.settled, [["h1", "released"]]);
    const points = fixture([errorResponse("error.api.points.insufficient")]);
    assert.equal((await points.run()).errorKey, "points");
});

test("a server that goes offline mid-transfer is replaced by another one", async () => {
    const messages = [{ stage: "start" }, { stage: "error", error: "network" }];
    const { log, run } = fixture([clipResponse(), clipResponse({ points: { outcome: "held", holdId: "h2" } })], messages);
    const pending = run();
    // The first worker already took its messages when the second one starts.
    while (!log.settled.length) await new Promise(resolve => setImmediate(resolve));
    messages.splice(0, 2, { stage: "start" }, { stage: "done", received: 3 });
    assert.equal((await pending).state, "ready");
    assert.deepEqual(log.settled, [["h1", "released"], ["h2", "finalized"]]);
});

test("an unconfirmed settlement keeps the file and can be retried without downloading", async () => {
    const { log, run, failSettlement } = fixture([clipResponse()]);
    failSettlement(true);
    const result = await run();
    assert.equal(result.state, "settlement");
    failSettlement(false);
    const retried = await result.retry();
    assert.equal(retried.state, "ready");
    assert.equal(retried.file.name, "talk - Part 1.mp3");
    assert.equal(log.requests.length, 1);
});

test("cancelling stops the transfer, releases the hold and removes the partial file", async () => {
    const controller = new AbortController();
    const { log, run } = fixture([clipResponse()], [{ stage: "start" }, { stage: "storage", storageName: "partial" }]);
    const pending = run(controller.signal);
    await new Promise(resolve => setTimeout(resolve, 5));
    controller.abort();
    assert.equal((await pending).state, "cancelled");
    assert.equal(log.workers[0].terminated, true);
    assert.deepEqual(log.settled, [["h1", "released"]]);
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.deepEqual(log.removed, ["partial"]);
});

// The connection notice on a clock the test moves by hand.
const connectionClock = () => {
    let now = 0, id = 0;
    const timers = new Map();
    const module = load("src/lib/youtube-clip/connection-status.ts", {}, {
        Date: { now: () => now }, clearTimeout: key => timers.delete(key),
        setTimeout: (fn, ms) => { timers.set(++id, { fn, at: now + ms }); return id; },
    });
    const advance = ms => {
        const target = now + ms;
        for (;;) {
            const [key, timer] = [...timers].filter(([, item]) => item.at <= target).sort((a, b) => a[1].at - b[1].at)[0] ?? [];
            if (!timer) break;
            timers.delete(key); now = timer.at; timer.fn();
        }
        now = target;
    };
    return { module, advance, timers };
};

test("silence is reported after five seconds and cleared by the next data", () => {
    const { module, advance } = connectionClock();
    let changes = 0;
    const connection = module.watchConnection(() => { changes++; });
    advance(60_000);
    assert.equal(connection.state.stalled, false, "server preparation is not a stall");
    connection.received(); advance(4_000); connection.received(); advance(4_999);
    assert.equal(connection.state.stalled, false);
    advance(1);
    assert.deepEqual([connection.state.stalled, changes], [true, 1]);
    connection.received();
    assert.equal(connection.state.stalled, false);
});

test("a quick reconnect stays visible for three seconds", () => {
    const { module, advance, timers } = connectionClock();
    let changes = 0;
    const connection = module.watchConnection(() => { changes++; });
    connection.received(); advance(6_000);
    connection.lost();
    assert.deepEqual(plain(connection.state), { reconnecting: true, stalled: false });
    advance(1_000); connection.received(); advance(1_000); connection.received();
    assert.equal(connection.state.reconnecting, true);
    // A second drop starts the notice again.
    connection.lost(); advance(500); connection.received(); advance(2_499);
    assert.equal(connection.state.reconnecting, true);
    advance(1);
    assert.deepEqual([connection.state.reconnecting, changes], [false, 2]);
    // A long reconnect ends with the first data.
    connection.lost(); advance(20_000);
    assert.equal(connection.state.reconnecting, true);
    connection.received();
    assert.equal(connection.state.reconnecting, false);
    connection.stop();
    assert.equal(timers.size, 0);
});

test("the page hears about silence without a speed, and nothing after the end", async () => {
    const clock = connectionClock();
    const { log, run, progress } = fixture([clipResponse()], [{ stage: "start" }, { stage: "progress", received: 2 }], clock.module);
    const pending = run();
    while (!progress.some(item => item.received === 2)) await new Promise(resolve => setImmediate(resolve));
    clock.advance(5_000);
    assert.deepEqual([progress.at(-1).stalled, progress.at(-1).speed, progress.at(-1).received], [true, 0, 2]);
    const send = data => log.workers[0].onmessage({ data });
    send({ stage: "reconnecting", received: 2 });
    assert.deepEqual([progress.at(-1).stalled, progress.at(-1).reconnecting], [false, true]);
    send({ stage: "progress", received: 3 });
    assert.deepEqual([progress.at(-1).reconnecting, progress.at(-1).received], [true, 3]);
    send({ stage: "done", received: 3, storageName: "opfs-1", file: new File(["abc"], "a.mp3") });
    assert.equal((await pending).state, "ready");
    const count = progress.length;
    clock.advance(60_000);
    assert.equal(progress.length, count);
});

// Runs the real worker against a local server that drops connections.
const runWorker = async (handler, { write } = {}) => {
    const messages = [], requests = [];
    const stored = [];
    let destroyed = false;
    const storage = {
        getName: () => "part", destroy: async () => { destroyed = true; },
        write: async (data, offset) => { write?.(offset); stored.push([offset, Buffer.from(data)]); return data.length; },
        res: async () => new File(stored.map(([, data]) => data), "part"),
    };
    const server = createServer((req, res) => {
        const url = new URL(req.url, "http://localhost");
        const offset = url.searchParams.get("clip_offset");
        requests.push(offset);
        handler({ res, offset: offset === null ? null : Number(offset), attempt: requests.length });
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const self = { addEventListener() {}, removeEventListener() {} };
    try {
        await new Promise(resolve => {
            self.postMessage = message => {
                messages.push(message);
                if (message.stage === "done" || message.stage === "error") resolve();
            };
            load("src/lib/youtube-clip/download-worker.ts", { "$lib/storage": { init: async () => storage } }, {
                self, fetch, Response, clearTimeout, setTimeout: (fn, ms) => setTimeout(fn, ms < 10_000 ? 1 : ms),
            });
            self.onmessage({ data: { url: `http://127.0.0.1:${server.address().port}/tunnel?id=1`, filename: "a.webm" } });
        });
    } finally { server.closeAllConnections(); server.close(); }
    const last = messages.at(-1);
    return { messages, requests, last, stored, destroyed,
        bytes: last.file ? Buffer.from(await last.file.arrayBuffer()) : null };
};
const clipBytes = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
const sendThenDrop = (res, data) => res.write(data, () => setTimeout(() => res.destroy(), 20));

test("an interrupted transfer continues after the last stored byte", async () => {
    const { bytes, requests, messages, stored } = await runWorker(({ res, offset, attempt }) => {
        if (attempt === 3) { res.statusCode = 502; res.end(); return; }
        if (offset !== null) res.setHeader("X-Clip-Offset", String(offset));
        const from = offset ?? 0;
        if (attempt < 5) sendThenDrop(res, clipBytes.subarray(from, from + 1000));
        else res.end(clipBytes.subarray(from));
    });
    assert.deepEqual(bytes, clipBytes);
    assert.deepEqual(requests, [null, "1000", "2000", "2000", "3000"]);
    assert.equal(messages.filter(item => item.stage === "reconnecting").length, 4);
    let position = 0;
    for (const [offset, data] of stored) { assert.equal(offset, position); position += data.length; }
});

test("a lost clip or a server without resume support is never joined", async () => {
    for (const answer of [res => { res.statusCode = 410; res.end(); }, res => res.end(clipBytes)]) {
        const { last, requests, destroyed } = await runWorker(({ res, attempt }) =>
            attempt === 1 ? sendThenDrop(res, clipBytes.subarray(0, 1000)) : answer(res));
        assert.equal(last.stage, "error");
        assert.equal(requests.length, 2);
        assert.equal(destroyed, true);
    }
});

test("a full disk fails without reconnecting", async () => {
    const { last, requests } = await runWorker(({ res }) => res.end(clipBytes), { write: () => { throw new Error("storage_write"); } });
    assert.equal(last.error, "storage_write");
    assert.equal(requests.length, 1);
});
