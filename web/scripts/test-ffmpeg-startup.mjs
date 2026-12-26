import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { test } from "node:test";
import ts from "typescript";

const load = (path, dependencies, globals = {}) => {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    const compiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    const context = { exports, Error, URL, console: { error() {}, warn() {}, log() {} }, ...globals,
        require(name) { assert.ok(name in dependencies, name); return dependencies[name]; } };
    vm.runInNewContext(compiled, context);
    return { exports, context };
};
const fixture = () => {
    let now = 0, nextTimer = 0;
    const timers = new Map(), workers = [], errors = [], results = [], subscribers = new Set();
    const items = { task: { state: "running" } };
    class Worker {
        constructor() { workers.push(this); }
        postMessage(data) { this.request = data; }
        terminate() { this.terminated = true; }
        message(data) { this.onmessage?.({ data: { cobaltFFmpegWorker: data } }); }
    }
    const clock = {
        Date: { now: () => now },
        setTimeout(fn, delay) { const id = ++nextTimer; timers.set(id, { fn, at: now + delay }); return id; },
        clearTimeout(id) { timers.delete(id); },
    };
    const { exports } = load("../src/lib/task-manager/runners/ffmpeg.ts", {
        "$lib/task-manager/workers/ffmpeg?worker": { default: Worker },
        "$lib/state/task-manager/current-tasks": { updateWorkerProgress() {} },
        "$lib/state/task-manager/queue": {
            queue: { subscribe(fn) { subscribers.add(fn); fn(items); return () => subscribers.delete(fn); } },
            itemError: (...args) => errors.push(args), pipelineTaskDone: (...args) => results.push(args),
        },
    }, clock);
    const advance = delta => {
        const end = now + delta;
        while (true) {
            const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
            if (!due) break;
            now = due[1].at; timers.delete(due[0]); due[1].fn();
        }
        now = end;
    };
    const run = (workerId = "encode", parentId = "task", variant = "encode", files = []) => exports.runFFmpegWorker(workerId, parentId, files, [], {}, variant, true);
    return { run, advance, workers, errors, results, timers, subscribers, items,
        notify: () => [...subscribers].forEach(fn => fn(items)) };
};

test("remux starts single-threaded and a stalled render retries the existing inputs once", async () => {
    const f = fixture(); await f.run("remux", "task", "remux");
    const first = f.workers[0];
    assert.equal(first.request.cobaltFFmpegWorker.yesthreads, false);
    first.message({ stage: "encoding" });
    first.message({ progress: { size: 48, durationProcessed: 0 } });
    f.advance(119_000);
    first.message({ progress: { size: 48, durationProcessed: 0 } });
    f.advance(1_000);
    assert.equal(first.terminated, true);
    assert.equal(f.workers.length, 2); assert.equal(f.errors.length, 0);
    assert.strictEqual(f.workers[1].request.cobaltFFmpegWorker.files, first.request.cobaltFFmpegWorker.files);
    first.message({ render: "late" });
    f.workers[1].message({ stage: "encoding" });
    f.advance(120_000);
    assert.equal(f.workers.length, 2); assert.equal(f.errors.length, 1);
    assert.equal(f.errors[0][2], "queue.ffmpeg.remux_stalled");
    assert.equal(f.errors[0][3].workerStage, "encoding");
    assert.equal(f.errors[0][3].errorName, "TimeoutError");
    assert.equal(f.timers.size, 0);
});

test("a stalled remux reports input and output sizes", async () => {
    const f = fixture();
    await f.run.call(null, "remux", "task", "remux", [{ size: 600 }, { size: 40 }]);
    for (const w of [0, 1]) {
        f.workers[w].message({ stage: "encoding" });
        f.workers[w].message({ progress: { size: 7, durationProcessed: 1 } });
        f.advance(120_000);
    }
    assert.equal(f.errors.length, 1);
    assert.equal(f.errors[0][2], "queue.ffmpeg.remux_stalled");
    assert.equal(f.errors[0][3].inputBytes, 640);
    assert.equal(f.errors[0][3].outputBytes, 7);
});

