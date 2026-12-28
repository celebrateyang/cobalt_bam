import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { mkdtemp, writeFile, rm } from "node:fs/promises";

import { getCookie } from "../cookie/manager.js";
import { sanitizeString } from "../create-filename.js";
import { exceedsYoutubeDurationLimit } from "../youtube-duration.js";
import { estimateYoutubeSize } from "../youtube-size.js";
import {
    resolveAutoQualityMaxBytes,
    shouldLowerYoutubeQuality,
    shouldUseLowYoutubeTier,
    YOUTUBE_AUTO_QUALITY_LOW_TARGET,
    YOUTUBE_AUTO_QUALITY_TARGET,
} from "../youtube-auto-quality.js";
import { waitForYoutubeMedia } from "../youtube-availability.js";
import { validateYoutubeClipRange, YOUTUBE_CLIP_SOURCE_LIMIT_SECONDS, YOUTUBE_LONG_VIDEO_SECONDS } from "../youtube-clip-range.js";
import { selectYoutubeClipAudio, selectYoutubeClipFormats, selectYoutubeClipProgressive } from "../youtube-clip-formats.js";
import { selectYoutubeFull360 } from "../youtube-full360.js";
import { env } from "../../config.js";

const DEFAULT_TIMEOUT_MS = 45000;
const MIN_GOOD_URL_SCORE = -140;
const MIN_PICKER_URL_SCORE = -180;
const MAX_CANDIDATE_LOGS = 10;
const MAX_PICKER_ITEMS_PER_GROUP = 6;

const normalizeIp = (value) => {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed) return "";

    const first = trimmed.split(",")[0].trim();
    if (!first) return "";

    if (first.startsWith("::ffff:")) {
        return first.slice("::ffff:".length).toLowerCase();
    }

    return first.toLowerCase();
};

const parseNumber = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
};

const parseHeight = (format) => {
    const direct = parseNumber(format?.height);
    if (direct > 0) return direct;

    const note = typeof format?.format_note === "string" ? format.format_note : "";
    const match = note.match(/(\d{3,4})p/i);
    return match ? parseNumber(match[1]) : 0;
};

const parseFileSize = (format) => {
    return parseNumber(format?.filesize || format?.filesize_approx);
};

const formatSizeLabel = (bytes) => {
    const size = parseNumber(bytes);
    if (size <= 0) return undefined;

    const mb = size / (1024 * 1024);
    if (mb >= 100) return `${mb.toFixed(0)}MB`;
    if (mb >= 10) return `${mb.toFixed(1)}MB`;
    return `${mb.toFixed(2)}MB`;
};

const getUrlAccessibilityScore = (rawUrl, requestClientIp) => {
    if (typeof rawUrl !== "string" || !rawUrl) return Number.NEGATIVE_INFINITY;

    try {
        const parsed = new URL(rawUrl);
        let score = 0;

        const ipBypass = String(parsed.searchParams.get("ipbypass") || "").toLowerCase();
        const hasIpParam = parsed.searchParams.has("ip");
        const boundIp = normalizeIp(parsed.searchParams.get("ip") || "");
        const requestIp = normalizeIp(requestClientIp);
        const hasIpBypass = ipBypass === "yes" || ipBypass === "1" || ipBypass === "true";

        if (!hasIpParam) {
            score += 30;
        } else if (requestIp && boundIp && requestIp === boundIp) {
            // URL is IP-bound but to the same client IP that will download it.
            score += 220;
        } else if (hasIpBypass) {
            score += 90;
        } else {
            // IP-bound URLs are usually inaccessible outside the bound IP.
            score -= 220;
        }

        const client = String(parsed.searchParams.get("c") || "").toUpperCase();
        if (client.startsWith("ANDROID")) score += 20;
        if (client.startsWith("IOS")) score -= 10;

        const rateBypass = String(parsed.searchParams.get("ratebypass") || "").toLowerCase();
        if (rateBypass === "yes" || rateBypass === "1" || rateBypass === "true") {
            score += 70;
        }

        const itag = parseNumber(parsed.searchParams.get("itag"));
        if ([18, 22].includes(itag)) score += 20;

        return score;
    } catch {
        return Number.NEGATIVE_INFINITY;
    }
};

const getBoundIpFromUrl = (rawUrl) => {
    if (typeof rawUrl !== "string" || !rawUrl) return "";

    try {
        const parsed = new URL(rawUrl);
        return normalizeIp(parsed.searchParams.get("ip") || "");
    } catch {
        return "";
    }
};

const isHlsManifestFormat = (format, rawUrl) => {
    const protocol = String(format?.protocol || "").toLowerCase();
    if (protocol.includes("m3u8") || protocol.includes("hls")) return true;

    try {
        const parsed = new URL(rawUrl);
        const pathname = parsed.pathname.toLowerCase();
        return pathname.endsWith(".m3u8")
            || pathname.includes("/manifest/hls_")
            || pathname.includes("/hls_playlist/");
    } catch {
        return false;
    }
};

const isLiveMediaUrl = (rawUrl) => {
    try {
        const url = new URL(rawUrl);
        return url.searchParams.get("live") === "1"
            || (url.searchParams.get("source") === "yt_live_broadcast"
                && url.searchParams.get("noclen") === "1");
    } catch {
        return false;
    }
};

