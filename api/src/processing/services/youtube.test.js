import test from "node:test";
import assert from "node:assert/strict";

import createFilename from "../create-filename.js";
import { buildYoutubeResult, parseYtDlpError, shouldRetryYoutubeAndroid } from "./youtube.js";
import { env } from "../../config.js";
import { createResponse } from '../request.js';

const mediaUrl = (itag) =>
    `https://rr.example.googlevideo.com/videoplayback?itag=${itag}&c=VISIONOS`;

test('clip extraction uses trusted source duration and rejects unsupported modes and formats', () => {
    const formats = [
        { ext: 'webm', protocol: 'https', filesize: 1000, url: mediaUrl(243), vcodec: 'vp9', acodec: 'none', height: 360 },
        { ext: 'webm', protocol: 'https', filesize: 900, url: mediaUrl(251), vcodec: 'none', acodec: 'opus' },
    ];
    const info = { title: 'Clip', duration: 20000, formats };
    const o = { id: 'video-id', youtubeClip: { start: 15000, end: 15030, sourceDuration: 999999 } };
    const result = buildYoutubeResult({ info, o, targetQuality: 360 });
    assert.equal(result.duration, 30);
    assert.deepEqual(result.youtubeClip, { version: 2, start: 15000, end: 15030, sourceDuration: 20000, height: 360 });
    assert.deepEqual(result.urls, formats.map(format => format.url));
    const response = createResponse('local-processing', { type: 'merge', service: 'youtube',
        url: result.urls, filename: result.filename, youtubeClip: result.youtubeClip,
        duration: result.duration, frontendProcessing: 'direct' }).body;
    assert.deepEqual(response.tunnel, []);
    assert.deepEqual(response.source.urls, result.urls);
    assert.equal(response.fallback, undefined);
    assert.equal(buildYoutubeResult({ info: { ...info, duration: 15020 }, o, targetQuality: 360 }).error, 'youtube.clip.invalid');
    assert.equal(buildYoutubeResult({ info, o: { ...o, isAudioOnly: true }, targetQuality: 360 }).error, 'youtube.clip.unsupported');
    assert.equal(buildYoutubeResult({ info: { ...info, formats: [] }, o, targetQuality: 360 }).error, 'youtube.clip.unsupported');
});

test('server clip falls back to a progressive MP4 when no WebM tracks exist', () => {
    const formats = [
        { format_id: '18', ext: 'mp4', protocol: 'https', filesize: null, filesize_approx: 798781959,
            url: mediaUrl(18), vcodec: 'avc1.42001E', acodec: 'mp4a.40.2', height: 360 },
    ];
    const info = { title: 'Game', duration: 11750, formats };
    const o = { id: 'video-id', youtubeClip: { start: 3600, end: 3660, mode: 'server' } };
    const result = buildYoutubeResult({ info, o, targetQuality: 720 });
    assert.equal(result.type, 'youtubeServerClip');
    assert.deepEqual(result.urls, [mediaUrl(18)]);
    assert.equal(result.youtubeClip.height, 360);
    assert.ok(result.filename.endsWith('.mp4'));
    // The browser clip path still requires separate WebM tracks.
    assert.equal(buildYoutubeResult({ info, o: { ...o, youtubeClip: { start: 3600, end: 3660 } }, targetQuality: 720 }).error,
        'youtube.clip.unsupported');
    assert.equal(buildYoutubeResult({ info, o, targetQuality: 240 }).error, 'youtube.clip.unsupported');
});

