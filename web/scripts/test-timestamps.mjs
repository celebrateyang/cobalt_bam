import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, parseDuration, shareUrl, detectPlatform, platforms, smartStep, paginate, compose, phoneLink, readPhoneLink } from '../src/lib/timestamps.js';

test('the 50-minute Douyin example fits on one smart page or two fixed pages', () => {
    const { budget } = detectPlatform('share https://v.douyin.com/abc/');
    const step = smartStep('50:00', budget, '', true);
    assert.equal(step, 40);
    const smart = generate('50:00', step, false).text;
    assert.equal(compose(smart, '', true).length, 448);
    const fixed = generate('50:00', 30, false).text;
    assert.equal(compose(fixed, '', true).length, 593);
    const { parts } = paginate(fixed, '', true, budget);
    assert.equal(parts.length, 2);
    assert.ok(parts[0].startsWith('1/2\n0:00'));
    assert.ok(parts[1].endsWith('49:30\nFreeSaveVideo'));
    assert.ok(parts.every(p => p.length <= budget && !p.includes('.online')));
});

test('a comment survives the trip through the phone link', async () => {
    const page = 'https://freesavevideo.online/zh/tools/timestamp-generator';
    const text = '0:00 \u7231\u5c31\u7231\u4e86\n2:47 \u90a3\u4e2a\u5973\u5b69 \ud83d\udc47\nFreeSaveVideo';
    const long = generate('50:00', 35, false).text + '\nFreeSaveVideo';
    for (const [value, kind] of [[text, '#c='], [long, '#z=']]) {
        const url = await phoneLink(page, value);
        assert.match(url, /^[\x21-\x7e]+$/);
        assert.ok(url.length <= 600 && url.includes(kind));
        assert.equal(await readPhoneLink(new URL(url).hash), value);
    }
    assert.equal(await phoneLink(page, '0:00 ' + Array.from({ length: 900 }, (_, i) => String.fromCharCode(0x4e00 + i * 7)).join('')), '');
    assert.equal(await phoneLink(page, ''), '');
    for (const hash of ['', '#c=', '#c=%%%', '#other', '#c=_w', '#c=aGVsbG8', '#z=aGVsbG8']) assert.equal(await readPhoneLink(hash), '');
});

test('share URL matching uses hostname boundaries', () => {
    for (const p of platforms) {
        for (const host of p.hosts) assert.equal(detectPlatform('https://www.' + host + '/watch'), p);
    }
    assert.equal(detectPlatform('https://notyoutube.com/'), undefined);
    assert.equal(detectPlatform('https://youtube.com.example.org/'), undefined);
});

test('pagination includes opening, numbering, labels, line breaks and one credit', () => {
    const body = generate('2:00:00', 10, true).text.split('\n').map(t => t + ' song title').join('\n');
    const { parts } = paginate(body, 'start', true, 80);
    assert.ok(parts.length >= 100);
    assert.equal(parts.filter(p => p.includes('FreeSaveVideo')).length, 1);
    for (const [i, p] of parts.entries()) {
        assert.ok(p.length <= 80 && p.startsWith((i + 1) + '/' + parts.length + '\n'));
    }
    assert.equal(parts.map(p => p.slice(p.indexOf('\n') + 1)).join('\n'), compose(body, 'start', true));
    assert.deepEqual(paginate('0:00', '', false, 50).parts, ['0:00']);
    assert.equal(paginate('0:00 ' + 'a'.repeat(60), '', false, 50).error, 'tooLong');
    assert.equal(paginate('0:00', '', true, 0).error, 'invalidBudget');
    assert.equal(paginate('', 'sample', true, 50).parts.length, 0);
});

test('auto adapts to platform, opening and credit, including long durations', () => {
    for (const p of platforms) {
        for (const duration of ['4', '50:00', '3:00:00', '999:59:59']) {
            const intro = 'my list \u{1f3b5}';
            const step = smartStep(duration, p.budget, intro, true);
            const body = generate(duration, step, true).text;
            assert.ok(body.startsWith('0:00'));
            assert.equal(paginate(body, intro, true, p.budget).parts.length, 1);
        }
    }
});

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