const runProcess = (command, args, timeoutMs) => new Promise((resolve) => {
    const child = spawn(command, args, {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let finished = false;

    const done = (result) => {
        if (finished) return;
        finished = true;
        resolve(result);
    };

    const timer = setTimeout(() => {
        timedOut = true;
        try { child.kill("SIGKILL"); } catch {}
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
    });

    child.on("error", (error) => {
        clearTimeout(timer);
        done({
            code: null,
            stdout,
            stderr,
            timedOut,
            error,
        });
    });

    child.on("close", (code) => {
        clearTimeout(timer);
        done({
            code,
            stdout,
            stderr,
            timedOut,
            error: null,
        });
    });
});

let ytDlpCommandPromise = null;

const probeYtDlp = async () => {
    const configured = String(process.env.YTDLP_BIN || "").trim();
    const candidates = [];

    if (configured) {
        candidates.push({ command: configured, prefixArgs: [] });
    }

    candidates.push(
        { command: "yt-dlp", prefixArgs: [] },
        { command: "python3", prefixArgs: ["-m", "yt_dlp"] },
        { command: "python", prefixArgs: ["-m", "yt_dlp"] },
        { command: "py", prefixArgs: ["-m", "yt_dlp"] },
    );

    for (const candidate of candidates) {
        const result = await runProcess(
            candidate.command,
            [...candidate.prefixArgs, "--version"],
            6000,
        );
        if (result.code === 0) {
            console.log(
                `======> [youtube] yt-dlp runner selected: ${candidate.command} ${candidate.prefixArgs.join(" ")}`.trim(),
            );
            return candidate;
        }
    }

    return null;
};

export const resolveYtDlpCommand = async () => {
    if (!ytDlpCommandPromise) {
        ytDlpCommandPromise = probeYtDlp();
    }
    return ytDlpCommandPromise;
};

export const parseYtDlpError = (stderrText = "") => {
    const stderr = String(stderrText).toLowerCase();

    // YouTube/yt-dlp may prefix the specific reason with "Video unavailable".
    // Only explicit geographic restrictions qualify; a generic 403 or
    // unavailable response does not establish a regional restriction.
    if (/\b(?:not made (?:this|the) video available in your country|(?:this video is |video is |content is )?(?:not available|unavailable|blocked) in your (?:country|region)|(?:geo|region)[ -](?:restricted|blocked|locked))\b/.test(stderr)) {
        return "content.video.region";
    }

    if (/\bchannel['\u2019]s members\b|members-only content|join this channel to get access/.test(stderr)) {
        return "content.video.members";
    }
    if (stderr.includes("private video")) return "content.video.private";
    if (stderr.includes("sign in to confirm your age") || stderr.includes("age-restricted")) {
        return "content.video.age";
    }
    if (stderr.includes("sign in to confirm you") || stderr.includes("not a bot")) {
        return "youtube.login";
    }
    if (stderr.includes("video unavailable") || stderr.includes("this video is unavailable")) {
        return "content.video.unavailable";
    }

    return "fetch.fail";
};

// Some videos are playable with Android while yt-dlp's default client reports
// only a generic unavailability. Limit the fallback to that exact response:
// authentication, regional, timeout and network errors must retain their cause.
export const shouldRetryYoutubeAndroid = ({ error, message, cookieHeader } = {}) =>
    !cookieHeader && error === "fetch.fail"
    && /\bthis video is not available\s*$/im.test(String(message || ""));

const parseYtDlpJson = (stdoutText = "") => {
    const trimmed = String(stdoutText).trim();
    if (!trimmed) return null;

    try {
        return JSON.parse(trimmed);
    } catch {
        const lines = trimmed
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);

        for (let i = lines.length - 1; i >= 0; i -= 1) {
            try {
                return JSON.parse(lines[i]);
            } catch {}
        }
    }

    return null;
};

const parseCookieHeaderPairs = (cookieHeader = "") => {
    return String(cookieHeader)
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
            const eq = part.indexOf("=");
            if (eq <= 0) return null;
            const name = part.slice(0, eq).trim();
            const value = part.slice(eq + 1).trim();
            if (!name || !value) return null;
            return { name, value };
        })
        .filter(Boolean);
};

const buildNetscapeCookieFile = async (cookieHeader = "") => {
    const pairs = parseCookieHeaderPairs(cookieHeader);
    if (!pairs.length) return null;

    const tempDir = await mkdtemp(path.join(os.tmpdir(), "ytcookies-"));
    const filePath = path.join(tempDir, "cookies.txt");
    const expiry = Math.floor(Date.now() / 1000) + 7 * 24 * 3600;

    const lines = [
        "# Netscape HTTP Cookie File",
        "# Generated by cobalt youtube service",
    ];

    for (const { name, value } of pairs) {
        const secure = name.startsWith("__Secure-") || name.startsWith("__Host-") ? "TRUE" : "FALSE";
        lines.push(`.youtube.com\tTRUE\t/\t${secure}\t${expiry}\t${name}\t${value}`);
        lines.push(`.google.com\tTRUE\t/\t${secure}\t${expiry}\t${name}\t${value}`);
    }

    await writeFile(filePath, `${lines.join("\n")}\n`, "utf8");
    return { tempDir, filePath };
};

const pickSubtitleUrl = (info, subtitleLang) => {
    if (!subtitleLang) return undefined;

    const pools = [info?.subtitles, info?.automatic_captions].filter(Boolean);
    for (const pool of pools) {
        const keys = Object.keys(pool);
        const exact = keys.find((k) => k.toLowerCase() === subtitleLang.toLowerCase());
        const prefix = keys.find((k) => k.toLowerCase().startsWith(subtitleLang.toLowerCase()));
        const key = exact || prefix;
        if (!key) continue;

        const entries = Array.isArray(pool[key]) ? pool[key] : [];
        const selected =
            entries.find((entry) => entry?.ext === "vtt" && entry?.url)
            || entries.find((entry) => entry?.url);
        if (selected?.url) return selected.url;
    }

    return undefined;
};

const normalizeVideoCodec = (value) => {
    const codec = String(value || "").toLowerCase();
    if (!codec || codec === "none") return "";
    if (codec.includes("av01") || codec.includes("av1")) return "av1";
    if (codec.includes("vp09") || codec.includes("vp9")) return "vp9";
    if (codec.includes("avc1") || codec.includes("h264")) return "h264";
    return codec;
};

const normalizeAudioCodec = (value) => {
    const codec = String(value || "").toLowerCase();
    if (!codec || codec === "none") return "";
    if (codec.includes("mp4a") || codec.includes("aac")) return "aac";
    if (codec.includes("opus")) return "opus";
    if (codec.includes("vorbis")) return "vorbis";
    return codec;
};

const getAutoPreferredContainer = (codec) => {
    if (codec === "h264") return "mp4";
    return "webm";
};