test('server audio clip uses the original audio track, or the smallest progressive MP4', () => {
    const track = { ext: 'webm', protocol: 'https', vcodec: 'none', acodec: 'opus', abr: 130 };
    const formats = [
        { ...track, format_id: '251-0', url: mediaUrl(1), language_preference: -1, abr: 160 },
        { ...track, format_id: '251-drc', url: mediaUrl(2), language_preference: 10, abr: 140 },
        { ...track, format_id: '251-1', url: mediaUrl(3), language_preference: 10 },
        { ...track, format_id: '140', ext: 'm4a', acodec: 'mp4a.40.2', url: mediaUrl(4), language_preference: 10 },
    ];
    const info = { title: 'Talk', duration: 11750, formats };
    const o = { id: 'video-id', isAudioOnly: true, youtubeClip: { start: 3600, end: 3660, mode: 'server' } };
    const result = buildYoutubeResult({ info, o, targetQuality: 1080 });
    assert.deepEqual(result.urls, [mediaUrl(3)]);
    assert.equal(result.bestAudio, 'opus');
    assert.deepEqual(result.youtubeClip, { version: 3, start: 3600, end: 3660, sourceDuration: 11750, audioOnly: true });
    const muxed = { ext: 'mp4', protocol: 'https', vcodec: 'avc1.42001E', acodec: 'mp4a.40.2' };
    const fallback = buildYoutubeResult({ info: { ...info, formats: [
        { ...muxed, url: mediaUrl(22), height: 720 }, { ...muxed, url: mediaUrl(18), height: 360 }] }, o, targetQuality: 1080 });
    assert.deepEqual(fallback.urls, [mediaUrl(18)]);
    assert.equal(fallback.bestAudio, 'm4a');
    assert.equal(buildYoutubeResult({ info: { ...info, formats: [] }, o, targetQuality: 1080 }).error, 'youtube.clip.unsupported');
});

test('offers splitting only for unmuted videos over one hour, and cuts clips from at most ten hours', () => {
    const build = (duration, o) => buildYoutubeResult({ info: { title: 'Long', duration, formats: [] },
        o: { id: 'video-id', ...o }, targetQuality: 720 });
    assert.deepEqual(build(3601, { offerSplit: true }), { error: 'youtube.long_video', sourceDuration: 3601 });
    assert.notEqual(build(3600, { offerSplit: true }).error, 'youtube.long_video');
    assert.notEqual(build(3601, {}).error, 'youtube.long_video');
    assert.notEqual(build(3601, { offerSplit: true, isAudioMuted: true }).error, 'youtube.long_video');
    assert.equal(build(env.durationLimit + 1, { offerSplit: true }).error, 'content.too_long');
    const youtubeClip = { start: 0, end: 60, mode: 'server' };
    assert.equal(build(36000, { youtubeClip }).error, 'youtube.clip.unsupported');
    assert.equal(build(36001, { youtubeClip }).error, 'youtube.clip.invalid');
});

test("rejects active and upcoming live streams without rejecting completed broadcasts", () => {
    for (const info of [{ is_live: true }, { live_status: "is_live" }, { live_status: "is_upcoming" }]) {
        assert.equal(buildYoutubeResult({ info, o: { id: "video-id" } }).error, "content.video.live");
    }
    const completed = buildYoutubeResult({ info: { live_status: "was_live", formats: [] }, o: { id: "video-id" }, targetQuality: 1080 });
    assert.notEqual(completed.error, "content.video.live");
});

const hlsUrl = (itag) =>
    `https://manifest.googlevideo.com/api/manifest/hls_playlist/itag/${itag}/playlist/index.m3u8`;

test("recognizes explicit YouTube regional restrictions before generic unavailability", () => {
    for (const message of [
        "ERROR: [youtube] trSabcA4How: The uploader has not made this video available in your country\nThis video is available in Turkey.",
        "ERROR: Video unavailable. This video is not available in your country",
        "Video unavailable. This video is blocked in your region",
        "This video is geo-restricted",
        "This video is region locked",
    ]) {
        assert.equal(parseYtDlpError(message), "content.video.region");
    }
});

test("does not guess regional restrictions from ambiguous YouTube failures", () => {
    for (const [message, expected] of [
        ["Video unavailable", "content.video.unavailable"],
        ["This video is unavailable", "content.video.unavailable"],
        ["Private video", "content.video.private"],
        ["ERROR: [youtube] rw7xGeckL1w: This video is available to this channel's members on level: Gold (or any higher level). Join this channel to get access to members-only content and other exclusive perks.", "content.video.members"],
        ["ERROR: [youtube] x: Join this channel to get access to members-only content like this video, and other exclusive perks.", "content.video.members"],
        ["Sign in to confirm your age", "content.video.age"],
        ["Sign in to confirm you're not a bot", "youtube.login"],
        ["HTTP Error 403: Forbidden", "fetch.fail"],
        ["Unable to download webpage: timeout", "fetch.fail"],
        ["This video is not available", "fetch.fail"],
        ["", "fetch.fail"],
    ]) {
        assert.equal(parseYtDlpError(message), expected);
    }
});

