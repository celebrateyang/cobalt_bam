import { randomBytes } from "node:crypto";
import { resolveRedirectingURL } from "../url.js";
import { env, genericUserAgent } from "../../config.js";
import { createStream } from "../../stream/manage.js";
import { getCookie, updateCookie } from "../cookie/manager.js";
import { pinnedInstagramOrigins, requestInstagramUpstream } from "../upstream/instagram.js";
import {
    getInstagramUpstreamPicker,
    isInstagramUpstreamMedia,
    isInstagramUpstreamPhotoTunnel,
    pinInstagramTunnelToOrigin,
} from "../upstream/instagram-media.js";
import { hasUpstreams } from "../upstream/pool.js";

const INSTAGRAM_DEBUG = /^(1|true|yes)$/i.test(process.env.DEBUG_INSTAGRAM || "");
const IS_UPSTREAM_SERVER = /^(1|true)$/i.test(String(process.env.IS_UPSTREAM_SERVER || "").trim());
const truncate = (value, max = 250) => {
    const s = String(value ?? "");
    return s.length > max ? s.slice(0, max) + "..." : s;
};

const urlForLog = (value) => {
    try {
        const url = value instanceof URL ? value : new URL(String(value));
        url.username = url.password = url.hash = '';
        return truncate(url.toString());
    } catch {
        return truncate(value);
    }
};

const errorCauseForLog = (cause) => {
    if (!cause) return "";

    if (typeof cause === "string") {
        return truncate(cause, 200);
    }

    if (cause instanceof Error) {
        const code = cause.code || cause.name;
        const message = cause.message || String(cause);
        return truncate([code, message].filter(Boolean).join(" "), 200);
    }

    if (typeof cause === "object") {
        const code = cause.code || cause.name;
        const message = cause.message;
        return truncate([code, message].filter(Boolean).join(" "), 200);
    }

    return truncate(String(cause), 200);
};

const stripCookieKey = (cookieHeader, key) => {
    if (!cookieHeader) return "";
    const needle = String(key).toLowerCase() + "=";

    return String(cookieHeader)
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .filter((part) => !part.toLowerCase().startsWith(needle))
        .join("; ");
};

const commonHeaders = {
    "user-agent": genericUserAgent,
    "sec-gpc": "1",
    "sec-fetch-site": "same-origin",
    "x-ig-app-id": "936619743392459"
}

const mobileHeaders = {
    "x-ig-app-id": "936619743392459",
    "x-ig-app-locale": "en_US",
    "x-ig-device-locale": "en_US",
    "x-ig-mapped-locale": "en_US",
    "user-agent": "Instagram 275.0.0.27.98 Android (33/13; 280dpi; 720x1423; Xiaomi; Redmi 7; onclite; qcom; en_US; 458229237)",
    "accept-language": "en-US",
    "x-fb-http-engine": "Liger",
    "x-fb-client-ip": "True",
    "x-fb-server-cluster": "True",
    "content-length": "0",
}

const embedHeaders = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "Accept-Language": "en-GB,en;q=0.9",
    "Cache-Control": "max-age=0",
    "Dnt": "1",
    "Priority": "u=0, i",
    "Sec-Ch-Ua": 'Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": "macOS",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
    "User-Agent": genericUserAgent,
}

// Instagram retired the legacy xdt_shortcode_media persisted query in June 2026.
// PolarisPostRootQuery returns the same media in the mobile-api-shaped `items` array.
const postQuery = {
    docId: '27128499623469141',
    friendlyName: 'PolarisPostRootQuery',
};

// A logged-out session cookie makes Instagram redirect document requests in a
// loop. Following it costs ~6 s per request until undici gives up, which pushed
// cookie fallbacks past the main API's upstream timeout. Detect the redirect
// without following it and skip that cookie for a while.
const COOKIE_BENCH_MS = 15 * 60 * 1000;
const PINNED_UPSTREAM_TIMEOUT_MS = 20000;

// With INSTAGRAM_UPSTREAM_URLS set, the main server leaves logins to the
// pinned upstream: using the same session from GKE's datacenter IP as well is
// what gets it revoked. Upstream nodes keep using their own cookies.
const usesLocalLogin = () =>
    /^(1|true)$/i.test(String(process.env.IS_UPSTREAM_SERVER || "").trim()) || !pinnedInstagramOrigins();
const benchedCookies = new Map();

export const isCookieBenched = (cookie, now = Date.now()) => {
    if (!cookie) return false;
    const key = String(cookie);
    const until = benchedCookies.get(key);
    if (!until) return false;
    if (until > now) return true;
    benchedCookies.delete(key);
    return false;
};

export const benchCookie = (cookie, now = Date.now()) => {
    if (cookie) benchedCookies.set(String(cookie), now + COOKIE_BENCH_MS);
};