test("advancing remux progress extends its idle deadline and completion clears it", async () => {
    const f = fixture(); await f.run("remux", "task", "remux");
    const w = f.workers[0]; w.message({ stage: "encoding" });
    for (let i = 1; i <= 4; i++) {
        f.advance(100_000); w.message({ progress: { size: i * 1024, durationProcessed: i } });
    }
    assert.equal(f.workers.length, 1); assert.equal(f.errors.length, 0);
    w.message({ render: "output" }); f.advance(200_000);
    assert.equal(f.results.length, 1); assert.equal(f.timers.size, 0);
});

test("slow WASM loading survives the old five-second deadline and completes", async () => {
    const f = fixture(); await f.run();
    f.workers[0].message({ stage: "initializing" });
    f.advance(90_000);
    assert.equal(f.workers.length, 1); assert.equal(f.errors.length, 0);
    f.workers[0].message({ stage: "probing", initializationMs: 90_000 });
    f.advance(20_000);
    f.workers[0].message({ stage: "encoding" });
    f.advance(300_000); // Encoding itself is not an initialization timeout.
    f.workers[0].message({ render: "output" });
    assert.equal(f.results.length, 1);
    assert.equal(f.results[0][3].initializationMs, 90_000);
    assert.equal(f.timers.size, 0); assert.equal(f.subscribers.size, 0);
});

test("initialization failure retries once in single-thread mode without failing the item", async () => {
    const f = fixture(); await f.run();
    const old = f.workers[0];
    old.message({ stage: "initializing" });
    old.message({ error: "queue.generic_error", errorName: "TypeError" });
    assert.equal(old.terminated, true);
    assert.equal(f.workers[1].request.cobaltFFmpegWorker.yesthreads, false);
    assert.equal(f.errors.length, 0);
    old.message({ error: "queue.generic_error" }); // A late callback cannot fail the retry.
    f.workers[1].message({ stage: "probing", initializationMs: 10 });
    f.workers[1].message({ stage: "encoding" });
    f.workers[1].message({ render: "output" });
    assert.equal(f.results.length, 1); assert.equal(f.results[0][3].attempt, 2);
    assert.equal(f.errors.length, 0);
});

test("two initialization timeouts produce one terminal error with durable diagnostic fields", async () => {
    const f = fixture(); await f.run();
    f.workers[0].message({ stage: "initializing" }); f.advance(120_000);
    f.workers[1].message({ stage: "initializing" }); f.advance(120_000);
    f.advance(1_000_000);
    assert.equal(f.workers.length, 2); assert.equal(f.errors.length, 1);
    const d = f.errors[0][3];
    assert.equal(d.workerStage, "initializing"); assert.equal(d.elapsedMs, 240_000);
    assert.equal(d.attempt, 2); assert.equal(d.threaded, false); assert.equal(d.errorName, "TimeoutError");
    assert.equal(f.subscribers.size, 0);
});

test("a worker that never starts has a bounded retry", async () => {
    const f = fixture(); await f.run(); f.advance(30_000);
    assert.equal(f.workers.length, 2); assert.equal(f.errors.length, 1);
    assert.equal(f.errors[0][3].workerStage, "worker");
});

test("probe timeout and render failure do not retry initialization", async () => {
    const f = fixture(); await f.run();
    f.workers[0].message({ stage: "probing", initializationMs: 2 }); f.advance(60_000);
    assert.equal(f.workers.length, 1); assert.equal(f.errors[0][2], "queue.ffmpeg.probe_failed");
    const g = fixture(); await g.run();
    g.workers[0].message({ stage: "encoding" });
    g.workers[0].message({ error: "queue.ffmpeg.crashed" });
    assert.equal(g.workers.length, 1); assert.equal(g.errors.length, 1);
});

