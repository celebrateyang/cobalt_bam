import test from 'node:test';
import assert from 'node:assert/strict';
import { createRangeReader } from './range-reader.js';

test('coalesces nearby reads and assembles reads spanning blocks', async () => {
    const source = Uint8Array.from({ length: 18 }, (_, i) => i);
    /** @type {number[][]} */
    const calls = [];
    const reader = createRangeReader(['track'], [source.length], { blockSize: 8, fetch: async (_, options) => {
        const match = /^bytes=(\d+)-(\d+)$/.exec(new Headers(options?.headers).get('Range') || '');
        assert.ok(match);
        const [, a, b] = match.map(Number);
        calls.push([a, b]);
        return new Response(source.slice(a, b + 1), { status: 206, headers: { 'Content-Range': `bytes ${a}-${b}/${source.length}` } });
    } });
    assert.deepEqual([...await reader.read(0, 2, 4)], [2, 3, 4, 5]);
    assert.deepEqual([...await reader.read(0, 6, 5)], [6, 7, 8, 9, 10]);
    assert.deepEqual(calls, [[0, 7], [8, 15]]);
    assert.equal(reader.transferred, 16);
    assert.deepEqual([...await reader.read(0, 16, 8)], [16, 17]);
});

test('waits and retries a rate-limited block without hiding invalid responses', async () => {
    let calls = 0;
    /** @type {number[]} */
    const delays = [];
    const reader = createRangeReader(['track'], [4], { blockSize: 4, delay: async ms => { delays.push(ms); }, fetch: async () => {
        if (++calls === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '2' } });
        return new Response(new Uint8Array([1, 2, 3, 4]), { status: 206, headers: { 'Content-Range': 'bytes 0-3/4' } });
    } });
    assert.deepEqual([...await reader.read(0, 0, 2)], [1, 2]);
    assert.deepEqual(delays, [2000]);
    assert.equal(calls, 2);
    const invalid = createRangeReader(['track'], [4], { fetch: async () => new Response('x', { status: 200 }) });
    await assert.rejects(invalid.read(0, 0, 1), /range_unavailable:200/);
});
