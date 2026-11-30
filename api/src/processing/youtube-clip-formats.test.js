import test from 'node:test';
import assert from 'node:assert/strict';
import { selectYoutubeClipFormats, selectYoutubeClipProgressive } from './youtube-clip-formats.js';

const source = { ext: 'webm', protocol: 'https', filesize: 5000, url: 'https://rr1.googlevideo.com/video' };
const video = { ...source, vcodec: 'vp9', acodec: 'none', height: 360 };
const audio = { ...source, vcodec: 'none', acodec: 'opus', abr: 128 };

test('selects compatible separate progressive tracks within requested height', () => {
    const better = { ...video, height: 720 };
    assert.deepEqual(selectYoutubeClipFormats([better, audio, video], 360), { video, audio });
    assert.deepEqual(selectYoutubeClipFormats([better, audio, video], 720), { video: better, audio });
    const drc = { ...audio, format_id: '251-drc', abr: 140 };
    assert.deepEqual(selectYoutubeClipFormats([video, drc, audio], 360), { video, audio });
    const tooLarge = { ...better, height: 1080, filesize: 0x80000000 };
    assert.deepEqual(selectYoutubeClipFormats([tooLarge, better, audio], 1080), { video: better, audio });
});

test('does not accept incompatible or unverifiable source tracks', () => {
    for (const bad of [
        { ...video, vcodec: 'avc1.4d401e' },
        { ...video, protocol: 'm3u8_native' },
        { ...video, filesize: undefined, filesize_approx: 5000 },
        { ...video, url: 'http://cdn.example/video' },
        { ...video, url: 'https://cdn.example/video' },
        { ...video, height: 1080 },
    ]) assert.equal(selectYoutubeClipFormats([bad, audio], 360), null);
    assert.equal(selectYoutubeClipFormats([video, { ...audio, acodec: 'aac' }], 360), null);
});

test('selects the best progressive H.264/AAC MP4 within requested height for server clips', () => {
    const muxed = { ext: 'mp4', protocol: 'https', vcodec: 'avc1.42001E', acodec: 'mp4a.40.2', height: 360, tbr: 500,
        url: 'https://rr1.googlevideo.com/muxed' };
    const hd = { ...muxed, height: 720, tbr: 1500 };
    assert.equal(selectYoutubeClipProgressive([muxed, hd], 360), muxed);
    assert.equal(selectYoutubeClipProgressive([muxed, hd], 1080), hd);
    // Separate tracks are not progressive formats.
    assert.equal(selectYoutubeClipProgressive([video, audio], 1080), null);
    for (const bad of [
        { ...muxed, acodec: 'none' },
        { ...muxed, vcodec: 'vp9' },
        { ...muxed, protocol: 'm3u8_native' },
        { ...muxed, url: 'https://cdn.example/muxed' },
        { ...muxed, height: 1080 },
    ]) assert.equal(selectYoutubeClipProgressive([bad], 720), null);
    assert.equal(selectYoutubeClipProgressive(undefined, 720), null);
});