test("retries the specific anonymous client unavailability with Android only", () => {
    assert.equal(shouldRetryYoutubeAndroid({ error: "fetch.fail", message:
        "ERROR: [youtube] gCOPz6iUewY: This video is not available\n" }), true);
    for (const input of [
        { error: "fetch.fail", message: "This video is not available", cookieHeader: "cookie" },
        { error: "content.video.region", message: "This video is not available in your country" },
        { error: "youtube.login", message: "Sign in to confirm you're not a bot" },
        { error: "youtube.timeout", message: "This video is not available" },
        { error: "fetch.fail", message: "HTTP Error 403: Forbidden" },
    ]) assert.equal(shouldRetryYoutubeAndroid(input), false);
});

const buildResult = (formats, overrides = {}, targetQuality = 1080) => buildYoutubeResult({
    info: {
        id: "video-id",
        title: "Codec fallback",
        duration: 30,
        formats,
    },
    o: {
        id: "video-id",
        codec: "av1",
        container: "auto",
        isAudioOnly: false,
        isAudioMuted: false,
        ...overrides,
    },
    requestClientIp: "",
    targetQuality,
});

const dubbedAudio = (id, language, preference, overrides = {}) => ({
    format_id: id, ext: "m4a", tbr: 129.472,
    vcodec: "none", acodec: "mp4a.40.2", url: mediaUrl(id),
    language, language_preference: preference, ...overrides,
});

const h264Video = {
    format_id: "137", ext: "mp4", width: 1920, height: 1080, tbr: 2000,
    vcodec: "avc1.640028", acodec: "none", url: mediaUrl("137"),
};


test("reports a broadcast that is still being processed as live instead of a fetch failure", () => {
    const audio = dubbedAudio("140", "en", 10);
    const live = { ...h264Video, url: `${mediaUrl('137')}&source=yt_live_broadcast&live=1` };
    const processing = buildYoutubeResult({ info: { live_status: "post_live", formats: [live, audio] }, o: { id: "video-id" }, targetQuality: 1080 });
    assert.equal(processing.error, "content.video.live");
    const replay = buildYoutubeResult({ info: { live_status: "post_live", duration: 60, formats: [h264Video, audio] }, o: { id: "video-id" }, targetQuality: 1080 });
    assert.equal(replay.error, undefined);
});

test("excludes unknown-length live media URLs while allowing ordinary replay formats", () => {
    const live = { ...h264Video, url: `${mediaUrl('137')}&source=yt_live_broadcast&live=1` };
    const audio = dubbedAudio("140", "en", 10);
    assert.equal(buildResult([live, audio], { codec: "h264" }).error, "youtube.no_matching_format");
    const replay = buildResult([live, h264Video, audio], { codec: "h264" });
    assert.equal(replay.error, undefined);
    assert.equal(replay.urls[0], h264Video.url);
});

test("preserves the Spanish original in tJn2Xg21zik instead of the first equal-bitrate English dub", () => {
    for (const isAudioOnly of [false, true]) {
        const result = buildResult([
            h264Video,
            dubbedAudio("140-0", "en-US", -1),
            dubbedAudio("140-1", "pt-BR", -1),
            dubbedAudio("140-2", "es-US", 10),
        ], { codec: "h264", isAudioOnly });
        assert.equal(result.error, undefined);
        assert.equal(result.originalRequest.itag.audio, "140-2");
        assert.equal(result.type, isAudioOnly ? "proxy" : "merge");
    }
});

test("original audio takes precedence over a higher-bitrate default dub", () => {
    const result = buildResult([
        h264Video,
        dubbedAudio("english-default", "en", 5, { tbr: 320 }),
        dubbedAudio("spanish-original", "es", 10, { tbr: 64 }),
    ], { codec: "h264" });
    assert.equal(result.originalRequest.itag.audio, "spanish-original");
});

test("does not promote audio description in the original language", () => {
    const result = buildResult([
        h264Video,
        dubbedAudio("es-description", "es", -10, { tbr: 320 }),
        dubbedAudio("es-original", "es", 10, { tbr: 64 }),
    ], { codec: "h264" });
    assert.equal(result.originalRequest.itag.audio, "es-original");
});