const resolveRequestedProfile = (o, targetQuality) => {
    const requestedCodec = String(o.codec || "h264").toLowerCase();
    const containerPreference = String(o.container || "auto").toLowerCase();
    const requestedQuality = targetQuality > 0 ? targetQuality : 1080;
    const preferredCodec = containerPreference === "mp4" ? "h264" : requestedCodec;

    let effectiveQuality = requestedQuality;
    let fallbackReason = requestedCodec !== preferredCodec
        ? `${requestedCodec}_mp4_requires_h264`
        : undefined;

    if (preferredCodec === "h264" && effectiveQuality > 1080) {
        effectiveQuality = 1080;
        fallbackReason = "h264_quality_capped_to_1080";
    }

    return {
        preferredCodec,
        containerPreference,
        preferredContainer:
            containerPreference === "auto"
                ? getAutoPreferredContainer(preferredCodec)
                : containerPreference,
        requestedQuality,
        effectiveQuality,
        preferMerge: !o.isAudioOnly && !o.isAudioMuted && effectiveQuality >= 720,
        fallbackReason,
    };
};

const collectCandidates = ({ formats, requestClientIp }) => {
    return formats
        .map((format) => {
            const url = typeof format?.url === "string" ? format.url : "";
            if (!url) return null;

            const hasVideo = format?.vcodec && format.vcodec !== "none";
            const hasAudio = format?.acodec && format.acodec !== "none";

            return {
                format,
                url,
                ext: String(format?.ext || "").toLowerCase(),
                height: parseHeight(format),
                width: parseNumber(format?.width),
                tbr: parseNumber(format?.tbr || format?.vbr || format?.abr),
                fileSize: parseFileSize(format),
                directAccessScore: getUrlAccessibilityScore(url, requestClientIp),
                serverAccessScore: getUrlAccessibilityScore(url, getBoundIpFromUrl(url)),
                videoCodec: normalizeVideoCodec(format?.vcodec),
                audioCodec: normalizeAudioCodec(format?.acodec),
                hasVideo,
                hasAudio,
                rangeDownloadable: !isHlsManifestFormat(format, url) && !isLiveMediaUrl(url),
            };
        })
        .filter(Boolean);
};

const normalizeAudioLanguage = (value) => String(value || "").trim().toLowerCase();

const preferOriginalAudio = (candidates, info) => {
    // yt-dlp marks YouTube originals with language_preference=10, defaults
    // with 5, and dubs with -1. Do this before codec/bitrate scoring so a
    // slightly better dub (or an earlier equal-score format) cannot win.
    const originalLanguages = new Set(candidates
        .filter((candidate) => candidate.hasAudio && (
            parseNumber(candidate.format.language_preference) >= 10
            || /\boriginal\b/i.test(candidate.format.format_note || "")
        ))
        .map((candidate) => normalizeAudioLanguage(candidate.format.language))
        .filter(Boolean));
    const infoLanguage = normalizeAudioLanguage(info.language);
    const getPreference = (candidate) => {
        const language = normalizeAudioLanguage(candidate.format.language);
        const preference = parseNumber(candidate.format.language_preference);
        if (preference <= -10 || /\bdescriptive\b/i.test(candidate.format.format_note || "")) return -10;
        if (preference >= 10 || /\boriginal\b/i.test(candidate.format.format_note || "")
            || (language && originalLanguages.has(language))) return 10;
        if (!originalLanguages.size && language && language === infoLanguage) return 10;
        return preference;
    };
    const usableAudio = candidates.filter((candidate) => candidate.hasAudio
        && candidate.rangeDownloadable
        && Math.max(candidate.directAccessScore, candidate.serverAccessScore) > MIN_GOOD_URL_SCORE);
    if (!usableAudio.length) return candidates;

    const preferred = Math.max(...usableAudio.map(getPreference));
    return candidates.filter((candidate) => !candidate.hasAudio || getPreference(candidate) === preferred);
};

const getQualityScore = (height, targetQuality) => {
    if (targetQuality > 0 && targetQuality < 9000 && height > 0) {
        return -Math.abs(height - targetQuality) * 2;
    }

    return height * 0.2;
};

const scoreDirectCandidate = (candidate, profile) => {
    let score = candidate.directAccessScore;

    if (candidate.ext === profile.preferredContainer) score += 60;
    if (candidate.ext === "mp4") score += 20;
    if (candidate.videoCodec === profile.preferredCodec) score += 80;

    score += getQualityScore(candidate.height, profile.effectiveQuality);
    score += Math.min(candidate.tbr, 5000) / 12;
    return score;
};

const scoreMergeVideoCandidate = (candidate, profile) => {
    let score = candidate.serverAccessScore;

    if (candidate.ext === profile.preferredContainer) score += 40;
    if (candidate.videoCodec === profile.preferredCodec) score += 90;

    score += getQualityScore(candidate.height, profile.effectiveQuality);
    score += Math.min(candidate.tbr, 5000) / 12;
    return score;
};

const scoreAudioCandidate = (candidate) => {
    let score = candidate.serverAccessScore;

    if (candidate.ext === "m4a") score += 45;
    if (candidate.ext === "webm") score += 30;
    if (candidate.audioCodec === "aac") score += 20;
    if (candidate.audioCodec === "opus") score += 15;

    score += Math.min(candidate.tbr, 2000) / 8;
    return score;
};

const scoreAudioFallbackCandidate = (candidate) => {
    let score = Math.max(candidate.directAccessScore, candidate.serverAccessScore);

    if (candidate.ext === "m4a") score += 50;
    if (candidate.ext === "mp4") score += 35;
    if (candidate.ext === "webm") score += 20;
    if (candidate.audioCodec === "aac") score += 25;
    if (candidate.audioCodec === "opus") score += 15;
    if (candidate.hasVideo) score -= 20;

    score += Math.min(candidate.tbr, 2000) / 10;
    return score;
};

const logCandidates = (label, candidates, scoreKey) => {
    console.log(`======> [youtube] candidate count mode=${label} total=${candidates.length}`);
    for (let i = 0; i < Math.min(MAX_CANDIDATE_LOGS, candidates.length); i += 1) {
        const candidate = candidates[i];
        const score = Number(candidate?.[scoreKey] ?? 0);

        try {
            const parsed = new URL(candidate.url);
            console.log(
                `======> [youtube][${label} ${i + 1}] fmt=${candidate.format.format_id} ext=${candidate.ext} h=${candidate.height} tbr=${candidate.tbr} lang=${candidate.format.language || "n/a"} lang_pref=${candidate.format.language_preference ?? "n/a"} score=${score.toFixed(2)} direct=${candidate.directAccessScore.toFixed(2)} server=${candidate.serverAccessScore.toFixed(2)} c=${parsed.searchParams.get("c") || "n/a"} ip=${parsed.searchParams.get("ip") || "n/a"} ipbypass=${parsed.searchParams.get("ipbypass") || "no"}`,
            );
        } catch {
            console.log(
                `======> [youtube][${label} ${i + 1}] fmt=${candidate.format.format_id} ext=${candidate.ext} h=${candidate.height} tbr=${candidate.tbr} score=${score.toFixed(2)} direct=${candidate.directAccessScore.toFixed(2)} server=${candidate.serverAccessScore.toFixed(2)}`,
            );
        }
    }
};

