import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const load = (path, globals = {}) => {
    const source = readFileSync(new URL(path, root), "utf8");
    const compiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    vm.runInNewContext(compiled, { exports, require: () => ({}), ...globals });
    return exports;
};

test("remaining time needs 15 s and one percentage point of progress", () => {
    const eta = load("src/lib/task-manager/eta.ts");
    assert.equal(eta.estimateRemainingMs("w", 10, 0), null);
    assert.equal(eta.estimateRemainingMs("w", 30, 10_000), null);
    assert.equal(eta.estimateRemainingMs("w", 10.5, 60_000), null);
    // 43 points in 283 s, as in the 70-minute MP3 encode on 2026-12-09.
    const remaining = eta.estimateRemainingMs("w", 53, 283_000);
    assert.equal(remaining, Math.round((47 * 283_000) / 43));
    assert.equal(eta.estimateRemainingMs("w", undefined, 300_000), null);
    assert.equal(eta.estimateRemainingMs("w", 100, 400_000), null);
});

test("progress going backwards restarts the estimate", () => {
    const eta = load("src/lib/task-manager/eta.ts");
    eta.estimateRemainingMs("w", 50, 0);
    assert.equal(eta.estimateRemainingMs("w", 5, 20_000), null);
    assert.equal(eta.estimateRemainingMs("w", 15, 40_000), Math.round((85 * 20_000) / 10));
});

test("remaining time labels", () => {
    const eta = load("src/lib/task-manager/eta.ts");
    assert.equal(JSON.stringify(eta.describeRemaining(30_000)), JSON.stringify({ key: "queue.eta.under_minute", minutes: 0 }));
    assert.equal(JSON.stringify(eta.describeRemaining(61_000)), JSON.stringify({ key: "queue.eta.minutes", minutes: 2 }));
});

test("leave guard is attached only while a task is waiting or running", () => {
    const listeners = new Set();
    const window = {
        addEventListener: (name, fn) => name === "beforeunload" && listeners.add(fn),
        removeEventListener: (name, fn) => name === "beforeunload" && listeners.delete(fn),
    };
    const guard = load("src/lib/task-manager/leave-guard.ts", { window });
    let subscriber;
    guard.ensureLeaveGuard({ subscribe: (fn) => { subscriber = fn; } });
    subscriber({ a: { state: "done" } });
    assert.equal(listeners.size, 0);
    subscriber({ a: { state: "running" } });
    assert.equal(listeners.size, 1);
    const event = { prevented: false, preventDefault() { this.prevented = true; }, returnValue: undefined };
    [...listeners][0](event);
    assert.equal(event.prevented, true);
    assert.equal(event.returnValue, "");
    subscriber({ a: { state: "waiting" } });
    assert.equal(listeners.size, 1);
    subscriber({ a: { state: "error" } });
    assert.equal(listeners.size, 0);
});