test("recognizes original notes and propagates original language across codec variants", () => {
    const result = buildResult([
        h264Video,
        dubbedAudio("english", "en-US", 5),
        dubbedAudio("spanish-opus", "es-US", -1, {
            ext: "webm", acodec: "opus", format_note: "Spanish (US) original (default)",
        }),
        dubbedAudio("spanish-aac", "es-US", -1),
    ], { codec: "h264" });
    assert.equal(result.originalRequest.itag.audio, "spanish-aac");
});

test("uses extracted media language when per-format original markers are absent", () => {
    const result = buildYoutubeResult({
        info: { language: "es-US", formats: [
            h264Video, dubbedAudio("english", "en-US", -1), dubbedAudio("spanish", "es-US", -1),
        ] },
        o: { id: "video-id", codec: "h264", container: "auto" },
        requestClientIp: "", targetQuality: 1080,
    });
    assert.equal(result.originalRequest.itag.audio, "spanish");
});

test("low-resolution downloads merge original audio instead of returning a muxed dub", () => {
    const result = buildResult([
        { ...h264Video, height: 360, width: 640 },
        {
            ...dubbedAudio("18-english", "en", 5), ext: "mp4",
            vcodec: "avc1.42001E", height: 360, width: 640,
        },
        dubbedAudio("140-spanish", "es", 10),
    ], { codec: "h264" }, 360);
    assert.equal(result.type, "merge");
    assert.equal(result.originalRequest.itag.audio, "140-spanish");
});

test("audio-only muxed fallback preserves the original track", () => {
    const result = buildResult([
        { ...dubbedAudio("en-muxed", "en", 5), ext: "mp4", vcodec: "avc1.42001E" },
        { ...dubbedAudio("es-muxed", "es", 10), ext: "mp4", vcodec: "avc1.42001E" },
    ], { codec: "h264", isAudioOnly: true });
    assert.equal(result.originalRequest.itag.audio, "es-muxed");
});

test("does not replace incompatible original audio with a compatible dub", () => {
    const result = buildResult([
        h264Video,
        dubbedAudio("en-aac", "en", 5),
        dubbedAudio("es-opus", "es", 10, { ext: "webm", acodec: "opus" }),
    ], { codec: "h264" });
    assert.equal(result.error, "youtube.no_matching_format");
});

test("unavailable HLS original does not suppress the usable default track", () => {
    const result = buildResult([
        dubbedAudio("es-hls", "es", 10, { url: hlsUrl("es"), protocol: "m3u8_native" }),
        dubbedAudio("english-default", "en", 5),
    ], { isAudioOnly: true });
    assert.equal(result.originalRequest.itag.audio, "english-default");
});

test("muted downloads do not discard muxed video based on its audio language", () => {
    const result = buildResult([
        { ...dubbedAudio("18-en", "en", 5), ext: "mp4", vcodec: "avc1.42001E", height: 360 },
        dubbedAudio("es-original", "es", 10),
    ], { codec: "h264", isAudioMuted: true }, 360);
    assert.equal(result.originalRequest.itag.video, "18-en");
});

test("exposes the selected audio size before downloading", () => {
    const result = buildResult([{
        format_id: "140", ext: "m4a", vcodec: "none", acodec: "mp4a.40.2",
        filesize: 157100000, url: mediaUrl("140"),
    }], { isAudioOnly: true });
    assert.equal(result.estimatedSizeBytes, 157100000);
    assert.equal(result.estimatedSizeSource, "metadata");
});

test("rejects over-limit YouTube media before selecting formats, including audio and mute", () => {
    for (const mode of [{}, { isAudioOnly: true }, { isAudioMuted: true }]) {
        const result = buildYoutubeResult({
            info: { duration: env.durationLimit + 1 },
            o: { id: "long-video", ...mode },
            requestClientIp: "",
            targetQuality: 720,
        });
        assert.deepEqual(result, { error: "content.too_long", sourceDuration: env.durationLimit + 1 });
    }
});

test("allows YouTube media exactly at the duration limit", () => {
    const result = buildYoutubeResult({
        info: {
            duration: env.durationLimit,
            formats: [{
                format_id: "18", ext: "mp4", width: 640, height: 360,
                vcodec: "avc1.42001E", acodec: "mp4a.40.2", url: mediaUrl("18"),
            }],
        },
        o: { id: "boundary-video", codec: "h264", container: "mp4" },
        requestClientIp: "",
        targetQuality: 360,
    });
    assert.equal(result.error, undefined);
    assert.equal(result.duration, env.durationLimit);
});