const matchesContainerPreference = (candidate, containerPreference) => {
    if (containerPreference === "auto") return true;
    if (containerPreference === "mkv") return true;
    return candidate.ext === containerPreference;
};

const filterVideoCandidates = ({ candidates, mode, profile }) => {
    return candidates
        .filter((candidate) => {
            const isMuxed = candidate.hasVideo && candidate.hasAudio;
            const isVideoOnly = candidate.hasVideo && !candidate.hasAudio;

            if (mode === "muxed" && !isMuxed) return false;
            if (mode === "videoOnly" && !isVideoOnly) return false;
            // Local processing fetches complete byte ranges before merging. HLS
            // URLs are playlists rather than media files, so treating one as a
            // range-downloadable input causes partial files and futile resumes.
            if (!candidate.rangeDownloadable) return false;

            if (candidate.videoCodec !== profile.preferredCodec) return false;
            if (
                candidate.height > 0
                && profile.effectiveQuality > 0
                && profile.effectiveQuality < 9000
                && candidate.height > profile.effectiveQuality
            ) return false;

            if (mode === "muxed") {
                if (!matchesContainerPreference(candidate, profile.preferredContainer)) return false;

                if (
                    profile.preferredContainer === "mp4"
                    && (candidate.videoCodec !== "h264" || candidate.audioCodec !== "aac")
                ) return false;

                if (
                    profile.preferredContainer === "webm"
                    && !["opus", "vorbis"].includes(candidate.audioCodec)
                ) return false;
            }

            return true;
        })
        .map((candidate) => ({
            ...candidate,
            directScore: scoreDirectCandidate(candidate, profile),
            mergeScore: scoreMergeVideoCandidate(candidate, profile),
        }));
};

const filterAudioCandidates = ({ candidates }) => {
    return candidates
        .filter((candidate) => (
            candidate.hasAudio
            && !candidate.hasVideo
            && candidate.rangeDownloadable
        ))
        .map((candidate) => ({
            ...candidate,
            audioScore: scoreAudioCandidate(candidate),
        }));
};

const pickSortedDirectCandidates = ({ candidates, profile }) => {
    return filterVideoCandidates({
        candidates,
        mode: "muxed",
        profile,
    })
        .filter((candidate) => candidate.directAccessScore > MIN_GOOD_URL_SCORE)
        .sort((a, b) => b.directScore - a.directScore);
};

const pickSortedMergeVideoCandidates = ({ candidates, profile }) => {
    return filterVideoCandidates({
        candidates,
        mode: "videoOnly",
        profile,
    })
        .filter((candidate) => candidate.serverAccessScore > MIN_GOOD_URL_SCORE)
        .sort((a, b) => b.mergeScore - a.mergeScore);
};

const pickSortedAudioCandidates = ({ candidates }) => {
    return filterAudioCandidates({ candidates })
        .filter((candidate) => candidate.serverAccessScore > MIN_GOOD_URL_SCORE)
        .sort((a, b) => b.audioScore - a.audioScore);
};

const pickSortedAudioFallbackCandidates = ({ candidates }) => {
    return candidates
        .filter((candidate) => candidate.hasAudio && candidate.rangeDownloadable)
        .map((candidate) => ({
            ...candidate,
            audioFallbackScore: scoreAudioFallbackCandidate(candidate),
        }))
        .filter((candidate) =>
            Math.max(candidate.directAccessScore, candidate.serverAccessScore) > MIN_GOOD_URL_SCORE,
        )
        .sort((a, b) => b.audioFallbackScore - a.audioFallbackScore);
};

const getMergeOutputContainer = ({ videoCandidate, audioCandidate, profile }) => {
    if (profile.containerPreference === "mkv") return "mkv";

    const hasCompatibleMp4Audio = audioCandidate.audioCodec === "aac";

    if (
        profile.preferredCodec === "h264"
        && profile.containerPreference !== "webm"
        && videoCandidate.ext === "mp4"
        && hasCompatibleMp4Audio
    ) {
        return "mp4";
    }

    const hasCompatibleWebmAudio = ["opus", "vorbis"].includes(audioCandidate.audioCodec);

    if (profile.preferredCodec !== "h264" && hasCompatibleWebmAudio) {
        return "webm";
    }

    if (profile.preferredCodec === "h264") {
        return null;
    }

    if (profile.containerPreference === "mp4" || profile.containerPreference === "webm") {
        return null;
    }

    return "mkv";
};

const getPairScore = ({ videoCandidate, audioCandidate, container, profile }) => {
    let score = videoCandidate.mergeScore + audioCandidate.audioScore;

    if (container === profile.preferredContainer) score += 50;
    if (container === "mp4") score += 15;
    if (container === "webm") score += 10;

    return score;
};

const pickMergeCandidatePair = ({ videoCandidates, audioCandidates, profile }) => {
    let best = null;

    for (const videoCandidate of videoCandidates.slice(0, MAX_CANDIDATE_LOGS)) {
        for (const audioCandidate of audioCandidates.slice(0, MAX_CANDIDATE_LOGS)) {
            const outputContainer = getMergeOutputContainer({
                videoCandidate,
                audioCandidate,
                profile,
            });

            if (!outputContainer) continue;

            const pairScore = getPairScore({
                videoCandidate,
                audioCandidate,
                container: outputContainer,
                profile,
            });

            if (!best || pairScore > best.pairScore) {
                best = {
                    videoCandidate,
                    audioCandidate,
                    outputContainer,
                    pairScore,
                };
            }
        }
    }

    return best;
};

