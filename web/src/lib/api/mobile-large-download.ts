import { mergeSpaceBytes } from "$lib/storage/space";

export const MOBILE_LARGE_DOWNLOAD_BYTES = 500 * 1024 * 1024;
// Phone limit sent with automatic YouTube quality. Mobile downloads over
// roughly ten minutes of 1080p (about 200 MB) failed far more often.
export const MOBILE_YOUTUBE_AUTO_QUALITY_BYTES = 200 * 1024 * 1024;

const isYoutube = (service: string | undefined, sourceUrl: string) => {
    if (service === "youtube") return true;
    try {
        const host = new URL(sourceUrl.replace(/^"|"$/g, "")).hostname.toLowerCase();
        return host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com");
    } catch { return false; }
};

export const needsMobileLargeDownloadWarning = (
    mobile: boolean,
    response: { status: string; service?: string; estimatedSizeBytes?: number; duration?: number },
    sourceUrl: string,
) => {
    if (!mobile || !["redirect", "tunnel", "local-processing"].includes(response.status)) return false;
    if (response.service === "sooplive" && Number.isSafeInteger(response.estimatedSizeBytes)) {
        return response.estimatedSizeBytes! >= MOBILE_LARGE_DOWNLOAD_BYTES;
    }
    return (response.service === "sooplive" || isYoutube(response.service, sourceUrl)) && (
        (Number.isSafeInteger(response.estimatedSizeBytes) && response.estimatedSizeBytes! >= MOBILE_LARGE_DOWNLOAD_BYTES)
        || (Number.isFinite(response.duration) && response.duration! >= 3600)
    );
};

export type StorageProbeResult = "ok" | "low" | "unavailable";

// Checks every YouTube download that the browser stores and merges. Missing
// disk storage only matters for large files; smaller ones fit in memory.
export const youtubeStorageWarning = async (
    mobile: boolean,
    response: { status: string; type?: string; service?: string; estimatedSizeBytes?: number; duration?: number },
    sourceUrl: string,
    storage: { getDirectory?: unknown; estimate?: () => Promise<{ quota?: number; usage?: number }> } | undefined,
    probe?: (requiredBytes?: number) => Promise<StorageProbeResult>,
) => {
    if (!isYoutube(response.service, sourceUrl)) return null;
    const usesQueue = response.status === "local-processing" ||
        (response.status === "tunnel" && ["merge", "remux", "mute", "audio", "gif"].includes(response.type || ""));
    if (!usesQueue) return null;
    const size = Number.isSafeInteger(response.estimatedSizeBytes) && response.estimatedSizeBytes! > 0
        ? response.estimatedSizeBytes : undefined;
    // Phones get their own warning for large files.
    const large = !mobile && ((size !== undefined && size >= MOBILE_LARGE_DOWNLOAD_BYTES)
        || (Number.isFinite(response.duration) && response.duration! >= 3600));
    if (!large && !size) return null;
    const unavailable = large ? "storage_unavailable" as const : null;
    if (typeof storage?.getDirectory !== "function") return unavailable;
    // Client-side muxing keeps input tracks while writing an output file.
    const required = size && response.status === "local-processing" && response.type !== "proxy"
        ? mergeSpaceBytes(size) : size;
    try {
        const estimate = await storage.estimate?.();
        // This is an estimate, not a reservation or a guarantee of success.
        if (required && Number.isFinite(estimate?.quota) && Number.isFinite(estimate?.usage)
            && estimate!.quota! - estimate!.usage! < required) return "storage_low";
    } catch { /* An unavailable estimate is not proof that space is insufficient. */ }
    if (probe) {
        try {
            const result = await probe(required);
            if (result === "low") return "storage_low";
            if (result === "unavailable") return unavailable;
        } catch { return unavailable; }
    }
    return null;
};

// iOS limits WebAssembly memory in Safari/WebKit. Merging two tracks above
// roughly this size often stalls there (a 4K YouTube merge of about 640 MB
// stalled twice on an iPhone). This is an observed limit, not a hard one.
export const IOS_REMUX_WARNING_BYTES = 300 * 1024 * 1024;

export const needsIosRemuxWarning = (
    iOS: boolean,
    response: { status: string; type?: string; service?: string; estimatedSizeBytes?: number },
) => iOS
    // SOOP segments are only joined, never merged by ffmpeg in the browser.
    && response.service !== "sooplive"
    && response.status === "local-processing"
    && ["merge", "remux", "mute"].includes(response.type || "")
    && Number.isSafeInteger(response.estimatedSizeBytes)
    && response.estimatedSizeBytes! >= IOS_REMUX_WARNING_BYTES;

// One step down from the requested YouTube quality, or null when there is no
// useful lower choice. An unset quality means the 1080p default.
export const lowerYoutubeQuality = (
    service: string | undefined,
    sourceUrl: string,
    current: string | undefined,
): "1080" | "720" | "480" | null => {
    if (!isYoutube(service, sourceUrl)) return null;
    const quality = current ?? "1080";
    if (["max", "2160", "1440"].includes(quality)) return "1080";
    if (quality === "1080") return "720";
    if (quality === "720") return "480";
    return null;
};

const QUEUED_TUNNEL_TYPES = new Set(["merge", "remux", "mute", "audio", "gif"]);

// Opening a tunnel URL on a phone often plays the file in a browser tab
// instead of saving it, so phone audio is fetched by the queue and saved
// as a file like browser-processed video.
export const shouldQueueTunnel = (
    localProcessing: string | undefined,
    responseType: string | undefined,
    isMobile: boolean,
    downloadMode: string | undefined,
) => localProcessing === "forced"
    || QUEUED_TUNNEL_TYPES.has(responseType || "")
    || (isMobile && downloadMode === "audio");
