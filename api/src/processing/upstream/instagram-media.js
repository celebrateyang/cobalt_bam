const isMediaURL = (value) => {
    if (typeof value !== "string" || !value.trim()) return false;
    try {
        const url = new URL(value);
        return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
        return false;
    }
};

// Reject incomplete albums instead of silently dropping missing items.
export const getInstagramUpstreamPicker = (body) => {
    if (body?.status !== "picker" || !Array.isArray(body.picker) || !body.picker.length) return null;
    if (!body.picker.every((item) => item && ["photo", "video"].includes(item.type) && isMediaURL(item.url))) return null;
    return body.picker.map(({ type, url, thumb }) => ({ type, url, ...(isMediaURL(thumb) ? { thumb } : {}) }));
};

const IMAGE_FILENAME = /\.(jpe?g|png|webp|heic|avif)$/i;

// Upstreams serve single photos through their own /tunnel (photo action is
// always proxied). Accept only that shape so videos never get relayed here.
export const isInstagramUpstreamPhotoTunnel = (body) => {
    if (body?.status !== "tunnel" || !isMediaURL(body.url)) return false;
    if (typeof body.filename !== "string" || !IMAGE_FILENAME.test(body.filename)) return false;
    return new URL(body.url).pathname === "/tunnel";
};

// Tunnel ids live on the node that answered; its reported API_URL may differ.
export const pinInstagramTunnelToOrigin = (url, origin) => {
    const parsed = new URL(url);
    return new URL(parsed.pathname + parsed.search, origin).toString();
};

export const isInstagramUpstreamMedia = (body) => Boolean(
    (body?.status === "redirect" && isMediaURL(body.url))
    || getInstagramUpstreamPicker(body)
    || isInstagramUpstreamPhotoTunnel(body),
);
