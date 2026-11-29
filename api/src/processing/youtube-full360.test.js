import test from 'node:test';
import assert from 'node:assert/strict';
import { isYoutubeMediaUrl, selectYoutubeFull360, hasVerifiedYoutubeFull360 } from './youtube-full360.js';
import { buildYoutubeResult } from './services/youtube.js';
import { env } from '../config.js';

const url = 'https://rr1.googlevideo.com/videoplayback?id=example';
const format = { ext: 'mp4', protocol: 'https', height: 360, vcodec: 'avc1', acodec: 'mp4a', url };

test('full download accepts only a safe progressive 360p video with audio', () => {
    assert.equal(selectYoutubeFull360([format]), format);
    for (const invalid of [
        { ...format, height: 720 }, { ...format, acodec: 'none' }, { ...format, vcodec: 'none' },
        { ...format, protocol: 'm3u8' }, { ...format, url: 'https://googlevideo.com.evil.test/a' },
        { ...format, url: 'https://user@rr1.googlevideo.com/a' },
    ]) assert.equal(selectYoutubeFull360([invalid]), undefined);
    assert.equal(isYoutubeMediaUrl('http://rr1.googlevideo.com/a'), false);
});

test('upstream selects only verified long, non-live videos and rejects unsupported modes', () => {
    const info = { duration: env.durationLimit + 10, title: 'Example', formats: [format] };
    const o = { id: 'example', youtubeFull360: true };
    const result = buildYoutubeResult({ info, o, targetQuality: 360 });
    assert.equal(result.type, 'youtubeFull360');
    assert.equal(result.duration, info.duration);
    assert.equal(result.urls, url);
    assert.equal(buildYoutubeResult({ info: { ...info, duration: 10 }, o, targetQuality: 360 }).error, 'youtube.full360.unsupported');
    assert.equal(buildYoutubeResult({ info, o: { ...o, isAudioOnly: true }, targetQuality: 360 }).error, 'youtube.full360.unsupported');
    assert.equal(buildYoutubeResult({ info: { ...info, formats: [] }, o, targetQuality: 360 }).error, 'youtube.full360.unsupported');
});

test('main API refuses legacy or unverified responses for the new mode', () => {
    const body = { status: 'redirect', service: 'youtube', url, directUrl: url, filename: 'video.mp4',
        duration: 120, youtubeFull360: { version: 1, sourceDuration: 120, height: 360 } };
    assert.equal(hasVerifiedYoutubeFull360(body, 100), true);
    for (const invalid of [ { ...body, youtubeFull360: undefined }, { ...body, duration: 119 },
        { ...body, url: 'https://evil.test/a' }, { ...body, service: 'other' },
        { ...body, youtubeFull360: { ...body.youtubeFull360, height: 720 } } ]) {
        assert.equal(hasVerifiedYoutubeFull360(invalid, 100), false);
    }
});