const getVideoCodecFallbackOrder = (preferredCodec) => {
    const fallbackOrder = {
        av1: ["vp9", "h264"],
        vp9: ["h264", "av1"],
        h264: [],
    };

    return [preferredCodec, ...(fallbackOrder[preferredCodec] || ["h264", "vp9", "av1"])]
        .filter((codec, index, codecs) => codec && codecs.indexOf(codec) === index);
};

const selectUsableVideoProfile = ({
    candidates,
    audioCandidates,
    o,
    targetQuality,
}) => {
    const requestedProfile = resolveRequestedProfile(o, targetQuality);

    for (const codec of getVideoCodecFallbackOrder(requestedProfile.preferredCodec)) {
        const profile = codec === requestedProfile.preferredCodec
            ? requestedProfile
            : resolveRequestedProfile({ ...o, codec }, targetQuality);
        if (codec !== requestedProfile.preferredCodec) {
            profile.fallbackReason = `${requestedProfile.preferredCodec}_unavailable_to_${codec}`;
        }

        const directCandidates = pickSortedDirectCandidates({ candidates, profile });
        const mergeVideoCandidates = pickSortedMergeVideoCandidates({ candidates, profile });
        const mergePair = o.isAudioMuted
            ? null
            : pickMergeCandidatePair({
                videoCandidates: mergeVideoCandidates,
                audioCandidates,
                profile,
            });
        const hasUsableVideo = directCandidates.length > 0
            || (o.isAudioMuted ? mergeVideoCandidates.length > 0 : Boolean(mergePair));

        if (hasUsableVideo) {
            return {
                profile,
                directCandidates,
                mergeVideoCandidates,
                mergePair,
            };
        }
    }

    return {
        profile: requestedProfile,
        directCandidates: [],
        mergeVideoCandidates: [],
        mergePair: null,
    };
};

const buildFilenameAttributes = ({
    id,
    title,
    artist,
    width,
    height,
    extension,
    videoCodec,
}) => {
    const qualityLabel = height ? `${height}p` : undefined;
    const resolution = width && height ? `${width}x${height}` : undefined;

    return {
        service: "youtube",
        id,
        title,
        titleInClassic: true,
        author: artist,
        resolution,
        qualityLabel,
        extension,
        youtubeFormat: videoCodec || (extension === "webm" ? "vp9" : "h264"),
    };
};

const runYtDlp = async ({ id, requestClientIp, cookieHeader, traceId, subtitles = false, chapters = false, androidFallback = false }) => {
    const runnerStartedAt = Date.now();
    const runner = await resolveYtDlpCommand();
    const runnerWaitMs = Date.now() - runnerStartedAt;
    if (!runner) {
        return { error: "fetch.fail", message: "yt-dlp executable not found" };
    }

    const configuredTimeout = (() => {
        const parsed = parseInt(String(process.env.YTDLP_TIMEOUT_MS || ""), 10);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
        return DEFAULT_TIMEOUT_MS;
    })();
    const timeoutMs = subtitles || chapters ? Math.min(configuredTimeout, 20000) : configuredTimeout;
    const forceIpv4 = (() => {
        const raw = String(process.env.YTDLP_FORCE_IPV4 || "true").trim().toLowerCase();
        return !["0", "false", "no", "off"].includes(raw);
    })();

    // Let yt-dlp choose YouTube clients. Nightly tracks YouTube client changes,
    // while a pinned player_client list quickly becomes stale.
    const args = [
        ...runner.prefixArgs,
        "--ignore-config",
        "--dump-single-json",
        "--no-playlist",
        "--skip-download",
        "--no-warnings",
        "--retries", "2",
        "--socket-timeout", "15",
        ...(androidFallback ? ["--extractor-args", "youtube:player_client=android"] : []),
        ...(subtitles || chapters ? ["--simulate", "--ignore-no-formats-error"] : []),
        ...(subtitles ? ["--write-subs", "--write-auto-subs"] : []),
    ];

    if (forceIpv4) {
        args.push("--force-ipv4");
    }

    if (requestClientIp) {
        args.push("--add-header", `X-Forwarded-For:${requestClientIp}`);
        args.push("--add-header", `X-Real-IP:${requestClientIp}`);
    }

    let cookieBundle = null;
    try {
        if (cookieHeader) {
            cookieBundle = await buildNetscapeCookieFile(cookieHeader);
            if (cookieBundle?.filePath) {
                args.push("--cookies", cookieBundle.filePath);
            }
        }

        args.push(`https://www.youtube.com/watch?v=${id}`);

        const startedAt = Date.now();
        console.log(
            `[YOUTUBE STAGE] trace_id=${traceId || "n/a"} event=ytdlp_start id=${id} runner_wait_ms=${runnerWaitMs} timeout_ms=${timeoutMs}`,
        );
        const result = await runProcess(runner.command, args, timeoutMs);
        const elapsedMs = Date.now() - startedAt;
        if (result.error || result.timedOut || result.code !== 0) {
            const message = result.error?.message || result.stderr || result.stdout || "";
            console.warn(
                `[YOUTUBE STAGE] trace_id=${traceId || "n/a"} event=ytdlp_fail id=${id} elapsed_ms=${elapsedMs} timed_out=${result.timedOut === true} exit_code=${result.code ?? "n/a"}`,
            );
            return {
                error: result.timedOut ? "youtube.timeout" : parseYtDlpError(message),
                message,
            };
        }

        console.log(
            `[YOUTUBE STAGE] trace_id=${traceId || "n/a"} event=ytdlp_process_complete id=${id} elapsed_ms=${elapsedMs}`,
        );
        const jsonStartedAt = Date.now();
        const parsed = parseYtDlpJson(result.stdout);
        console.log(
            `[YOUTUBE STAGE] trace_id=${traceId || "n/a"} event=ytdlp_json_complete id=${id} json_ms=${Date.now() - jsonStartedAt} stdout_bytes=${Buffer.byteLength(result.stdout || "", "utf8")}`,
        );
        if (!parsed || typeof parsed !== "object") {
            return {
                error: "fetch.fail",
                message: "yt-dlp returned invalid JSON",
            };
        }

        return { info: parsed };
    } finally {
        if (cookieBundle?.tempDir) {
            await rm(cookieBundle.tempDir, { recursive: true, force: true }).catch(() => {});
        }
    }
};

