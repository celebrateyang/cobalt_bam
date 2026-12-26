import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/api/mobile-large-download.ts', import.meta.url), 'utf8');
const exports = {};
runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, URL, require: () => ({ mergeSpaceBytes: size => size * 2 }) });
const warn = exports.needsMobileLargeDownloadWarning;
const storageWarning = exports.youtubeStorageWarning;
const url = 'https://youtube.com/watch?v=HB8CZzDnKHI';
const big = { status: 'tunnel', estimatedSizeBytes: 500 * 1024 * 1024 };
test('warns mobile YouTube before redirect, tunnel or browser processing, at the threshold', () => {
    for (const status of ['redirect', 'tunnel', 'local-processing']) assert.equal(warn(true, { ...big, status }, url), true);
});

test('checks browser storage for large queued YouTube downloads without guessing unavailable quota', async () => {
    const response = { ...big, type: 'merge', service: 'youtube' };
    assert.equal(await storageWarning(false, response, url, undefined), 'storage_unavailable');
    assert.equal(await storageWarning(false, response, url, { getDirectory() {}, estimate: async () => ({ quota: 800, usage: 400 }) }), 'storage_low');
    assert.equal(await storageWarning(false, response, url, { getDirectory() {}, estimate: async () => { throw new Error('denied'); } }), null);
    assert.equal(await storageWarning(false, response, url, { getDirectory() {} }, async () => 'unavailable'), 'storage_unavailable');
    assert.equal(await storageWarning(false, { ...response, status: 'local-processing' }, url, {
        getDirectory() {}, estimate: async () => ({ quota: big.estimatedSizeBytes * 1.5, usage: 0 }),
    }), 'storage_low');
    assert.equal(await storageWarning(true, response, url, undefined), null);
    assert.equal(await storageWarning(false, { ...response, status: 'redirect' }, url, undefined), null);
    assert.equal(await storageWarning(false, { ...response, estimatedSizeBytes: undefined, duration: 3700 }, url, undefined), 'storage_unavailable');
});
test('checks small merged YouTube downloads by reserving space, on phones too', async () => {
    const small = { status: 'local-processing', type: 'merge', service: 'youtube', estimatedSizeBytes: 141635173 };
    // Chromium reports a fixed allowance even when the real limit is lower.
    const storage = { getDirectory() {}, estimate: async () => ({ quota: 10737418240, usage: 0 }) };
    for (const mobile of [false, true]) {
        const asked = [];
        assert.equal(await storageWarning(mobile, small, url, storage, async bytes => { asked.push(bytes); return 'low'; }), 'storage_low');
        assert.deepEqual(asked, [141635173 * 2]);
        assert.equal(await storageWarning(mobile, small, url, storage, async () => 'ok'), null);
        assert.equal(await storageWarning(mobile, small, url, storage, async () => 'unavailable'), null);
        assert.equal(await storageWarning(mobile, small, url, undefined), null);
        assert.equal(await storageWarning(mobile, { ...small, estimatedSizeBytes: undefined }, url, storage, async () => 'low'), null);
        assert.equal(await storageWarning(mobile, { ...small, status: 'redirect' }, url, storage, async () => 'low'), null);
    }
});
test('does not warn desktop, other services, errors, unknown or small sizes', () => {
    assert.equal(warn(false, big, url), false);
    assert.equal(warn(true, big, 'https://vimeo.com/123'), false);
    assert.equal(warn(true, { ...big, status: 'error' }, url), false);
    for (const estimatedSizeBytes of [undefined, -1, Infinity, NaN, big.estimatedSizeBytes - 1]) {
        assert.equal(warn(true, { ...big, estimatedSizeBytes }, url), false);
    }
    assert.equal(warn(true, { ...big, estimatedSizeBytes: undefined, duration: 3600 }, url), true);
    assert.equal(warn(true, big, 'https://youtube.com.attacker.example/video'), false);
});

test('warns phones about large SOOP videos but not about their small versions', () => {
    const soopUrl = 'https://vod.sooplive.com/player/216250039';
    const soop = { status: 'local-processing', type: 'remux', service: 'sooplive', duration: 4166 };
    assert.equal(warn(true, { ...soop, estimatedSizeBytes: 3124399500 }, soopUrl), true);
    assert.equal(warn(true, { ...soop, estimatedSizeBytes: 520733250 }, soopUrl), false);
    assert.equal(warn(true, soop, soopUrl), true);
    assert.equal(warn(true, { ...soop, duration: 60 }, soopUrl), false);
    assert.equal(warn(false, { ...soop, estimatedSizeBytes: 3124399500 }, soopUrl), false);
    assert.equal(exports.needsIosRemuxWarning(true, { ...soop, estimatedSizeBytes: 3124399500 }), false);
});

test('warns iOS before a browser merge of 300 MB or more', () => {
    const iosWarn = exports.needsIosRemuxWarning;
    const merge = { status: 'local-processing', type: 'merge', estimatedSizeBytes: 300 * 1024 * 1024 };
    assert.equal(iosWarn(true, merge), true);
    assert.equal(iosWarn(true, { ...merge, type: 'remux' }), true);
    assert.equal(iosWarn(true, { ...merge, estimatedSizeBytes: 300 * 1024 * 1024 - 1 }), false);
    assert.equal(iosWarn(false, merge), false);
    assert.equal(iosWarn(true, { ...merge, type: 'proxy' }), false);
    assert.equal(iosWarn(true, { ...merge, status: 'tunnel' }), false);
    assert.equal(iosWarn(true, { ...merge, estimatedSizeBytes: undefined }), false);
});

test('offers one YouTube quality step down for the iOS merge warning', () => {
    const lower = exports.lowerYoutubeQuality;
    assert.equal(lower('youtube', url, 'max'), '1080');
    assert.equal(lower('youtube', url, '2160'), '1080');
    assert.equal(lower(undefined, url, undefined), '720');
    assert.equal(lower('youtube', url, '720'), '480');
    assert.equal(lower('youtube', url, '480'), null);
    assert.equal(lower('bilibili', 'https://www.bilibili.com/video/BV1', 'max'), null);
});

test('queues phone audio tunnels so they are saved as files instead of opened in a tab', () => {
    const queue = exports.shouldQueueTunnel;
    assert.equal(queue(undefined, 'proxy', true, 'audio'), true);
    assert.equal(queue(undefined, 'proxy', false, 'audio'), false);
    assert.equal(queue(undefined, 'proxy', true, 'auto'), false);
    assert.equal(queue('forced', 'proxy', false, 'auto'), true);
    assert.equal(queue(undefined, 'merge', false, 'auto'), true);
});
