import psl from "@imput/psl";
import { strict as assert } from "node:assert";

import { env } from "../config.js";
import { services } from "./service-config.js";
import { getRedirectingURL } from "../misc/utils.js";
import { friendlyServiceName } from "./service-alias.js";
import { normalizePlatformDomain } from "./platform-domain.js";
import { normalizeTikTokShortLinkAlias } from "./tiktok-short-link.js";

const serviceByPlatformDomain = new Map([
    ["12371.cn", "cctv"],
    ["b23.tv", "bilibili"],
    ["bilivideo.com", "bilibili_cdn"],
    ["baidu.com", "haokan"],
    ["dai.ly", "dailymotion"],
    ["deeplearning.ai", "deeplearningai"],
    ["iesdouyin.com", "douyin"],
    ["nicovideo.jp", "niconico"],
    ["pin.it", "pinterest"],
    ["rednote.com", "xiaohongshu"],
    ["redd.it", "reddit"],
    ["t.cn", "weibo"],
    ["toutiaoimg.cn", "toutiao"],
    ["weixin.qq.com", "wechat_channels"],
    ["youtu.be", "youtube"],
]);

for (const [serviceName, service] of Object.entries(services)) {
    for (const altDomain of service.altDomains ?? []) {
        const normalized = normalizePlatformDomain(`https://${altDomain}/`);
        if (normalized) serviceByPlatformDomain.set(normalized.domain, serviceName);
    }
}

const normalizeBilibiliCreatorListVideoURL = (url) => {
    if (!(url instanceof URL)) return null;
    if (!["www.bilibili.com", "bilibili.com"].includes(url.hostname)) return null;
    if (!/^\/list\/\d+\/?$/i.test(url.pathname)) return null;

    const bvid = String(url.searchParams.get("bvid") || "").trim();
    const oid = String(url.searchParams.get("oid") || "").trim();
    const selectedId = /^BV[0-9A-Za-z]+$/i.test(bvid)
        ? bvid
        : /^\d+$/.test(oid)
            ? oid
            : null;
    if (!selectedId) return null;

    const canonical = new URL(`https://www.bilibili.com/video/${selectedId}`);
    const partId = String(url.searchParams.get("p") || "").trim();
    if (/^\d+$/.test(partId)) canonical.searchParams.set("p", partId);
    return canonical;
};