export const youtubeChapterMetadata = async (id) => {
    const { info } = await runYtDlp({ id, chapters: true });
    if (!info || info.is_live || info.availability === "private") return null;
    return { duration: info.duration, chapters: info.chapters, description: info.description };
};

export const youtubeSubtitleMetadata = async (id) => {
    const anonymous = await runYtDlp({ id, subtitles: true });
    if (anonymous.info) return anonymous.info;
    const cookieHeader = getCookie("youtube")?.toString();
    if (cookieHeader) {
        const authenticated = await runYtDlp({ id, cookieHeader, subtitles: true });
        if (authenticated.info) return authenticated.info;
    }
    throw new Error("Unable to extract YouTube subtitles");
};

// Height and size of the file a selection produces: the merge pair when it
// merges, otherwise the progressive (single-file) candidate, then a merge.
const describeVideoSelection = (selection, duration) => {
    const parts = selection.profile.preferMerge
        ? (selection.mergePair ? [selection.mergePair.videoCandidate, selection.mergePair.audioCandidate] : null)
        : selection.directCandidates[0]
            ? [selection.directCandidates[0]]
            : selection.mergePair ? [selection.mergePair.videoCandidate, selection.mergePair.audioCandidate] : null;
    if (!parts) return null;
    const height = parts[0].height;
    const { estimatedSizeBytes } = estimateYoutubeSize(parts, duration);
    if (!Number.isSafeInteger(height) || height <= 0 || !estimatedSizeBytes) return null;
    return { height, estimatedSizeBytes };
};

