import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/api/repeat-error-cache.ts', import.meta.url), 'utf8');
const exports = {};
runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, Map, Set, Date, Number });
const { createRepeatErrorCache, POINTS_ERROR_TTL_MS, CONTENT_ERROR_TTL_MS } = exports;

const url = 'https://www.youtube.com/watch?v=t8IIFh-WNSk';
const error = (code, context) => ({ status: 'error', error: { code, context } });

const setup = () => {
    let clock = 1_000_000;
    const cache = createRepeatErrorCache(() => clock);
    return { cache, advance: (ms) => { clock += ms; } };
};

test('answers a repeated click on a live stream locally until the short TTL passes', () => {
    const { cache, advance } = setup();
    cache.remember(url, error('error.api.content.video.live'));
    assert.equal(cache.lookup(` ${url} `, null, false).error.code, 'error.api.content.video.live');
    advance(CONTENT_ERROR_TTL_MS + 1);
    assert.equal(cache.lookup(url, null, false), null);
});

test('reuses insufficient points only while the fresh balance is still short', () => {
    const { cache, advance } = setup();
    cache.remember(url, error('error.api.points.insufficient', { current: 2, required: 20 }));
    const repeat = cache.lookup(url, 5, false);
    assert.equal(repeat.error.code, 'error.api.points.insufficient');
    assert.equal(repeat.error.context.current, 5);
    assert.equal(repeat.error.context.required, 20);
    assert.equal(cache.lookup(url, 5, true), null, 'an active membership asks the server again');

    cache.remember(url, error('error.api.points.insufficient', { current: 2, required: 20 }));
    assert.equal(cache.lookup(url, 20, false), null, 'a top-up asks the server again');

    cache.remember(url, error('error.api.points.insufficient', { current: 2, required: 20 }));
    assert.equal(cache.lookup(url, null, false), null, 'an unknown balance asks the server again');

    cache.remember(url, error('error.api.points.insufficient', { current: 2, required: 20 }));
    advance(POINTS_ERROR_TTL_MS + 1);
    assert.equal(cache.lookup(url, 5, false), null);
});

test('does not remember errors that a retry or another choice can fix', () => {
    const { cache } = setup();
    for (const code of ['error.api.content.too_long', 'error.api.youtube.login', 'error.api.upstream.timeout', 'error.api.fetch.fail']) {
        cache.remember(url, error(code));
        assert.equal(cache.lookup(url, null, false), null, code);
    }
    cache.remember(url, error('error.api.points.insufficient', {}));
    assert.equal(cache.lookup(url, 0, false), null, 'insufficient points without a required amount');
});