test("storage quota failure is terminal even during initialization", async () => {
    const f = fixture(); await f.run();
    f.workers[0].message({ stage: "initializing" });
    f.workers[0].message({ error: "queue.storage.quota_exceeded", errorName: "QuotaExceededError", storage: { storageFreeBytes: 5 } });
    assert.equal(f.errors[0][3].storageFreeBytes, 5);
    assert.equal(f.workers.length, 1);
    assert.equal(f.errors[0][2], "queue.storage.quota_exceeded");
    assert.equal(f.errors[0][3].errorName, "QuotaExceededError");
});

test("removal or terminal state cancels timers, subscriptions and late worker callbacks", async () => {
    for (const state of [undefined, "error", "done", "waiting"]) {
        const f = fixture(); await f.run();
        if (state) f.items.task.state = state; else delete f.items.task;
        f.notify(); f.advance(500_000);
        f.workers[0].message({ error: "queue.generic_error" });
        assert.equal(f.workers[0].terminated, true);
        assert.equal(f.workers.length, 1); assert.equal(f.errors.length, 0);
        assert.equal(f.subscribers.size, 0);
    }
    const f = fixture(); delete f.items.task; await f.run();
    assert.equal(f.subscribers.size, 0); assert.equal(f.timers.size, 0);
});

test("independent tasks cannot share or reset each other's retry count", async () => {
    const f = fixture(); f.items.second = { state: "running" };
    await f.run(); await f.run("encode2", "second");
    f.workers[0].message({ error: "queue.generic_error" });
    f.workers[1].message({ error: "queue.generic_error" });
    assert.equal(f.workers.length, 4);
    f.workers[2].message({ error: "queue.generic_error" });
    f.workers[3].message({ error: "queue.generic_error" });
    assert.equal(f.errors.length, 2);
});

test("the actual worker separates initialization from probing and supports single-thread fallback", async () => {
    const events = [], options = [];
    let ready;
    class LibAV {
        init(o) { options.push(o); this.libav = new Promise(resolve => { ready = resolve; }); }
        async probe() { return { format: { duration: 2 }, streams: [{ codec_type: "audio" }] }; }
        async render() { return "output"; }
        async terminate() {}
    }
    const self = { postMessage: e => events.push(e.cobaltFFmpegWorker) };
    load("../src/lib/task-manager/workers/ffmpeg.ts", { "$lib/libav": { default: LibAV }, "$lib/storage/space": { describeStorage: async () => ({ storageFreeBytes: 0 }) }, "$lib/task-manager/suno-decrypt": { decryptSunoFile: async file => file } }, { self });
    const pending = self.onmessage({ data: { cobaltFFmpegWorker: {
        variant: "encode", files: [{ type: "audio/webm" }], args: [], output: { type: "audio/mpeg" }, yesthreads: false,
    } } });
    assert.equal(events[0].stage, "worker");
    assert.equal(events[1].stage, "initializing"); assert.equal(events.length, 2);
    assert.equal(options[0].noworker, true); ready({}); await pending;
    assert.deepEqual(events.filter(e => e.stage).map(e => e.stage), ["worker", "initializing", "probing", "encoding"]);
    assert.equal(events.at(-1).render, "output");
});

test("the actual worker reports quota exhaustion without misclassifying other render errors", async () => {
    for (const [failure, expected] of [
        [new DOMException("storage full", "QuotaExceededError"), "queue.storage.quota_exceeded"],
        [new Error("other error"), "queue.ffmpeg.crashed"],
    ]) {
        const events = [];
        class LibAV {
            init() { this.libav = Promise.resolve({}); }
            async probe() { return { format: { duration: 2 }, streams: [{ codec_type: "video" }] }; }
            async render() { this.storedBytes = 7; throw failure; }
            async terminate() {}
        }
        const self = { postMessage: e => events.push(e.cobaltFFmpegWorker) };
        load("../src/lib/task-manager/workers/ffmpeg.ts", { "$lib/libav": { default: LibAV }, "$lib/storage/space": { describeStorage: async () => ({ storageFreeBytes: 0 }) }, "$lib/task-manager/suno-decrypt": { decryptSunoFile: async file => file } }, { self });
        await self.onmessage({ data: { cobaltFFmpegWorker: {
            variant: "remux", files: [{ type: "video/mp4" }], args: [], output: { type: "video/mp4" },
        } } });
        assert.equal(events.at(-1).error, expected);
        assert.equal(events.at(-1).errorName, failure.name);
        assert.deepEqual(events.at(-1).storage && { ...events.at(-1).storage },
            expected === "queue.storage.quota_exceeded" ? { storedBytes: 7, storageFreeBytes: 0 } : undefined);
    }
});