function aliasURL(url) {
    assert(url instanceof URL);
    url = normalizeTikTokShortLinkAlias(url);

    const host = psl.parse(url.hostname);
    // Treat trailing slashes as optional for short-link style URLs (e.g. https://v.douyin.com/<id>/).
    const parts = url.pathname.replace(/\/+$/, '').split('/');

    switch (host.sld) {
        case "iq": {
            if (!["iq.com", "www.iq.com"].includes(url.hostname)) break;

            const playMatch = /^\/play\/([^/]+)\/?$/i.exec(url.pathname);
            const pageId = playMatch?.[1]
                ?.match(/(?:^|-)([0-9a-z]{6,32})$/i)?.[1];
            if (pageId) {
                url = new URL(`https://iqiyi.com/_intl/${pageId}`);
            }
            break;
        }
        case "qy":
            if (url.hostname === "qy.net" && parts.length === 2 && /^[A-Za-z0-9_-]{1,64}$/.test(parts[1])) {
                url = new URL(`https://iqiyi.com/_shortLink/${parts[1]}`);
            }
            break;
        case "youtube":
            if (url.pathname.startsWith('/live/') || url.pathname.startsWith('/shorts/')) {
                url.pathname = '/watch';
                // parts := ['', 'live' || 'shorts', id, ...rest]
                url.search = `?v=${encodeURIComponent(parts[2])}`;
            }
            break;

        case "youtu":
            if (url.hostname === 'youtu.be' && parts.length >= 2) {
                /* youtu.be urls can be weird, e.g. https://youtu.be/<id>//asdasd// still works
                ** but we only care about the 1st segment of the path */
                url = new URL(`https://youtube.com/watch?v=${
                    encodeURIComponent(parts[1])
                }`)
            }
            break;

        case "pin":
            if (url.hostname === 'pin.it' && parts.length === 2) {
                url = new URL(`https://pinterest.com/url_shortener/${
                    encodeURIComponent(parts[1])
                }`)
            }
            break;

        case "vxtwitter":
        case "fixvx":
        case "x":
            if (services.twitter.altDomains.includes(url.hostname)) {
                url.hostname = 'twitter.com';
            }
            break;

        case "twitch":
            if (url.hostname === 'clips.twitch.tv' && parts.length >= 2) {
                url = new URL(`https://twitch.tv/_/clip/${parts[1]}`);
            }
            break;

        case "bilibili":
            if (host.tld === 'tv') {
                url = new URL(`https://bilibili.com/_tv${url.pathname}`);
            } else {
                url = normalizeBilibiliCreatorListVideoURL(url) || url;
            }
            break;
        case "b23":
            if (url.hostname === 'b23.tv' && parts.length === 2) {
                url = new URL(`https://bilibili.com/_shortLink/${parts[1]}`);
            }
            break;

        case "dai":
            if (url.hostname === 'dai.ly' && parts.length === 2) {
                url = new URL(`https://dailymotion.com/video/${parts[1]}`);
            }
            break;

        case "douyin":
            if (url.hostname === 'v.douyin.com' && parts.length === 2) {
                url = new URL(`https://douyin.com/_shortLink/${parts[1]}`);
            } else if (url.hostname === "m.douyin.com") {
                url.hostname = "www.douyin.com";
            }
            break;

        case "iesdouyin":
            url.hostname = "www.douyin.com";
            break;

        case "kuaishou":
            // Shared short links can have an @author label pasted onto the ID.
            // Restrict cleanup to short-link routes, never photo/profile IDs.
            if ((url.hostname === 'v.kuaishou.com' && parts.length === 2)
                || (['kuaishou.com', 'www.kuaishou.com'].includes(url.hostname)
                    && parts.length === 3 && parts[1] === '_shortLink')) {
                const index = parts.length - 1;
                const labeled = /^([A-Za-z0-9_-]{1,16})(?:@|%40).+$/i.exec(parts[index]);
                if (labeled) {
                    parts[index] = labeled[1];
                    url.pathname = parts.join('/');
                }
            }
            if (url.hostname === 'v.kuaishou.com' && parts.length === 2) {
                url = new URL(`https://kuaishou.com/_shortLink/${parts[1]}`);
            }
            break;

        case "naver":
            if (host.tld === "me" && parts.length === 2) {
                url = new URL(`https://naver.com/_shortLink/${
                    encodeURIComponent(parts[1])
                }`);
            } else if (["m.blog.naver.com", "blog.naver.com"].includes(url.hostname)
                && /^\/[A-Za-z0-9_-]{1,64}\/clip\/\d{1,18}\/?$/.test(url.pathname)) {
                url = new URL(`https://naver.com/_blogClip/${parts[1]}/${parts[3]}`);
            } else if (/^\/shorts\/oembed\/?$/.test(url.pathname)) {
                // Embedded/share players identify the same video as /shorts.
                url.pathname = "/shorts";
            }
            break;

        case "t":
            if (url.hostname === "t.cn" && parts.length === 2) {
                url = new URL(`https://weibo.com/_shortLink/${
                    encodeURIComponent(parts[1])
                }`);
            }
            break;

        case "facebook":
        case "fb":
            if (url.searchParams.get('v')) {
                url = new URL(`https://web.facebook.com/user/videos/${url.searchParams.get('v')}`);
            }
            if (url.hostname === 'fb.watch') {
                url = new URL(`https://web.facebook.com/_shortLink/${parts[1]}`);
            }
            break;

        case "ddinstagram":
            if (services.instagram.altDomains.includes(host.domain) && [null, 'd', 'g'].includes(host.subdomain)) {
                url.hostname = 'instagram.com';
            }
            break;

        case "vk":
        case "vkvideo":
            if (services.vk.altDomains.includes(url.hostname)) {
                url.hostname = 'vk.com';
            }
            if (url.searchParams.get('z')) {
                url = new URL(`https://vk.com/${url.searchParams.get('z')}`);
            }
            break;

        case "xhslink":
            if (url.hostname === 'xhslink.com' && parts.length === 3) {
                url = new URL(`https://www.xiaohongshu.com/${parts[1]}/${parts[2]}`);
            }
            break;

        case "xiaohongshu":
            if (["xiaohongshu.com", "www.xiaohongshu.com"].includes(url.hostname)) {
                const profileNote = /^\/user\/profile\/[0-9a-f]{24}\/([0-9a-f]{24})\/?$/i.exec(url.pathname);
                if (profileNote) url.pathname = `/explore/${profileNote[1]}`;
            }
            if (url.pathname === "/explore" && url.searchParams.get("target_note_id")) {
                url.pathname = `/explore/${encodeURIComponent(url.searchParams.get("target_note_id"))}`;
            }
            break;

        case "loom":
            const idPart = parts[parts.length - 1];
            if (idPart.length > 32) {
                url.pathname = `/share/${idPart.slice(-32)}`;
            }
            break;

        case "redd":
            /* reddit short video links can be treated by changing https://v.redd.it/<id>
            to https://reddit.com/video/<id>.*/
            if (url.hostname === "v.redd.it" && parts.length === 2) {
                url = new URL(`https://www.reddit.com/video/${parts[1]}`);
            }
            break;
    }

    return url;
}

