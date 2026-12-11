// When this server cannot extract a Bilibili direct-bridge download (for
// example because Bilibili's risk control blocks its IP), one upstream
// attempt may still produce a CDN link. Only a direct CDN redirect is
// accepted, so the fallback never routes video data through an upstream.
const LOCAL_ERRORS_WORTH_UPSTREAM = new Set(["fetch.fail", "fetch.empty"]);

export const shouldTryBilibiliUpstreamFallback = ({ result, params, isUpstreamServer }) =>
    !isUpstreamServer
    && params?.bilibiliDirectBridge === true
    && LOCAL_ERRORS_WORTH_UPSTREAM.has(result?.error);

export const isBilibiliDirectRedirect = (body) =>
    body?.status === "redirect"
    && body?.service === "bilibili"
    && typeof body?.directUrl === "string"
    && /^https:\/\//i.test(body.directUrl)
    && !body?.tunnelUrl;
