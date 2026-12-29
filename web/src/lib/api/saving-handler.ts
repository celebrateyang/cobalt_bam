import { page } from "$app/stores";
import { goto } from "$app/navigation";

import env from "$lib/env";
import API from "$lib/api/api";
import { sunoHomeDownloadMode } from "$lib/api/suno-home-mode";
import settings from "$lib/state/settings";
import lazySettingGetter from "$lib/settings/lazy-get";

import { get } from "svelte/store";
import { loadTranslations, t } from "$lib/i18n/translations";
import { downloadFile } from "$lib/download";
import { subtitleDownloadNotice } from "$lib/state/subtitle-download";
import { createDialog } from "$lib/state/dialogs";
import { downloadButtonState } from "$lib/state/omnibox";
import { createDirectCdnPipeline, createSavePipeline } from "$lib/task-manager/queue";
import { queue, updateItem } from "$lib/state/task-manager/queue";
import { hasFetchResumeStateForTask } from "$lib/state/task-manager/fetch-resume";
import { queueVisible } from "$lib/state/queue-visibility";
import { duplicateGuardKey, findActiveTaskIdForUrl } from "$lib/api/duplicate-download";
import { addToHistory } from "$lib/history";
import { currentApiURL } from "$lib/api/api-url";
import { finalizePointsHold, releasePointsHold } from "$lib/api/points";
import { device } from "$lib/device";
import {
    MOBILE_YOUTUBE_AUTO_QUALITY_BYTES,
    lowerYoutubeQuality,
    needsIosRemuxWarning,
    needsMobileLargeDownloadWarning,
    shouldQueueTunnel,
    youtubeStorageWarning,
    type StorageProbeResult,
} from "$lib/api/mobile-large-download";
import OPFSProbeWorker from "$lib/storage/opfs-probe?worker";
import { getFileStorageUsage } from "$lib/storage/opfs";
import { markCollectionDownloadedItems } from "$lib/api/collection-memory";
import { savePendingLaunchIntent } from "$lib/pwa/launch-intent";
import { uuid } from "$lib/util";
import { redditPhotoHandoff } from "$lib/api/reddit-photo-handoff";
import { isAparatMediaURL } from "$lib/api/aparat-media";
import {
    fetchCurrentUserPointsProfile,
    showDownloadOffer,
} from "$lib/points/ui";
import {
    clerkEnabled,
} from "$lib/state/clerk";
import { requireDownloadAuth } from "$lib/auth/download-auth";
import { repeatErrorCache } from "$lib/api/repeat-error-cache";
import { CLIP_SOURCE_LIMIT_SECONDS, isAudioDownload, LONG_VIDEO_SECONDS, WHOLE_FILE_LIMIT_SECONDS } from "$lib/youtube-clip/episodes";
import {
    MEMBERSHIP_DOWNLOAD_LIMIT_ERROR,
    showMembershipDownloadLimitDialog,
} from "$lib/membership/download-limit";

import type { CobaltAPIResponse, CobaltSaveRequestBody, CobaltYoutubeAutoQuality } from "$lib/types/api";
import type { YoutubeMobileQualityOption } from "$lib/types/dialog";
import type { CobaltQueueItemCollectionMemory } from "$lib/types/queue";

export type SavingStage = 'authenticating' | 'confirming' | 'resolving' | 'starting';

const mobileLargeDownloadApprovals = new Set<string>();
const iosRemuxApprovals = new Set<string>();
const storageApprovals = new Set<string>();

const probeBrowserDiskStorage = (requiredBytes?: number) => new Promise<StorageProbeResult>((resolve) => {
    let worker: Worker;
    try { worker = new OPFSProbeWorker(); }
    catch { resolve("unavailable"); return; }
    let settled = false;
    let available = false;
    const timer = setTimeout(() => finish(available ? "ok" : "unavailable"), 8000);
    const finish = (result: StorageProbeResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.terminate();
        resolve(result);
    };
    worker.onmessage = ({ data }) => {
        if (data?.available === false) finish("unavailable");
        else if (data?.fits !== undefined) finish(data.fits === false ? "low" : "ok");
        else if (data?.available) {
            available = true;
            if (!requiredBytes) finish("ok");
        }
    };
    const failed = () => finish(available ? "ok" : "unavailable");
    worker.onerror = failed;
    worker.onmessageerror = failed;
    try { worker.postMessage(requiredBytes ?? null); } catch { failed(); }
});

type SavingHandlerArgs = {
    pointsProfile?: Awaited<ReturnType<typeof fetchCurrentUserPointsProfile>>;
    url?: string,
    request?: CobaltSaveRequestBody,
    oldTaskId?: string,
    response?: CobaltAPIResponse,
    skipPoints?: boolean,
    onStage?: (stage: SavingStage) => void,
    queueMeta?: {
        collectionMemory?: CobaltQueueItemCollectionMemory;
        batchSessionId?: string;
        batchSelectionTotal?: number;
        autoSaveEnabled?: boolean;
        filenamePrefix?: string;
    },
    suppressErrors?: true | string[],
    // The user already chose the complete video over one-hour episodes.
    skipSplitOffer?: boolean,
}

