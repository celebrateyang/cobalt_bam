import { genericUserAgent } from "../../config.js";

// Bilibili answers some IPs (for example the home upstreams) with HTTP 412
// risk control when a web API request carries no visitor cookie. buvid3 and
// buvid4 are anonymous visitor IDs that finger/spi hands to any client, so
// they are fetched and refreshed here; no account or manual configuration is
// involved.
const BILIBILI_VISITOR_URL = "https://api.bilibili.com/x/frontend/finger/spi";
const BILIBILI_VISITOR_TTL_MS = 6 * 60 * 60 * 1000;
const BILIBILI_VISITOR_RETRY_MS = 60 * 1000;
const BILIBILI_VISITOR_TIMEOUT_MS = 5000;

const BILIBILI_API_HEADERS = Object.freeze({
    "user-agent": genericUserAgent,
    referer: "https://www.bilibili.com/",
    accept: "application/json, text/plain, */*",
});

const visitorState = {
    cookie: null,
    expiresAt: 0,
    pending: null,
};

const requestVisitorCookie = async () => {
    try {
        const payload = await fetch(BILIBILI_VISITOR_URL, {
            headers: BILIBILI_API_HEADERS,
            signal: AbortSignal.timeout(BILIBILI_VISITOR_TIMEOUT_MS),
        }).then((response) => response.json());

        const buvid3 = payload?.data?.b_3;
        const buvid4 = payload?.data?.b_4;
        if (payload?.code !== 0 || typeof buvid3 !== "string" || !buvid3) {
            console.log(`[bilibili] visitor cookie unavailable code=${payload?.code ?? "none"}`);
            return null;
        }

        const parts = [`buvid3=${buvid3}`];
        if (typeof buvid4 === "string" && buvid4) {
            parts.push(`buvid4=${encodeURIComponent(buvid4)}`);
        }
        return parts.join("; ");
    } catch (error) {
        console.log(`[bilibili] visitor cookie request failed message=${error?.message || "unknown"}`);
        return null;
    }
};

export const getBilibiliVisitorCookie = async ({ refresh = false } = {}) => {
    // A refresh replaces a cookie Bilibili rejected; it does not bypass the
    // short wait after a failed lookup.
    const fresh = Date.now() < visitorState.expiresAt;
    if (fresh && (!refresh || !visitorState.cookie)) {
        return visitorState.cookie;
    }
    if (visitorState.pending) {
        return visitorState.pending;
    }

    visitorState.pending = requestVisitorCookie()
        .then((cookie) => {
            visitorState.cookie = cookie;
            // A failed lookup is retried after a minute instead of on every
            // request, so a Bilibili outage does not double the request count.
            visitorState.expiresAt = Date.now() + (cookie ? BILIBILI_VISITOR_TTL_MS : BILIBILI_VISITOR_RETRY_MS);
            return cookie;
        })
        .finally(() => {
            visitorState.pending = null;
        });

    return visitorState.pending;
};

export const resetBilibiliVisitorCookie = () => {
    visitorState.cookie = null;
    visitorState.expiresAt = 0;
    visitorState.pending = null;
};

const isRiskControlResponse = (status, payload) =>
    status === 412 || payload?.code === -412 || payload?.code === -352;

// Fetches a Bilibili web API as JSON with the visitor cookie. On risk control
// the cookie is replaced once and the request repeated. Returns null when the
// request fails or stays blocked.
export const fetchBilibiliApi = async (url, { referer, timeoutMs } = {}) => {
    let previousCookie;
    for (let attempt = 0; attempt < 2; attempt++) {
        const cookie = await getBilibiliVisitorCookie({ refresh: attempt > 0 });
        // Repeating the request with the same (or no) cookie cannot help.
        if (attempt > 0 && cookie === previousCookie) break;
        previousCookie = cookie;
        const headers = { ...BILIBILI_API_HEADERS };
        if (referer) headers.referer = referer;
        if (cookie) headers.cookie = cookie;

        let status = 0;
        const payload = await fetch(url, {
            headers,
            ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
        })
            .then((response) => {
                status = response.status;
                return response.json();
            })
            .catch(() => null);

        if (!isRiskControlResponse(status, payload)) {
            return payload;
        }

        console.log(
            `[bilibili] risk control path=${new URL(url).pathname} http=${status} code=${payload?.code ?? "none"} attempt=${attempt + 1} cookie=${cookie ? "yes" : "no"}`,
        );
    }

    return null;
};