test("falls back from unavailable AV1 to VP9", () => {
    const result = buildResult([
        {
            format_id: "248",
            ext: "webm",
            width: 1920,
            height: 1080,
            tbr: 2500,
            vcodec: "vp9",
            acodec: "none",
            url: mediaUrl("248"),
        },
        {
            format_id: "251",
            ext: "webm",
            tbr: 130,
            vcodec: "none",
            acodec: "opus",
            url: mediaUrl("251"),
        },
    ]);

    assert.equal(result.error, undefined);
    assert.equal(result.type, "merge");
    assert.deepEqual(result.originalRequest.itag, {
        video: "248",
        audio: "251",
    });
    assert.equal(result.filenameAttributes.extension, "webm");
    assert.equal(result.filenameAttributes.youtubeFormat, "vp9");
    assert.equal(
        createFilename(result.filenameAttributes, "classic", false, false),
        "Codec fallback_youtube_video-id_1920x1080_vp9.webm",
    );
});

test("writes AV1 with Opus as WebM instead of an AV1 MP4", () => {
    const result = buildResult([
        {
            format_id: "399",
            ext: "mp4",
            width: 1920,
            height: 1080,
            tbr: 2200,
            vcodec: "av01.0.08M.08",
            acodec: "none",
            url: mediaUrl("399"),
        },
        {
            format_id: "140",
            ext: "m4a",
            tbr: 130,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: mediaUrl("140"),
        },
        {
            format_id: "251",
            ext: "webm",
            tbr: 130,
            vcodec: "none",
            acodec: "opus",
            url: mediaUrl("251"),
        },
    ]);

    assert.equal(result.error, undefined);
    assert.equal(result.type, "merge");
    assert.deepEqual(result.originalRequest.itag, {
        video: "399",
        audio: "251",
    });
    assert.equal(result.filenameAttributes.extension, "webm");
    assert.equal(result.filenameAttributes.youtubeFormat, "av1");
});

test("treats an explicit MP4 request as H.264 plus AAC", () => {
    const result = buildResult([
        {
            format_id: "399",
            ext: "mp4",
            width: 1920,
            height: 1080,
            tbr: 2200,
            vcodec: "av01.0.08M.08",
            acodec: "none",
            url: mediaUrl("399"),
        },
        {
            format_id: "137",
            ext: "mp4",
            width: 1920,
            height: 1080,
            tbr: 4000,
            vcodec: "avc1.640028",
            acodec: "none",
            url: mediaUrl("137"),
        },
        {
            format_id: "140",
            ext: "m4a",
            tbr: 130,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: mediaUrl("140"),
        },
    ], {
        codec: "av1",
        container: "mp4",
    });

    assert.equal(result.error, undefined);
    assert.equal(result.type, "merge");
    assert.deepEqual(result.originalRequest.itag, {
        video: "137",
        audio: "140",
    });
    assert.equal(result.filenameAttributes.extension, "mp4");
    assert.equal(result.filenameAttributes.youtubeFormat, "h264");
});

test("does not silently fall back from H.264 to VP9", () => {
    const result = buildResult([
        {
            format_id: "248",
            ext: "webm",
            width: 1920,
            height: 1080,
            tbr: 2500,
            vcodec: "vp9",
            acodec: "none",
            url: mediaUrl("248"),
        },
        {
            format_id: "251",
            ext: "webm",
            tbr: 130,
            vcodec: "none",
            acodec: "opus",
            url: mediaUrl("251"),
        },
    ], {
        codec: "h264",
    });

    assert.equal(result.error, "youtube.no_matching_format");
});

test("caps compatible H.264 MP4 output at 1080p", () => {
    const result = buildResult([
        {
            format_id: "h264-2160",
            ext: "mp4",
            width: 3840,
            height: 2160,
            tbr: 9000,
            vcodec: "avc1.640033",
            acodec: "none",
            url: mediaUrl("h264-2160"),
        },
        {
            format_id: "137",
            ext: "mp4",
            width: 1920,
            height: 1080,
            tbr: 4000,
            vcodec: "avc1.640028",
            acodec: "none",
            url: mediaUrl("137"),
        },
        {
            format_id: "140",
            ext: "m4a",
            tbr: 130,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: mediaUrl("140"),
        },
    ], {
        codec: "h264",
    }, 2160);

    assert.equal(result.error, undefined);
    assert.equal(result.originalRequest.itag.video, "137");
    assert.equal(result.filenameAttributes.resolution, "1920x1080");
    assert.equal(result.filenameAttributes.extension, "mp4");
    assert.equal(result.filenameAttributes.youtubeFormat, "h264");
});

