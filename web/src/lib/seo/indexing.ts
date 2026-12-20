import { publicNoindexPaths, supportedSeoLanguages } from '$lib/seo/site';
import { isPersianAparatPath } from './scoped-locales';
import { getDownloadSeoLanguages, getGuideSeoLanguages } from './route-locales';

const supportedLanguageSet = new Set<string>(supportedSeoLanguages);

const normalizePath = (path: string): string => {
    if (path !== '/' && path.endsWith('/')) return path.replace(/\/+$/, '');
    return path;
};

const isPathOrDescendant = (path: string, base: string): boolean =>
    path === base || path.startsWith(`${base}/`);

// Index-focus policy (2026-11-30): Search Console indexed only 4 URLs while
// ~140 crawled or discovered URLs were left out by Google's quality selection.
// Concentrate indexing on English pages plus the localized pages that already
// earned impressions. Translations stay reachable for users (noindex,follow).
//
// 2026-12-20: ChatGPT referrals fell ~30-60% once Bing/OpenAI dropped the
// noindexed homepages and the Persian Aparat page, which had been earning
// ChatGPT landings. Re-open the de/es/fr homepages and the Persian Aparat page.
export const indexableLocalizedPaths: Readonly<Record<string, readonly string[]>> = {
    de: ['/', '/download'],
    es: ['/', '/download'],
    fr: ['/'],
    // Aparat is an Iranian platform: the Persian page is its primary market page.
    fa: ['/download/aparat-video-downloader'],
    // Niconico is a Japanese-market platform, so its Japanese page keeps indexing.
    ja: ['/download', '/download/niconico-video-downloader'],
    // OK.ru (Odnoklassniki) is a Russian-market platform.
    ru: ['/download/ok-ru-video-downloader'],
    // WeChat Channels is a Chinese-market platform: the Chinese page is the
    // primary search landing page, so it keeps its own indexing next to English.
    // CCTV / 12371.cn is likewise a Chinese-market source.
    // Kugou Music is likewise Chinese-market.
    // The Chinese-platform pages and guides were Chinese-only (so indexable)
    // before their translations were routed again; keep the Chinese pages indexed.
    zh: [
        '/download/wechat-channels-video-downloader', '/download/cctv-video-downloader', '/download/kugou-music-downloader',
        '/download/wechat-video-download',
        '/download/weibo-video-download',
        '/download/toutiao-video-download',
        '/download/douyin-no-watermark',
        '/download/douyin-mp3-download',
        '/download/douyin-collection-download',
        '/download/bilibili-video-download',
        '/download/bilibili-playlist-download',
        '/download/haokan-video-download',
        '/download/kuaishou-no-watermark',
        '/download/xiaohongshu-video-download',
        '/guide/douyin-download-guide',
        '/guide/douyin-collection-download-guide',
        '/guide/douyin-mp3-download-guide',
        '/guide/kuaishou-download-guide',
        '/guide/haokan-download-guide',
        '/guide/toutiao-download-guide',
        '/guide/weibo-download-guide',
        '/guide/xiaohongshu-download-guide',
        '/guide/bilibili-download-guide',
    ],
};

const hasEnglishVariant = (path: string): boolean => {
    const downloadSlug = path.match(/^\/download\/([^/]+)$/)?.[1];
    if (downloadSlug) return getDownloadSeoLanguages(downloadSlug).includes('en');

    const guideSlug = path.match(/^\/guide\/([^/]+)$/)?.[1];
    if (guideSlug) return getGuideSeoLanguages(guideSlug).includes('en');

    // Hubs, the homepage, learn pages and tool pages all have English versions.
    return true;
};

export const isIndexFocusLocalizedPath = (path: string, lang: string): boolean => {
    const normalizedPath = normalizePath(path || '/');
    if (lang === 'en') return true;
    if (indexableLocalizedPaths[lang]?.includes(normalizedPath)) return true;
    // Pages that only exist in a non-English language have no English page to
    // consolidate into, so they keep their own indexing.
    return !hasEnglishVariant(normalizedPath);
};

export const shouldNoindexLocalizedPath = (path: string, lang: string): boolean => {
    const normalizedPath = normalizePath(path || '/');

    if (publicNoindexPaths.some((base) => isPathOrDescendant(normalizedPath, base))) {
        return true;
    }

    // These pages remain publicly accessible for trust, support, and compliance,
    // but their localized variants are not useful search landing pages.
    if (isPathOrDescendant(normalizedPath, '/about') || normalizedPath === '/support') {
        return true;
    }

    return !isIndexFocusLocalizedPath(normalizedPath, lang);
};

export const getLegacyRedirectTarget = (pathname: string): string | null => {
    const normalizedPathname = normalizePath(pathname);
    const match = normalizedPathname.match(/^\/([^/]+)(\/.*)?$/);
    if (!match || !supportedLanguageSet.has(match[1])) return null;

    const lang = match[1];
    const localizedPath = match[2] || '';

    if ((lang === 'en' || lang === 'zh') && localizedPath === '/learn/savefrom-tools-alternative') {
        return `/${lang}/learn/savefrom-alternative`;
    }

    if (lang === 'en' && localizedPath === '/learn/cobalt-tools-savefrom-alternative') {
        return '/en/learn/cobalt-tools-alternative';
    }

    if (localizedPath === '/about') return `/${lang}/about/general`;
    if (localizedPath === '/about/community') return `/${lang}/support`;
    if (localizedPath === '/about/credits') return `/${lang}/about/general`;

    return null;
};

export const getLocalizedRoute = (
    pathname: string,
): { lang: string; path: string } | null => {
    const normalizedPathname = normalizePath(pathname);
    const match = normalizedPathname.match(/^\/([^/]+)(\/.*)?$/);
    if (!match || (!supportedLanguageSet.has(match[1]) && !isPersianAparatPath(pathname))) return null;

    return {
        lang: match[1],
        path: match[2] || '/',
    };
};
