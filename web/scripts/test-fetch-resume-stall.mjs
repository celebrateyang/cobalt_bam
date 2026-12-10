import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

const workerCode = ts.transpileModule(
    readFileSync(new URL('../src/lib/task-manager/workers/fetch.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

const flush = async () => {
    for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve));
};

const PAYLOAD = 'media-bytes';
const okResponse = () => new Response(PAYLOAD, {
    status: 206,
    headers: {
        'Content-Range': `bytes 0-${PAYLOAD.length - 1}/${PAYLOAD.length}`,
        'Content-Length': String(PAYLOAD.length),
        'Content-Type': 'video/mp4',
    },
});
// A request that never answers until it is aborted, like a connection that
// died while a mobile tab was in the background.
const stuck = (signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
});

const start = (respond, { tuning, navigator, resume, existing } = {}) => {
    let now = 1_000_000, nextId = 0;
    const timers = new Map();
    const messages = [], calls = [];
    // Positional writes, like an OPFS sync access handle.
    let bytes = existing ? Buffer.from(existing) : Buffer.alloc(0);
    const storage = {
        async write(data, offset) {
            const end = offset + data.length;
            if (end > bytes.length) bytes = Buffer.concat([bytes, Buffer.alloc(end - bytes.length)]);
            Buffer.from(data).copy(bytes, offset);
            return data.length;
        },
        async res() { return new Blob([bytes]); },
        async destroy() { bytes = Buffer.alloc(0); },
        async close() {},
        getName() { return 'f'; },
        async getSize() { return bytes.length; },
    };
    const self = { postMessage(message) { messages.push(message.cobaltFetchWorker); }, close() {} };
    const schedule = (fn, delay, repeat) => { const id = ++nextId; timers.set(id, { fn, at: now + delay, repeat }); return id; };
    vm.runInNewContext(workerCode, {
        exports: {}, self, console: { log() {}, error() {} }, URL, Error, TypeError, DOMException, AbortController,
        Date: { now: () => now },
        navigator,
        require() {
            return {
                init: async () => storage,
                openExisting: async () => existing ? storage : null,
                retype: file => file,
            };
        },
        async fetch(url, options) {
            calls.push({ url, options, at: now });
            assert.ok(calls.length <= 15, 'worker must not loop indefinitely');
            return respond(calls.length - 1, options.signal);
        },
        setTimeout: (fn, delay) => schedule(fn, delay, 0),
        setInterval: (fn, delay) => schedule(fn, delay, delay),
        clearTimeout: id => timers.delete(id),
        clearInterval: id => timers.delete(id),
    });
    const done = self.onmessage({ data: { cobaltFetchWorker: { url: 'https://api.test/tunnel', tuning, resume } } });
    const advance = async (ms) => {
        const end = now + ms;
        await flush();
        while (true) {
            const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
            if (!due) break;
            const [id, timer] = due;
            // Like browsers, missed interval ticks collapse into one late tick.
            now = Math.max(now, timer.at);
            if (timer.repeat) timer.at = now + timer.repeat; else timers.delete(id);
            timer.fn();
            await flush();
        }
        now = end;
        await flush();
    };
    // The page was frozen: time passes without any timer running.
    const freeze = (ms) => { now += ms; };
    const pageVisible = () => self.onmessage({ data: { cobaltFetchWorker: { pageVisible: true } } });
    return { messages, calls, advance, freeze, pageVisible, done, now: () => now };
};

const result = f => f.messages.find(message => message.result)?.result;
const errorCode = f => f.messages.find(message => message.error)?.error;

test('a fast-first-byte request stuck before any data is retried after 30s', async () => {
    const f = start((index, signal) => index === 0 ? stuck(signal) : okResponse(), { tuning: { fastFirstByte: true } });
    await f.advance(45_000);
    assert.equal(f.calls.length, 2);
    assert.ok(result(f), 'second request completes the download');
    assert.equal(errorCode(f), undefined);
});

test('without fastFirstByte a request with no data keeps the long first-byte bound', async () => {
    const f = start((index, signal) => stuck(signal));
    await f.advance(120_000);
    assert.equal(f.calls.length, 1);
    assert.equal(errorCode(f), undefined);
    await f.advance(20_000);
    assert.equal(errorCode(f), 'queue.fetch.stalled');
});

test('page visible restarts a request that has been idle for 10s', async () => {
    const f = start((index, signal) => index === 0 ? stuck(signal) : okResponse(), { tuning: { fastFirstByte: true } });
    await f.advance(12_000);
    assert.equal(f.calls.length, 1);
    f.pageVisible();
    await f.advance(2_000);
    assert.equal(f.calls.length, 2);
    assert.ok(result(f));
});

test('page visible leaves a request that is still fresh alone', async () => {
    const f = start((index, signal) => index === 0 ? stuck(signal) : okResponse(), { tuning: { fastFirstByte: true } });
    await f.advance(4_000);
    f.pageVisible();
    await f.advance(1_000);
    assert.equal(f.calls.length, 1);
});