test("prefers a range-downloadable MP4 over a higher-scoring HLS video format", () => {
    const result = buildResult([
        {
            format_id: "270",
            ext: "mp4",
            // Some extractor versions report an HTTPS protocol even though the
            // URL itself is still an HLS manifest.
            protocol: "https",
            width: 1920,
            height: 1080,
            tbr: 2509.399,
            vcodec: "avc1.640028",
            acodec: "none",
            url: hlsUrl("270"),
        },
        {
            format_id: "137",
            ext: "mp4",
            protocol: "https",
            width: 1920,
            height: 1080,
            tbr: 229.037,
            vcodec: "avc1.640028",
            acodec: "none",
            url: mediaUrl("137"),
        },
        {
            format_id: "140",
            ext: "m4a",
            protocol: "https",
            tbr: 129.474,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: mediaUrl("140"),
        },
    ], {
        codec: "h264",
    });

    assert.equal(result.error, undefined);
    assert.equal(result.type, "merge");
    assert.deepEqual(result.originalRequest.itag, {
        video: "137",
        audio: "140",
    });
});

test("does not use an HLS audio playlist as a local-processing input", () => {
    const result = buildResult([
        {
            format_id: "hls-audio",
            ext: "m4a",
            protocol: "m3u8_native",
            tbr: 256,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: hlsUrl("hls-audio"),
        },
        {
            format_id: "140",
            ext: "m4a",
            protocol: "https",
            tbr: 129.474,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: mediaUrl("140"),
        },
    ], {
        isAudioOnly: true,
        codec: "h264",
    });

    assert.equal(result.error, undefined);
    assert.equal(result.type, "proxy");
    assert.equal(result.originalRequest.itag.audio, "140");
});

test("rejects HLS-only inputs instead of downloading a playlist as media", () => {
    const result = buildResult([
        {
            format_id: "270",
            ext: "mp4",
            protocol: "m3u8_native",
            width: 1920,
            height: 1080,
            tbr: 2509.399,
            vcodec: "avc1.640028",
            acodec: "none",
            url: hlsUrl("270"),
        },
        {
            format_id: "hls-audio",
            ext: "m4a",
            protocol: "m3u8_native",
            tbr: 256,
            vcodec: "none",
            acodec: "mp4a.40.2",
            url: hlsUrl("hls-audio"),
        },
    ], {
        codec: "h264",
    });

    assert.equal(result.error, "youtube.no_matching_format");
});

test("lowers a very large merge to 720p only when quality is automatic", () => {
    const formats = [
        { format_id: '137', ext: 'mp4', protocol: 'https', filesize: 2302312228, url: mediaUrl(137),
            vcodec: 'avc1.640028', acodec: 'none', height: 1080, width: 1438, tbr: 2153.37 },
        { format_id: '136', ext: 'mp4', protocol: 'https', filesize: 610480780, url: mediaUrl(136),
            vcodec: 'avc1.4D401F', acodec: 'none', height: 720, width: 958, tbr: 570.987 },
        { format_id: '140', ext: 'm4a', protocol: 'https', filesize: 138427857, url: mediaUrl(140),
            vcodec: 'none', acodec: 'mp4a.40.2', tbr: 129.471 },
    ];
    const info = { title: 'Concert', duration: 8553, formats };

    const explicit = buildYoutubeResult({ info, o: { id: 'video-id' }, targetQuality: 1080 });
    assert.deepEqual(explicit.urls, [mediaUrl(137), mediaUrl(140)]);
    assert.equal(explicit.youtubeAutoQuality, undefined);

    const automatic = buildYoutubeResult({ info, o: { id: 'video-id', autoQuality: true }, targetQuality: 1080 });
    assert.deepEqual(automatic.urls, [mediaUrl(136), mediaUrl(140)]);
    assert.equal(automatic.estimatedSizeBytes, 610480780 + 138427857);
    assert.deepEqual(automatic.youtubeAutoQuality, {
        fromHeight: 1080, toHeight: 720, fromEstimatedSizeBytes: 2302312228 + 138427857,
        toEstimatedSizeBytes: 610480780 + 138427857,
    });
    const response = createResponse('local-processing', {
        type: 'merge', service: 'youtube', url: automatic.urls, filename: 'Concert.mp4',
        youtubeAutoQuality: automatic.youtubeAutoQuality, duration: automatic.duration,
    }).body;
    assert.deepEqual(response.youtubeAutoQuality, automatic.youtubeAutoQuality);

    // A file under the limit keeps the requested quality.
    const short = buildYoutubeResult({
        info: { ...info, duration: 1800, formats: formats.map(f => ({ ...f, filesize: Math.round(f.filesize / 5) })) },
        o: { id: 'video-id', autoQuality: true }, targetQuality: 1080,
    });
    assert.deepEqual(short.urls, [mediaUrl(137), mediaUrl(140)]);
    assert.equal(short.youtubeAutoQuality, undefined);
});