test("original-audio retry is explicit, YouTube-only and gets its own billing identity", () => {
    const { exports: api } = load("../src/lib/task-manager/retry-request.ts", {});
    const original = { url: "https://www.youtube.com/watch?v=abc", audioFormat: "mp3", queueId: "old" };
    const item = { state: "error", mediaType: "audio", canRetry: true,
        failureDiagnostic: { workerStage: "initializing" }, originalRequest: original };
    assert.equal(api.canRetryOriginalAudio(item), true);
    assert.equal(api.canRetryOriginalAudio({ ...item, originalRequest: { ...original, url: "https://youtube.com.evil.test/video" } }), false);
    assert.equal(api.canRetryOriginalAudio({ ...item, originalRequest: { ...original, audioFormat: "best" } }), false);
    const request = api.buildOriginalAudioRetryRequest(original, "new");
    assert.equal(request.audioFormat, "best"); assert.equal(request.disableMetadata, true);
    assert.equal(request.localProcessing, "forced"); assert.equal(request.queueId, "new");
    assert.equal(original.audioFormat, "mp3"); assert.equal(original.queueId, "old");
});

test("browser outcomes only update an exact attempt owned by the signed-in user", async () => {
    const calls = [];
    const { exports: api } = load("../../api/src/db/download-attempts.js", {
        "../config.js": { env: { dbType: "postgresql" } },
        "./pg-client.js": { query: async (...args) => { calls.push(args); return { rowCount: 1, rows: [{}] }; } },
    });
    assert.equal(await api.recordBrowserDownloadOutcome({ requestId: "attempt", clerkUserId: "owner", outcome: { state: "failed" } }), true);
    assert.match(calls[0][0], /request_id = \$1 AND clerk_user_id = \$2/);
    // Direct links downloaded by the web queue (Bilibili) also keep their outcome.
    assert.match(calls[0][0], /body_status IN \('local-processing', 'redirect'\)/);
    assert.equal(calls[0][1][0], "attempt"); assert.equal(calls[0][1][1], "owner");
    assert.deepEqual(JSON.parse(calls[0][1][2]), { state: "failed" });
    await api.completeDownloadAttempt({ requestId: "attempt", status: "success" });
    assert.match(calls[1][0], /COALESCE\(metadata, '\{\}'::jsonb\) \|\|/);
});