export const buildYoutubeResult = ({
    info,
    o,
    requestClientIp,
    targetQuality,
}) => {
    const allFormats = Array.isArray(info.formats) ? info.formats : [];
    if (info.is_live === true || info.live_status === "is_live" || info.live_status === "is_upcoming") {
        return { error: "content.video.live" };
    }
    // Right after a broadcast ends YouTube still processes the replay and serves only
    // live media URLs, which are excluded below. Report that as live, not as a fetch failure.
    const noMatchingFormat = () => info.live_status === "post_live"
        ? { error: "content.video.live" }
        : { error: "youtube.no_matching_format" };
    const duration = parseNumber(info.duration);
    if (o.youtubeFull360) {
        if (!Number.isFinite(duration) || duration <= env.durationLimit || o.isAudioOnly || o.isAudioMuted
            || o.subtitleLang || o.youtubeHLS) return { error: "youtube.full360.unsupported" };
        const selected = selectYoutubeFull360(allFormats);
        if (!selected) return { error: "youtube.full360.unsupported" };
        return { type: "youtubeFull360", urls: selected.url, duration,
            filename: `${sanitizeString(String(info.title || `youtube_${o.id}`))}.mp4`,
            youtubeFull360: { version: 1, sourceDuration: duration, height: 360 } };
    }
    if (o.youtubeClip) {
        const clip = validateYoutubeClipRange(o.youtubeClip, duration, env.durationLimit);
        if (!clip || duration > YOUTUBE_CLIP_SOURCE_LIMIT_SECONDS) return { error: "youtube.clip.invalid" };
        const serverClip = o.youtubeClip.mode === "server";
        if ((o.isAudioOnly && !serverClip) || o.isAudioMuted || o.subtitleLang || o.youtubeHLS) {
            return { error: "youtube.clip.unsupported" };
        }
        if (o.isAudioOnly) {
            const audio = selectYoutubeClipAudio(allFormats);
            if (!audio) return { error: "youtube.clip.unsupported" };
            // match.js resolves the output format and adds the extension.
            return {
                type: "youtubeServerClip", urls: [audio.url], bestAudio: audio.bestAudio,
                duration: clip.duration,
                youtubeClip: { version: 3, start: clip.start, end: clip.end, sourceDuration: duration, audioOnly: true },
                originalRequest: { ...o, dispatcher: undefined },
                filename: sanitizeString(String(info.title || `youtube_${o.id}`)),
            };
        }
        // The 2 GiB bound is a browser libav limit; native FFmpeg has none.
        const selected = selectYoutubeClipFormats(allFormats, targetQuality,
            serverClip ? { maxFileSize: Number.MAX_SAFE_INTEGER } : undefined);
        if (serverClip && !selected) {
            const progressive = selectYoutubeClipProgressive(allFormats, targetQuality);
            if (!progressive) return { error: "youtube.clip.unsupported" };
            return {
                type: "youtubeServerClip", urls: [progressive.url],
                duration: clip.duration,
                youtubeClip: { version: 3, start: clip.start, end: clip.end, sourceDuration: duration,
                    height: progressive.height },
                originalRequest: { ...o, dispatcher: undefined },
                filename: `${sanitizeString(String(info.title || `youtube_${o.id}`))}.mp4`,
            };
        }
        if (!selected) return { error: "youtube.clip.unsupported" };
        if (serverClip) {
            return {
                type: "youtubeServerClip", urls: [selected.video.url, selected.audio.url],
                duration: clip.duration,
                originalRequest: { ...o, dispatcher: undefined },
                youtubeClip: { version: 3, start: clip.start, end: clip.end, sourceDuration: duration,
                    height: selected.video.height },
                filename: `${sanitizeString(String(info.title || `youtube_${o.id}`))}.webm`,
            };
        }
        return {
            type: "merge", urls: [selected.video.url, selected.audio.url],
            duration: clip.duration,
            youtubeClip: { version: 2, start: clip.start, end: clip.end, sourceDuration: duration,
                height: selected.video.height },
            filename: `${sanitizeString(String(info.title || `youtube_${o.id}`))}.webm`,
            originalRequest: { ...o, dispatcher: undefined },
        };
    }
    if (exceedsYoutubeDurationLimit(duration)) {
        return { error: "content.too_long", sourceDuration: duration };
    }
    if (o.offerSplit && !o.isAudioMuted && duration > YOUTUBE_LONG_VIDEO_SECONDS) {
        return { error: "youtube.long_video", sourceDuration: duration };
    }
    const title = String(info.title || `youtube_${o.id}`).trim() || `youtube_${o.id}`;
    const artist = String(info.channel || info.uploader || "").trim();
    const subtitles = pickSubtitleUrl(info, o.subtitleLang);
    const allCandidates = collectCandidates({
        formats: allFormats,
        requestClientIp,
    });
    const candidates = o.isAudioMuted ? allCandidates : preferOriginalAudio(allCandidates, info);
    const audioCandidates = pickSortedAudioCandidates({
        candidates,
    });
    const audioFallbackCandidates = pickSortedAudioFallbackCandidates({
        candidates,
    });
    let videoSelection = o.isAudioOnly
        ? {
            profile: resolveRequestedProfile(o, targetQuality),
            directCandidates: [],
            mergeVideoCandidates: [],
            mergePair: null,
        }
        : selectUsableVideoProfile({
            candidates,
            audioCandidates,
            o,
            targetQuality,
        });

    // Without an explicit quality choice, a very large browser merge drops to
    // 720p (or, under a phone's limit, to 360p). The response reports the
    // original and any skipped height so the browser can offer them.
    let youtubeAutoQuality;
    const initialPair = !o.isAudioOnly && !o.isAudioMuted && videoSelection.profile.preferMerge
        ? videoSelection.mergePair
        : null;
    if (initialPair) {
        const initialEstimate = estimateYoutubeSize(
            [initialPair.videoCandidate, initialPair.audioCandidate], duration,
        ).estimatedSizeBytes;
        const initialHeight = initialPair.videoCandidate.height;
        if (shouldLowerYoutubeQuality({
            autoQuality: o.autoQuality, estimatedSizeBytes: initialEstimate, height: initialHeight,
            maxBytes: resolveAutoQualityMaxBytes(o.autoQualityMaxBytes),
        })) {
            const lowered = selectUsableVideoProfile({
                candidates, audioCandidates, o, targetQuality: YOUTUBE_AUTO_QUALITY_TARGET,
            });
            const loweredTier = describeVideoSelection(lowered, duration);
            if (loweredTier && loweredTier.height < initialHeight) {
                let chosen = { selection: lowered, ...loweredTier };
                const alternatives = [];
                if (shouldUseLowYoutubeTier({
                    clientMaxBytes: o.autoQualityMaxBytes, estimatedSizeBytes: loweredTier.estimatedSizeBytes,
                })) {
                    const low = selectUsableVideoProfile({
                        candidates, audioCandidates, o, targetQuality: YOUTUBE_AUTO_QUALITY_LOW_TARGET,
                    });
                    const lowTier = describeVideoSelection(low, duration);
                    if (lowTier && lowTier.height < loweredTier.height
                        && lowTier.estimatedSizeBytes < loweredTier.estimatedSizeBytes) {
                        alternatives.push({ height: loweredTier.height, estimatedSizeBytes: loweredTier.estimatedSizeBytes });
                        chosen = { selection: low, ...lowTier };
                    }
                }
                videoSelection = chosen.selection;
                youtubeAutoQuality = {
                    fromHeight: initialHeight,
                    toHeight: chosen.height,
                    fromEstimatedSizeBytes: initialEstimate,
                    toEstimatedSizeBytes: chosen.estimatedSizeBytes,
                    ...(alternatives.length ? { alternatives } : {}),
                };
                console.log(
                    `======> [youtube] auto_quality from=${initialHeight} to=${chosen.height} from_estimated_bytes=${initialEstimate} to_estimated_bytes=${chosen.estimatedSizeBytes} client_max_bytes=${o.autoQualityMaxBytes ?? "none"} alternatives=${alternatives.map((a) => a.height).join(",") || "none"}`,
                );
            }
        }
    }

    const {
        profile,
        directCandidates,
        mergeVideoCandidates,
        mergePair,
    } = videoSelection;

    console.log(
        `======> [youtube] strategy quality_requested=${profile.requestedQuality} quality_effective=${profile.effectiveQuality} codec=${profile.preferredCodec} container=${profile.containerPreference} prefer_merge=${profile.preferMerge ? "yes" : "no"} fallback=${profile.fallbackReason || "none"}`,
    );

    logCandidates("direct", directCandidates, "directScore");
    logCandidates("mergeVideo", mergeVideoCandidates, "mergeScore");
    logCandidates("audioOnly", audioCandidates, "audioScore");
    logCandidates("audioFallback", audioFallbackCandidates, "audioFallbackScore");

    const fileMetadata = {
        title,
        artist: artist || undefined,
    };

    if (o.isAudioOnly) {
        const selected = audioCandidates[0] || audioFallbackCandidates[0];
        if (!selected) {
            return noMatchingFormat();
        }

        const audioExt = selected.ext || "m4a";
        const bestAudio = audioExt === "m4a" ? "m4a" : (audioExt === "mp3" ? "mp3" : "opus");
        return {
            type: "proxy",
            isAudioOnly: true,
            urls: selected.url,
            audioFilename: sanitizeString(title),
            fileMetadata,
            bestAudio,
            ...estimateYoutubeSize([selected], duration),
            subtitles,
            originalRequest: {
                ...o,
                dispatcher: undefined,
                itag: {
                    video: selected.format?.format_id || selected.format?.itag,
                    audio: selected.format?.format_id || selected.format?.itag,
                },
                innertubeClient: "yt-dlp",
            },
            duration,
        };
    }

    if (o.isAudioMuted) {
        const selected = mergeVideoCandidates[0] || directCandidates[0];
        if (!selected) {
            return noMatchingFormat();
        }

        return {
            type: "proxy",
            forceRedirect: true,
            urls: selected.url,
            ...estimateYoutubeSize([selected], duration),
            subtitles,
            filenameAttributes: buildFilenameAttributes({
                id: o.id,
                title,
                artist,
                width: selected.width,
                height: selected.height,
                extension: selected.ext || "mp4",
                videoCodec: selected.videoCodec,
            }),
            fileMetadata,
            originalRequest: {
                ...o,
                dispatcher: undefined,
                itag: {
                    video: selected.format?.format_id || selected.format?.itag,
                    audio: selected.format?.format_id || selected.format?.itag,
                },
                innertubeClient: "yt-dlp",
            },
            duration,
        };
    }

    if (profile.preferMerge && mergePair) {
        return {
            type: "merge",
            urls: [mergePair.videoCandidate.url, mergePair.audioCandidate.url],
            ...estimateYoutubeSize([mergePair.videoCandidate, mergePair.audioCandidate], duration),
            youtubeAutoQuality,
            subtitles,
            filenameAttributes: buildFilenameAttributes({
                id: o.id,
                title,
                artist,
                width: mergePair.videoCandidate.width,
                height: mergePair.videoCandidate.height,
                extension: mergePair.outputContainer,
                videoCodec: mergePair.videoCandidate.videoCodec,
            }),
            fileMetadata,
            originalRequest: {
                ...o,
                dispatcher: undefined,
                itag: {
                    video: mergePair.videoCandidate.format?.format_id || mergePair.videoCandidate.format?.itag,
                    audio: mergePair.audioCandidate.format?.format_id || mergePair.audioCandidate.format?.itag,
                },
                innertubeClient: "yt-dlp",
            },
            duration,
        };
    }

    const selected = directCandidates[0];
    if (!selected) {
        if (mergePair) {
            return {
                type: "merge",
                urls: [mergePair.videoCandidate.url, mergePair.audioCandidate.url],
                ...estimateYoutubeSize([mergePair.videoCandidate, mergePair.audioCandidate], duration),
                youtubeAutoQuality,
                subtitles,
                filenameAttributes: buildFilenameAttributes({
                    id: o.id,
                    title,
                    artist,
                    width: mergePair.videoCandidate.width,
                    height: mergePair.videoCandidate.height,
                    extension: mergePair.outputContainer,
                    videoCodec: mergePair.videoCandidate.videoCodec,
                }),
                fileMetadata,
                originalRequest: {
                    ...o,
                    dispatcher: undefined,
                    itag: {
                        video: mergePair.videoCandidate.format?.format_id || mergePair.videoCandidate.format?.itag,
                        audio: mergePair.audioCandidate.format?.format_id || mergePair.audioCandidate.format?.itag,
                    },
                    innertubeClient: "yt-dlp",
                },
                duration,
            };
        }

        console.log("======> [youtube] no acceptable direct or merge candidate selected");
        return noMatchingFormat();
    }

    return {
        type: "proxy",
        forceRedirect: true,
        urls: selected.url,
        ...estimateYoutubeSize([selected], duration),
        youtubeAutoQuality,
        subtitles,
        filenameAttributes: buildFilenameAttributes({
            id: o.id,
            title,
            artist,
            width: selected.width,
            height: selected.height,
            extension: selected.ext || "mp4",
            videoCodec: selected.videoCodec,
        }),
        fileMetadata,
        originalRequest: {
            ...o,
            dispatcher: undefined,
            itag: {
                video: selected.format?.format_id || selected.format?.itag,
                audio: selected.format?.format_id || selected.format?.itag,
            },
            innertubeClient: "yt-dlp",
        },
        duration,
    };
};