function serviceNameForURL(url, host = psl.parse(url.hostname)) {
    if (url.hostname === "v.qq.com") {
        return "tencent_video";
    }

    if (
        url.hostname === "weixin.qq.com" ||
        url.hostname === "mp.weixin.qq.com" ||
        url.hostname === "channels.weixin.qq.com"
    ) {
        return "wechat_channels";
    }

    if (url.hostname === "podcast.freesavevideo.online") {
        return "podcast";
    }

    if (url.hostname === "learn.deeplearning.ai") {
        return "deeplearningai";
    }

    if (host.domain === "nicovideo.jp") {
        return "niconico";
    }

    if (host.domain === "rednote.com") {
        return "xiaohongshu";
    }

    if (host.domain === "12371.cn") {
        return "cctv";
    }

    if (host.domain === "toutiaoimg.cn") {
        return "toutiao";
    }

    if (
        host.sld === "baidu" &&
        host.tld === "com" &&
        ["haokan", "sv"].includes(host.subdomain)
    ) {
        return "haokan";
    }

    return host.sld;
}

function cleanURL(url) {
    assert(url instanceof URL);
    const host = serviceNameForURL(url);

    let stripQuery = true;

    const limitQuery = (param) => {
        url.search = `?${param}=` + encodeURIComponent(url.searchParams.get(param));
        stripQuery = false;
    }

    switch (host) {
        case "pornhub":
            // The path is shared by every video. Keep only the public video ID.
            if (url.pathname === "/view_video.php" &&
                /^[a-zA-Z0-9_-]{1,128}$/.test(url.searchParams.get("viewkey") || "")) {
                limitQuery("viewkey");
            }
            break;
        case "iqiyi":
            if (["/mp/sharePlay.html", "/playShare.html"].includes(url.pathname) && url.searchParams.has("tvid")) {
                limitQuery("tvid");
            }
            break;
        case "pinterest":
            url.hostname = 'pinterest.com';
            break;
        case "podcast":
            stripQuery = false;
            break;
        case "vk":
            if (url.pathname.includes('/clip') && url.searchParams.get('z')) {
                limitQuery('z');
            }
            break;
        case "youtube":
            if (url.searchParams.get('v')) {
                limitQuery('v');
            }
            break;
        case "bilibili":
        case "rutube":
            if (url.searchParams.get('p')) {
                limitQuery('p');
            }
            break;
        case "twitter":
            if (url.searchParams.get('post_id')) {
                limitQuery('post_id');
            }
            break;
        case "haokan":
            if (url.searchParams.get("vid")) {
                limitQuery("vid");
            } else if (url.searchParams.get("context")) {
                limitQuery("context");
            }
            break;
        case "xiaohongshu":
            if (url.searchParams.get('xsec_token')) {
                limitQuery('xsec_token');
            }
            break;
        case "naver":
            if (url.searchParams.get("mediaId") || url.searchParams.get("seedMediaId")) {
                const mediaId = url.searchParams.get("mediaId") || url.searchParams.get("seedMediaId");
                const serviceType = url.searchParams.get("serviceType");
                const mediaType = url.searchParams.get("mediaType") || url.searchParams.get("seedMediaType");
                const cleaned = new URLSearchParams();

                cleaned.set("mediaId", mediaId);
                if (serviceType) cleaned.set("serviceType", serviceType);
                if (mediaType) cleaned.set("mediaType", mediaType);

                url.search = `?${cleaned.toString()}`;
                stripQuery = false;
            }
            break;
        case "weibo":
            if (url.searchParams.get("fid")) {
                limitQuery("fid");
            }
            break;
        case "bilivideo":
            // Bilibili CDN URLs are signed. Removing their query string makes
            // an otherwise valid temporary media URL unusable.
            stripQuery = false;
            break;
        case "magnific":
            // Magnific CDN links can contain resizing, expiry, and signature
            // parameters that are required by the browser.
            stripQuery = false;
            break;
        case "wechat_channels":
            if (url.hostname === "mp.weixin.qq.com") url.protocol = "https:";
            if (url.hostname === "mp.weixin.qq.com" && /^\/mp\/video\/?$/.test(url.pathname)) {
                const cleaned = new URLSearchParams();
                for (const key of ["vid", "__biz", "mid", "idx", "sn", "vidsn"]) {
                    const value = url.searchParams.get(key);
                    if (value) cleaned.set(key, value);
                }
                url.search = cleaned.toString();
                stripQuery = false;
            } else if (url.searchParams.get("id")) {
                limitQuery("id");
            } else if (
                /^\/s\//.test(url.pathname) &&
                /^\d+$/.test(url.searchParams.get("fsv_item") || "")
            ) {
                limitQuery("fsv_item");
            }
            break;
    }

    if (stripQuery) {
        url.search = '';
    }

    url.username = url.password = url.port = url.hash = '';

    if (url.pathname.endsWith('/'))
        url.pathname = url.pathname.slice(0, -1);

    return url;
}

