import test from 'node:test';
import assert from 'node:assert/strict';
import { createMusicTimestampsHandler } from './music-timestamps.js';
import { evaluateMembershipFeatureEligibility } from '../core/membership-features.js';
import { chapterSource, publicChapters, douyinChapters } from '../processing/music-timestamps.js';

test('Douyin uses one unit across chapters even when the first track is short', () => {
    for (const unit of [1, 1000]) {
        const data = douyinChapters([{ video: { duration: 300000 }, desc: 'Mix' }, { chapter_list: [
            { timestamp: 0, desc: 'Intro' }, { timestamp: 75 * unit, desc: 'Part B' },
        ] }]);
        assert.deepEqual(data.chapters, [{ time: 0, title: 'Intro' }, { time: 75, title: 'Part B' }]);
    }
});

const url = 'https://youtu.be/rfscVS0vtbw';
for (const [who, status] of [['guest', 401], ['disabled', 403], ['free', 403], ['expired', 403], ['member', 200]]) {
    test('chapter authorization: ' + who, async () => {
        let calls = 0;
        const handler = createMusicTimestampsHandler({
            getAuth: () => ({ userId: who === 'guest' ? null : who }),
            ensureUser: async id => ({ id, is_disabled: id === 'disabled' }),
            eligibility: async (id, feature) => evaluateMembershipFeatureEligibility({
                feature, membership: id === 'free' ? null : { active: id === 'member', entitlements: [] },
            }),
            read: async source => { calls++; return source; },
        });
        const res = { code: 200, set() {}, status(code) { this.code = code; return this; }, json(data) { this.body = data; } };
        await handler({ body: { url } }, res);
        assert.equal(res.code, status);
        assert.equal(calls, status === 200 ? 1 : 0);
        if (calls) assert.deepEqual(res.body.data, { platform: 'youtube', id: 'rfscVS0vtbw' });
    });
}

test('extractor selection rejects arbitrary URLs and preserves the Bilibili part', () => {
    for (const input of [null, 'file:///a', 'https://localhost/video', 'https://youtube.com.example/watch?v=rfscVS0vtbw',
        'https://a:b@youtu.be/rfscVS0vtbw', 'https://youtu.be:9000/rfscVS0vtbw']) assert.equal(chapterSource(input), null);
    assert.equal(chapterSource('https://www.bilibili.com/video/BV1ZvS4YqE4R?p=2').partId, '2');
    assert.equal(chapterSource('https://v.kuaishou.com/nRiEEcxb/').shortLink, 'nRiEEcxb');
    assert.equal(chapterSource('https://v.douyin.com/abcd/').short, 'abcd');
});

test('only return public chapter fields and discard out-of-range entries', () => {
    assert.deepEqual(publicChapters({
        duration: 60, description: 'demo', headers: { cookie: 'private' }, urls: ['url'],
        chapters: [{ start_time: -1, title: 'negative' }, { start_time: 60, title: 'end' },
            { start_time: 5.7, title: ' A\nB ', url: 'hidden' }],
    }), { duration: 60, description: 'demo', chapters: [{ time: 5, title: 'A B' }] });
});
