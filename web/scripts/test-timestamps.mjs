import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, parseDuration, shareUrl } from '../src/lib/timestamps.js';

test('generate timestamps strictly before the end, including partial intervals', () => {
    assert.equal(generate('1:00', 30, false).text, '0:00 0:30');
    assert.equal(generate('1\uff1a01', 30, true).text, '0:00\n0:30\n1:00');
    assert.equal(generate('1:00:01', 1800, false).text, '0:00 30:00 1:00:00');
    assert.equal(generate('4', 5, true).text, '0:00');
    assert.equal(parseDuration('90:00'), 5400);
});

test('reject invalid times and cap output before allocating the array', () => {
    for (const value of ['0:00', '1:60', '1:60:00', '-12', '1.2', '']) {
        assert.equal(generate(value, 1, false).error, 'invalid');
    }
    for (const step of [0, -2, 1.5, NaN, undefined]) {
        assert.equal(generate('60', step, false).error, 'invalid');
    }
    assert.equal(generate('1000', 1, false).text.split(' ').length, 1000);
    assert.equal(generate('1001', 1, false).error, 'limit');
});

test('extract only the URL from a share message and keep part selectors', () => {
    for (const url of ['https://v.douyin.com/abc/', 'https://v.kuaishou.com/abc',
        'https://www.youtube.com/watch?v=123&t=10', 'https://www.bilibili.com/video/BV123?p=2']) {
        assert.equal(shareUrl('share ' + url + '\uff0c\u590d\u5236'), url);
    }
    assert.equal(shareUrl('no link'), undefined);
});