function getHostIfValid(url) {
    const host = psl.parse(url.hostname);
    if (host.error) return;

    const derivedServiceName = serviceNameForURL(url, host);
    const serviceName = services[derivedServiceName]
        ? derivedServiceName
        : serviceByPlatformDomain.get(host.domain);
    const service = services[serviceName];
    if (!service) return;

    if (service.altDomains?.includes(host.domain) || service.altDomains?.includes(url.hostname)) {
        return serviceName;
    }

    if (serviceName === "haokan") {
        return serviceName;
    }

    const serviceTld = service.tld ?? 'com';
    const validTld = Array.isArray(serviceTld) ? serviceTld.includes(host.tld) : serviceTld === host.tld;
    if (!validTld) return;

    const anySubdomainAllowed = service.subdomains === '*';
    const validSubdomain = [null, 'www', ...(service.subdomains ?? [])].includes(host.subdomain);
    if (!validSubdomain && !anySubdomainAllowed) return;

    return serviceName;
}

export function identifyService(value, enabledServices = env.enabledServices) {
    const platform = normalizePlatformDomain(value, { allowBareDomain: false });
    if (!platform) return null;

    let url;
    try {
        url = value instanceof URL ? new URL(value.toString()) : normalizeURL(value);
    } catch {
        return null;
    }

    let service = getHostIfValid(url);
    if (!service) {
        try {
            service = getHostIfValid(new URL(platform.homepageUrl));
        } catch {
            service = undefined;
        }
    }
    service ??= serviceByPlatformDomain.get(platform.domain);
    if (!service || !services[service]) return null;

    return {
        service,
        domain: platform.domain,
        enabled: enabledServices?.has?.(service) ?? true,
    };
}