export const resetBenchedCookies = () => benchedCookies.clear();

const isRedirectStatus = (status) => status >= 300 && status < 400;

const cachedDtsg = {
    value: '',
    expiry: 0
}

const getNumberFromQuery = (name, data) => {
    const s = data?.match(new RegExp(name + '=(\\d+)'))?.[1];
    if (+s) return +s;
}

const getObjectFromEntries = (name, data) => {
    const obj = data?.match(new RegExp('\\["' + name + '",.*?,({.*?}),\\d+\\]'))?.[1];
    return obj && JSON.parse(obj);
}

    const toSecondsMaybeMs = (value) => {
        if (value == null) return;

        const n = typeof value === "string" ? Number(value) : value;
        if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return;

        return n > 1000 ? n / 1000 : n;
    };

export default function instagram(obj) {
    const dispatcher = obj.dispatcher;
    const trace = randomBytes(2).toString("hex");
    const mediaIdCache = new Map();
    const postPageMediaIdCache = new Map();

    const log = (...args) => {
        if (!INSTAGRAM_DEBUG) return;
        console.log(`[instagram:${trace}]`, ...args);
    };

    const logError = (...args) => {
        if (!INSTAGRAM_DEBUG) return;
        console.error(`[instagram:${trace}]`, ...args);
    };

    const logUpstream = (...args) => {
        console.log(`[instagram:${trace}] upstream`, ...args);
    };

    const logUpstreamError = (...args) => {
        console.error(`[instagram:${trace}] upstream`, ...args);
    };

    let upstreamTimedOut = false;
    const requestUpstreamCobalt = async (postUrl) => {
        const configuredTimeoutMs =
            typeof env.upstreamTimeoutMs === "number" &&
            Number.isFinite(env.upstreamTimeoutMs) &&
            env.upstreamTimeoutMs > 0
                ? env.upstreamTimeoutMs
                : 12000;
        // A pinned node has no other node to race against, so give its slower
        // session fallbacks (cookie GraphQL, mobile API, embed) time to finish.
        const timeoutMs = pinnedInstagramOrigins()
            ? Math.max(configuredTimeoutMs, PINNED_UPSTREAM_TIMEOUT_MS)
            : configuredTimeoutMs;

        try {
            const start = Date.now();
            const outcome = {};
            const upstream = await requestInstagramUpstream({
                payload: { url: String(postUrl) },
                service: "instagram",
                timeoutMs,
                acceptResponse: ({ body }) => isInstagramUpstreamMedia(body),
                outcome,
            });
            if (!upstream && outcome.timedOut) upstreamTimedOut = true;
            const payload = upstream?.body;
            logUpstream(
                "<- response",
                `http=${upstream?.status || "?"}`,
                `upstream=${upstream?.upstreamOrigin || "none"}`,
                `time=${Date.now() - start}ms`,
                `status=${payload?.status || "?"}`,
                `has_url=${payload?.url ? "yes" : "no"}`
            );

            if (!payload || typeof payload !== "object") return null;
            const picker = getInstagramUpstreamPicker(payload);
            if (picker) return { picker, duration: toSecondsMaybeMs(payload.duration) };
            if (isInstagramUpstreamPhotoTunnel(payload) && upstream.upstreamOrigin) {
                return {
                    url: pinInstagramTunnelToOrigin(payload.url, upstream.upstreamOrigin),
                    filename: payload.filename,
                    isPhoto: true,
                };
            }
            if (payload.status !== "redirect") return null;
            if (!payload.url) return null;

            return {
                url: payload.url,
                filename: payload.filename,
                duration: toSecondsMaybeMs(payload.duration),
            };
        } catch (e) {
            const cause = errorCauseForLog(e?.cause);
            logUpstreamError(
                "request failed",
                cause ? `${String(e)}; cause=${cause}` : String(e)
            );
            return null;
        }
    };

    const fetchLogged = async (label, url, options = {}) => {
        const start = Date.now();
        const method = options.method || "GET";
        log(`-> ${label}`, method, urlForLog(url));

        try {
            const res = await fetch(url, options);
            const durationMs = Date.now() - start;
            log(
                `<- ${label}`,
                `status=${res.status}`,
                `type=${res.headers.get("content-type") || ""}`,
                `time=${durationMs}ms`
            );
            return res;
        } catch (e) {
            const durationMs = Date.now() - start;
            const cause = errorCauseForLog(e?.cause);
            logError(
                `!! ${label}`,
                `time=${durationMs}ms`,
                cause ? `${String(e)}; cause=${cause}` : String(e)
            );
            throw e;
        }
    };

    // Cookie document requests do not follow redirects: a signed-in session
    // gets 200, so any redirect means the session is no longer valid.
    const fetchCookieDocument = async (label, url, options, cookie) => {
        const res = await fetchLogged(label, url, { ...options, redirect: "manual" });
        if (!isRedirectStatus(res.status)) return res;

        await res.body?.cancel().catch(() => {});
        benchCookie(cookie);
        console.warn(
            `[instagram:${trace}] cookie session redirected`,
            `status=${res.status}`,
            `location=${urlForLog(res.headers.get("location") || "")}`,
            `cookie_idx=${cookie?.meta?.idx ?? "n/a"}`,
            `benched_ms=${COOKIE_BENCH_MS}`
        );
        throw new Error(`instagram cookie session redirected (${res.status})`);
    };

    async function findDtsgId(cookie) {
        try {
            if (cachedDtsg.expiry > Date.now()) return cachedDtsg.value;

            const data = await fetchLogged('homepage', 'https://www.instagram.com/', {
                headers: {
                    ...commonHeaders,
                    cookie
                },
                dispatcher
            }).then(r => r.text());

            const token = data.match(/"dtsg":{"token":"(.*?)"/)[1];
            log("dtsg token", token ? "found" : "missing");

            cachedDtsg.value = token;
            cachedDtsg.expiry = Date.now() + 86390000;

            if (token) return token;
            return false;
        }
        catch {}
    }

    async function request(url, cookie, method = 'GET', requestData) {
        let headers = {
            ...commonHeaders,
            'x-ig-www-claim': cookie?._wwwClaim || '0',
            'x-csrftoken': cookie?.values()?.csrftoken,
            cookie
        }
        if (method === 'POST') {
            headers['content-type'] = 'application/x-www-form-urlencoded';
        }

        const data = await fetchLogged('web api', url, {
            method,
            headers,
            body: requestData && new URLSearchParams(requestData),
            dispatcher
        });

        if (data.headers.get('X-Ig-Set-Www-Claim') && cookie)
            cookie._wwwClaim = data.headers.get('X-Ig-Set-Www-Claim');

        updateCookie(cookie, data.headers);
        return data.json();
    }

    const getPostPageMediaId = async (id, cookie) => {
        const cacheKey = `${cookie ? "cookie" : "anon"}:${id}`;
        if (postPageMediaIdCache.has(cacheKey)) {
            return postPageMediaIdCache.get(cacheKey) || undefined;
        }

        const label = cookie ? "post page media_id cookie" : "post page media_id anon";
        const options = {
            headers: {
                ...embedHeaders,
                ...(cookie ? { cookie } : {}),
            },
            dispatcher,
        };
        const url = `https://www.instagram.com/p/${id}/`;
        const res = await (cookie
            ? fetchCookieDocument(label, url, options, cookie)
            : fetchLogged(label, url, options)).catch(() => null);

        const html = await res?.text().catch(() => null);
        const mediaId = html?.match(/"media_id"\s*:\s*"(\d+)"/)?.[1];

        postPageMediaIdCache.set(cacheKey, mediaId || null);
        return mediaId;
    };

    async function getMediaId(id, { cookie, token } = {}) {
        if (mediaIdCache.has(id)) return mediaIdCache.get(id);

        const oembedURL = new URL('https://i.instagram.com/api/v1/oembed/');
        oembedURL.searchParams.set('url', `https://www.instagram.com/p/${id}/`);
        const label = token ? "oembed bearer" : cookie ? "oembed cookie" : "oembed anon";

        const res = await fetchLogged(label, oembedURL, {
            headers: {
                ...mobileHeaders,
                ...( token && { authorization: `Bearer ${token}` } ),
                cookie
            },
            dispatcher
        }).catch(() => null);

        if (!res) {
            log("oembed result", "request_failed");
            return;
        }

        const oembed = await res.json().catch(() => ({}));
        log("oembed result", `status=${res.status}`, `media_id=${oembed?.media_id ? "yes" : "no"}`);

        const oembedMediaId = oembed?.media_id;
        if (oembedMediaId) {
            mediaIdCache.set(id, oembedMediaId);
            return oembedMediaId;
        }

        // Fallback: parse media_id from the post page HTML (oembed often returns 403/404).
        let mediaId = await getPostPageMediaId(id);
        if (!mediaId && cookie && !isCookieBenched(cookie)) mediaId = await getPostPageMediaId(id, cookie);

        if (mediaId) mediaIdCache.set(id, mediaId);
        return mediaId;
    }

    // The web app's own media info API. With a signed-in web cookie it returns
    // posts that refuse embedding, which the mobile API answers with "something
    // went wrong" when given a web cookie (seen 2026-12-13).
    async function requestWebMediaInfo(mediaId, cookie) {
        const mediaInfo = await request(
            `https://www.instagram.com/api/v1/media/${mediaId}/info/`,
            cookie
        ).catch(() => null);
        log(
            "web media info result",
            mediaInfo ? `status=${mediaInfo?.status || "?"}` : "request_failed",
            `has_item=${mediaInfo?.items?.[0] ? "yes" : "no"}`
        );
        return mediaInfo?.items?.[0];
    }

    async function requestMobileApi(mediaId, { cookie, token } = {}) {
        const label = token ? "mobile api bearer" : cookie ? "mobile api cookie" : "mobile api anon";
        const res = await fetchLogged(label, `https://i.instagram.com/api/v1/media/${mediaId}/info/`, {
            headers: {
                ...mobileHeaders,
                ...( token && { authorization: `Bearer ${token}` } ),
                cookie
            },
            dispatcher
        }).catch(() => null);

        if (!res) {
            log("mobile api result", "request_failed");
            return;
        }

        const mediaInfo = await res.json().catch(() => ({}));
        log(
            "mobile api result",
            `status=${res.status}`,
            `has_item=${mediaInfo?.items?.[0] ? "yes" : "no"}`
        );

        return mediaInfo?.items?.[0];
    }

    async function requestHTML(id, cookie) {
        const label = cookie ? "embed html cookie" : "embed html anon";
        const url = `https://www.instagram.com/p/${id}/embed/captioned/`;
        const options = {
            headers: {
                ...embedHeaders,
                cookie
            },
            dispatcher
        };
        const res = await (cookie
            ? fetchCookieDocument(label, url, options, cookie)
            : fetchLogged(label, url, options)).catch(() => null);

        const data = await res?.text().catch(() => null);

        if (!data) {
            log("embed parse", "no_html");
            return false;
        }

        const initMatch = data?.match(/"init",\[\],\[(.*?)\]\],/);
        if (!initMatch?.[1]) {
            log("embed parse", "init_match_failed");
            return false;
        }

        let embedData;
        try {
            embedData = JSON.parse(initMatch[1]);
        } catch (e) {
            logError("embed parse", "init_json_parse_failed", String(e));
            return false;
        }

        if (!embedData || !embedData?.contextJSON) return false;

        try {
            embedData = JSON.parse(embedData.contextJSON);
        } catch (e) {
            logError("embed parse", "context_json_parse_failed", String(e));
            return false;
        }

        log("embed parse", `has_gql_data=${embedData?.gql_data != null ? "yes" : "no"}`);

        return embedData;
    }

    async function getGQLParams(id, cookie) {
        const label = cookie ? "post page cookie" : "post page anon";
        const url = `https://www.instagram.com/p/${id}/`;
        const options = {
            headers: {
                ...embedHeaders,
                cookie
            },
            dispatcher
        };
        const req = cookie
            ? await fetchCookieDocument(label, url, options, cookie)
            : await fetchLogged(label, url, options);

        const html = await req.text();
        log("post page html", `len=${html?.length || 0}`);
        const siteData = getObjectFromEntries('SiteData', html);
        const polarisSiteData = getObjectFromEntries('PolarisSiteData', html);
        const webConfig = getObjectFromEntries('DGWWebConfig', html);
        const pushInfo = getObjectFromEntries('InstagramWebPushInfo', html);
        const lsd = getObjectFromEntries('LSD', html)?.token || randomBytes(8).toString('base64url');
        const csrf = getObjectFromEntries('InstagramSecurityConfig', html)?.csrf_token;
        log(
            "post page tokens",
            `lsd=${lsd ? "yes" : "no"}`,
            `csrf=${csrf ? "yes" : "no"}`,
            `appId=${webConfig?.appId ? "yes" : "no"}`
        );

        const anon_cookie = [
            csrf && "csrftoken=" + csrf,
            polarisSiteData?.device_id && "ig_did=" + polarisSiteData?.device_id,
            "wd=1280x720",
            "dpr=2",
            polarisSiteData?.machine_id && "mid=" + polarisSiteData.machine_id,
            "ig_nrcb=1"
        ].filter(a => a).join('; ');

        return {
            headers: {
                'x-ig-app-id': webConfig?.appId || '936619743392459',
                'X-FB-LSD': lsd,
                'X-CSRFToken': csrf,
                'X-Bloks-Version-Id': getObjectFromEntries('WebBloksVersioningID', html)?.versioningID,
                'x-asbd-id': 129477,
                cookie: anon_cookie
            },
            body: {
                __d: 'www',
                __a: '1',
                __s: '::' + Math.random().toString(36).substring(2).replace(/\d/g, '').slice(0, 6),
                __hs: siteData?.haste_session || '20126.HYP:instagram_web_pkg.2.1...0',
                __req: 'b',
                __ccg: 'EXCELLENT',
                __rev: pushInfo?.rollout_hash || '1019933358',
                __hsi: siteData?.hsi || '7436540909012459023',
                __dyn: randomBytes(154).toString('base64url'),
                __csr: randomBytes(154).toString('base64url'),
                __user: '0',
                __comet_req: getNumberFromQuery('__comet_req', html) || '7',
                av: '0',
                dpr: '2',
                lsd,
                jazoest: getNumberFromQuery('jazoest', html) || Math.floor(Math.random() * 10000),
                __spin_r: siteData?.__spin_r || '1019933358',
                __spin_b: siteData?.__spin_b || 'trunk',
                __spin_t: siteData?.__spin_t || Math.floor(new Date().getTime() / 1000),
            }
        };
    }

    async function requestGQL(id, cookie) {
        const label = cookie ? "graphql cookie" : "graphql anon";
        const variables = {
            shortcode: id,
            __relay_internal__pv__PolarisAIGMMediaWebLabelEnabledrelayprovider: false,
        };
        const rootMedia = (gql_data) =>
            gql_data?.xdt_api__v1__media__shortcode__web_info?.items?.[0];
        const hasMedia = (gql_data) => (
            rootMedia(gql_data) != null
            ||
            gql_data?.xdt_shortcode_media != null
            || gql_data?.shortcode_media != null
        );
        const normalizeMedia = (gql_data) => rootMedia(gql_data) || { gql_data };

        // Prefer a lightweight GET request; this avoids CSRF/LSD plumbing and is often
        // less likely to be blocked than the full POST form.
        try {
            const getURL = new URL('https://www.instagram.com/graphql/query');
            getURL.searchParams.set('doc_id', postQuery.docId);
            getURL.searchParams.set('variables', JSON.stringify(variables));

            const getReq = await fetchLogged(label, getURL, {
                dispatcher,
                headers: {
                    ...commonHeaders,
                    ...(cookie ? { cookie: String(cookie) } : {}),
                    accept: "application/json,text/plain,*/*",
                }
            });

            const gql_data = await getReq.json()
                .then(r => r.data)
                .catch(() => null);

            log(
                "graphql data",
                `method=GET`,
                `has_data=${gql_data ? "yes" : "no"}`,
                `has_root=${rootMedia(gql_data) ? "yes" : "no"}`,
                `has_xdt=${gql_data?.xdt_shortcode_media ? "yes" : "no"}`,
                `has_shortcode=${gql_data?.shortcode_media ? "yes" : "no"}`
            );

            if (hasMedia(gql_data)) return normalizeMedia(gql_data);
            if (!cookie) return { gql_data };
        } catch {}

        // Fallback to the original POST request.
        const { headers, body } = await getGQLParams(id, cookie);
        const combinedCookie = [
            headers.cookie,
            cookie ? stripCookieKey(String(cookie), "csrftoken") : "",
        ].filter(Boolean).join("; ");

        const postReq = await fetchLogged(label, 'https://www.instagram.com/graphql/query', {
            method: 'POST',
            dispatcher,
            headers: {
                ...embedHeaders,
                ...headers,
                ...(combinedCookie ? { cookie: combinedCookie } : {}),
                'content-type': 'application/x-www-form-urlencoded',
                'X-FB-Friendly-Name': postQuery.friendlyName,
            },
            body: new URLSearchParams({
                ...body,
                fb_api_caller_class: 'RelayModern',
                fb_api_req_friendly_name: postQuery.friendlyName,
                variables: JSON.stringify(variables),
                server_timestamps: true,
                doc_id: postQuery.docId
            }).toString()
        });

        const gql_data = await postReq.json()
            .then(r => r.data)
            .catch(() => null);

        log(
            "graphql data",
            `method=POST`,
            `has_data=${gql_data ? "yes" : "no"}`,
            `has_root=${rootMedia(gql_data) ? "yes" : "no"}`,
            `has_xdt=${gql_data?.xdt_shortcode_media ? "yes" : "no"}`,
            `has_shortcode=${gql_data?.shortcode_media ? "yes" : "no"}`
        );

        return normalizeMedia(gql_data);
    }

    async function getErrorContext(id) {
        try {
            const { headers, body } = await getGQLParams(id);

            const req = await fetchLogged('bulk-route-definitions', 'https://www.instagram.com/ajax/bulk-route-definitions/', {
                method: 'POST',
                dispatcher,
                headers: {
                    ...embedHeaders,
                    ...headers,
                    'content-type': 'application/x-www-form-urlencoded',
                    'X-Ig-D': 'www',
                },
                body: new URLSearchParams({
                    'route_urls[0]': `/p/${id}/`,
                    routing_namespace: 'igx_www',
                    ...body
                }).toString()
            });

            const response = await req.text();
            log("bulk-route-definitions body", `len=${response?.length || 0}`);
            if (response.includes('"tracePolicy":"polaris.privatePostPage"'))
                return { error: 'content.post.private' };

            const [, mediaId, mediaOwnerId] = response.match(
                /"media_id":\s*?"(\d+)","media_owner_id":\s*?"(\d+)"/
            ) || [];

            log(
                "bulk-route-definitions match",
                `media_id=${mediaId ? "yes" : "no"}`,
                `owner_id=${mediaOwnerId ? "yes" : "no"}`,
            );

            if (mediaId && mediaOwnerId) {
                const rulingURL = new URL('https://www.instagram.com/api/v1/web/get_ruling_for_media_content_logged_out');
                rulingURL.searchParams.set('media_id', mediaId);
                rulingURL.searchParams.set('owner_id', mediaOwnerId);

                const rulingResponse = await fetch(rulingURL, {
                    headers: {
                        ...headers,
                        ...commonHeaders
                    },
                    dispatcher,
                }).then(a => a.json()).catch(() => ({}));

                log(
                    "ruling response",
                    `has_title=${rulingResponse?.title ? "yes" : "no"}`,
                    truncate(rulingResponse?.title || "", 80)
                );

                if (rulingResponse?.title?.includes('Restricted'))
                    return { error: "content.post.age" };
            }
        } catch {
            logError("error context", "failed");
            return { error: "fetch.fail" };
        }

        log("error context", "empty");
        return { error: "fetch.empty" };
    }

    function extractOldPost(data, id, alwaysProxy) {
        const shortcodeMedia = data?.gql_data?.shortcode_media || data?.gql_data?.xdt_shortcode_media;
        const sidecar = shortcodeMedia?.edge_sidecar_to_children;

        if (sidecar) {
            const picker = sidecar.edges.filter(e => e.node?.display_url)
                .map((e, i) => {
                    const type = e.node?.is_video && e.node?.video_url ? "video" : "photo";

                    let url;
                    if (type === "video") {
                        url = e.node?.video_url;
                    } else if (type === "photo") {
                        url = e.node?.display_url;
                    }

                    let itemExt = type === "video" ? "mp4" : "jpg";

                    let proxyFile;
                    if (alwaysProxy) proxyFile = createStream({
                        service: "instagram",
                        type: "proxy",
                        url,
                        filename: `instagram_${id}_${i + 1}.${itemExt}`
                    });

                    return {
                        type,
                        url: proxyFile || url,
                        /* thumbnails have `Cross-Origin-Resource-Policy`
                        ** set to `same-origin`, so we need to proxy them */
                        thumb: createStream({
                            service: "instagram",
                            type: "proxy",
                            url: e.node?.display_url,
                            filename: `instagram_${id}_${i + 1}.jpg`
                        })
                    }
                });

            if (picker.length) {
                const duration = sidecar.edges.reduce((acc, edge) => {
                    const seconds = toSecondsMaybeMs(edge?.node?.video_duration);
                    if (!seconds) return acc;
                    return acc + seconds;
                }, 0);

                return { picker, duration: duration > 0 ? duration : undefined };
            }
        }

        if (shortcodeMedia?.video_url) {
            return {
                urls: shortcodeMedia.video_url,
                filename: `instagram_${id}.mp4`,
                audioFilename: `instagram_${id}_audio`,
                duration: toSecondsMaybeMs(shortcodeMedia?.video_duration),
            }
        }

        if (shortcodeMedia?.display_url) {
            return {
                urls: shortcodeMedia.display_url,
                isPhoto: true,
                filename: `instagram_${id}.jpg`,
            }
        }
    }

    function extractNewPost(data, id, alwaysProxy) {
        const carousel = data.carousel_media;
        if (carousel) {
            const picker = carousel.filter(e => e?.image_versions2)
                .map((e, i) => {
                    const type = e.video_versions ? "video" : "photo";
                    const imageUrl = e.image_versions2.candidates[0].url;

                    let url = imageUrl;
                    let itemExt = type === "video" ? "mp4" : "jpg";

                    if (type === "video") {
                        const video = e.video_versions.reduce((a, b) => a.width * a.height < b.width * b.height ? b : a);
                        url = video.url;
                    }

                    let proxyFile;
                    if (alwaysProxy) proxyFile = createStream({
                        service: "instagram",
                        type: "proxy",
                        url,
                        filename: `instagram_${id}_${i + 1}.${itemExt}`
                    });

                    return {
                        type,
                        url: proxyFile || url,
                        /* thumbnails have `Cross-Origin-Resource-Policy`
                        ** set to `same-origin`, so we need to always proxy them */
                        thumb: createStream({
                            service: "instagram",
                            type: "proxy",
                            url: imageUrl,
                            filename: `instagram_${id}_${i + 1}.jpg`
                        })
                    }
                });

            if (picker.length) {
                const duration = carousel.reduce((acc, entry) => {
                    const seconds = toSecondsMaybeMs(entry?.video_duration);
                    if (!seconds) return acc;
                    return acc + seconds;
                }, 0);

                return { picker, duration: duration > 0 ? duration : undefined };
            }
        } else if (data.video_versions) {
            const video = data.video_versions.reduce((a, b) => a.width * a.height < b.width * b.height ? b : a)
            return {
                urls: video.url,
                filename: `instagram_${id}.mp4`,
                audioFilename: `instagram_${id}_audio`,
                duration: toSecondsMaybeMs(data?.video_duration),
            }
        } else if (data.image_versions2?.candidates) {
            return {
                urls: data.image_versions2.candidates[0].url,
                isPhoto: true,
                filename: `instagram_${id}.jpg`,
            }
        }
    }

    async function getPost(id, alwaysProxy) {
        const hasData = (data) => {
            if (!data) return false;

            if ('gql_data' in data) {
                if (data.gql_data == null) return false;
                return (
                    data.gql_data.xdt_shortcode_media != null
                    || data.gql_data.shortcode_media != null
                );
            }

            return Boolean(
                data.carousel_media
                || data.video_versions
                || data.image_versions2?.candidates
            );
        };
        const isUnavailableFromGql = (gqlData) => {
            if (!gqlData || typeof gqlData !== "object") return false;

            const hasKnownKeys =
                "xdt_shortcode_media" in gqlData || "shortcode_media" in gqlData;
            if (!hasKnownKeys) return false;

            return gqlData.xdt_shortcode_media == null && gqlData.shortcode_media == null;
        };
        let data, result;
        let gqlUnavailable = false;
        let upstreamAttempted = false;
        const tryUpstream = async () => {
            upstreamAttempted = true;
            const upstream = await requestUpstreamCobalt(`https://www.instagram.com/p/${id}/`);
            if (upstream?.picker) return upstream;
            if (!upstream?.url) return;
            if (upstream.isPhoto) return { urls: upstream.url, filename: upstream.filename, isPhoto: true };
            return {
                urls: upstream.url,
                filename: upstream.filename || `instagram_${id}.mp4`,
                audioFilename: `instagram_${id}_audio`,
                duration: upstream.duration,
            };
        };
        log(
            "getPost start",
            id,
            `alwaysProxy=${!!alwaysProxy}`,
            `dispatcher=${dispatcher ? "yes" : "no"}`
        );
        try {
            const storedCookie = usesLocalLogin() ? getCookie('instagram') : undefined;
            // Re-checked before each fallback: a redirect mid-request benches it.
            const sessionCookie = () => (isCookieBenched(storedCookie) ? null : storedCookie);
            const cookie = sessionCookie();

            const bearer = usesLocalLogin() ? getCookie('instagram_bearer') : undefined;
            const token = bearer?.values()?.token;

            log(
                "auth",
                `cookie=${cookie ? "yes" : storedCookie ? "benched" : "no"}`,
                `cookie_idx=${cookie?.meta?.idx ?? "n/a"}`,
                `bearer=${token ? "yes" : "no"}`,
                `bearer_idx=${bearer?.meta?.idx ?? "n/a"}`,
            );

            // web app graphql api first (no cookie, cookie)
            if (!hasData(data)) {
                const gqlAnon = await requestGQL(id).catch(() => null);
                if (isUnavailableFromGql(gqlAnon?.gql_data)) gqlUnavailable = true;
                data = gqlAnon ?? data;
            }
            // Keep the public fast path, but delegate session-dependent posts
            // before the main API's slower cookie/mobile/embed fallbacks.
            if (!hasData(data) && !IS_UPSTREAM_SERVER && hasUpstreams()) {
                const upstream = await tryUpstream();
                if (upstream) return upstream;
            }
            if (!hasData(data) && sessionCookie()) {
                const gqlCookie = await requestGQL(id, sessionCookie()).catch(() => null);
                if (isUnavailableFromGql(gqlCookie?.gql_data)) gqlUnavailable = true;
                data = gqlCookie ?? data;
            }

            // mobile api (requires media_id)
            if (!hasData(data)) {
                // get media_id for mobile api, three methods
                let media_id = await getMediaId(id);
                if (!media_id && token) media_id = await getMediaId(id, { token });
                if (!media_id && sessionCookie()) media_id = await getMediaId(id, { cookie: sessionCookie() });
                log("media_id", media_id ? "found" : "missing");

                // mobile api (bearer)
                if (media_id && token) data = await requestMobileApi(media_id, { token });

                // mobile api (no cookie), then the web media info api and the
                // mobile api with the session cookie
                if (media_id && !hasData(data)) data = await requestMobileApi(media_id);
                if (media_id && sessionCookie() && !hasData(data)) data = await requestWebMediaInfo(media_id, sessionCookie());
                if (media_id && sessionCookie() && !hasData(data)) data = await requestMobileApi(media_id, { cookie: sessionCookie() });
            }

            // html embed last (no cookie, cookie)
            if (!hasData(data)) data = await requestHTML(id);
            if (!hasData(data) && sessionCookie()) data = await requestHTML(id, sessionCookie());
        } catch {}

        if (!hasData(data)) {
            if (!upstreamAttempted && hasUpstreams()) {
                const upstreamUrl = `https://www.instagram.com/p/${id}/`;
                log("getPost", "no data, trying upstream", urlForLog(upstreamUrl));

                const upstream = await tryUpstream();
                if (upstream) {
                    log("getPost", "upstream ok");
                    return upstream;
                }

                log("getPost", "upstream failed");
            }

            log("getPost", "no data, entering error context");
            const ctx = await getErrorContext(id);
            if (gqlUnavailable && ctx?.error === "fetch.empty") {
                return { error: "content.post.unavailable" };
            }
            // Every upstream timed out: the post may well exist, so ask the
            // user to retry rather than claim there is nothing to download.
            if (upstreamTimedOut && ctx?.error === "fetch.empty") {
                return { error: "upstream.timeout" };
            }
            return ctx;
        }

        if (data?.gql_data) {
            result = extractOldPost(data, id, alwaysProxy)
        } else {
            result = extractNewPost(data, id, alwaysProxy)
        }

        if (result) {
            log("getPost done", result?.picker ? "picker" : (result?.isPhoto ? "photo" : "video"));
            return result;
        }

        log("getPost done", "no result");
        return { error: "fetch.empty" }
    }

    async function usernameToId(username, cookie) {
        const url = new URL('https://www.instagram.com/api/v1/users/web_profile_info/');
            url.searchParams.set('username', username);

        try {
            const data = await request(url, cookie);
            return data?.data?.user?.id;
        } catch {}
    }

    async function getStory(username, id) {
        // Stories need a login; with a pinned upstream that login lives there.
        if (!usesLocalLogin()) {
            const upstream = await requestUpstreamCobalt(
                `https://www.instagram.com/stories/${encodeURIComponent(username)}/${encodeURIComponent(id)}/`
            );
            if (upstream?.picker) return upstream;
            if (!upstream?.url) return { error: upstreamTimedOut ? "upstream.timeout" : "fetch.empty" };
            if (upstream.isPhoto) return { urls: upstream.url, filename: upstream.filename, isPhoto: true };
            return {
                urls: upstream.url,
                filename: upstream.filename || `instagram_${id}.mp4`,
                audioFilename: `instagram_${id}_audio`,
                duration: upstream.duration,
            };
        }

        const cookie = getCookie('instagram');
        if (!cookie) return { error: "link.unsupported" };

        const userId = await usernameToId(username, cookie);
        if (!userId) return { error: "fetch.empty" };

        const dtsgId = await findDtsgId(cookie);

        const url = new URL('https://www.instagram.com/api/graphql/');
        const requestData = {
            fb_dtsg: dtsgId,
            jazoest: '26438',
            variables: JSON.stringify({
                reel_ids_arr : [ userId ],
            }),
            server_timestamps: true,
            doc_id: '25317500907894419'
        };

        let media;
        try {
            const data = (await request(url, cookie, 'POST', requestData));
            media = data?.data?.xdt_api__v1__feed__reels_media?.reels_media?.find(m => m.id === userId);
        } catch {}

        const item = media.items.find(m => m.pk === id);
        if (!item) return { error: "fetch.empty" };

        if (item.video_versions) {
            const video = item.video_versions.reduce((a, b) => a.width * a.height < b.width * b.height ? b : a)
            return {
                urls: video.url,
                filename: `instagram_${id}.mp4`,
                audioFilename: `instagram_${id}_audio`,
                duration: toSecondsMaybeMs(item?.video_duration),
            }
        }

        if (item.image_versions2?.candidates) {
            return {
                urls: item.image_versions2.candidates[0].url,
                isPhoto: true,
                filename: `instagram_${id}.jpg`,
            }
        }

        return { error: "link.unsupported" };
    }

    const { postId, shareId, storyId, username, alwaysProxy } = obj;

    if (shareId) {
        return resolveRedirectingURL(
            `https://www.instagram.com/share/${shareId}/`,
            dispatcher,
            // for some reason instagram decides to return HTML
            // instead of a redirect when requesting with a normal
            // browser user-agent
            {'User-Agent': 'curl/7.88.1'}
        ).then(match => instagram({
            ...obj, ...match,
            shareId: undefined
        }));
    }

    if (postId) return getPost(postId, alwaysProxy);
    if (username && storyId) return getStory(username, storyId);

    return { error: "fetch.empty" }
}