test("a phone limit lowers to 720p, and to progressive 360p when 720p is still too large", () => {
    const MB = 1024 * 1024;
    const formats = (scale) => [
        { format_id: '137', ext: 'mp4', protocol: 'https', filesize: 500 * MB * scale, url: mediaUrl(137),
            vcodec: 'avc1.640028', acodec: 'none', height: 1080, width: 1920, tbr: 2600 },
        { format_id: '136', ext: 'mp4', protocol: 'https', filesize: 230 * MB * scale, url: mediaUrl(136),
            vcodec: 'avc1.4D401F', acodec: 'none', height: 720, width: 1280, tbr: 1200 },
        { format_id: '18', ext: 'mp4', protocol: 'https', filesize: 60 * MB * scale, url: mediaUrl(18),
            vcodec: 'avc1.42001E', acodec: 'mp4a.40.2', height: 360, width: 640, tbr: 400 },
        { format_id: '140', ext: 'm4a', protocol: 'https', filesize: 20 * MB * scale, url: mediaUrl(140),
            vcodec: 'none', acodec: 'mp4a.40.2', tbr: 129 },
    ];
    const phone = { id: 'video-id', autoQuality: true, autoQualityMaxBytes: 200 * MB };

    // 1080p 520 MB > 200 MB; 720p 250 MB <= 400 MB: 720p merge.
    const medium = buildYoutubeResult({ info: { title: 'Talk', duration: 1200, formats: formats(1) }, o: phone, targetQuality: 1080 });
    assert.equal(medium.type, 'merge');
    assert.deepEqual(medium.urls, [mediaUrl(136), mediaUrl(140)]);
    assert.deepEqual(medium.youtubeAutoQuality, {
        fromHeight: 1080, toHeight: 720, fromEstimatedSizeBytes: 520 * MB, toEstimatedSizeBytes: 250 * MB,
    });

    // 720p 500 MB > 400 MB: the single 360p MP4, with 720p offered.
    const long = buildYoutubeResult({ info: { title: 'Talk', duration: 2400, formats: formats(2) }, o: phone, targetQuality: 1080 });
    assert.equal(long.type, 'proxy');
    assert.equal(long.urls, mediaUrl(18));
    assert.deepEqual(long.youtubeAutoQuality, {
        fromHeight: 1080, toHeight: 360, fromEstimatedSizeBytes: 1040 * MB, toEstimatedSizeBytes: 120 * MB,
        alternatives: [{ height: 720, estimatedSizeBytes: 500 * MB }],
    });

    // Under the phone limit nothing changes; desktop keeps the 1.5 GB limit.
    const small = buildYoutubeResult({ info: { title: 'Talk', duration: 300, formats: formats(0.25) }, o: phone, targetQuality: 1080 });
    assert.deepEqual(small.urls, [mediaUrl(137), mediaUrl(140)]);
    const desktop = buildYoutubeResult({ info: { title: 'Talk', duration: 2400, formats: formats(2) },
        o: { id: 'video-id', autoQuality: true }, targetQuality: 1080 });
    assert.deepEqual(desktop.urls, [mediaUrl(137), mediaUrl(140)]);
});
