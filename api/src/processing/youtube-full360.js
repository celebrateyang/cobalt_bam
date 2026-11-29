export const isYoutubeMediaUrl = value => {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password && !url.port
            && (url.hostname === 'googlevideo.com' || url.hostname.endsWith('.googlevideo.com'));
    } catch { return false; }
};

export const selectYoutubeFull360 = formats => Array.isArray(formats)
    ? formats.find(f => f?.ext === 'mp4' && f.protocol === 'https' && Number(f.height) === 360
        && typeof f.vcodec === 'string' && f.vcodec !== 'none'
        && typeof f.acodec === 'string' && f.acodec !== 'none' && isYoutubeMediaUrl(f.url))
    : undefined;

export const hasVerifiedYoutubeFull360 = (body, limit) => {
    const info = body?.youtubeFull360;
    return body?.status === 'redirect' && body.service === 'youtube' && info?.version === 1
        && info.height === 360 && Number.isFinite(info.sourceDuration) && info.sourceDuration > limit
        && body.duration === info.sourceDuration && isYoutubeMediaUrl(body.url)
        && body.directUrl === body.url && typeof body.filename === 'string' && body.filename.endsWith('.mp4');
};