const isPrivateHostname = (hostname: string) => {
    const host = hostname.toLowerCase();
    if (host === "localhost" || host === "::1") return true;
    if (host.endsWith(".local")) return true;
    if (/^127\./.test(host)) return true;
    if (/^10\./.test(host)) return true;
    if (/^192\.168\./.test(host)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
    return false;
};

const normalizeTunnelUrl = (url?: string) => {
    if (!url || typeof window === "undefined") return url;

    const apiBase = currentApiURL();
    try {
        const parsed = new URL(url, window.location.origin);
        if (parsed.pathname !== "/tunnel") return parsed.toString();

        if (apiBase === "/api") {
            return `${window.location.origin}${apiBase}${parsed.pathname}${parsed.search}${parsed.hash}`;
        }

        const apiOrigin = new URL(apiBase, window.location.origin).origin;
        // Keep public external /tunnel links as-is (e.g. upstream instances),
        // otherwise signed tunnel parameters can break if rewritten to another host.
        const shouldRewrite =
            parsed.port === "9000" ||
            isPrivateHostname(parsed.hostname);
        if (shouldRewrite) {
            return new URL(parsed.pathname + parsed.search + parsed.hash, apiOrigin).toString();
        }

        return parsed.toString();
    } catch {
        return url;
    }
};

const isTunnelUrl = (url?: string) => {
    if (!url || typeof window === "undefined") return false;
    try {
        const parsed = new URL(url, window.location.origin);
        return parsed.pathname === "/tunnel";
    } catch {
        return false;
    }
};

const isTikTokDownloadResponse = (response: CobaltAPIResponse) => (
    response.status === "redirect" &&
    "service" in response &&
    response.service === "tiktok" &&
    typeof response.directUrl === "string" &&
    response.directUrl.length > 0
);

const isSoundCloudDownloadResponse = (response: CobaltAPIResponse) => (
    response.status === "redirect" &&
    "service" in response &&
    response.service === "soundcloud" &&
    typeof response.directUrl === "string" &&
    response.directUrl.length > 0
);

const isPreviewDownloadResponse = (response: CobaltAPIResponse) => (
    response.status === "redirect" &&
    "service" in response &&
    (
        response.service === "amazon" ||
        response.service === "youporn" ||
        response.service === "aparat" ||
        response.service === "deeplearningai" ||
        response.service === "suno" ||
        response.service === "magnific" ||
        response.service === "bilibili" ||
        response.service === "bilibili_cdn" ||
        response.service === "douyin" ||
        response.service === "tencent_video" ||
        response.service === "twitter" ||
        response.service === "wechat_channels" ||
        response.service === "xiaohongshu"
    ) &&
    typeof response.directUrl === "string" &&
    response.directUrl.length > 0
);

const openTikTokDownloadDialog = (
    mediaUrls: string[],
    response: { filename: string },
    extensionUrls?: string[],
    sourceUrl?: string,
) => {
    downloadButtonState.set("done");
    createDialog({
        id: `tiktok-download-${Date.now()}`,
        type: "tiktok-download",
        filename: response.filename,
        urls: mediaUrls,
        extensionUrls,
        sourceUrl,
    });
};

const openPreviewDownloadDialog = (
    mediaUrls: string[],
    response: { filename: string; service?: string },
    extensionUrls?: string[],
    subtitleSourceUrl?: string,
) => {
    const mediaType = /\.(?:jpe?g|png|webp|gif|avif)$/i.test(response.filename)
        ? "image"
        : /\.(?:mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(response.filename)
          ? "audio"
          : "video";
    const extensionPrompt =
        response.service === "bilibili" || response.service === "bilibili_cdn"
            ? {
                extensionPromptTitleKey: "dialog.bilibili_download.extension.title",
                extensionPromptBodyKey: "dialog.bilibili_download.extension.body",
                extensionPromptKey: "bilibili",
            }
            : {};
    const cdnNotice = response.service === "bilibili_cdn"
        ? { noticeText: get(t)("error.api.bilibili.cdn.notice") }
        : response.service === "youporn"
        ? { showExtensionInstallLink: true }
        : response.service === "twitter"
        ? { noticeText: "If the browser opens the video instead of saving it, use the video menu (three dots) and select Download, or use the browser extension." }
        : {};

    downloadButtonState.set("done");
    createDialog({
        id: `preview-download-${Date.now()}`,
        type: "preview-download",
        service: response.service,
        title: "File preview and download",
        filename: response.filename,
        urls: mediaUrls,
        extensionUrls,
        mediaType,
        subtitleSourceUrl: mediaType === "video" ? subtitleSourceUrl : undefined,
        autoSave: true,
        amazonHls: response.service === "amazon" || response.service === "youporn",
        ...extensionPrompt,
        ...cdnNotice,
    });
};

const applyQueueMeta = (
    taskId: string | undefined,
    response: CobaltAPIResponse | null,
    queueMeta?: SavingHandlerArgs["queueMeta"],
) => {
    if (!taskId) return;

    const points = response && "points" in response ? response.points : undefined;
    const holdId = points?.holdId ?? null;
    const required = points?.required ?? null;
    const status = points?.outcome ?? (holdId ? "held" : undefined);

    console.log("[queue] applyQueueMeta", {
        taskId,
        holdId,
        required,
        status,
        hasCollectionMemory: Boolean(queueMeta?.collectionMemory),
        batchSessionId: queueMeta?.batchSessionId ?? null,
        batchSelectionTotal: queueMeta?.batchSelectionTotal ?? null,
        autoSaveEnabled: queueMeta?.autoSaveEnabled ?? false,
    });

    if (
        !holdId &&
        !required &&
        !response?.downloadRequestId &&
        !queueMeta?.collectionMemory &&
        !queueMeta?.batchSessionId &&
        !queueMeta?.batchSelectionTotal &&
        !queueMeta?.autoSaveEnabled
    ) return;

    updateItem(taskId, (current) => ({
        ...current,
        downloadRequestId: response?.downloadRequestId,
        points: {
            ...current.points,
            holdId: holdId ?? current.points?.holdId ?? null,
            required: required ?? current.points?.required ?? null,
            status: status ?? current.points?.status ?? null,
        },
        collectionMemory: queueMeta?.collectionMemory ?? current.collectionMemory,
        batchSessionId: queueMeta?.batchSessionId ?? current.batchSessionId,
        batchSelectionTotal: queueMeta?.batchSelectionTotal ?? current.batchSelectionTotal,
        filenamePrefix: queueMeta?.filenamePrefix ?? current.filenamePrefix,
        autoSave: queueMeta?.autoSaveEnabled
            ? {
                enabled: true,
                state: current.autoSave?.state ?? "pending",
            }
            : current.autoSave,
    }));
};

const resumableErrorCodes = new Set([
    "queue.fetch.stalled",
    "queue.fetch.network_error",
    "queue.fetch.timeout",
]);

const findResumableTaskIdForUrl = (url?: string) => {
    if (!url) return;

    const queueSnapshot = get(queue);
    for (const [taskId, item] of Object.entries(queueSnapshot)) {
        if (item.state !== "error") continue;
        if (!item.canRetry || !item.originalRequest?.url) continue;
        if (item.originalRequest.url !== url) continue;
        if (!item.errorCode || !resumableErrorCodes.has(item.errorCode)) continue;
        if (!hasFetchResumeStateForTask(taskId)) continue;

        return taskId;
    }
};

const guessMimeTypeFromFilename = (filename: string) => {
    const ext = filename.split(".").pop()?.toLowerCase();
    switch (ext) {
        case "mp4":
            return "video/mp4";
        case "webm":
            return "video/webm";
        case "mkv":
            return "video/x-matroska";
        case "mov":
            return "video/quicktime";
        case "mp3":
            return "audio/mpeg";
        case "m4a":
            return "audio/mp4";
        case "opus":
            return "audio/opus";
        case "ogg":
            return "audio/ogg";
        case "wav":
            return "audio/wav";
        case "flac":
            return "audio/flac";
        case "jpg":
        case "jpeg":
            return "image/jpeg";
        case "png":
            return "image/png";
        case "gif":
            return "image/gif";
        case "vtt":
            return "text/vtt";
        case "srt":
            return "application/x-subrip";
        default:
            return "application/octet-stream";
    }
};

const translateApiError = async (code: string, context?: Record<string, unknown>) => {
    const lang = get(page)?.params?.lang || "en";
    await loadTranslations(lang, "error");
    return get(t)(code, context);
};

const isHomePageRoute = () => get(page)?.route?.id === "/[lang]";
const isYouTubeDownloadPageRoute = () => {
    const currentPage = get(page);
    return currentPage?.route?.id === "/[lang]/download/[slug]"
        && currentPage.params.slug === "youtube-download";
};
const POINTS_PER_MINUTE = 2;
const MIN_POINTS_PER_DOWNLOAD = 2;

const getCurrentRedirectPath = () => {
    const currentPage = get(page)?.url;
    if (currentPage) {
        return `${currentPage.pathname}${currentPage.search}${currentPage.hash}`;
    }

    if (typeof window !== "undefined") {
        return `${window.location.pathname}${window.location.search}${window.location.hash}`;
    }

    return null;
};

const isYouTubeUrl = (value: string) => {
    try {
        const trimmed = value.trim().replace(/^"|"$/g, "");
        const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
            .hostname.toLowerCase();
        return host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com");
    } catch {
        return false;
    }
};

const formatMegabytes = (bytes: number) => {
    const lang = get(page)?.params?.lang || "en";
    return new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(bytes / (1024 * 1024)) + " MB";
};

// Phone tiers: the server's choice first (recommended), then any skipped
// height, then the original. "Use a computer" and Cancel live in the dialog.
const buildMobileQualityOptions = (
    autoQuality: CobaltYoutubeAutoQuality,
    lowSize: string,
    singleFile: boolean,
): YoutubeMobileQualityOption[] => [
    {
        value: "recommended",
        recommended: true,
        text: get(t)("dialog.youtube_mobile_quality.option", { quality: `${autoQuality.toHeight}p`, size: lowSize }),
        note: singleFile ? get(t)("dialog.youtube_mobile_quality.single_file") : undefined,
    },
    ...(autoQuality.alternatives ?? []).map((alternative) => ({
        value: `q:${alternative.height}`,
        text: get(t)("dialog.youtube_mobile_quality.option", {
            quality: `${alternative.height}p`,
            size: formatMegabytes(alternative.estimatedSizeBytes),
        }),
    })),
    {
        value: "original",
        text: get(t)("dialog.youtube_mobile_quality.original", {
            quality: `${autoQuality.fromHeight}p`,
            size: formatMegabytes(autoQuality.fromEstimatedSizeBytes),
        }),
    },
];

const resolveMobileQualityChoice = (
    choice: string,
    autoQuality: CobaltYoutubeAutoQuality,
): CobaltSaveRequestBody["videoQuality"] => {
    if (choice.startsWith("q:")) {
        const height = choice.slice(2);
        return height === "720" ? "720" : "480";
    }
    return ["1080", "720"].includes(String(autoQuality.fromHeight))
        ? String(autoQuality.fromHeight) as CobaltSaveRequestBody["videoQuality"]
        : "1080";
};

export const buildSaveRequest = (url: string): CobaltSaveRequestBody => {
    const getSetting = lazySettingGetter(get(settings));
    const downloadMode = getSetting("save", "downloadMode");

    return {
        url,

        // not lazy cuz default depends on device capabilities
        localProcessing: get(settings).save.localProcessing,

        alwaysProxy: getSetting("save", "alwaysProxy"),
        downloadMode: isHomePageRoute() ? sunoHomeDownloadMode(url, downloadMode) : downloadMode,

        subtitleLang: getSetting("save", "subtitleLang"),
        filenameStyle: getSetting("save", "filenameStyle"),
        disableMetadata: getSetting("save", "disableMetadata"),

        // Sent even when it is the default: the API itself defaults to mp3.
        audioFormat: get(settings).save.audioFormat,
        audioBitrate: getSetting("save", "audioBitrate"),
        tiktokFullAudio: getSetting("save", "tiktokFullAudio"),
        youtubeDubLang: getSetting("save", "youtubeDubLang"),
        youtubeBetterAudio: getSetting("save", "youtubeBetterAudio"),

        videoQuality: getSetting("save", "videoQuality"),
        // An unchanged quality setting lets the API choose 720p for a very
        // large YouTube merge; the user is then offered the original height.
        youtubeAutoQuality: getSetting("save", "videoQuality") === undefined && isYouTubeUrl(url)
            ? true
            : undefined,
        // Phones use a lower limit; very large videos may then get 360p.
        youtubeAutoQualityMaxBytes: device.is.mobile && getSetting("save", "videoQuality") === undefined
            && isYouTubeUrl(url)
            ? MOBILE_YOUTUBE_AUTO_QUALITY_BYTES
            : undefined,
        youtubeVideoCodec: getSetting("save", "youtubeVideoCodec"),
        youtubeVideoContainer: getSetting("save", "youtubeVideoContainer"),
        youtubeHLS: env.ENABLE_DEPRECATED_YOUTUBE_HLS
            ? getSetting("save", "youtubeHLS")
            : undefined,

        allowH265: getSetting("save", "allowH265"),
        convertGif: getSetting("save", "convertGif"),
    };
};

const pointsForDuration = (durationSeconds: number | undefined) => {
    if (typeof durationSeconds !== "number" || !Number.isFinite(durationSeconds)) {
        return null;
    }

    const baseMinutes = Math.max(1, Math.ceil(durationSeconds / 60));
    return Math.max(MIN_POINTS_PER_DOWNLOAD, baseMinutes * POINTS_PER_MINUTE);
};

const estimatePointsForUrl = async (
    url: string,
): Promise<{ points: number | null; hasEstimate: boolean }> => {
    try {
        const expanded = await API.expand(url);
        if (!expanded || expanded.status === "error") {
            return { points: null, hasEstimate: false };
        }

        const items = expanded.items ?? [];
        if (items.length !== 1) {
            return { points: null, hasEstimate: false };
        }

        const points = pointsForDuration(items[0]?.duration);
        if (!Number.isFinite(points)) {
            return { points: null, hasEstimate: false };
        }

        const normalizedPoints = Math.max(
            MIN_POINTS_PER_DOWNLOAD,
            Math.ceil(Number(points)),
        );
        return { points: normalizedPoints, hasEstimate: true };
    } catch {
        return { points: null, hasEstimate: false };
    }
};

const confirmPointsPreview = async (
    url: string,
    pointsProfile: Awaited<ReturnType<typeof fetchCurrentUserPointsProfile>>,
    // From this length on, the episode dialog comes next.
    splitFromSeconds?: number,
) => {
    if (pointsProfile?.membershipActive || pointsProfile?.downloadProtectionActive) return true;
    // The dedicated YouTube entry starts downloads directly. The API still
    // validates the balance and reserves points for the actual request.
    if (isYouTubeDownloadPageRoute()) return true;

    const { points, hasEstimate } = await estimatePointsForUrl(url);
    // The episode dialog comes next; the whole video's price would mislead.
    if (splitFromSeconds && points !== null && points > (splitFromSeconds / 60) * POINTS_PER_MINUTE) return true;

    const estimatedPoints = typeof points === "number" ? points : null;
    const currentPoints =
        typeof pointsProfile?.points === "number" ? pointsProfile.points : null;
    const gap =
        estimatedPoints !== null && currentPoints !== null
            ? Math.max(0, estimatedPoints - currentPoints)
            : null;

    // Home page: when points cannot be estimated, skip the extra confirmation
    // and continue with the normal download flow.
    if (!hasEstimate && isHomePageRoute()) {
        return true;
    }

    let bodyText = get(t)("dialog.points_preview.unknown");
    if (estimatedPoints !== null && currentPoints !== null && gap !== null) {
        bodyText = get(t)(
            gap > 0
                ? "dialog.points_preview.balance"
                : "dialog.points_preview.balance_enough",
            {
                current: currentPoints,
                required: estimatedPoints,
                gap,
            }
        );

    } else if (estimatedPoints !== null) {
        bodyText = get(t)("dialog.points_preview.body", {
            required: estimatedPoints,
        });
    }

    const accepted = await askDownloadPoints(bodyText);
    return accepted ? estimatedPoints ?? true : false;
};

const askDownloadPoints = (bodyText: string) =>
    new Promise<boolean>((resolve) => {
        createDialog({
            id: `points-preview-${Date.now()}`,
            type: "small",
            dismissable: false,
            title: get(t)("dialog.points_preview.title"),
            bodyText,
            buttons: [
                {
                    text: get(t)("button.cancel"),
                    main: false,
                    action: () => resolve(false),
                },
                {
                    text: get(t)("button.download"),
                    main: true,
                    action: () => resolve(true),
                },
            ],
        });
    });

// Links currently between submit and queue creation (auth, confirmation, API).
const resolvingDownloadUrls = new Set<string>();

const showDuplicateDownloadNotice = async () => {
    const lang = get(page)?.params?.lang || "en";
    await loadTranslations(lang, "dialog");
    createDialog({
        id: "duplicate-download",
        type: "small",
        meowbalt: "smile",
        title: get(t)("dialog.duplicate_download.title"),
        bodyText: get(t)("dialog.duplicate_download.body"),
        buttons: [
            { text: get(t)("button.gotit"), main: false, action: () => { } },
            {
                text: get(t)("dialog.duplicate_download.view"),
                main: true,
                action: () => queueVisible.set(true),
            },
        ],
    });
};

export const savingHandler = async (args: SavingHandlerArgs) => {
    const key = duplicateGuardKey(args);
    if (key) {
        // No API call and no points hold: the running task is the download.
        if (resolvingDownloadUrls.has(key) || findActiveTaskIdForUrl(get(queue), key)) {
            downloadButtonState.set("idle");
            await showDuplicateDownloadNotice();
            return null;
        }
        resolvingDownloadUrls.add(key);
    }
    try {
        return await runSavingHandler(args);
    } finally {
        if (key) resolvingDownloadUrls.delete(key);
    }
};

const runSavingHandler = async ({
    url,
    request,
    oldTaskId,
    response: preFetchedResponse,
    skipPoints,
    pointsProfile,
    queueMeta,
    suppressErrors,
    skipSplitOffer,
    onStage,
}: SavingHandlerArgs) => {
    downloadButtonState.set("think");

    const shouldSuppressError = (code?: string) => {
        if (suppressErrors === true) return true;
        return !!code && !!suppressErrors?.includes(code);
    };

    const showError = (
        errorText: string,
        code?: string,
        platformRequest?: { eligible: boolean; domain: string },
    ) => {
        if (shouldSuppressError(code)) return;

        const lang = get(page)?.params?.lang || "en";
        const requestPath = `/${lang}/requests?domain=${encodeURIComponent(platformRequest?.domain || "")}&source=unsupported_download`;
        const buttons = platformRequest?.eligible
            ? [
                {
                    text: get(t)("button.gotit"),
                    main: false,
                    action: () => { },
                },
                {
                    text: get(t)("requests.download_cta"),
                    main: true,
                    action: () => {
                        window.location.assign(requestPath);
                    },
                },
            ]
            : [
                {
                    text: get(t)("button.gotit"),
                    main: true,
                    action: () => { },
                },
            ];

        createDialog({
            id: "save-error",
            type: "small",
            meowbalt: "error",
            buttons,
            bodyText: errorText,
        });
    }

    if (!request && !url) return null;

    const selectedRequest = { ...(request || buildSaveRequest(url!)) };
    const effectiveTaskId =
        oldTaskId ||
        selectedRequest.queueId ||
        findResumableTaskIdForUrl(selectedRequest.url) ||
        uuid();

    // Every browser launch gets a stable logical identity. Queue retries keep
    // this value so the API can reuse the same points hold.
    selectedRequest.queueId ||= effectiveTaskId;
    const showSubtitleNotice = (filename: string) => {
        if (!selectedRequest.batch && !isYouTubeDownloadPageRoute()
            && /\.(?:mp4|webm|mov|mkv|m4v)$/i.test(filename)) {
            subtitleDownloadNotice.set({ url: selectedRequest.url, filename });
        }
    };
    if (!selectedRequest.batch) subtitleDownloadNotice.set(null);

    const showRedditPhotoHandoff = async (confirmedPhotos: boolean, errorText = '') => {
        if (shouldSuppressError('error.api.reddit.browser_required')) return;
        const lang = get(page)?.params?.lang || 'en';
        await loadTranslations(lang, 'dialog');
        createDialog({ id: 'reddit-photos', type: 'reddit-photos',
            sourceUrl: selectedRequest.url, confirmedPhotos, errorText });
    };

    if (clerkEnabled) {
        onStage?.('authenticating');
        const signedIn = await requireDownloadAuth();
        if (!signedIn) {
            downloadButtonState.set("idle");
            return null;
        }
    }

    if (!preFetchedResponse && !skipPoints && clerkEnabled) {
        pointsProfile ??= await fetchCurrentUserPointsProfile(true);
        if (!pointsProfile) {
            downloadButtonState.set("error");
            showError(get(t)("error.api.points.unavailable"), "error.api.points.unavailable");
            return null;
        }
    }

    if (!preFetchedResponse && redditPhotoHandoff(selectedRequest.url) === 'confirmed') {
        downloadButtonState.set('idle');
        await showRedditPhotoHandoff(true);
        return null;
    }

    // Ask the API to answer with the duration when the video is over an hour,
    // so the user can pick episodes before anything is charged or downloaded.
    // Audio is small enough to download whole: it only needs episodes when it
    // exceeds the API's length limit, which the API reports by itself.
    const mayOpenEpisodes = !preFetchedResponse && !oldTaskId && !skipSplitOffer && !suppressErrors
        && !selectedRequest.batch && selectedRequest.downloadMode !== "mute"
        && isYouTubeUrl(selectedRequest.url);
    const audioDownload = isAudioDownload(selectedRequest.url, selectedRequest.downloadMode);
    const offerSplit = mayOpenEpisodes && !audioDownload;

    // A link that just failed with an unfixable error (no points, live stream,
    // private video...) is answered locally instead of asking every upstream again.
    const cachedError = !preFetchedResponse && !selectedRequest.batch
        ? repeatErrorCache.lookup(selectedRequest.url, pointsProfile?.points ?? null,
            pointsProfile?.membershipActive === true)
        : null;
    if (cachedError) {
        console.log("[download] reusing recent error", { code: cachedError.error.code });
    }

    let approvedPoints: number | undefined;
    if (!preFetchedResponse && !cachedError && !skipPoints && clerkEnabled && selectedRequest?.url) {
        onStage?.('confirming');
        const approved = await confirmPointsPreview(selectedRequest.url, pointsProfile ?? null,
            !mayOpenEpisodes ? undefined : audioDownload ? WHOLE_FILE_LIMIT_SECONDS : LONG_VIDEO_SECONDS);
        if (approved === false) {
            downloadButtonState.set("idle");
            return null;
        }
        if (typeof approved === "number") approvedPoints = approved;
        if (!selectedRequest.batch) selectedRequest.confirmDirectPoints = true;
    }

    if (!preFetchedResponse) onStage?.('resolving');
    let response = preFetchedResponse ?? cachedError
        ?? await API.request(offerSplit ? { ...selectedRequest, youtubeOfferSplit: true } : selectedRequest);

    if (!response) {
        downloadButtonState.set("error");
        showError(get(t)("error.api.unreachable"), "error.api.unreachable");
        return null;
    }

    // Set when the phone quality dialog was answered: the generic large-file
    // warning is then not shown again for the same download.
    let mobileQualityDecided = false;
    if (response.status !== "error" && response.youtubeAutoQuality
        && selectedRequest.youtubeAutoQuality && !selectedRequest.batch) {
        const autoQuality = response.youtubeAutoQuality;
        const holdId = response.points?.holdId;
        const lang = get(page)?.params?.lang || "en";
        await loadTranslations(lang, "dialog");
        onStage?.("confirming");
        const lowQuality = `${autoQuality.toHeight}p`;
        const highQuality = `${autoQuality.fromHeight}p`;
        const lowBytes = autoQuality.toEstimatedSizeBytes ?? response.estimatedSizeBytes;
        const lowSize = Number.isSafeInteger(lowBytes) && lowBytes! > 0
            ? formatMegabytes(lowBytes!)
            : get(t)("dialog.mobile_large.unknown_size");
        let choice: string | null;
        if (device.is.mobile) {
            const singleFile = response.status === "redirect";
            choice = await new Promise<string | null>((resolve) => createDialog({
                id: `youtube-mobile-quality-${effectiveTaskId}`,
                type: "youtube-mobile-quality",
                sourceUrl: selectedRequest.url.replace(/^"|"$/g, ""),
                transferPath: `/${lang}/clipboard`,
                bodyText: get(t)("dialog.youtube_mobile_quality.body", {
                    quality: highQuality,
                    size: formatMegabytes(autoQuality.fromEstimatedSizeBytes),
                }),
                options: buildMobileQualityOptions(autoQuality, lowSize, singleFile),
                onDecision: resolve,
            }));
            mobileQualityDecided = true;
        } else {
            const useOriginal = await new Promise<boolean>((resolve) => createDialog({
                id: `youtube-auto-quality-${effectiveTaskId}`,
                type: "small",
                dismissable: false,
                title: get(t)("dialog.youtube_auto_quality.title"),
                bodyText: get(t)("dialog.youtube_auto_quality.body", {
                    low: lowQuality,
                    low_size: lowSize,
                    high: highQuality,
                    high_size: formatMegabytes(autoQuality.fromEstimatedSizeBytes),
                }),
                buttons: [
                    {
                        text: get(t)("dialog.youtube_auto_quality.keep", { quality: lowQuality }),
                        main: true,
                        action: () => resolve(false),
                    },
                    {
                        text: get(t)("dialog.youtube_auto_quality.original", { quality: highQuality }),
                        main: false,
                        action: () => resolve(true),
                    },
                ],
            }));
            choice = useOriginal ? "original" : "recommended";
        }
        if (choice === null) {
            if (holdId) {
                await releasePointsHold(holdId, "youtube_mobile_quality_cancelled", {
                    queueId: effectiveTaskId, itemId: effectiveTaskId,
                }).catch(() => false);
            }
            downloadButtonState.set("idle");
            return null;
        }
        if (choice !== "recommended") {
            if (holdId) {
                await releasePointsHold(holdId, "youtube_auto_quality_original", {
                    queueId: effectiveTaskId, itemId: effectiveTaskId,
                }).catch(() => false);
            }
            // The same queue identity lets the API reuse the released hold.
            selectedRequest.videoQuality = resolveMobileQualityChoice(choice, autoQuality);
            selectedRequest.youtubeAutoQuality = false;
            selectedRequest.youtubeAutoQualityMaxBytes = undefined;
            onStage?.("resolving");
            const originalResponse = await API.request(selectedRequest);
            if (!originalResponse) {
                downloadButtonState.set("error");
                showError(get(t)("error.api.unreachable"), "error.api.unreachable");
                return null;
            }
            response = originalResponse;
        }
        onStage?.("starting");
    }

    const filenamePrefix = queueMeta?.filenamePrefix;
    if (filenamePrefix && response.status !== "error") {
        if (response.status === "local-processing") {
            response = { ...response, output: { ...response.output, filename: filenamePrefix + response.output.filename } };
        } else if ((response.status === "redirect" || response.status === "tunnel") && response.filename) {
            response = { ...response, filename: filenamePrefix + response.filename };
        }
    }

    const warningKey = `${effectiveTaskId}:${selectedRequest.url}`;
    // One answer covers a whole batch.
    const storageKey = queueMeta?.batchSessionId ? `batch:${queueMeta.batchSessionId}` : warningKey;
    // Reserving space could make a running download fail. Use the estimate then.
    const downloading = Object.values(get(queue)).some(item => item.state === "running");
    const storageWarning = response.status !== "error" && !storageApprovals.has(storageKey)
        ? await youtubeStorageWarning(device.is.mobile, response, selectedRequest.url,
            typeof navigator === "undefined" ? undefined : navigator.storage,
            (bytes) => probeBrowserDiskStorage(downloading ? undefined : bytes))
        : null;
    if (response.status !== "error" && storageWarning) {
        const lang = get(page)?.params?.lang || "en";
        await loadTranslations(lang, "dialog");
        const leftovers = storageWarning === "storage_low"
            ? await getFileStorageUsage().catch(() => null) : null;
        onStage?.("confirming");
        const decision = await new Promise<"continue" | "clear" | null>((resolve) => createDialog({
            id: `youtube-storage-${effectiveTaskId}`,
            type: "small",
            dismissable: false,
            title: get(t)("dialog.youtube_storage.title"),
            bodyText: get(t)(`dialog.youtube_storage.${storageWarning}`),
            buttons: [
                ...(leftovers?.files ? [{
                    text: get(t)("dialog.youtube_storage.clear"),
                    main: true,
                    action: () => resolve("clear" as const),
                }] : []),
                { text: get(t)("button.continue"), main: !leftovers?.files, action: () => resolve("continue" as const) },
                { text: get(t)("dialog.mobile_large.cancel"), main: false, action: () => resolve(null) },
            ],
        }));
        if (decision !== "continue") {
            if (response.points?.holdId) {
                await releasePointsHold(response.points.holdId, "youtube_storage_cancelled", {
                    queueId: effectiveTaskId, itemId: effectiveTaskId,
                }).catch(() => false);
            }
            downloadButtonState.set("idle");
            if (decision === "clear") await goto(`/${lang}/settings/local`);
            return null;
        }
        if (storageApprovals.size >= 100) storageApprovals.clear();
        storageApprovals.add(storageKey);
        onStage?.("starting");
    }
    // iOS: the generic phone warning below is skipped once this was answered.
    let iosRemuxDecided = false;
    if (response.status !== "error" && !selectedRequest.batch
        && needsIosRemuxWarning(device.is.iOS, response)
        && !iosRemuxApprovals.has(warningKey)) {
        const lang = get(page)?.params?.lang || "en";
        await loadTranslations(lang, "dialog");
        onStage?.("confirming");
        const lower = lowerYoutubeQuality(response.service, selectedRequest.url, selectedRequest.videoQuality);
        const iosSize = formatMegabytes(response.estimatedSizeBytes!);
        const choice = await new Promise<"lower" | "continue" | null>((resolve) => createDialog({
            id: `ios-remux-${effectiveTaskId}`,
            type: "small",
            dismissable: false,
            title: get(t)("dialog.ios_remux.title"),
            bodyText: get(t)(lower ? "dialog.ios_remux.body_lower" : "dialog.ios_remux.body", {
                size: iosSize,
                quality: lower ? `${lower}p` : "",
            }) + "\n\n" + get(t)("dialog.mobile_large.keep_open"),
            buttons: [
                ...(lower ? [{
                    text: get(t)("dialog.ios_remux.lower", { quality: `${lower}p` }),
                    main: true,
                    action: () => resolve("lower" as const),
                }] : []),
                { text: get(t)("dialog.ios_remux.continue"), main: !lower, action: () => resolve("continue" as const) },
                { text: get(t)("dialog.mobile_large.cancel"), main: false, action: () => resolve(null) },
            ],
        }));
        if (choice === null || choice === "lower") {
            if (response.points?.holdId) {
                await releasePointsHold(response.points.holdId,
                    choice === null ? "ios_remux_cancelled" : "ios_remux_lower_quality", {
                        queueId: effectiveTaskId, itemId: effectiveTaskId,
                    }).catch(() => false);
            }
        }
        if (choice === null) {
            downloadButtonState.set("idle");
            return null;
        }
        if (iosRemuxApprovals.size >= 100) iosRemuxApprovals.clear();
        iosRemuxApprovals.add(warningKey);
        iosRemuxDecided = true;
        if (choice === "lower" && lower) {
            // The same queue identity lets the API reuse the released hold.
            selectedRequest.videoQuality = lower;
            selectedRequest.youtubeAutoQuality = false;
            selectedRequest.youtubeAutoQualityMaxBytes = undefined;
            onStage?.("resolving");
            const lowerResponse = await API.request(selectedRequest);
            if (!lowerResponse) {
                downloadButtonState.set("error");
                showError(get(t)("error.api.unreachable"), "error.api.unreachable");
                return null;
            }
            response = lowerResponse;
            if (response.status !== "error" && filenamePrefix) {
                if (response.status === "local-processing") {
                    response = { ...response, output: { ...response.output, filename: filenamePrefix + response.output.filename } };
                } else if ((response.status === "redirect" || response.status === "tunnel") && response.filename) {
                    response = { ...response, filename: filenamePrefix + response.filename };
                }
            }
        }
        onStage?.("starting");
    }
    if (response.status !== "error" && !mobileQualityDecided && !iosRemuxDecided
        && needsMobileLargeDownloadWarning(device.is.mobile, response, selectedRequest.url)
        && !mobileLargeDownloadApprovals.has(warningKey)) {
        const lang = get(page)?.params?.lang || "en";
        await loadTranslations(lang, "dialog");
        onStage?.("confirming");
        const size = Number.isSafeInteger(response.estimatedSizeBytes) && response.estimatedSizeBytes! > 0
            ? new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(response.estimatedSizeBytes! / (1024 * 1024)) + " MB"
            : get(t)("dialog.mobile_large.unknown_size");
        const smaller = response.smallerQuality;
        const decision = await new Promise<boolean | "smaller">((resolve) => createDialog({
            id: `mobile-large-${effectiveTaskId}`,
            type: "mobile-large-download",
            sourceUrl: selectedRequest.url.replace(/^"|"$/g, ""),
            size,
            smallerText: smaller
                ? `${get(t)("dialog.ios_remux.lower", { quality: smaller.label })} (${formatMegabytes(smaller.estimatedSizeBytes)})`
                : undefined,
            transferPath: `/${lang}/clipboard`,
            onDecision: resolve,
        }));
        if (decision !== true && response.points?.holdId) {
            await releasePointsHold(response.points.holdId,
                decision === "smaller" ? "mobile_large_lower_quality" : "mobile_large_download_cancelled", {
                    queueId: effectiveTaskId, itemId: effectiveTaskId,
                }).catch(() => false);
        }
        if (!decision) {
            downloadButtonState.set("idle");
            return null;
        }
        if (decision === "smaller" && smaller) {
            // The same queue identity lets the API reuse the released hold.
            selectedRequest.videoQuality = smaller.quality as typeof selectedRequest.videoQuality;
            onStage?.("resolving");
            const smallerResponse = await API.request(selectedRequest);
            if (!smallerResponse) {
                downloadButtonState.set("error");
                showError(get(t)("error.api.unreachable"), "error.api.unreachable");
                return null;
            }
            response = smallerResponse;
            if (response.status !== "error" && filenamePrefix) {
                if (response.status === "local-processing") {
                    response = { ...response, output: { ...response.output, filename: filenamePrefix + response.output.filename } };
                } else if ((response.status === "redirect" || response.status === "tunnel") && response.filename) {
                    response = { ...response, filename: filenamePrefix + response.filename };
                }
            }
        }
        if (mobileLargeDownloadApprovals.size >= 100) mobileLargeDownloadApprovals.clear();
        mobileLargeDownloadApprovals.add(warningKey);
        onStage?.("starting");
    }

    if (response.status !== "error") {
        let title = selectedRequest.url;
        if ('filename' in response && response.filename) {
            title = response.filename;
        }
        addToHistory({
            url: selectedRequest.url,
            title: title,
            type: response.status
        });
    }

    if (response.status === "error") {
        if (!cachedError && !selectedRequest.batch) {
            repeatErrorCache.remember(selectedRequest.url, response);
        }
        const longVideo = response.error.code === 'error.api.youtube.long_video';
        if ((longVideo || response.error.code === 'error.api.content.too_long') && !selectedRequest.batch && !shouldSuppressError(response.error.code)) {
            let host = '';
            try {
                const url = selectedRequest.url.trim();
                host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase();
            } catch { /* invalid URL */ }
            const sourceDuration = Number(response.error.context?.sourceDuration);
            const limit = Number(response.error.context?.limit);
            if ((host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com'))
                && Number.isFinite(sourceDuration) && sourceDuration > 0 && Number.isFinite(limit) && limit > 0) {
                const lang = get(page)?.params?.lang || 'en';
                await loadTranslations(lang, 'dialog');
                downloadButtonState.set('idle');
                if (sourceDuration > CLIP_SOURCE_LIMIT_SECONDS) {
                    showError(await translateApiError('error.api.content.too_long',
                        { limit: CLIP_SOURCE_LIMIT_SECONDS / 60 }), response.error.code);
                    return response;
                }
                const fullRequest = { ...selectedRequest, queueId: undefined };
                const onFull = longVideo ? (audioOnly: boolean) => void savingHandler({
                    request: { ...fullRequest, downloadMode: audioOnly ? 'audio' : 'auto' }, skipSplitOffer: true,
                }) : undefined;
                createDialog({ id: 'youtube-clip', type: 'youtube-clip', sourceUrl: selectedRequest.url, sourceDuration, limit, onFull,
                    downloadMode: selectedRequest.downloadMode, audioFormat: selectedRequest.audioFormat, audioBitrate: selectedRequest.audioBitrate });
                return response;
            }
        }
        const redditHandoff = redditPhotoHandoff(selectedRequest.url, response);
        if (redditHandoff && !shouldSuppressError(response.error.code)) {
            downloadButtonState.set('idle');
            await showRedditPhotoHandoff(redditHandoff === 'confirmed',
                redditHandoff === 'possible'
                    ? await translateApiError(response.error.code, response.error.context) : '');
            return response;
        }
        if (
            response.error.code === 'error.api.xinpianchang.browser_required' ||
            response.error.code === 'error.api.magnific.browser_required'
        ) {
            downloadButtonState.set('idle');
            if (!shouldSuppressError(response.error.code)) {
                const platform = response.error.code.includes('magnific') ? 'magnific' : 'xinpianchang';
                const lang = get(page)?.params?.lang || 'en';
                await loadTranslations(lang, 'dialog');
                createDialog({ id: 'xinpianchang-download', type: 'xinpianchang-download',
                    sourceUrl: selectedRequest.url, platform });
            }
            return response;
        }
        if (response.platformRequest?.eligible) {
            const lang = get(page)?.params?.lang || "en";
            await loadTranslations(lang, "requests");
        }
        if (response.error.code === "error.api.points.insufficient") {
            downloadButtonState.set("idle");
            const current = Number(response.error?.context?.current);
            const required = Number(response.error?.context?.required);
            if (Number.isFinite(current) && Number.isFinite(required)) {
                if (selectedRequest?.url && !shouldSuppressError(response.error.code)) {
                    savePendingLaunchIntent(selectedRequest.url, { autostart: true });
                }

                if (!shouldSuppressError(response.error.code)) {
                    showDownloadOffer(current, required, getCurrentRedirectPath());
                }
                return response;
            }
        }

        if (response.error.code === MEMBERSHIP_DOWNLOAD_LIMIT_ERROR) {
            downloadButtonState.set("idle");
            if (!shouldSuppressError(response.error.code)) {
                await showMembershipDownloadLimitDialog(response.error.context);
            }
            return response;
        }

        downloadButtonState.set("error");
        showError(
            await translateApiError(response.error.code, response?.error?.context),
            response.error.code,
            response.platformRequest,
        );
        return response;
    }

    onStage?.('starting');

    if (response.status === "redirect") {
        // Both dialogs can start fetching or invoke the extension as soon as
        // they mount. Settle the agreed amount before exposing either path.
        if (response.pendingDirect) {
            const points = response.points;
            const holdId = points?.holdId;
            const required = points?.chargePolicy === "new_user_protection"
                ? 0 : points?.required;
            const context = { queueId: effectiveTaskId, itemId: effectiveTaskId };
            const stop = async (cancelled = false) => {
                if (holdId) await releasePointsHold(holdId,
                    cancelled ? "direct_download_cancelled" : "direct_download_failed", context)
                    .catch(() => undefined);
                downloadButtonState.set(cancelled ? "idle" : "error");
                if (!cancelled) showError(get(t)("error.api.points.unavailable"), "error.api.points.unavailable");
                return null;
            };
            if (!holdId || typeof required !== "number" ||
                !Number.isSafeInteger(required) || required < 0) return stop();

            if (required > 0 && approvedPoints !== required) {
                onStage?.("confirming");
                const body = typeof points?.before === "number"
                    ? get(t)("dialog.points_preview.balance_enough", { current: points.before, required })
                    : get(t)("dialog.points_preview.body", { required });
                if (!await askDownloadPoints(body)) return stop(true);
                onStage?.("starting");
            }
            const settle = () => finalizePointsHold(holdId, "direct_bridge_confirmed", context)
                .catch(() => null);
            let settled = await settle();
            if (!settled?.ok) settled = await settle();
            if (settled?.status !== "finalized" || !settled.ok || !settled.direct?.directUrl) return stop();
            Object.assign(response, settled.direct, { pendingDirect: false });
        }
        const redirectUrl = normalizeTunnelUrl(response.url) || response.url;

        if (response.service === "aparat" && selectedRequest.batch === true) {
            const candidates = [response.directUrl || "", ...(response.directUrlCandidates || [])]
                .filter(isAparatMediaURL);
            downloadButtonState.set("done");
            createDirectCdnPipeline(candidates, response.filename, "video/mp4", selectedRequest, effectiveTaskId,
                { useRangeRequests: false });
            applyQueueMeta(effectiveTaskId, response, queueMeta);
            return response;
        }

        if (isSoundCloudDownloadResponse(response)) {
            const directCandidates = [
                response.directUrl || "",
                ...(Array.isArray(response.directUrlCandidates)
                    ? response.directUrlCandidates
                    : []),
                redirectUrl,
            ].filter((value, index, list) => (
                typeof value === "string" &&
                value.length > 0 &&
                list.indexOf(value) === index
            ));

            downloadButtonState.set("done");
            createDirectCdnPipeline(
                directCandidates,
                response.filename,
                "audio/mpeg",
                selectedRequest,
                effectiveTaskId,
            );
            applyQueueMeta(effectiveTaskId, response, queueMeta);
            return response;
        }

        if (
            selectedRequest.batch === true &&
            selectedRequest.bilibiliDirectBridge === true &&
            response.service === "bilibili"
        ) {
            const directCandidates = [
                response.directUrl || "",
                ...(Array.isArray(response.directUrlCandidates)
                    ? response.directUrlCandidates
                    : []),
                redirectUrl,
            ].filter((value, index, list) => (
                typeof value === "string" &&
                value.length > 0 &&
                list.indexOf(value) === index
            ));

            downloadButtonState.set("done");
            createDirectCdnPipeline(
                directCandidates,
                response.filename,
                guessMimeTypeFromFilename(response.filename),
                selectedRequest,
                effectiveTaskId,
            );
            applyQueueMeta(effectiveTaskId, response, queueMeta);
            return response;
        }

        if (
            selectedRequest.batch === true &&
            response.service === "wechat_channels"
        ) {
            const directCandidates = [
                response.directUrl || "",
                ...(Array.isArray(response.directUrlCandidates)
                    ? response.directUrlCandidates
                    : []),
                redirectUrl,
            ].filter((value, index, list) => (
                typeof value === "string" &&
                value.length > 0 &&
                list.indexOf(value) === index
            ));

            downloadButtonState.set("done");
            createDirectCdnPipeline(
                directCandidates,
                response.filename,
                guessMimeTypeFromFilename(response.filename),
                selectedRequest,
                effectiveTaskId,
                { useRangeRequests: false },
            );
            applyQueueMeta(effectiveTaskId, response, queueMeta);
            return response;
        }

        // The phone's automatic 360p choice is one progressive MP4 on
        // googlevideo. Its points were deferred until the user picked it, so
        // settle the hold now and hand the file to the browser directly.
        if (response.service === "youtube" && response.points?.holdId && !selectedRequest.batch) {
            const directUrl = response.directUrl || redirectUrl;
            openPreviewDownloadDialog([directUrl], response, undefined, selectedRequest.url);
            void finalizePointsHold(response.points.holdId, "redirect_download_started", {
                queueId: effectiveTaskId,
                itemId: effectiveTaskId,
            }).catch(() => false);
            showSubtitleNotice(response.filename);
            return response;
        }

        if (isTikTokDownloadResponse(response)) {
            const directCandidates = [
                response.directUrl || "",
                ...(Array.isArray(response.directUrlCandidates)
                    ? response.directUrlCandidates
                    : []),
                redirectUrl,
            ].filter((value, index, list) => (
                typeof value === "string" &&
                value.length > 0 &&
                list.indexOf(value) === index
            ));

            console.log("[tiktok-download] opening TikTok Direct Bridge dialog");
            openTikTokDownloadDialog(
                directCandidates,
                response,
                directCandidates,
                selectedRequest.url,
            );
            return response;
        }

        if (isPreviewDownloadResponse(response)) {
            const directCandidates = [
                response.directUrl || "",
                ...(Array.isArray(response.directUrlCandidates)
                    ? response.directUrlCandidates
                    : []),
                redirectUrl,
            ].filter((value, index, list) => (
                typeof value === "string" &&
                value.length > 0 &&
                list.indexOf(value) === index
            ));
            const directMediaUrls = directCandidates.filter((candidate) => (
                !/\.m3u8(?:$|[?#])/i.test(candidate)
            ));

            console.log("[preview-download] opening preview download dialog");
            openPreviewDownloadDialog(
                directMediaUrls.length ? directMediaUrls : directCandidates,
                response,
                directCandidates,
                selectedRequest.batch ? undefined : selectedRequest.url,
            );
            return response;
        }

        // Forced local-processing requests keep points deferred even when the
        // extractor returns a redirect instead of a pipeline response.
        if (selectedRequest.localProcessing === "forced") {
            // Only tunnel links should be queued for fetch workers.
            // Direct CDN redirects usually fail in fetch worker due cross-origin restrictions.
            if (!isTunnelUrl(redirectUrl)) {
                downloadButtonState.set("done");

                downloadFile({
                    url: redirectUrl,
                    urlType: "redirect",
                });

                const holdId = response?.points?.holdId;
                if (holdId) {
                    void finalizePointsHold(holdId, "redirect_download_started", {
                        queueId: effectiveTaskId,
                        itemId: effectiveTaskId,
                    }).catch(() => false);
                }

                const memory = queueMeta?.collectionMemory;
                if (memory?.collectionKey && memory?.itemKey) {
                    void markCollectionDownloadedItems({
                        collectionKey: memory.collectionKey,
                        title: memory.title,
                        sourceUrl: memory.sourceUrl,
                        items: [
                            {
                                itemKey: memory.itemKey,
                                url: memory.itemUrl,
                                title: memory.itemTitle,
                            },
                        ],
                    }).catch(() => false);
                }

                return response;
            }

            downloadButtonState.set("done");

            createSavePipeline(
                {
                    type: "proxy",
                    service: response.service,
                    tunnel: [redirectUrl],
                    output: {
                        type: guessMimeTypeFromFilename(response.filename),
                        filename: response.filename,
                    },
                } as any,
                selectedRequest,
                effectiveTaskId
            );
            applyQueueMeta(effectiveTaskId, response, queueMeta);
            return response;
        }

        downloadButtonState.set("done");

        downloadFile({
            url: redirectUrl,
            urlType: "redirect",
        });
        showSubtitleNotice(response.filename);
        return response;
    }

    if (response.status === "tunnel") {
        const tunnelUrl = normalizeTunnelUrl(response.tunnelUrl || response.url)
            || response.tunnelUrl
            || response.url;
        console.log("[download] tunnel response", {
            hasDirectUrl: Boolean(response.directUrl),
            hasTunnelUrl: Boolean(response.tunnelUrl),
        });

        // Server processing can wait for HLS probing or a full-file fallback.
        // Keep it in the queue so progress, cancellation and errors remain
        // visible instead of opening an unobservable blank browser tab.
        if (shouldQueueTunnel(selectedRequest.localProcessing, response.type,
                device.is.mobile, selectedRequest.downloadMode)) {
            downloadButtonState.set("done");

            createSavePipeline(
                {
                    type: "proxy",
                    service: response.service,
                    tunnel: [tunnelUrl],
                    output: {
                        type: guessMimeTypeFromFilename(response.filename),
                        filename: response.filename,
                    },
                } as any,
                selectedRequest,
                effectiveTaskId
            );
            applyQueueMeta(effectiveTaskId, response, queueMeta);
            return response;
        }

        downloadButtonState.set("check");
        const probeResult = await API.probeCobaltTunnel(tunnelUrl);

        if (probeResult === 200) {
            downloadButtonState.set("done");

            downloadFile({
                url: tunnelUrl,
            });
            showSubtitleNotice(response.filename);
            return response;
        } else {
            downloadButtonState.set("error");
            showError(get(t)("error.tunnel.probe"), "error.tunnel.probe");
            return response;
        }
    }

    if (response.status === "local-processing") {
        downloadButtonState.set("done");
        const normalizedResponse = {
            ...response,
            tunnel: Array.isArray(response.tunnel)
                ? response.tunnel.map((url) => normalizeTunnelUrl(url) || url)
                : response.tunnel,
            fallback: response.fallback?.url
                ? {
                    ...response.fallback,
                    url: normalizeTunnelUrl(response.fallback.url) || response.fallback.url,
                }
                : response.fallback,
        };

        try {
            createSavePipeline(normalizedResponse, selectedRequest, effectiveTaskId);
            applyQueueMeta(effectiveTaskId, response, queueMeta);
        } catch (error) {
            console.error("Failed to create save pipeline:", error);

            // Release hold if pipeline creation fails
            const holdId = response?.points?.holdId;
            if (holdId) {
                import("$lib/api/points").then(({ releasePointsHold }) => {
                    releasePointsHold(holdId, "pipeline_creation_failed", {
                        queueId: effectiveTaskId,
                        itemId: effectiveTaskId,
                        errorCode: "pipeline_creation_failed",
                    }).catch(() => { });
                });
            }

            downloadButtonState.set("error");
            showError(get(t)("error.api.generic"), "error.api.generic");
        }

        return response;
    }

    if (response.status === "picker") {
        downloadButtonState.set("done");

        if (response.service === "wechat_channels") {
            const videoItems = response.picker.filter((item) => item.type === "video");
            if (videoItems.length > 0) {
                const articleUrl = new URL(selectedRequest.url);
                const items = videoItems.map((item, index) => {
                    const itemUrl = new URL(articleUrl);
                    itemUrl.searchParams.set("fsv_item", String(index));
                    return {
                        url: itemUrl.toString(),
                        title: item.filename || item.label || `Video ${index + 1}`,
                        duration: item.duration,
                        itemKey: `wechat-article-video-${index}`,
                    };
                });

                createDialog({
                    id: "wechat-article-batch-download",
                    type: "batch",
                    title: response.title,
                    items,
                    collectionTotalCount: items.length,
                    collectionSourceUrl: selectedRequest.url,
                });

                return response;
            }
        }

        createDialog({
            id: "download-picker",
            type: "picker",
            items: [...response.picker, ...(response.audio ? [{
                type: "video" as const,
                kind: "audio" as const,
                url: response.audio,
                filename: response.audioFilename,
                label: get(t)("button.download.audio"),
                note: response.audioFilename,
            }] : [])].map((item) => ({
                ...item,
                url: normalizeTunnelUrl(item.url) || item.url,
            })),
        });
        return response;
    }

    downloadButtonState.set("error");
    showError(get(t)("error.api.unknown_response"), "error.api.unknown_response");
    return response;
}
