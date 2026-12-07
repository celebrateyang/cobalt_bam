import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Writable } from 'node:stream';
import test from 'node:test';

import {
    getYoutubeMediaInfo,
    invalidateYoutubeMediaInfo,
    resetYoutubeMediaInfoCache,
    setYoutubeMediaInfo,
} from './youtube-media-info-cache.js';
import { internalStream } from './internal.js';

const now = 1_800_000_000_000;
const signed = (path, expireSeconds) => `https://rr1.googlevideo.test/${path}?expire=${expireSeconds}&itag=299`;

test.beforeEach(() => resetYoutubeMediaInfoCache());

test('media info is reused until shortly before the signed URL expires', () => {
    const url = signed('a', now / 1000 + 3600);
    setYoutubeMediaInfo(url, { finalUrl: url, size: 10n, contentType: 'video/mp4' }, now);
    assert.deepEqual(getYoutubeMediaInfo(url, now + 1000), { finalUrl: url, size: 10n, contentType: 'video/mp4' });
    assert.equal(getYoutubeMediaInfo(url, now + 3600_000 - 59_000), null);
});

test('expired, unsized or invalid entries are never cached and invalidation drops an entry', () => {
    const expired = signed('b', now / 1000 + 30);
    setYoutubeMediaInfo(expired, { finalUrl: expired, size: 10n }, now);
    assert.equal(getYoutubeMediaInfo(expired, now), null);
    const url = signed('c', now / 1000 + 3600);
    setYoutubeMediaInfo(url, { finalUrl: url, size: 0n }, now);
    assert.equal(getYoutubeMediaInfo(url, now), null);
    setYoutubeMediaInfo('not a url', { finalUrl: 'not a url', size: 10n }, now);
    assert.equal(getYoutubeMediaInfo('not a url', now), null);
    setYoutubeMediaInfo(url, { finalUrl: url, size: 10n }, now);
    invalidateYoutubeMediaInfo(url);
    assert.equal(getYoutubeMediaInfo(url, now), null);
});

const collect = (rangeHeader) => {
    const chunks = [];
    let resolveDone;
    const done = new Promise(resolve => { resolveDone = resolve; });
    const res = new Writable({
        write(chunk, _encoding, callback) { chunks.push(chunk); callback(); },
    });
    Object.assign(res, {
        statusCode: 200, headers: {},
        status(code) { this.statusCode = code; return this; },
        setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
        removeHeader(name) { delete this.headers[name.toLowerCase()]; },
    });
    const end = res.end.bind(res);
    res.end = (...args) => { const result = end(...args); return result; };
    res.on('finish', () => resolveDone());
    res.on('close', () => resolveDone());
    return {
        res, done, body: () => Buffer.concat(chunks).toString(),
        streamInfo: (url) => ({
            url, service: 'youtube', controller: new AbortController(),
            headers: new Map([['range', rangeHeader]]),
        }),
    };
};

test('consecutive range requests for one YouTube file send only one HEAD probe', async (t) => {
    const file = Buffer.from('0123456789abcdef');
    const methods = [];
    const server = createServer((req, res) => {
        methods.push(req.method);
        res.setHeader('content-type', 'video/mp4');
        if (req.method === 'HEAD') {
            res.setHeader('content-length', file.length);
            return res.end();
        }
        const [, start, end] = /bytes=(\d+)-(\d+)/.exec(req.headers.range);
        const part = file.subarray(Number(start), Number(end) + 1);
        res.statusCode = 206;
        res.setHeader('content-range', `bytes ${start}-${end}/${file.length}`);
        res.setHeader('content-length', part.length);
        res.end(part);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    const url = `http://127.0.0.1:${server.address().port}/videoplayback?expire=${Math.floor(Date.now() / 1000) + 3600}`;

    for (const [range, expected] of [['bytes=0-7', '01234567'], ['bytes=8-15', '89abcdef']]) {
        const c = collect(range);
        await internalStream(c.streamInfo(url), c.res);
        await c.done;
        assert.equal(c.body(), expected);
        assert.equal(c.res.statusCode, 206);
        assert.equal(c.res.headers['content-range'], `${range.replace('=', ' ')}/16`);
    }
    assert.deepEqual(methods, ['HEAD', 'GET', 'GET']);
});

test('a failed stream drops cached media info so the next request probes again', async (t) => {
    const methods = [];
    let failNextGet = true;
    const server = createServer((req, res) => {
        methods.push(req.method);
        res.setHeader('content-type', 'video/mp4');
        if (req.method === 'HEAD') {
            res.setHeader('content-length', 4);
            return res.end();
        }
        if (failNextGet) {
            failNextGet = false;
            res.statusCode = 500;
            return res.end();
        }
        res.statusCode = 206;
        res.setHeader('content-range', 'bytes 0-3/4');
        res.setHeader('content-length', 4);
        res.end('abcd');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    const url = `http://127.0.0.1:${server.address().port}/videoplayback?expire=${Math.floor(Date.now() / 1000) + 3600}`;

    const failed = collect('bytes=0-3');
    await internalStream(failed.streamInfo(url), failed.res);
    await failed.done;
    assert.equal(getYoutubeMediaInfo(url), null);

    const retry = collect('bytes=0-3');
    await internalStream(retry.streamInfo(url), retry.res);
    await retry.done;
    assert.equal(retry.body(), 'abcd');
    assert.deepEqual(methods, ['HEAD', 'GET', 'HEAD', 'GET']);
});
