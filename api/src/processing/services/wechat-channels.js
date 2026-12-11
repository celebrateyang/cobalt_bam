import { resolveWechatChannel } from "../../util/resolve-wechat-channel.js";
import { readYuanbaoCookieFile } from "../../util/yuanbao-cookie.js";
import {
    buildWechatArticleResult,
    resolveWechatArticle,
} from "./wechat-article.js";

const normalizeDuration = (value) => {
    const duration = Number(value);
    if (!Number.isFinite(duration) || duration <= 0) return undefined;
    return duration > 10_000 ? Math.round(duration / 1000) : Math.round(duration);
};

export const buildWechatChannelResult = (feed, shortUri) => {
    const original = feed.videos.find((video) => video.quality === "original");
    const h264 = feed.videos.find((video) => video.codec === "h264");
    const fallback = feed.videos.find((video) => !video.codec);
    const h265 = feed.videos.find((video) => video.codec === "h265");
    const primary = original || h264 || fallback || h265;

    if (!primary?.url) return { error: "fetch.fail" };

    const candidates = [primary.url, original?.url, h264?.url, fallback?.url, h265?.url]
        .filter((value, index, list) => value && list.indexOf(value) === index);
    const width = primary.width || h264?.width || fallback?.width;
    const height = primary.height || h264?.height || fallback?.height;

    return {
        service: "wechat_channels",
        urls: primary.url,
        urlCandidates: candidates.slice(1),
        directClientDownload: true,
        filenameAttributes: {
            service: "wechat_channels",
            id: shortUri,
            title: feed.title || `wechat_channels_${shortUri}`,
            author: feed.author || undefined,
            resolution: width && height ? `${width}x${height}` : undefined,
            qualityLabel: primary.quality === "original"
                ? "Original"
                : primary.codec === "h264"
                ? "H.264"
                : primary.codec === "h265" ? "H.265" : "MP4",
            extension: "mp4",
        },
        cover: feed.cover || undefined,
        duration: normalizeDuration(feed.duration),
    };
};

export default async function({ shortUri, articleId, mpVideoId, url }) {
    try {
        if (articleId || mpVideoId) {
            const article = await resolveWechatArticle(url.toString());
            const selectedItemParam = url.searchParams.get("fsv_item");
            let selectedItemIndex = null;
            if (selectedItemParam !== null) {
                selectedItemIndex = Number(selectedItemParam);
                if (
                    !Number.isInteger(selectedItemIndex) ||
                    selectedItemIndex < 0 ||
                    selectedItemIndex >= article.items.length
                ) {
                    return { error: "fetch.empty" };
                }
                article.items = [article.items[selectedItemIndex]];
                article.unavailableCount = 0;
            }
            if (article.unavailableCount > 0) {
                console.warn(
                    `[wechat_channels] article partial success resolved=${article.items.length} unavailable=${article.unavailableCount}`
                );
            }
            return buildWechatArticleResult(article, articleId || mpVideoId, selectedItemIndex, {
                previewOnly: !!articleId && selectedItemIndex === null,
            });
        }

        const yuanbaoCookie = await readYuanbaoCookieFile();
        if (!yuanbaoCookie) return { error: "fetch.fail" };

        const feed = await resolveWechatChannel(url.toString(), { yuanbaoCookie });
        return buildWechatChannelResult(feed, shortUri);
    } catch (error) {
        console.warn(
            `[wechat_channels] extraction failed: ${error?.code || error?.name || "Error"}: ${error?.message || "unknown"}`
        );
        if (error?.code === "YUANBAO_AUTH_EXPIRED") {
            console.warn(
                "[wechat_channels] yuanbao auth expired: refresh api/yuanbao-cookie.txt (pnpm -C api yuanbao:probe)"
            );
        }
        if (error?.code === "WECHAT_CHANNELS_APP_ONLY") {
            return { error: "wechat_channels.app_only" };
        }
        return { error: "fetch.fail" };
    }
}
