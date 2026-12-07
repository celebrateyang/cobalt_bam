import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

const load = () => {
    const exports = {};
    const code = ts.transpileModule(readFileSync(new URL('../src/lib/task-manager/auto-retry.ts', import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInNewContext(code, { exports, Set, Number });
    return exports;
};

const item = (overrides = {}) => ({
    state: 'error', canRetry: true, originalRequest: { url: 'https://www.youtube.com/watch?v=FAJHPdxT9FQ' }, ...overrides,
});
const http = (httpStatus) => ({ failureKind: 'http_status', httpStatus, candidateHost: 'api5.freesavevideo.online' });

test('a restarted node answering 401 or 404 gets one automatic fresh-tunnel retry per task', () => {
    const { claimExpiredTunnelRetry } = load();
    assert.equal(claimExpiredTunnelRetry('a', item(), 'queue.fetch.bad_response', http(401)), true);
    assert.equal(claimExpiredTunnelRetry('a', item(), 'queue.fetch.bad_response', http(401)), false);
    assert.equal(claimExpiredTunnelRetry('b', item(), 'queue.fetch.bad_response', http(404)), true);
});

test('other failures and non-retryable items do not retry automatically', () => {
    const { claimExpiredTunnelRetry } = load();
    assert.equal(claimExpiredTunnelRetry('c', item(), 'queue.fetch.bad_response', http(403)), false);
    assert.equal(claimExpiredTunnelRetry('d', item(), 'queue.fetch.bad_response', { failureKind: 'html_response', httpStatus: 404 }), false);
    assert.equal(claimExpiredTunnelRetry('e', item(), 'queue.fetch.stalled', http(401)), false);
    assert.equal(claimExpiredTunnelRetry('f', item(), 'queue.fetch.bad_response', undefined), false);
    assert.equal(claimExpiredTunnelRetry('g', item({ canRetry: false }), 'queue.fetch.bad_response', http(401)), false);
    assert.equal(claimExpiredTunnelRetry('h', item({ originalRequest: undefined }), 'queue.fetch.bad_response', http(401)), false);
    assert.equal(claimExpiredTunnelRetry('i', item({ originalRequest: { url: 'x', batch: true } }), 'queue.fetch.bad_response', http(401)), false);
    assert.equal(claimExpiredTunnelRetry('j', undefined, 'queue.fetch.bad_response', http(401)), false);
});

test('itemError starts the shared retry only for a claimed expired-tunnel failure', () => {
    const source = readFileSync(new URL('../src/lib/state/task-manager/queue.ts', import.meta.url), 'utf8');
    assert.match(source, /if \(claimExpiredTunnelRetry\(id, failed, error, failureDiagnostic\)\)/);
    assert.match(source, /import\("\$lib\/task-manager\/retry-queue-item"\)/);
    assert.match(source, /current\?\.state === "error"\) return retryQueueItem\(id, current\)/);
});