test('time frozen in the background does not count as a stall and restarts the request', async () => {
    const f = start((index, signal) => index === 0 ? stuck(signal) : okResponse());
    await f.advance(5_000);
    f.freeze(200_000); // longer than the 130s first-byte bound
    await f.advance(5_000);
    assert.equal(errorCode(f), undefined, 'frozen time must not fail the job');
    assert.equal(f.calls.length, 1, 'no fast retry without fastFirstByte and no data');

    const g = start((index, signal) => index === 0 ? stuck(signal) : okResponse(), { tuning: { fastFirstByte: true } });
    await g.advance(5_000);
    g.freeze(60_000);
    await g.advance(5_000);
    assert.equal(g.calls.length, 2, 'a resumed page retries the dead request at once');
    assert.ok(result(g));
});

test('network errors while offline wait for the network without spending retries', async () => {
    const navigator = { onLine: false };
    const f = start(() => { throw new TypeError('Failed to fetch'); }, { navigator });
    // Every retry would fail; offline waiting must not loop through them.
    await f.advance(60_000);
    assert.equal(f.calls.length, 1);
    assert.equal(errorCode(f), undefined);
    navigator.onLine = true;

    const g = start((index) => {
        if (index === 0) throw new TypeError('Failed to fetch');
        return okResponse();
    }, { navigator: { onLine: false } });
    await g.advance(3_000);
    assert.equal(g.calls.length, 1);
});

test('the network coming back resumes the download', async () => {
    const navigator = { onLine: false };
    const f = start((index) => {
        if (index === 0) throw new TypeError('Failed to fetch');
        return okResponse();
    }, { navigator });
    await f.advance(10_000);
    assert.equal(f.calls.length, 1);
    navigator.onLine = true;
    await f.advance(2_000);
    assert.equal(f.calls.length, 2);
    assert.ok(result(f));
});

test('long offline periods are still bounded by the stall monitor', async () => {
    const f = start(() => { throw new TypeError('Failed to fetch'); }, { navigator: { onLine: false } });
    await f.advance(140_000);
    assert.equal(errorCode(f), 'queue.fetch.stalled');
});

const tailResponse = (total) => new Response(PAYLOAD.slice(-1), {
    status: 206,
    headers: {
        'Content-Range': `bytes ${PAYLOAD.length - 1}-${PAYLOAD.length - 1}/${total}`,
        'Content-Length': '1',
        'Content-Type': 'video/mp4',
    },
});
const finishedFile = {
    existing: PAYLOAD,
    resume: { enabled: true, slot: 0, fileName: 'f', receivedBytes: PAYLOAD.length, expectedSize: PAYLOAD.length },
    tuning: { failOnUnverifiableResume: true, fastFirstByte: true },
};

test('a file finished in an earlier attempt is reused after its last byte matches', async () => {
    const f = start(() => tailResponse(PAYLOAD.length), finishedFile);
    await f.advance(1_000);
    assert.equal(f.calls.length, 1);
    assert.match(f.calls[0].options.headers.Range, new RegExp(`^bytes=${PAYLOAD.length - 1}-`));
    assert.equal(await result(f).text(), PAYLOAD);
    assert.equal(f.messages.find(m => m.result).resumedBytes, PAYLOAD.length - 1);
});

test('a finished file whose size no longer matches is downloaded again from zero', async () => {
    const f = start(index => index === 0 ? tailResponse(PAYLOAD.length + 5) : okResponse(), finishedFile);
    await f.advance(5_000);
    assert.equal(f.calls.length, 2);
    assert.match(f.calls[1].options.headers.Range, /^bytes=0-/);
    assert.equal(await result(f).text(), PAYLOAD);
    assert.equal(f.messages.find(m => m.result).resumedBytes, 0);
});

// Headers arrive but the body never delivers a byte until the request is aborted.
const silentBody = (signal) => new Response(new ReadableStream({
    start(controller) {
        signal.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')), { once: true });
    },
}), {
    status: 206,
    headers: {
        'Content-Range': `bytes 0-${PAYLOAD.length - 1}/${PAYLOAD.length}`,
        'Content-Length': String(PAYLOAD.length),
        'Content-Type': 'video/mp4',
    },
});

test('two zero-byte stalls in a row flag a suspect connection until data arrives', async () => {
    const f = start((index, signal) => index < 2 ? stuck(signal) : okResponse(), { tuning: { fastFirstByte: true } });
    await f.advance(40_000);
    assert.equal(f.messages.some(m => m.connectionSuspect === true), false, 'one stall is not enough');
    await f.advance(60_000);
    const flagged = f.messages.findIndex(m => m.connectionSuspect === true);
    const cleared = f.messages.findIndex(m => m.connectionSuspect === false);
    assert.ok(flagged >= 0, 'second zero-byte stall flags the connection');
    assert.ok(cleared > flagged, 'data clears the flag');
    assert.ok(result(f));
});

test('a stalled download reports zero-byte stalls and whether headers arrived', async () => {
    const f = start((index, signal) => silentBody(signal), { tuning: { fastFirstByte: true } });
    await f.advance(20 * 60_000);
    const failure = f.messages.find(m => m.error);
    assert.equal(failure?.error, 'queue.fetch.stalled');
    assert.ok(failure.diagnostic.zeroByteStalls >= 2);
    assert.equal(failure.diagnostic.stalledWithHeaders, true);
});
