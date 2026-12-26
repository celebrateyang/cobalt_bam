import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildHoldReleaseOutcome,
    normalizeBrowserDownloadOutcome,
    normalizeBrowserLifecycleReport,
} from "./browser-download-outcome.js";

const requestId = "864b97cb-748a-4e63-8f38-fb8c8dca873a";
test("hold release reasons map to cancelled, superseded or released", () => {
    const cancelled = buildHoldReleaseOutcome("mobile_large_download_cancelled", "Chrome", null);
    assert.equal(cancelled.state, "cancelled");
    assert.equal(cancelled.source, "hold_release");
    assert.equal(cancelled.reason, "mobile_large_download_cancelled");
    assert.equal(buildHoldReleaseOutcome("queue_removed").state, "cancelled");
    assert.equal(buildHoldReleaseOutcome("youtube_auto_quality_original").state, "superseded");
    const failed = buildHoldReleaseOutcome("queue_error", "Chrome", "queue.fetch.crashed");
    assert.equal(failed.state, "released");
    assert.equal(failed.errorCode, "queue.fetch.crashed");
    assert.equal(buildHoldReleaseOutcome("bad reason <x>").reason, null);
    assert.equal(buildHoldReleaseOutcome(undefined).state, "released");
});

test("rejects malformed identity and unsupported browser states", () => {
    for (const body of [null, {}, { requestId: "bad id", state: "failed" }, { requestId, state: "saved" }]) {
        assert.equal(normalizeBrowserDownloadOutcome(body, "Safari"), null);
    }
});
test("accepts browser trace IDs generated without crypto.randomUUID", () => {
    assert.ok(normalizeBrowserDownloadOutcome({ requestId: "muuvbj9k-gurzfu", state: "processed" }, "Safari"));
});
test("bounds client diagnostics without persisting URLs, filenames or arbitrary fields", () => {
    const result = normalizeBrowserDownloadOutcome({ requestId, state: "failed", errorCode: "queue.worker_didnt_start",
        diagnostic: { workerStage: "initializing", elapsedMs: 240000, initializationMs: -1,
            attempt: 2, threaded: false, storageFreeBytes: 5, storageQuotaBytes: 2 ** 60, storedBytes: 0, errorName: "TimeoutError", url: "https://private.test", unexpected: "secret" },
    }, "x".repeat(1000));
    assert.equal(result.outcome.userAgent.length, 300);
    assert.equal(result.outcome.diagnostic.workerStage, "initializing");
    assert.equal(result.outcome.diagnostic.elapsedMs, 240000);
    assert.equal(result.outcome.diagnostic.initializationMs, null);
    assert.equal(result.outcome.diagnostic.threaded, false);
    assert.equal(result.outcome.diagnostic.storageFreeBytes, 5);
    assert.equal(result.outcome.diagnostic.storedBytes, 0);
    assert.equal(result.outcome.diagnostic.storageQuotaBytes, null);
    assert.equal(result.outcome.diagnostic.url, undefined);
    assert.equal(result.outcome.diagnostic.unexpected, undefined);
});
test("processed means media preparation, and retains recovery timing without claiming a file was saved", () => {
    const result = normalizeBrowserDownloadOutcome({ requestId, state: "processed", errorCode: "stale error",
        diagnostic: { workerStage: "encoding", initializationMs: 90000, attempt: 2, threaded: false },
    }, "Safari");
    assert.equal(result.outcome.errorCode, null);
    assert.equal(result.outcome.state, "processed");
    assert.equal(result.outcome.diagnostic.initializationMs, 90000);
    assert.equal(result.outcome.diagnostic.attempt, 2);
});

test("lifecycle report accepts a text body and bounds each field", () => {
    const report = normalizeBrowserLifecycleReport(JSON.stringify({
        token: "tok",
        event: "pagehide",
        persisted: false,
        items: [
            { requestId, queueState: "running", worker: "remux", step: 2, steps: 3, percentage: 41, bytes: 1024, networkStalled: false, elapsedMs: 5000 },
            { requestId: "bad id <x>" },
        ],
    }), "Safari");
    assert.equal(report.token, "tok");
    assert.equal(report.items.length, 1);
    const entry = report.items[0].entry;
    assert.equal(entry.event, "pagehide");
    assert.equal(entry.persisted, false);
    assert.equal(entry.queueState, "running");
    assert.equal(entry.worker, "remux");
    assert.equal(entry.step, 2);
    assert.equal(entry.percentage, 41);
    assert.equal(entry.userAgent, "Safari");

    const odd = normalizeBrowserLifecycleReport({
        token: "tok", event: "visible", hiddenMs: 1200,
        items: [{ requestId, queueState: "lost", worker: "ffmpeg", percentage: 140 }],
    });
    assert.equal(odd.items[0].entry.hiddenMs, 1200);
    assert.equal(odd.items[0].entry.queueState, null);
    assert.equal(odd.items[0].entry.worker, null);
    assert.equal(odd.items[0].entry.percentage, null);
});

test("lifecycle report rejects missing token, unknown events and empty items", () => {
    assert.equal(normalizeBrowserLifecycleReport("{not json"), null);
    assert.equal(normalizeBrowserLifecycleReport({ event: "hidden", items: [{ requestId }] }), null);
    assert.equal(normalizeBrowserLifecycleReport({ token: "t", event: "unload", items: [{ requestId }] }), null);
    assert.equal(normalizeBrowserLifecycleReport({ token: "t", event: "hidden", items: [] }), null);
});

test("keeps zero-byte stall diagnostics within bounds", () => {
    const report = normalizeBrowserDownloadOutcome({
        requestId, state: "failed", errorCode: "queue.fetch.stalled",
        diagnostic: { zeroByteStalls: 3, stalledWithHeaders: false, protocol: "h3" },
    }, "Edge");
    assert.equal(report.outcome.diagnostic.zeroByteStalls, 3);
    assert.equal(report.outcome.diagnostic.stalledWithHeaders, false);
    assert.equal(report.outcome.diagnostic.protocol, "h3");
    const bad = normalizeBrowserDownloadOutcome({
        requestId, state: "failed", diagnostic: { zeroByteStalls: 1e9, stalledWithHeaders: "yes", protocol: 7 },
    }, "Edge");
    assert.equal(bad.outcome.diagnostic.zeroByteStalls, null);
    assert.equal(bad.outcome.diagnostic.stalledWithHeaders, null);
    assert.equal(bad.outcome.diagnostic.protocol, null);
});
