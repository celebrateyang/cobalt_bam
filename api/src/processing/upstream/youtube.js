import { randomUUID } from "node:crypto";
import { selectUpstreamNode } from "./pool.js";
import { requestUpstream } from "./request.js";
import { env } from "../../config.js";
import { validateYoutubeClipRange } from "../youtube-clip-range.js";
import { hasVerifiedYoutubeFull360, isYoutubeMediaUrl } from "../youtube-full360.js";

const hasUrl = (value) => typeof value === "string" && value.trim().length > 0;

const hasDownload = (body) => {
    if (body?.status === "redirect" || body?.status === "tunnel") {
        return hasUrl(body.url);
    }
    if (body?.status === "local-processing") {
        if (body?.youtubeClip?.version === 2 && body?.source?.kind === 'direct') {
            return Array.isArray(body.source.urls) && body.source.urls.length === 2 && body.source.urls.every(isYoutubeMediaUrl);
        }
        return Array.isArray(body.tunnel) && body.tunnel.length > 0
            && body.tunnel.every(hasUrl);
    }
    return false;
};

// Old nodes can ignore unknown request fields and return a complete download.
// Never accept their result, or use its duration for billing, as a clip.
export const hasVerifiedYoutubeClip = (body, requested, limit = env.durationLimit, downloadMode = "auto") => {
    const clip = body?.youtubeClip;
    const audioOnly = downloadMode === "audio";
    if (requested?.mode === "server") {
        // A node without server clip support either rejects the mode or returns
        // another response shape; neither may be accepted or billed as a clip.
        if (body?.status !== "tunnel" || body.type !== "youtube-clip" || body.service !== "youtube"
            || clip?.version !== 3 || clip.start !== requested.start || clip.end !== requested.end
            || !hasUrl(body.url) || typeof body.filename !== "string") return false;
        if (audioOnly) {
            if (clip.audioOnly !== true || !/\.(?:mp3|ogg|wav|opus|m4a)$/.test(body.filename)) return false;
        } else if (clip.audioOnly || !Number.isInteger(clip.height) || clip.height <= 0 || clip.height > 4320
            || !/\.(?:webm|mp4)$/.test(body.filename)) return false;
        try {
            if (new URL(body.url).pathname !== "/tunnel") return false;
        } catch { return false; }
        const valid = validateYoutubeClipRange(clip, clip.sourceDuration, limit);
        return !!valid && body.duration === valid.duration;
    }
    if (requested?.mode !== undefined || audioOnly) return false;
    if (body?.status !== "local-processing" || body.type !== "merge" || body.service !== "youtube" || clip?.version !== 2
        || !requested || clip.start !== requested.start || clip.end !== requested.end
        || !Number.isInteger(clip.height) || clip.height <= 0 || clip.height > 4320
        || body.source?.kind !== 'direct' || !Array.isArray(body.source.urls) || body.source.urls.length !== 2
        || !body.source.urls.every(isYoutubeMediaUrl) || !Array.isArray(body.tunnel) || body.tunnel.length !== 0
        || body.fallback != null
        || !hasUrl(body.output?.filename) || body.output?.type !== "video/webm") return false;
    const valid = validateYoutubeClipRange(clip, clip.sourceDuration, limit);
    return !!valid && body.duration === valid.duration;
};

const isLengthAnswer = (result) => ["error.api.content.too_long", "error.api.youtube.long_video"]
    .includes(result?.body?.error?.code);

// Race up to three global nodes; errors must never beat a usable download.
export const requestYoutubeUpstream = async ({ payload, ...options }) => {
    const excluded = new Set();
    const nodes = [];
    for (let i = 0; i < 3; i++) {
        const node = selectUpstreamNode(excluded, { regions: ["global"] });
        if (!node) break;
        excluded.add(node.url);
        nodes.push(node);
    }
    if (!nodes.length) {
        // Preserve the existing unavailable/circuit-open response.
        const result = await requestUpstream({ ...options, payload, service: "youtube", maxAttempts: 1 });
        if (payload?.youtubeFull360 && result?.body?.error?.code === 'error.api.content.too_long') {
            return { status: 400, body: { status: 'error', error: { code: 'error.api.youtube.full360.unsupported' } } };
        }
        if (result && result.body?.status !== "error" && ((payload?.youtubeClip
            && !hasVerifiedYoutubeClip(result?.body, payload.youtubeClip, undefined, payload.downloadMode)) || (payload?.youtubeFull360
            && !hasVerifiedYoutubeFull360(result.body, env.durationLimit)))) {
            return { status: 503, body: { status: "error", error: { code: "error.api.upstream.incomplete" } } };
        }
        return result || {
            status: 503,
            body: { status: "error", error: { code: "error.api.upstream.unavailable" } },
            upstreamFailure: { code: "upstream.unavailable" },
        };
    }

    const controller = new AbortController();
    const tracedPayload = { ...payload, traceId: payload?.traceId || randomUUID() };
    const failures = [];
    try {
        return await Promise.any(nodes.map(async (node, index) => {
            const result = await requestUpstream({
                ...options,
                payload: tracedPayload,
                service: "youtube",
                maxAttempts: 1,
                allowedUpstreamOrigins: [node.origin],
                signal: controller.signal,
            });
            // The browser offers episodes for this answer, so do not wait for an
            // offline or slow node. Otherwise a usable download still wins.
            if (payload?.youtubeOfferSplit && isLengthAnswer(result)) return result;
            if (!hasDownload(result?.body) || (payload?.youtubeClip && !hasVerifiedYoutubeClip(result.body, payload.youtubeClip, undefined, payload.downloadMode))
                || (payload?.youtubeFull360 && !hasVerifiedYoutubeFull360(result.body, env.durationLimit))) {
                failures[index] = result?.body?.status === "error" ? result : {
                    status: 503,
                    body: { status: "error", error: { code: "error.api.upstream.incomplete" } },
                    upstreamFailure: { code: "upstream.incomplete" },
                };
                throw new Error("YouTube node returned no downloadable media");
            }
            return result;
        }));
    } catch {
        if (payload?.youtubeFull360 && failures.some(result =>
            ['error.api.content.too_long', 'error.api.youtube.full360.unsupported'].includes(result?.body?.error?.code))) {
            return { status: 400, body: { status: 'error', error: { code: 'error.api.youtube.full360.unsupported' } } };
        }
        // A node that obtained the duration can report the actionable limit even
        // when another node encountered an unrelated extraction error.
        return failures.find(isLengthAnswer)
            // Waiting for a busy node is more useful than another node's failure.
            || failures.find((result) => result?.body?.error?.code === "error.api.youtube.clip.busy")
            // Nodes are updated separately: a specific reason beats a generic failure.
            || failures.find((result) => result?.body?.error?.code === "error.api.content.video.members")
            || failures.find((result) => result && !result.upstreamFailure)
            || failures.find(Boolean);
    } finally {
        controller.abort();
    }
};