export function normalizeURL(url) {
    return cleanURL(
        aliasURL(
            new URL(url.replace(/^https\/\//, 'https://'))
        )
    );
}

export function extract(url, enabledServices = env.enabledServices) {
    if (!(url instanceof URL)) {
        url = new URL(url);
    }

    url = normalizeBilibiliCreatorListVideoURL(url) || url;

    const platform = normalizePlatformDomain(url, { allowBareDomain: false });
    if (!platform) return { error: "link.invalid" };

    const identified = identifyService(url, enabledServices);
    const host = getHostIfValid(url);

    if (!host) {
        if (
            (url.hostname === "www.bilibili.com" || url.hostname === "bilibili.com") &&
            /^\/list\/\d+\/?$/.test(url.pathname)
        ) {
            return {
                error: "bilibili.list.missing_video",
                context: {
                    service: friendlyServiceName("bilibili"),
                }
            };
        }

        if (
            url.hostname === "space.bilibili.com" &&
            /^\/\d+\/lists\/?$/.test(url.pathname)
        ) {
            return {
                error: "bilibili.space.unsupported",
                context: {
                    service: friendlyServiceName("bilibili"),
                }
            };
        }

        if (identified) {
            return {
                error: "link.unsupported",
                context: {
                    service: friendlyServiceName(identified.service),
                },
            };
        }

        return {
            error: "platform.unsupported",
            domain: platform.domain,
        };
    }

    if (!enabledServices.has(host)) {
        // show a different message when youtube is disabled on official instances
        // as it only happens when shit hits the fan
        if (new URL(env.apiURL).hostname.endsWith(".imput.net") && host === "youtube") {
            return { error: "youtube.temporary_disabled" };
        }
        return { error: "service.disabled" };
    }

    let patternMatch;
    for (const pattern of services[host].patterns) {
        patternMatch = pattern.match(
            url.pathname.substring(1) + url.search
        );

        if (patternMatch) {
            break;
        }
    }

    if (!patternMatch) {
        if (host === "youtube") {
            return {
                error: "youtube.link.unsupported",
                context: {
                    service: friendlyServiceName(host),
                }
            };
        }

        if (host === "douyin" && url.pathname.startsWith("/user/")) {
            return {
                error: "douyin.user.unsupported",
                context: {
                    service: friendlyServiceName(host),
                }
            };
        }

        if (
            host === "bilibili" &&
            (url.hostname === "www.bilibili.com" || url.hostname === "bilibili.com") &&
            /^\/list\/\d+\/?$/.test(url.pathname)
        ) {
            return {
                error: "bilibili.list.missing_video",
                context: {
                    service: friendlyServiceName(host),
                }
            };
        }

        if (
            host === "bilibili" &&
            url.hostname === "space.bilibili.com" &&
            /^\/\d+\/lists\/?$/.test(url.pathname)
        ) {
            return {
                error: "bilibili.space.unsupported",
                context: {
                    service: friendlyServiceName(host),
                }
            };
        }

        return {
            error: "link.unsupported",
            context: {
                service: friendlyServiceName(host),
            }
        };
    }

    return { host, patternMatch };
}

export async function resolveRedirectingURL(url, dispatcher, headers) {
    const originalService = getHostIfValid(normalizeURL(url));
    if (!originalService) return;

    const canonicalURL = await getRedirectingURL(url, dispatcher, headers);
    if (!canonicalURL) return;

    const { host, patternMatch } = extract(normalizeURL(canonicalURL));

    if (host === originalService) {
        return patternMatch;
    }
}
