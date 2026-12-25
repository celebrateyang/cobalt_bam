import createFilename from "./create-filename.js";

import { createResponse } from "./request.js";
import { audioIgnore } from "./service-config.js";
import { createStream } from "../stream/manage.js";
import { splitFilenameExtension } from "../misc/utils.js";
import { convertLanguageCode } from "../misc/language-codes.js";
import { isAparatMediaURL } from "./services/aparat.js";

const extraProcessingTypes = new Set(["merge", "remux", "mute", "audio", "gif"]);

export default function({
    r,
    host,
    isBatchRequest,
    audioFormat,
    isAudioOnly,
    isAudioMuted,
    disableMetadata,
    filenameStyle,
    convertGif,
    requestIP,
    audioBitrate,
    alwaysProxy,
    localProcessing,
}) {
    const originalRequest =
        r.originalRequest && typeof r.originalRequest === "object"
            ? {
                ...r.originalRequest,
                isAudioOnly,
                isAudioMuted,
            }
            : r.originalRequest;

    const shouldRedirectDouyinUrl = (url, options = {}) => {
        if (typeof url !== "string" || !url) return false;

        if (/^https?:\/\/[^/]+\/tunnel\?/i.test(url)) return true;

        try {
            const parsed = new URL(url);
            const hostname = parsed.hostname.toLowerCase();

            // zjcdn links frequently enforce anti-leech checks (referer/egress/IP).
            // Direct client redirects are unstable and can return 403 in browser.
            // Always keep zjcdn on server-side tunnel/proxy path.
            if (hostname.endsWith("zjcdn.com")) return false;
            if (/\/aweme\/v1\/play/i.test(parsed.pathname)) return false;

            // douyinvod/bytevod links can also be anti-leech protected by egress/IP.
            // Keep them on server-side proxy path to avoid client-side 403s.
            if (hostname.endsWith("douyinvod.com")) return false;
            if (hostname.includes("bytevod")) return false;

            // For unknown domains, prefer legacy proxy/tunnel behavior.
            return false;
        } catch {
            return false;
        }
    };

    let action,
        responseType = "tunnel",
        defaultParams = {
            url: r.urls,
            urlCandidates: r.urlCandidates,
            headers: r.headers,
            service: r.service || host,
            filename: r.filenameAttributes ?
                    createFilename(r.filenameAttributes, filenameStyle, isAudioOnly, isAudioMuted) : r.filename,
            fileMetadata: !disableMetadata ? r.fileMetadata : false,
            requestIP,
            originalRequest,
            subtitles: r.subtitles,
            cover: !disableMetadata ? r.cover : false,
            cropCover: !disableMetadata ? r.cropCover : false,
            duration: r.duration,
            estimatedSizeBytes: r.estimatedSizeBytes,
            estimatedSizeSource: r.estimatedSizeSource,
            smallerQuality: r.smallerQuality,
            youtubeAutoQuality: r.youtubeAutoQuality,
            hlsAudioCodec: r.hlsAudioCodec,
            iqiyiTsConcat: r.iqiyiTsConcat === true,
            genericDownload: host === "generic" ? r.genericDownload : undefined,
        },
        params = {};

    if (r.isPhoto) action = "photo";
    else if (r.picker) action = "picker"
    else if (r.isGif && convertGif) action = "gif";
    else if (isAudioOnly) action = "audio";
    else if (isAudioMuted) action = "muteVideo";
    else if (r.isHLS) action = "hls";
    else action = "video";

    const shouldKeepDouyinLegacyBatchFlow =
        host === "douyin" && isBatchRequest === true;
    const shouldQueueForcedYouTube =
        host === "youtube" && alwaysProxy === true;

    if (host === "aparat") {
        if (!r.directClientDownload || !isAparatMediaURL(r.urls) || r.isHLS) {
            return createResponse("error", { code: "error.api.fetch.empty" });
        }
        if (!isAudioOnly && !isAudioMuted) {
            return createResponse("redirect", {
                url: r.urls, directUrl: r.urls, directUrlCandidates: [r.urls],
                filename: defaultParams.filename, duration: defaultParams.duration, service: "aparat",
            });
        }
    }
    if (host === "suno" && isAudioMuted) return createResponse("error", { code: "error.api.service.unsupported" });

    if ((host === "amazon" || host === "youporn") && !isAudioOnly && !isAudioMuted && typeof r.urls === "string") {
        return createResponse("redirect", {
            url: r.urls,
            directUrl: r.urls,
            directUrlCandidates: [r.urls],
            filename: defaultParams.filename,
            duration: defaultParams.duration,
            service: host,
        });
    }

    if (host === "magnific" && r.directClientDownload === true && typeof r.urls === "string") {
        return createResponse("redirect", {
            url: r.urls,
            directUrl: r.urls,
            directUrlCandidates: [r.urls],
            filename: defaultParams.filename,
            service: "magnific",
        });
    }

    if (
        host === "douyin" &&
        action === "video" &&
        !shouldKeepDouyinLegacyBatchFlow &&
        r.directClientDownload === true &&
        typeof r.urls === "string" &&
        r.urls.length > 0
    ) {
        return createResponse("redirect", {
            url: r.urls,
            directUrl: r.urls,
            directUrlCandidates: Array.isArray(r.urlCandidates)
                ? [r.urls, ...r.urlCandidates].filter((value, index, list) => (
                    typeof value === "string" &&
                    value.length > 0 &&
                    list.indexOf(value) === index
                ))
                : [r.urls],
            filename: defaultParams.filename,
            duration: defaultParams.duration,
            service: "douyin",
        });
    }

    // Forced YouTube processing (used by playlist batches) must not escape
    // through the extractor's fast redirect path. Doing so launches one browser
    // download per item and bypasses queue completion/error tracking.
    if (!shouldQueueForcedYouTube && !shouldKeepDouyinLegacyBatchFlow && r.forceRedirect && r.urls) {
        const url = Array.isArray(r.urls) ? r.urls[0] : r.urls;
        const allowDouyinRedirect =
            host !== "douyin" ||
            shouldRedirectDouyinUrl(url, {
                allowZjcdnRedirect: r.allowZjcdnRedirect === true,
            });

        if (url && allowDouyinRedirect) {
            return createResponse("redirect", {
                url,
                filename: defaultParams.filename,
                duration: defaultParams.duration,
                service: defaultParams.service,
                estimatedSizeBytes: defaultParams.estimatedSizeBytes,
                estimatedSizeSource: defaultParams.estimatedSizeSource,
            });
        }
    }

    // Douyin upstream can sometimes return an already-signed external tunnel URL.
    // Wrapping it into another local tunnel causes fragile tunnel-in-tunnel behavior.
    // Keep redirect only for that case; for ordinary direct media links we keep
    // legacy proxy/tunnel flow to avoid client-side CDN 403 variance.
    if (host === "douyin" && typeof r.urls === "string" && !shouldKeepDouyinLegacyBatchFlow) {
        const url = r.urls;
        const isExternalTunnel = /^https?:\/\/[^/]+\/tunnel\?/i.test(url);

        if (isExternalTunnel) {
            return createResponse("redirect", {
                url,
                filename: defaultParams.filename,
                duration: defaultParams.duration,
            });
        }
    }

    if (action === "picker" || action === "audio") {
        if (!r.filenameAttributes) defaultParams.filename = r.audioFilename;
        defaultParams.audioFormat = audioFormat;
    }

    if (action === "muteVideo" && isAudioMuted && !r.filenameAttributes) {
        const [ name, ext ] = splitFilenameExtension(r.filename);
        defaultParams.filename = `${name}_mute.${ext}`;
    } else if (action === "gif") {
        const [ name ] = splitFilenameExtension(r.filename);
        defaultParams.filename = `${name}.gif`;
    }

    switch (action) {
        default:
            return createResponse("error", {
                code: "error.api.fetch.empty"
            });

        case "photo":
            params = { type: "proxy" };
            break;

        case "gif":
            params = { type: "gif" };
            break;

        case "hls":
            params = {
                type: Array.isArray(r.urls) ? "merge" : "remux",
                isHLS: true,
            }
            break;

        case "muteVideo":
            let muteType = "mute";
            if (Array.isArray(r.urls) && !r.isHLS) {
                muteType = "proxy";
            }
            if (host === "generic" && r.videoOnly === true) {
                muteType = "proxy";
            }
            const muteUrlCandidates = Array.isArray(r.urlCandidates)
                ? r.urlCandidates[0]
                : r.urlCandidates;
            params = {
                type: muteType,
                url: Array.isArray(r.urls) ? r.urls[0] : r.urls,
                urlCandidates: muteUrlCandidates,
                isHLS: r.isHLS
            }
            if (host === "reddit" && r.typeId === "redirect") {
                responseType = "redirect";
            }
            break;

        case "picker":
            responseType = "picker";
            switch (host) {
                case "douyin":
                    params = { picker: r.picker, url: r.audio, filename: r.audioFilename };
                    break;

                case "instagram":
                case "twitter":
                case "snapchat":
                case "bsky":
                case "xiaohongshu":
                case "threads":
                    params = { picker: r.picker };
                    break;

                case "wechat_channels":
                    params = {
                        picker: r.picker.map((item) => {
                            const {
                                requiresProxy,
                                ...publicItem
                            } = item;
                            return publicItem;
                        }),
                    };
                    break;

                case "youtube":
                    params = {
                        picker: r.picker,
                        url: r.audio,
                    };
                    break;

                case "tiktok":
                    let audioStreamType = "audio";
                    if (r.bestAudio === "mp3" && audioFormat === "best") {
                        audioFormat = "mp3";
                        audioStreamType = "proxy"
                    }
                    params = {
                        picker: r.picker,
                        url: createStream({
                            service: "tiktok",
                            type: audioStreamType,
                            url: r.urls,
                            headers: r.headers,
                            filename: `${r.audioFilename}.${audioFormat}`,
                            isAudioOnly: true,
                            audioFormat,
                            audioBitrate
                        })
                    }
                    break;

                default:
                    params = { picker: r.picker };
                    break;
            }
            break;

        case "video":
            switch (host) {
                case "suno":
                    responseType = "redirect";
                    params = { url: r.urls, directUrl: r.urls, directUrlCandidates: [r.urls] };
                    break;
                case "bilibili":
                    if (r.directClientDownload === true && typeof r.urls === "string") {
                        responseType = "redirect";
                        params = {
                            url: r.urls,
                            directUrl: r.urls,
                            directUrlCandidates: Array.isArray(r.urlCandidates)
                                ? [r.urls, ...r.urlCandidates].filter((value, index, list) => (
                                    typeof value === "string" &&
                                    value.length > 0 &&
                                    list.indexOf(value) === index
                                ))
                                : [r.urls].filter((value) => typeof value === "string" && value.length > 0),
                        };
                    } else {
                        params = { type: "merge" };
                    }
                    break;

                case "bilibili_cdn":
                    if (r.directClientDownload === true && typeof r.urls === "string") {
                        responseType = "redirect";
                        params = {
                            url: r.urls,
                            directUrl: r.urls,
                            directUrlCandidates: [r.urls],
                        };
                    } else {
                        params = { type: "proxy" };
                    }
                    break;

                case "youtube":
                    params = { type: r.type };
                    break;

                case "xinpianchang":
                    params = { type: 'proxy' };
                    break;

                case "reddit":
                    responseType = r.typeId;
                    params = { type: r.type };
                    break;

                case "vimeo":
                    if (Array.isArray(r.urls)) {
                        params = { type: "merge" };
                    } else if (r.subtitles) {
                        params = { type: "remux" };
                    } else {
                        responseType = "redirect";
                    }
                    break;

                case "twitter":
                    if (r.type === "remux" || r.type === "proxy") {
                        params = { type: r.type };
                    } else {
                        responseType = "redirect";
                        params = { url: r.urls, directUrl: r.urls, directUrlCandidates: [r.urls] };
                    }
                    break;

                case "loom":
                    if (r.subtitles) {
                        params = { type: "remux" };
                    } else {
                        responseType = "redirect";
                    }
                    break;

                case "deeplearningai":
                    responseType = "redirect";
                    params = {
                        url: r.directUrl || r.urls,
                        directUrl: r.directUrl || r.urls,
                        directUrlCandidates: [
                            r.directUrl || r.urls,
                            ...(Array.isArray(r.urlCandidates) ? r.urlCandidates : []),
                            typeof r.hlsUrl === "string" ? r.hlsUrl : undefined,
                        ].filter((value, index, list) => (
                            typeof value === "string" &&
                            value.length > 0 &&
                            list.indexOf(value) === index
                        )),
                    };
                    break;

                case "tencent_video":
                case "wechat_channels":
                    responseType = "redirect";
                    params = {
                        url: r.urls,
                        directUrl: r.urls,
                        directUrlCandidates: [r.urls, ...(r.urlCandidates || [])]
                            .filter((value, index, list) => (
                                typeof value === "string" &&
                                value.length > 0 &&
                                list.indexOf(value) === index
                            )),
                    };
                    break;

                case "iqiyi":
                    // iQIYI exposes complete programs as one or more progressive
                    // MPEG-TS objects. Remux them into a browser-compatible MP4.
                    params = { type: "remux" };
                    break;

                case "xiaohongshu":
                    responseType = "redirect";
                    params = {
                        url: r.urls,
                        directUrl: r.urls,
                        directUrlCandidates: [r.urls, ...(r.urlCandidates || [])]
                            .filter((value, index, list) => (
                                typeof value === "string" &&
                                value.length > 0 &&
                                list.indexOf(value) === index
                            )),
                    };
                    break;

                case "tiktok":
                    if (r.tiktokVideoSourceKind === "yt-dlp") {
                        // TikTok's webapp-prime URLs can be bound to the egress
                        // IP that extracted them. Keep yt-dlp media on the API
                        // proxy so the fetch uses that same server identity.
                        responseType = "tunnel";
                        params = { type: "proxy" };
                    } else {
                        responseType = "redirect";
                        params = {
                            url: r.urls,
                            directUrl: r.urls,
                            directUrlCandidates: Array.isArray(r.urlCandidates)
                                ? [r.urls, ...r.urlCandidates].filter((value, index, list) => (
                                    typeof value === "string" &&
                                    value.length > 0 &&
                                    list.indexOf(value) === index
                                ))
                                : [r.urls].filter((value) => typeof value === "string" && value.length > 0),
                        };
                    }
                    break;

                case "vk":
                case "douyin":
                    params = {
                        type: r.subtitles ? "remux" : "proxy"
                    };
                    break;

                case "ok":
                case "analdin":
                case "bjnews":
                case "haokan":
                case "naver":
                case "ourjiangsu":
                case "toutiao":
                case "weibo":
                case "newgrounds":
                case "kuaishou":
                    params = { type: "proxy" };
                    break;

                case "facebook":
                case "instagram":
                case "threads":
                case "tumblr":
                case "pinterest":
                case "streamable":
                case "snapchat":
                case "twitch":
                    responseType = "redirect";
                    break;

                case "generic":
                    if (Array.isArray(r.urls)) {
                        params = { type: "merge", isHLS: r.isHLS };
                    } else if (r.isHLS || r.subtitles) {
                        params = { type: "remux", isHLS: r.isHLS };
                    } else {
                        const needsSourceHeaders = Object.keys(r.headers || {}).some(
                            key => /^(cookie|authorization|referer|origin)$/i.test(key),
                        );
                        responseType = needsSourceHeaders ? "tunnel" : "redirect";
                        params = {
                            ...(needsSourceHeaders ? { type: "proxy" } : {}),
                            url: r.urls,
                            directUrl: r.urls,
                            directUrlCandidates: [r.urls].filter(
                                (value) => typeof value === "string" && value.length > 0,
                            ),
                        };
                    }
                    break;
            }
            break;

        case "audio":
            if (audioIgnore.has(host) || (host === "reddit" && r.typeId === "redirect")) {
                return createResponse("error", {
                    code: "error.api.service.audio_not_supported"
                })
            }

            let processType = "audio";
            let copy = false;

            if (audioFormat === "best" && host === "suno" && r.sunoEncryption) {
                // The player stream is Opus in MP4; preserve it losslessly in
                // an Opus container. The MP4/ipod muxer cannot copy Opus.
                audioFormat = "opus";
                copy = true;
            } else if (audioFormat === "best") {
                const serviceBestAudio = r.bestAudio;

                if (serviceBestAudio) {
                    audioFormat = serviceBestAudio;
                    processType = "proxy";

                    if (host === "soundcloud") {
                        processType = "audio";
                        copy = true;
                    }
                } else {
                    audioFormat = "m4a";
                    copy = true;
                }
            }

            if (r.isHLS || host === "vimeo") {
                copy = false;
                processType = "audio";
            }

            if (host === "podcast") {
                processType = "proxy";
                copy = true;
                audioFormat = r.bestAudio || audioFormat;
            }

            const shouldDirectSoundcloudMp3 =
                host === "soundcloud" &&
                r.directClientDownload === true &&
                r.bestAudio === "mp3" &&
                r.isHLS !== true &&
                typeof r.urls === "string" &&
                (audioFormat === "best" || audioFormat === "mp3");

            if (shouldDirectSoundcloudMp3) {
                audioFormat = "mp3";
                responseType = "redirect";
                params = {
                    url: r.urls,
                    directUrl: r.urls,
                    directUrlCandidates: [r.urls],
                    audioFormat,
                };
                break;
            }

            const audioUrlCandidates = Array.isArray(r.urlCandidates)
                ? r.urlCandidates[1]
                : r.urlCandidates;
            params = {
                type: processType,
                url: Array.isArray(r.urls) ? r.urls[1] : r.urls,
                urlCandidates: audioUrlCandidates,

                audioBitrate,
                audioCopy: copy,
                audioFormat,

                isHLS: r.isHLS,
            }
            break;
    }

    if (defaultParams.filename && (action === "picker" || action === "audio")) {
        defaultParams.filename += `.${audioFormat}`;
    }

    // Aparat never creates tunnels, even for forced proxy or conversion requests.
    if (host === "aparat") {
        return createResponse("local-processing", {
            ...defaultParams, ...params, service: "aparat", frontendProcessing: "direct",
        });
    }
    // Extract audio in the browser from the same public MP4; never tunnel it.
    if (host === "suno" && action === "audio") {
        return createResponse("local-processing", {
            ...defaultParams, ...params, service: "suno", frontendProcessing: "direct", sunoEncryption: r.sunoEncryption,
        });
    }

    // alwaysProxy is set to true in match.js if localProcessing is forced
    const keepBilibiliDirectBridge =
        host === "bilibili" &&
        r.directClientDownload === true;
    const keepBilibiliCdnDirectBridge =
        host === "bilibili_cdn" &&
        r.directClientDownload === true;
    const keepSoundcloudDirectBridge =
        host === "soundcloud" &&
        r.directClientDownload === true &&
        params.audioFormat === "mp3" &&
        params.isHLS !== true;
    const keepWechatDirectBridge =
        host === "wechat_channels" &&
        r.directClientDownload === true;
    const keepTencentVideoDirectBridge =
        host === "tencent_video" &&
        r.directClientDownload === true;
    const keepTikTokDirectBridge =
        host === "tiktok" &&
        responseType === "redirect" &&
        typeof params.directUrl === "string";
    const keepTwitterDirectBridge = host === "twitter" && responseType === "redirect" && typeof params.directUrl === "string";
    const keepSunoDirectBridge = host === "suno" && responseType === "redirect" && typeof params.directUrl === "string";
    const keepTikTokServerTunnel =
        host === "tiktok" &&
        r.tiktokVideoSourceKind === "yt-dlp";
    const keepIqiyiServerTunnel = host === "iqiyi";
    if (
        alwaysProxy &&
        responseType === "redirect" &&
        !keepBilibiliDirectBridge &&
        !keepBilibiliCdnDirectBridge &&
        !keepSoundcloudDirectBridge &&
        !keepWechatDirectBridge &&
        !keepTencentVideoDirectBridge &&
        !keepTwitterDirectBridge &&
        !keepSunoDirectBridge &&
        !keepTikTokDirectBridge
    ) {
        responseType = "tunnel";
        params.type = "proxy";
    }

    const useNaverBrowserProcessing = host === "naver"
        && new Set(["proxy", "remux", "mute", "audio"]).has(params.type);
    const canUseBrowserHlsProcessing =
        // SOOP: only plain video downloads; muting still needs ffmpeg.
        (new Set(["vimeo", "weibo", "naver"]).has(host) || (host === "sooplive" && params.type === "remux")) &&
        params.isHLS === true &&
        // Batch downloads and retries force local processing, which also sets
        // alwaysProxy; that is not a request to go through the server.
        (alwaysProxy !== true || useNaverBrowserProcessing
            || (host === "sooplive" && localProcessing === "forced")) &&
        responseType !== "picker" &&
        new Set(["merge", "remux", "mute", "audio"]).has(params.type);

    if (
        (canUseBrowserHlsProcessing || !params.isHLS) &&
        responseType !== "picker" &&
        !keepBilibiliDirectBridge &&
        !keepSoundcloudDirectBridge &&
        !keepWechatDirectBridge &&
        !keepTencentVideoDirectBridge &&
        !keepTwitterDirectBridge &&
        !keepSunoDirectBridge &&
        !keepTikTokDirectBridge &&
        !keepTikTokServerTunnel &&
        !keepIqiyiServerTunnel
    ) {
        const isPreferredWithExtra =
            localProcessing === "preferred" && extraProcessingTypes.has(params.type);

        if (useNaverBrowserProcessing || canUseBrowserHlsProcessing || localProcessing === "forced" || isPreferredWithExtra) {
            responseType = "local-processing";
            if (useNaverBrowserProcessing || canUseBrowserHlsProcessing) {
                params.frontendProcessing = params.isHLS ? "hls" : "direct";
            }
        }
    }

    // extractors usually return ISO 639-1 language codes,
    // but video players expect ISO 639-2, so we convert them here
    const sublanguage = defaultParams.fileMetadata?.sublanguage;
    if (sublanguage && sublanguage.length !== 3) {
        const code = convertLanguageCode(sublanguage);
        if (code) {
            defaultParams.fileMetadata.sublanguage = code;
        } else {
            // if a language code couldn't be converted,
            // then we don't want it at all
            delete defaultParams.fileMetadata.sublanguage;
        }
    }

    const responseData = { ...defaultParams, ...params };

    return createResponse(responseType, responseData);
}
