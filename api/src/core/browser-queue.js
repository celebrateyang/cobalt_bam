// Match the single-file preview and TikTok dialogs in saving-handler.ts.
// Older clients do not know how to settle a hold for these redirects.
const previewServices = new Set([
    "amazon", "youporn", "aparat", "deeplearningai", "suno", "magnific",
    "bilibili", "bilibili_cdn", "douyin", "tencent_video", "twitter",
    "wechat_channels", "xiaohongshu", "tiktok",
]);

// A hold is reversible. Only the authenticated finalize response may deliver
// the media URLs, including when the original POST is replayed by queue ID.
export const publicDownloadResponse = body => {
    if (!body?.pendingDirect) return body;
    const { status, service, filename, points, downloadRequestId } = body;
    return { status, service, filename, points, downloadRequestId, url: "", pendingDirect: true };
};

export const isBrowserQueuedDownload = ({ request, response }) => {
    const bodyStatus = response?.status ?? "unknown";
    const service = response?.service ?? null;

    if (request?.confirmDirectPoints === true && !request.batch && request.queueId &&
        bodyStatus === "redirect" && previewServices.has(service) &&
        typeof response.directUrl === "string" && response.directUrl.length > 0) return true;

    if (bodyStatus === "local-processing") return true;
    // The clip dialog downloads the server clip itself and settles the hold
    // only after it has received the complete file.
    if (bodyStatus === "tunnel" && response?.type === "youtube-clip") return true;
    if (request?.localProcessing === "forced" && bodyStatus === "tunnel") return true;
    // Match the web saving handler: server processing tunnels are fetched by
    // the browser queue even when local processing is disabled (Android).
    if (bodyStatus === "tunnel" &&
        ["merge", "remux", "mute", "audio", "gif"].includes(response?.type)) return true;

    // A phone's automatic YouTube 360p choice is a direct link, but the user
    // still picks a quality first; the web app settles the hold afterwards.
    if (bodyStatus === "redirect" && service === "youtube" && response?.youtubeAutoQuality) return true;

    // WeChat article selections are returned as direct CDN redirects, but the
    // web app still downloads them through its processing queue. Keep their
    // points deferred until that queue reports a completed file.
    return request?.batch === true &&
        service === "wechat_channels" &&
        bodyStatus === "redirect";
};