const queueFixture = ({ retained = [] } = {}) => {
    const releases = [], finalizes = [], reports = [], automaticSaves = [], removedFiles = [], resumeClears = [];
    const store = { value: {} };
    const { exports: api } = load("../src/lib/state/task-manager/queue.ts", {
        "svelte/store": {
            get: s => s === store ? store.value : s,
            readable: (initial, start) => {
                store.value = initial;
                start(null, update => { store.value = update(store.value); });
                return store;
            },
        },
        "$lib/i18n/translations": { t: key => key },
        "$lib/state/dialogs": { createDialog() {} },
        "$lib/task-manager/scheduler": { schedule() {} },
        "$lib/storage/opfs": { clearFileStorage() {}, removeFromFileStorage(name) { removedFiles.push(name); } },
        "$lib/state/task-manager/current-tasks": { clearCurrentTasks() {}, removeWorkerFromQueue() {} },
        "$lib/state/task-manager/fetch-resume": {
            clearFetchResumeStateForTask: (...args) => { resumeClears.push(args); },
            isRetainedFetchFile: (_, name) => retained.includes(name),
        },
        "$lib/task-manager/download-wake-lock": { ensureDownloadWakeLock() {} },
        "$lib/task-manager/download-lifecycle": { ensureDownloadLifecycleReporting() {} },
        "$lib/task-manager/leave-guard": { ensureLeaveGuard() {} },
        "$lib/task-manager/auto-retry": { claimExpiredTunnelRetry: () => false },
        "$lib/api/points": {
            releasePointsHold: async (...args) => { releases.push(args); return { ok: true, status: "released" }; },
            finalizePointsHold: async (...args) => { finalizes.push(args); return { ok: true, status: "finalized", charged: 14 }; },
        },
        "$lib/api/download-outcome": { reportDownloadOutcome: async (...args) => { reports.push(args); } },
        "$lib/api/aparat-media": { isAparatMediaURL: () => false },
        "$lib/api/collection-memory": { markCollectionDownloadedItems: async () => true },
        "$lib/storage/auto-save": { saveFileToAutoSaveDirectory: async () => ({ directoryName: "Downloads", filename: "output" }) },
        "$lib/state/referral-gift": { offerReferralGift() {} },
        "$lib/task-manager/save-file": { saveQueueFile: async (...args) => automaticSaves.push(args) },
    }, { setTimeout, clearTimeout, Map, DOMException });
    api.addItem({ id: "task", state: "running", pipeline: [], pipelineResults: {},
        downloadRequestId: "exact-attempt", points: { holdId: "hold", required: 14, status: "held" } });
    return { api, store, releases, finalizes, reports, automaticSaves, removedFiles, resumeClears };
};

test("completing a task keeps its final file when clearing retained fetch outputs", async () => {
    const f = queueFixture();
    f.api.itemDone("task", { name: "output" });
    assert.deepEqual(f.resumeClears, [["task", "output"]]);

    const removed = [];
    const { exports: resume } = load("../src/lib/state/task-manager/fetch-resume.ts", {
        "$lib/storage/opfs": { removeFromFileStorage(name) { removed.push(name); } },
    }, { Map });
    // A single-step download: the fetch output is the task's final file.
    resume.setFetchResumeState("task", 0, { fileName: "output", receivedBytes: 10, expectedSize: 10 });
    resume.setFetchResumeState("task", 1, { fileName: "audio-track", receivedBytes: 5, expectedSize: 5 });
    resume.clearFetchResumeStateForTask("task", "output");
    assert.deepEqual(removed, ["audio-track"]);
    assert.equal(resume.isRetainedFetchFile("task", "output"), false);
});

test("single completed download automatically saves once without a second points request", async () => {
    const f = queueFixture();
    f.api.itemDone("task", { name: "output" });
    await new Promise(setImmediate);
    assert.equal(f.automaticSaves.length, 1);
    assert.equal(f.automaticSaves[0][0], "task");
    assert.equal(f.automaticSaves[0][2], true);
    assert.equal(f.finalizes.length, 1);
    f.api.itemDone("task", { name: "output" });
    await new Promise(setImmediate);
    assert.equal(f.automaticSaves.length, 1);
});

test("batch and already saved queue items do not start another automatic save", async () => {
    for (const meta of [{ batchSessionId: "batch" }, { batchSelectionTotal: 2 }, { saveRequested: true }, { saveAttempts: 1 }]) {
        const f = queueFixture(); Object.assign(f.store.value.task, meta);
        f.api.itemDone("task", { name: "output" });
        await new Promise(setImmediate);
        assert.equal(f.automaticSaves.length, 0);
    }
});

test("an authorized output folder takes priority over automatic browser saving", async () => {
    const f = queueFixture();
    f.store.value.task.autoSave = { enabled: true, state: "pending" };
    f.api.itemDone("task", { name: "output" });
    await new Promise(setImmediate);
    assert.equal(f.automaticSaves.length, 0);
    assert.equal(f.store.value.task.autoSave.state, "saved");
    assert.equal(f.store.value.task.saveRequested, true);
});

