import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

const load = (path, imports = {}) => {
    const exports = {};
    const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const require = (name) => {
        if (name in imports) return imports[name];
        throw new Error(`unexpected import ${name}`);
    };
    vm.runInNewContext(code, { exports, require, URL, Object, Math, Number, Map, Set });
    return exports;
};

const dup = load('../src/lib/api/duplicate-download.ts');
const url = 'https://youtube.com/watch?v=pdY5yREkdnw';

test('a fresh submission of a link that is still downloading is a duplicate', () => {
    const key = dup.duplicateGuardKey({ url });
    const queue = {
        a: { state: 'running', originalRequest: { url: 'https://www.youtube.com/watch?v=pdY5yREkdnw#t=3' } },
    };
    assert.equal(dup.findActiveTaskIdForUrl(queue, key), 'a');
    assert.equal(dup.findActiveTaskIdForUrl({ a: { ...queue.a, state: 'waiting' } }, key), 'a');
});

test('finished, failed and other links are not duplicates', () => {
    const key = dup.duplicateGuardKey({ url });
    for (const state of ['done', 'error']) {
        assert.equal(dup.findActiveTaskIdForUrl({ a: { state, originalRequest: { url } } }, key), null);
    }
    assert.equal(dup.findActiveTaskIdForUrl({ a: { state: 'running', originalRequest: { url: `${url}x` } } }, key), null);
});

test('retries, resumes, prefetched responses and batch items are never blocked', () => {
    assert.equal(dup.duplicateGuardKey({ url, oldTaskId: 't' }), null);
    assert.equal(dup.duplicateGuardKey({ request: { url, queueId: 'q' } }), null);
    assert.equal(dup.duplicateGuardKey({ request: { url, batch: true } }), null);
    assert.equal(dup.duplicateGuardKey({ url, response: { status: 'tunnel' } }), null);
    assert.equal(dup.duplicateGuardKey({ url, queueMeta: { batchSessionId: 'b' } }), null);
    assert.equal(dup.duplicateGuardKey({}), null);
});

test('lifecycle snapshot reports the running worker, step and progress', () => {
    const stub = {};
    const life = load('../src/lib/task-manager/download-lifecycle.ts', {
        'svelte/store': { get: () => ({}) },
        '$lib/api/api-url': stub,
        '$lib/state/clerk': stub,
        '$lib/state/task-manager/current-tasks': stub,
    });
    const item = {
        id: 'q1', state: 'running', downloadRequestId: 'r1',
        pipeline: [{}, {}, {}], pipelineResults: { w1: {} },
    };
    const tasks = {
        w2: { type: 'fetch', parentId: 'q1', progress: { size: 4096.4, percentage: 41.6, networkStalled: true } },
        w9: { type: 'remux', parentId: 'other' },
    };
    assert.deepEqual({ ...life.describeLifecycleItem(item, tasks, 10_000, 4_000) }, {
        requestId: 'r1', queueState: 'running', worker: 'fetch', step: 2, steps: 3,
        percentage: 42, bytes: 4096, networkStalled: true, elapsedMs: 6000,
    });
    const idle = life.describeLifecycleItem({ ...item, state: 'waiting', pipelineResults: undefined }, {}, 1);
    assert.equal(idle.worker, null);
    assert.equal(idle.step, 0);
    assert.equal(idle.percentage, null);
    assert.equal(idle.elapsedMs, null);
});
