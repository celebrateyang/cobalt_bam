import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as store from "svelte/store";

const source = readFileSync(new URL("../src/lib/task-manager/slow-network.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

const KB = 1024;

// Runs the module with a manual clock. siteSpeed is the comparison read's speed
// in bytes per second, or null for a failed request.
const setup = ({ siteSpeed }) => {
    let now = 1_000_000;
    let tick = null;
    const state = { checks: 0, siteSpeed, hidden: false };
    const currentTasks = store.writable({});
    const queue = store.writable({});
    const exports = {};
    vm.runInNewContext(compiled, {
        exports,
        require: (name) => name === "svelte/store" ? store : { currentTasks },
        window: {},
        document: { get visibilityState() { return state.hidden ? "hidden" : "visible"; } },
        navigator: { onLine: true },
        Date: { now: () => now },
        performance: { now: () => now },
        AbortController,
        setTimeout: () => 0,
        clearTimeout: () => {},
        setInterval: (fn) => { tick = fn; return 1; },
        clearInterval: () => { tick = null; },
        fetch: async (_url, options) => {
            state.checks++;
            state.options = options;
            if (state.siteSpeed === null) throw new TypeError("Failed to fetch");
            const bytes = 384 * KB;
            return {
                ok: true,
                body: { getReader: () => ({ read: async () => {
                    now += (bytes / state.siteSpeed) * 1000;
                    return { done: false, value: { byteLength: bytes } };
                } }) },
            };
        },
    });
    exports.ensureSlowNetworkCheck(queue);
    queue.set({ a: { state: "running" } });

    let size = 5 * 1024 * KB;
    const run = async (seconds, speed, type = "fetch") => {
        for (let i = 0; i < seconds / 5; i++) {
            now += 5000;
            size += speed * 5;
            currentTasks.set({ w: { type, parentId: "a", progress: { size } } });
            tick?.();
            await new Promise((resolve) => setImmediate(resolve));
        }
    };
    return { state, queue, run, skip: (ms) => { now += ms; }, items: () => store.get(exports.slowNetworkItems) };
};

test("a slow download on a slow connection is reported after a minute", async () => {
    const s = setup({ siteSpeed: 30 * KB });
    await s.run(55, 28 * KB);
    assert.equal(s.state.checks, 0);
    await s.run(10, 28 * KB);
    assert.equal(s.state.checks, 1);
    assert.equal(s.state.options.cache, "no-store");
    assert.equal(Math.round(s.items().a / KB), 28);
    await s.run(60, 28 * KB);
    assert.equal(s.state.checks, 1, "one comparison is enough while it stays slow");
});

test("the connection is not blamed when the site itself loads fast", async () => {
    const s = setup({ siteSpeed: 2000 * KB });
    await s.run(120, 28 * KB);
    assert.equal(s.state.checks, 1);
    assert.deepEqual(Object.keys(s.items()), []);
});

test("a failed comparison shows nothing", async () => {
    const s = setup({ siteSpeed: null });
    await s.run(120, 28 * KB);
    assert.equal(s.state.checks, 1);
    assert.deepEqual(Object.keys(s.items()), []);
});

test("normal downloads and HLS or processing steps are never checked", async () => {
    const fast = setup({ siteSpeed: 30 * KB });
    await fast.run(180, 500 * KB);
    assert.equal(fast.state.checks, 0);
    const encode = setup({ siteSpeed: 30 * KB });
    await encode.run(180, 10 * KB, "encode");
    assert.equal(encode.state.checks, 0);
});

test("the notice goes away when the download speeds up", async () => {
    const s = setup({ siteSpeed: 30 * KB });
    await s.run(70, 28 * KB);
    assert.ok(s.items().a);
    await s.run(70, 800 * KB);
    assert.deepEqual(Object.keys(s.items()), []);
});

test("time in the background does not count as a slow download", async () => {
    const s = setup({ siteSpeed: 30 * KB });
    await s.run(40, 28 * KB);
    s.skip(120_000);
    await s.run(50, 28 * KB);
    assert.equal(s.state.checks, 0);
    s.state.hidden = true;
    await s.run(120, 28 * KB);
    assert.equal(s.state.checks, 0);
});

test("the notice stays on a failed item and leaves with a finished or removed one", async () => {
    const s = setup({ siteSpeed: 30 * KB });
    await s.run(70, 28 * KB);
    s.queue.set({ a: { state: "error" } });
    assert.ok(s.items().a);
    s.queue.set({ a: { state: "done" } });
    assert.deepEqual(Object.keys(s.items()), []);
});
