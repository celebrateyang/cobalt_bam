import { z } from "zod";
import { normalizeURL } from "./url.js";

export const apiSchema = z.object({
    url: z.string()
          .min(1)
          .transform(url => normalizeURL(url)),

    audioBitrate: z.enum(
        ["320", "256", "128", "96", "64", "8"]
    ).default("128"),

    audioFormat: z.enum(
        ["best", "mp3", "ogg", "wav", "opus"]
    ).default("mp3"),

    downloadMode: z.enum(
        ["auto", "audio", "mute"]
    ).default("auto"),

    filenameStyle: z.enum(
        ["classic", "pretty", "basic", "nerdy"]
    ).default("basic"),

    youtubeVideoCodec: z.enum(
        ["h264", "av1", "vp9"]
    ).default("h264"),

    youtubeVideoContainer: z.enum(
        ["auto", "mp4", "webm", "mkv"]
    ).default("auto"),

    videoQuality: z.enum(
        ["max", "4320", "2160", "1440", "1080", "720", "480", "360", "240", "144"]
    ).default("1080"),

    localProcessing: z.enum(
        ["disabled", "preferred", "forced"]
    ).default("disabled"),

    batch: z.boolean().default(false),

    youtubeClip: z.object({
        start: z.number().int().safe().nonnegative(),
        end: z.number().int().safe().positive(),
        // "server": the upstream cuts the clip with stream copy (keyframe start)
        // and returns one tunnel. Absent: the retained browser source flow.
        mode: z.literal("server").optional(),
    }).strict().refine(value => value.end > value.start).optional(),

    // The browser can offer one-hour episodes: a YouTube video over one hour is
    // then answered with its duration instead of starting a complete download.
    youtubeOfferSplit: z.literal(true).optional(),

    // The browser did not choose a quality explicitly. A very large YouTube
    // merge may then use a lower height so long videos finish reliably.
    youtubeAutoQuality: z.boolean().default(false),

    // A phone's own size limit for youtubeAutoQuality (bytes). The server
    // clamps it; it also enables the 360p tier for very large videos.
    youtubeAutoQualityMaxBytes: z.number().int().safe().positive().optional(),

    // Explicit opt-in for a single, long YouTube video in progressive MP4.
    youtubeFull360: z.literal(true).optional(),

    // Explicit product action: download only the submitted Bilibili video/page
    // through a single progressive MP4 URL instead of the browser merge queue.
    bilibiliDirectBridge: z.boolean().default(false),
    confirmDirectPoints: z.boolean().optional(),

    // Stable browser queue identity used to make points holds idempotent
    // across network retries and manual queue resumes.
    queueId: z.string()
              .trim()
              .min(1)
              .max(120)
              .regex(/^[0-9a-zA-Z_-]+$/)
              .optional(),

    filenameTitle: z.string()
                    .trim()
                    .min(1)
                    .max(300)
                    .optional(),

    youtubeDubLang: z.string()
                     .min(2)
                     .max(8)
                     .regex(/^[0-9a-zA-Z\-]+$/)
                     .optional(),

    subtitleLang: z.string()
                     .min(2)
                     .max(8)
                     .regex(/^[0-9a-zA-Z\-]+$/)
                     .optional(),

    disableMetadata: z.boolean().default(false),

    allowH265: z.boolean().default(false),
    convertGif: z.boolean().default(true),
    tiktokFullAudio: z.boolean().default(false),

    alwaysProxy: z.boolean().default(false),

    youtubeHLS: z.boolean().default(false),
    youtubeBetterAudio: z.boolean().default(false),
})
.strict();