test("terminal encoder failure persists diagnostics and releases its hold without charging", async () => {
    const f = queueFixture();
    const diagnostic = { workerStage: "initializing", elapsedMs: 240_000, attempt: 2, threaded: false };
    f.api.itemError("task", "encoder", "queue.worker_didnt_start", diagnostic);
    await f.api.waitForPointsRelease("task");
    assert.equal(f.store.value.task.state, "error");
    assert.equal(f.store.value.task.points.status, "released");
    assert.equal(f.releases.length, 1); assert.equal(f.finalizes.length, 0);
    assert.equal(f.releases[0][2].failureDiagnostic, diagnostic);
    assert.equal(f.reports[0][0], "exact-attempt"); assert.equal(f.reports[0][1], "failed");
    assert.equal(f.reports[0][3], diagnostic);
});

test("quota failure does not start a fallback and releases the points hold", async () => {
    const f = queueFixture();
    f.store.value.task.fallback = { pipeline: [{ workerId: "fallback" }], used: false };
    f.api.itemError("task", "encoder", "queue.storage.quota_exceeded", { errorName: "QuotaExceededError" });
    await f.api.waitForPointsRelease("task");
    assert.equal(f.store.value.task.state, "error");
    assert.equal(f.store.value.task.errorCode, "queue.storage.quota_exceeded");
    assert.equal(f.store.value.task.fallback.used, false);
    assert.equal(f.releases.length, 1);
    assert.equal(f.finalizes.length, 0);
});

test("successful single-thread recovery charges only on final completion and reports processing", async () => {
    const f = queueFixture();
    const diagnostic = { workerStage: "encoding", attempt: 2, threaded: false, initializationMs: 90_000 };
    f.api.pipelineTaskDone("task", "encoder", { name: "output" }, diagnostic);
    assert.equal(f.finalizes.length, 0); assert.equal(f.releases.length, 0);
    delete f.store.value.task.pipelineResults.encoder;
    f.api.itemDone("task", { name: "output" });
    await new Promise(setImmediate);
    assert.equal(f.finalizes.length, 1); assert.equal(f.releases.length, 0);
    assert.equal(f.store.value.task.points.status, "finalized");
    assert.equal(f.reports[0][1], "processed"); assert.equal(f.reports[0][3], diagnostic);
});

test("outcome reporting retries a pending database audit without blocking download completion", async () => {
    const calls = [];
    const { exports: api } = load("../src/lib/api/download-outcome.ts", {
        "$lib/api/api-url": { currentApiURL: () => "https://api.test" },
        "$lib/state/clerk": { getClerkToken: async () => "token" },
    }, {
        setTimeout: fn => { fn(); return 1; }, AbortSignal,
        fetch: async (url, options) => {
            calls.push({ url, options });
            return calls.length < 3 ? { ok: false, status: 404 } : { ok: true, status: 200 };
        },
    });
    await api.reportDownloadOutcome("exact-attempt", "failed", "queue.generic_error", { workerStage: "worker" });
    assert.equal(calls.length, 3);
    assert.equal(JSON.parse(calls[2].options.body).requestId, "exact-attempt");
    assert.equal(calls[2].options.headers.Authorization, "Bearer token");
});

test("a failed merge keeps finished downloads for a retry and reports reused bytes", async () => {
    const f = queueFixture({ retained: ["audio-file", "video-file"] });
    f.store.value.task.pipelineResults = {
        audio: { name: "audio-file" }, video: { name: "video-file" }, other: { name: "temp-file" },
    };
    f.api.addResumedBytes("task", 1234);
    f.api.itemError("task", "remux", "queue.ffmpeg.remux_stalled", { workerStage: "encoding" });
    await new Promise(setImmediate);
    assert.deepEqual(f.removedFiles, ["temp-file"]);
    const report = f.reports.find(r => r[1] === "failed");
    assert.equal(report[3].resumedBytes, 1234);
    assert.equal(report[3].workerStage, "encoding");
});
