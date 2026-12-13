import { randomUUID } from "node:crypto";
import { env } from "../../config.js";
import { getUpstreamNodes, selectUpstreamNode } from "./pool.js";
import { requestUpstream } from "./request.js";
import { isInstagramUpstreamMedia } from "./instagram-media.js";

class InstagramNodeError extends Error {
    constructor(code) {
        super(`Instagram node failed: ${code}`);
        this.code = code;
    }
}

const isUpstreamServer = () =>
    /^(1|true)$/i.test(String(process.env.IS_UPSTREAM_SERVER || "").trim());

const originOf = (value) => {
    try {
        return new URL(value).origin;
    } catch {
        return null;
    }
};

// Origins Instagram extraction is pinned to (INSTAGRAM_UPSTREAM_URLS), or
// null when every global node may be used.
export const pinnedInstagramOrigins = () => {
    const origins = (env.instagramUpstreamURLs || []).map(originOf).filter(Boolean);
    return origins.length ? new Set(origins) : null;
};

// Sessions differ across nodes. A slow node must not delay a working session.
// `outcome.timedOut` is set when every raced node timed out, so the caller can
// report a retryable error instead of "no media found".
export const requestInstagramUpstream = async ({ payload, outcome, ...options }) => {
    const pinned = pinnedInstagramOrigins();
    // A pinned upstream node holds the login itself. It must not hand the post
    // on to another node (whose login is not maintained) or, through a second
    // hostname for the same machine (api2/api7), back to itself.
    if (pinned && isUpstreamServer()) return null;
    const excluded = new Set();
    // Pinned nodes keep their pool region (api7 is "global", api2 "cn").
    if (pinned) {
        for (const node of getUpstreamNodes()) {
            if (!pinned.has(node.origin)) excluded.add(node.url);
        }
    }
    const nodes = [];
    for (let i = 0; i < getUpstreamNodes().length; i++) {
        const node = selectUpstreamNode(excluded, pinned ? {} : { regions: ["global"] });
        if (!node) break;
        excluded.add(node.url);
        nodes.push(node);
    }
    if (!nodes.length) return null;

    const controller = new AbortController();
    const tracedPayload = { ...payload, traceId: payload?.traceId || randomUUID() };
    try {
        return await Promise.any(nodes.map(async (node) => {
            const result = await requestUpstream({
                ...options,
                payload: tracedPayload,
                service: "instagram",
                maxAttempts: 1,
                allowedUpstreamOrigins: [node.origin],
                signal: controller.signal,
                acceptResponse: ({ body }) => isInstagramUpstreamMedia(body),
                returnFailureResponse: true,
                // Every node races the same post, so a post that is slow to
                // extract times out on all of them at once. That must not open
                // every node's circuit and fail the next minute of requests.
                timeoutCountsAsFailure: false,
            });
            if (result?.upstreamFailure) throw new InstagramNodeError(result.upstreamFailure.code);
            if (!isInstagramUpstreamMedia(result?.body)) {
                throw new InstagramNodeError("no_media");
            }
            return result;
        }));
    } catch (error) {
        const codes = (error?.errors || []).map((item) => item?.code);
        if (outcome) {
            outcome.timedOut = codes.length > 0
                && codes.every((code) => code === "upstream.timeout" || code === "upstream.incomplete");
        }
        return null;
    } finally {
        controller.abort();
    }
};