export default async function youtube(o) {
    const startedAt = Date.now();
    const requestClientIp = normalizeIp(o.requestClientIp || "");
    const browserCookieHeader = getCookie("youtube")?.toString() || "";
    const targetQuality = o.quality === "max" ? 9000 : parseNumber(o.quality) || 1080;
    const mode = o.isAudioOnly ? "audio" : (o.isAudioMuted ? "mute" : "video");

    const attempts = [
        {
            name: "no_cookie",
            cookieHeader: "",
            requestClientIp,
        },
    ];

    if (browserCookieHeader) {
        // Cookie mode: avoid injecting client IP headers to reduce account risk.
        attempts.push({
            name: "browser_cookie",
            cookieHeader: browserCookieHeader,
            requestClientIp: "",
        });
    }

    let lastError = "fetch.fail";
    for (const attempt of attempts) {
        console.log(
            `======> [youtube] trace_id=${o.traceId || "n/a"} event=parse_attempt_start id=${o.id} mode=${mode} quality=${targetQuality} client_ip=${attempt.requestClientIp || "n/a"} cookie=${attempt.cookieHeader ? "yes" : "no"} attempt=${attempt.name} wait_ms=${Number.isFinite(o.traceReceivedAtMs) ? Date.now() - o.traceReceivedAtMs : "n/a"}`,
        );

        let extracted = await runYtDlp({
            id: o.id,
            requestClientIp: attempt.requestClientIp,
            cookieHeader: attempt.cookieHeader,
            traceId: o.traceId,
            androidFallback: o.youtubeFull360 === true,
        });

        if (!o.youtubeFull360 && shouldRetryYoutubeAndroid({ ...extracted, cookieHeader: attempt.cookieHeader })) {
            console.log(`[YOUTUBE STAGE] trace_id=${o.traceId || "n/a"} event=android_fallback id=${o.id}`);
            const fallback = await runYtDlp({
                id: o.id, requestClientIp: attempt.requestClientIp,
                traceId: o.traceId, androidFallback: true,
            });
            if (fallback.info) extracted = fallback;
        }

        if (extracted.error) {
            console.log(`======> [youtube] yt-dlp parse failed: ${extracted.message || extracted.error}`);
            if (o.youtubeFull360 && /requested format is not available|no video formats found/i.test(extracted.message || "")) {
                lastError = "youtube.full360.unsupported";
                continue;
            }
            lastError = extracted.error;
            continue;
        }

        const buildStartedAt = Date.now();
        const built = buildYoutubeResult({
            info: extracted.info,
            o,
            requestClientIp: attempt.requestClientIp,
            targetQuality,
        });

        if (built?.error === "content.too_long" || built?.error === "youtube.long_video") {
            return built;
        }

        if (!built?.error) {
            // Some web_embedded URLs are gated until the pre-roll can be
            // skipped. Metadata extraction alone does not wait for this;
            // yt-dlp's downloader honors the selected formats' available_at.
            const ready = await waitForYoutubeMedia(extracted.info, built, {
                maxWaitMs: DEFAULT_TIMEOUT_MS - (Date.now() - startedAt),
                onWait: waitMs => console.log(
                    `[YOUTUBE STAGE] trace_id=${o.traceId || "n/a"} event=media_availability_wait id=${o.id} wait_ms=${waitMs}`,
                ),
            });
            if (!ready) return { error: "youtube.timeout" };
            console.log(
                `[YOUTUBE STAGE] trace_id=${o.traceId || "n/a"} event=parse_complete id=${o.id} build_ms=${Date.now() - buildStartedAt} elapsed_ms=${Date.now() - startedAt}`,
            );
            return built;
        }

        lastError = built.error;
    }

    return { error: lastError };
}
