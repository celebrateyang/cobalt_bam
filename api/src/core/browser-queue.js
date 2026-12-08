export const isBrowserQueuedDownload = ({ request, response }) => {
    const bodyStatus = response?.status ?? "unknown";
    const service = response?.service ?? null;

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
