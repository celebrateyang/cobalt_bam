import { getPlatformDownloadConfig, platformDownloadConfigs } from './platform-download-landings';

export type FeaturedDownloadLink = {
    slug: string;
    platform: string;
};

export type FeaturedGuideLink = {
    slug: string;
    platform: string;
};

type CrossLinkEntry = {
    platform: string;
    downloadSlug: string;
    guideSlug?: string;
    homeKey?: string;
};

export type LinkAudience = 'all' | 'international';

const crossLinkEntries: CrossLinkEntry[] = [
    { platform: 'Suno', downloadSlug: 'suno-downloader' },
    ...platformDownloadConfigs.map(item => ({ platform: item.name, downloadSlug: item.slug, homeKey: item.id === 'bluesky' ? 'bsky' : item.id })),
    { platform: 'Aparat', downloadSlug: 'aparat-video-downloader', homeKey: 'aparat' },
    { platform: 'Google Drive', downloadSlug: 'google-drive-video-downloader' },
    {
        platform: 'Dailymotion',
        downloadSlug: 'dailymotion-video-downloader',
    },
    {
        platform: 'Douyin',
        downloadSlug: 'douyin-no-watermark',
        guideSlug: 'douyin-download-guide',
        homeKey: 'douyin',
    },
    {
        platform: 'TikTok',
        downloadSlug: 'tiktok-no-watermark',
        guideSlug: 'tiktok-download-guide',
    },
    {
        platform: 'TikTok Playlist',
        downloadSlug: 'tiktok-collection-download',
        guideSlug: 'tiktok-collection-download-guide',
    },
    {
        platform: 'TikTok MP3',
        downloadSlug: 'tiktok-mp3-download',
        guideSlug: 'tiktok-mp3-download-guide',
    },
    {
        platform: 'Bilibili',
        downloadSlug: 'bilibili-video-download',
        guideSlug: 'bilibili-download-guide',
        homeKey: 'bilibili',
    },
    {
        platform: 'iQIYI',
        downloadSlug: 'iqiyi-video-download',
        guideSlug: 'iqiyi-download-guide',
        homeKey: 'iqiyi',
    },
    {
        platform: 'Kuaishou',
        downloadSlug: 'kuaishou-no-watermark',
        guideSlug: 'kuaishou-download-guide',
        homeKey: 'kuaishou',
    },
    {
        platform: 'NAVER',
        downloadSlug: 'naver-video-download',
        guideSlug: 'naver-download-guide',
        homeKey: 'naver',
    },
    {
        platform: 'SOOP (AfreecaTV)',
        downloadSlug: 'sooplive-video-download',
    },
    {
        platform: 'Toutiao',
        downloadSlug: 'toutiao-video-download',
        guideSlug: 'toutiao-download-guide',
        homeKey: 'toutiao',
    },
    {
        platform: 'Weibo',
        downloadSlug: 'weibo-video-download',
        guideSlug: 'weibo-download-guide',
        homeKey: 'weibo',
    },
    {
        platform: 'WeChat Channels',
        downloadSlug: 'wechat-channels-video-downloader',
    },
    {
        platform: 'WeChat Official Account articles',
        downloadSlug: 'wechat-video-download',
    },
    {
        platform: 'Xinpianchang',
        downloadSlug: 'xinpianchang-video-download',
    },
    {
        platform: 'Magnific',
        downloadSlug: 'magnific-download',
        homeKey: 'magnific',
    },
    {
        platform: 'Haokan',
        downloadSlug: 'haokan-video-download',
        guideSlug: 'haokan-download-guide',
        homeKey: 'haokan',
    },
    {
        platform: 'Xiaohongshu',
        downloadSlug: 'xiaohongshu-video-download',
        guideSlug: 'xiaohongshu-download-guide',
        homeKey: 'xiaohongshu',
    },
    {
        platform: 'Instagram',
        downloadSlug: 'instagram-video-download',
        guideSlug: 'instagram-download-guide',
        homeKey: 'instagram',
    },
    {
        platform: 'Instagram Reels',
        downloadSlug: 'instagram-reels-download',
    },
    {
        platform: 'Facebook',
        downloadSlug: 'facebook-video-download',
        guideSlug: 'facebook-download-guide',
        homeKey: 'facebook',
    },
    {
        platform: 'X (Twitter)',
        downloadSlug: 'twitter-x-video-download',
        guideSlug: 'x-twitter-download-guide',
        homeKey: 'twitter',
    },
    {
        platform: 'Snapchat',
        downloadSlug: 'snapchat-video-download',
        guideSlug: 'snapchat-download-guide',
    },
    {
        platform: 'Pinterest',
        downloadSlug: 'pinterest-video-download',
        guideSlug: 'pinterest-download-guide',
    },
    {
        platform: 'YouTube',
        downloadSlug: 'youtube-download',
        guideSlug: 'youtube-download-guide',
        homeKey: 'youtube',
    },
    {
        platform: 'YouTube Playlist',
        downloadSlug: 'youtube-playlist-downloader',
    },
    {
        platform: 'YouTube Playlist Audio',
        downloadSlug: 'youtube-playlist-to-mp3',
    },
    {
        platform: 'Batch Video',
        downloadSlug: 'batch-video-downloader',
        guideSlug: 'how-to-download-multiple-videos',
    },
    {
        platform: 'Playlist',
        downloadSlug: 'playlist-downloader',
    },
    {
        platform: 'YouTube Shorts',
        downloadSlug: 'youtube-shorts-download',
        guideSlug: 'youtube-shorts-download-guide',
    },
    {
        platform: 'Vimeo',
        downloadSlug: 'vimeo-video-download',
        guideSlug: 'vimeo-download-guide',
    },
    {
        platform: 'Reddit',
        downloadSlug: 'reddit-video-download',
        guideSlug: 'reddit-download-guide',
    },
    {
        platform: 'SoundCloud',
        downloadSlug: 'soundcloud-audio-download',
        guideSlug: 'soundcloud-download-guide',
    },
    {
        platform: 'Douyin Collection',
        downloadSlug: 'douyin-collection-download',
        guideSlug: 'douyin-collection-download-guide',
    },
    {
        platform: 'Douyin MP3',
        downloadSlug: 'douyin-mp3-download',
        guideSlug: 'douyin-mp3-download-guide',
    },
    {
        platform: 'Xiaohongshu Images',
        downloadSlug: 'xiaohongshu-image-download',
    },
    {
        platform: 'Video download sites',
        downloadSlug: 'video-download-sites',
    },
    {
        platform: 'Video from link',
        downloadSlug: 'download-video-from-link',
    },
    {
        platform: 'Video downloader for PC',
        downloadSlug: 'video-downloader-for-pc',
    },
];

const entryByDownloadSlug = new Map(
    crossLinkEntries.map((entry) => [entry.downloadSlug, entry]),
);

const strategicDownloadOrder = [
    'aparat-video-downloader',
    'dailymotion-video-downloader',
    'youtube-download',
    'suno-downloader',
    'youtube-long-video-downloader',
    'youtube-playlist-downloader',
    'youtube-shorts-download',
    'youtube-playlist-to-mp3',
    'douyin-no-watermark',
    'tiktok-no-watermark',
    'bilibili-video-download',
    'iqiyi-video-download',
    'xiaohongshu-video-download',
    'kuaishou-no-watermark',
    'naver-video-download',
    'sooplive-video-download',
    'toutiao-video-download',
    'weibo-video-download',
    'wechat-channels-video-downloader',
    'wechat-video-download',
    'xinpianchang-video-download',
    'magnific-download',
    'haokan-video-download',
    'douyin-collection-download',
    'tiktok-collection-download',
    'douyin-mp3-download',
    'tiktok-mp3-download',
    'instagram-reels-download',
    'instagram-video-download',
    'batch-video-downloader',
    'playlist-downloader',
    'facebook-video-download',
    'twitter-x-video-download',
    'snapchat-video-download',
    'pinterest-video-download',
    'reddit-video-download',
    'vimeo-video-download',
    'soundcloud-audio-download',
] as const;

const internationalDownloadSlugs = new Set([
    'suno-downloader',
    ...platformDownloadConfigs.map(item => item.slug),
    'aparat-video-downloader',
    'google-drive-video-downloader',
    'dailymotion-video-downloader',
    'magnific-download',
    'xinpianchang-video-download',
    'wechat-channels-video-downloader',
    'youtube-download',
    'youtube-playlist-downloader',
    'youtube-shorts-download',
    'iqiyi-video-download',
    'tiktok-no-watermark',
    'tiktok-collection-download',
    'tiktok-mp3-download',
    'naver-video-download',
    'sooplive-video-download',
    'instagram-reels-download',
    'instagram-video-download',
    'batch-video-downloader',
    'playlist-downloader',
    'download-video-from-link',
    'video-downloader-for-pc',
    'facebook-video-download',
    'twitter-x-video-download',
    'snapchat-video-download',
    'pinterest-video-download',
    'reddit-video-download',
    'vimeo-video-download',
    'soundcloud-audio-download',
]);

// Chinese-platform pages have their own copy in every supported language.
// AI crawlers still request the translated URLs, so they stay routed.
export const chinaPlatformDownloadSlugs: ReadonlySet<string> = new Set([
    'wechat-video-download',
    'weibo-video-download',
    'toutiao-video-download',
    'douyin-no-watermark',
    'douyin-mp3-download',
    'douyin-collection-download',
    'bilibili-video-download',
    'bilibili-playlist-download',
    'haokan-video-download',
    'kuaishou-no-watermark',
    'xiaohongshu-video-download',
]);

const englishOnlyDownloadSlugs = new Set([
    'google-drive-video-downloader',
    'batch-video-downloader',
    'playlist-downloader',
    'download-video-from-link',
    'video-downloader-for-pc',
]);

const strategicDownloadPriority: Map<string, number> = new Map(
	strategicDownloadOrder.map((slug, index) => [slug, index]),
);

const getDownloadPriorityValue = (slug: string) =>
    strategicDownloadPriority.get(slug) ?? strategicDownloadPriority.size + 100;

export const homePlatformToDownloadSlug: Record<string, string> = Object.fromEntries(
    crossLinkEntries
        .filter((entry): entry is CrossLinkEntry & { homeKey: string } => Boolean(entry.homeKey))
        .map((entry) => [entry.homeKey, entry.downloadSlug]),
);

export const featuredDownloadLinks: FeaturedDownloadLink[] = crossLinkEntries.map((entry) => ({
    slug: entry.downloadSlug,
    platform: entry.platform,
}));

export const featuredGuideLinks: FeaturedGuideLink[] = crossLinkEntries
    .filter((entry): entry is CrossLinkEntry & { guideSlug: string } => Boolean(entry.guideSlug))
    .map((entry) => ({
        slug: entry.guideSlug,
        platform: entry.platform,
    }));

export const getDownloadPriority = (slug: string): number => getDownloadPriorityValue(slug);

export const getGuidePriority = (slug: string): number => {
    const linkedEntry = crossLinkEntries.find((entry) => entry.guideSlug === slug);
    return linkedEntry
        ? getDownloadPriorityValue(linkedEntry.downloadSlug)
        : strategicDownloadPriority.size + 100;
};

const getGuidePageDownloadSlug = (guideSlug: string): string =>
    crossLinkEntries.find((entry) => entry.guideSlug === guideSlug)?.downloadSlug ?? '';

export const isInternationalDownloadSlug = (slug: string): boolean =>
    internationalDownloadSlugs.has(slug);

export const isEnglishOnlyDownloadSlug = (slug: string): boolean =>
    englishOnlyDownloadSlugs.has(slug);

const matchesAudience = (slug: string, audience: LinkAudience): boolean =>
    audience === 'all' || internationalDownloadSlugs.has(slug) || slug === 'youtube-playlist-to-mp3';

// Keep links and route generation on the same language policy. Do not advertise
// translated URLs merely because an English fallback can render their content.
export const isDownloadAvailableInLanguage = (slug: string, lang: string): boolean => {
    const focusedPlatform = getPlatformDownloadConfig(slug);
    if (focusedPlatform) return focusedPlatform.languages.includes(lang);
    if (slug === 'aparat-video-downloader') return lang === 'en' || lang === 'fa';
    if (lang === 'fa') return false;
    if (chinaPlatformDownloadSlugs.has(slug)) return true;
    if (slug === 'dailymotion-video-downloader') return ['en', 'zh', 'th', 'ru', 'ja', 'es', 'vi', 'ko', 'fr', 'de', 'id'].includes(lang);
    if (slug === 'sooplive-video-download') return ['en', 'ko', 'ja', 'th'].includes(lang);
    if (slug === 'xinpianchang-video-download') return lang === 'en' || lang === 'zh';
    if (slug === 'wechat-channels-video-downloader') return lang === 'en' || lang === 'zh';
    if (slug === 'youtube-playlist-to-mp3') return lang === 'en' || lang === 'zh';
    if (isEnglishOnlyDownloadSlug(slug)) return lang === 'en';
    return isInternationalDownloadSlug(slug) || lang === 'zh';
};

export const topicalRelatedDownloadSlugs: Record<string, string[]> = {
    ...Object.fromEntries(platformDownloadConfigs.map(item => [item.slug, platformDownloadConfigs.filter(other => other.id !== item.id).map(other => other.slug)])),
    'wechat-channels-video-downloader': ['wechat-video-download', 'douyin-no-watermark', 'xiaohongshu-video-download', 'kuaishou-no-watermark', 'bilibili-video-download', 'tiktok-no-watermark'],
    'xiaohongshu-image-download': ['xiaohongshu-video-download', 'douyin-no-watermark', 'weibo-video-download', 'kuaishou-no-watermark', 'bilibili-video-download', 'wechat-channels-video-downloader'],
    'video-download-sites': ['douyin-no-watermark', 'bilibili-video-download', 'xiaohongshu-video-download', 'wechat-channels-video-downloader', 'kuaishou-no-watermark', 'youtube-download'],
    'download-video-from-link': ['youtube-download', 'tiktok-no-watermark', 'instagram-video-download', 'facebook-video-download', 'video-downloader-for-pc', 'batch-video-downloader'],
    'video-downloader-for-pc': ['youtube-download', 'batch-video-downloader', 'playlist-downloader', 'download-video-from-link', 'tiktok-no-watermark', 'instagram-video-download'],
    'wechat-video-download': ['wechat-channels-video-downloader', 'douyin-no-watermark', 'xiaohongshu-video-download', 'bilibili-video-download'],
    'ok-ru-video-downloader': ['vk-video-downloader', 'rutube-video-downloader', 'dailymotion-video-downloader', 'youtube-download'],
    'niconico-video-downloader': ['bilibili-video-download', 'youtube-download', 'dailymotion-video-downloader', 'twitch-clip-downloader'],
    'kugou-music-downloader': ['soundcloud-audio-download', 'podcast-downloader', 'youtube-playlist-to-mp3', 'bilibili-video-download'],
    'podcast-downloader': ['soundcloud-audio-download', 'youtube-playlist-to-mp3', 'kugou-music-downloader', 'playlist-downloader'],
    'loom-video-downloader': ['google-drive-video-downloader', 'vimeo-video-download', 'youtube-download'],
    'tumblr-video-downloader': ['reddit-video-download', 'twitter-x-video-download', 'bluesky-video-downloader', 'pinterest-video-download'],
    'aparat-video-downloader': ['dailymotion-video-downloader', 'playlist-downloader', 'vimeo-video-download'],
    'google-drive-video-downloader': ['vimeo-video-download', 'dailymotion-video-downloader', 'youtube-download'],
    'dailymotion-video-downloader': ['vimeo-video-download', 'youtube-download', 'batch-video-downloader', 'playlist-downloader'],
    'magnific-download': [
        'pinterest-video-download',
        'instagram-video-download',
        'vimeo-video-download',
        'soundcloud-audio-download',
    ],
    'sooplive-video-download': [
        'naver-video-download',
        'youtube-download',
        'tiktok-no-watermark',
        'vimeo-video-download',
    ],
    'tiktok-no-watermark': [
        'tiktok-collection-download',
        'tiktok-mp3-download',
        'douyin-no-watermark',
        'kuaishou-no-watermark',
        'xiaohongshu-video-download',
        'instagram-reels-download',
        'youtube-download',
    ],
    'tiktok-collection-download': [
        'tiktok-no-watermark',
        'tiktok-mp3-download',
        'douyin-collection-download',
        'douyin-no-watermark',
        'kuaishou-no-watermark',
        'instagram-reels-download',
        'youtube-download'
    ],
    'tiktok-mp3-download': [
        'tiktok-no-watermark',
        'tiktok-collection-download',
        'douyin-mp3-download',
        'douyin-no-watermark',
        'soundcloud-audio-download',
        'youtube-download',
    ],
    'douyin-no-watermark': [
        'douyin-collection-download',
        'douyin-mp3-download',
        'tiktok-no-watermark',
        'kuaishou-no-watermark',
        'bilibili-video-download',
        'xiaohongshu-video-download',
        'instagram-reels-download'
    ],
    'douyin-collection-download': [
        'douyin-no-watermark',
        'douyin-mp3-download',
        'tiktok-collection-download',
        'tiktok-no-watermark',
        'kuaishou-no-watermark',
        'bilibili-video-download',
        'xiaohongshu-video-download',
    ],
    'douyin-mp3-download': [
        'douyin-no-watermark',
        'douyin-collection-download',
        'tiktok-mp3-download',
        'tiktok-no-watermark',
        'soundcloud-audio-download',
        'bilibili-video-download',
    ],
    'bilibili-video-download': [
        'xinpianchang-video-download',
        'douyin-no-watermark',
        'kuaishou-no-watermark',
        'weibo-video-download',
        'haokan-video-download',
        'xiaohongshu-video-download',
        'youtube-download',
        'twitter-x-video-download',
        'vimeo-video-download',
    ],
    'kuaishou-no-watermark': [
        'douyin-no-watermark',
        'tiktok-no-watermark',
        'weibo-video-download',
        'haokan-video-download',
        'naver-video-download',
        'xiaohongshu-video-download',
        'bilibili-video-download',
        'instagram-reels-download',
        'snapchat-video-download',
    ],
    'naver-video-download': [
        'toutiao-video-download',
        'haokan-video-download',
        'youtube-shorts-download',
        'tiktok-no-watermark',
        'instagram-reels-download',
        'kuaishou-no-watermark',
        'youtube-download',
        'vimeo-video-download',
    ],
    'toutiao-video-download': [
        'weibo-video-download',
        'haokan-video-download',
        'douyin-no-watermark',
        'kuaishou-no-watermark',
        'bilibili-video-download',
        'xiaohongshu-video-download',
        'naver-video-download',
        'youtube-download',
    ],
    'weibo-video-download': [
        'toutiao-video-download',
        'douyin-no-watermark',
        'kuaishou-no-watermark',
        'bilibili-video-download',
        'xiaohongshu-video-download',
        'haokan-video-download',
        'naver-video-download',
        'youtube-download',
    ],
    'haokan-video-download': [
        'toutiao-video-download',
        'weibo-video-download',
        'kuaishou-no-watermark',
        'douyin-no-watermark',
        'bilibili-video-download',
        'xiaohongshu-video-download',
        'naver-video-download',
        'youtube-download',
    ],
    'xiaohongshu-video-download': [
        'xiaohongshu-image-download',
        'douyin-no-watermark',
        'kuaishou-no-watermark',
        'weibo-video-download',
        'haokan-video-download',
        'toutiao-video-download',
        'naver-video-download',
        'bilibili-video-download',
        'instagram-video-download',
        'instagram-reels-download',
        'pinterest-video-download',
    ],
    'instagram-reels-download': [
        'instagram-video-download',
        'tiktok-no-watermark',
        'snapchat-video-download',
        'facebook-video-download',
        'pinterest-video-download',
        'youtube-download',
        'youtube-shorts-download',
    ],
    'youtube-long-video-downloader': ['youtube-download', 'youtube-playlist-downloader', 'youtube-playlist-to-mp3', 'podcast-downloader', 'youtube-shorts-download'],
    'youtube-download': [
        'youtube-long-video-downloader',
        'youtube-playlist-downloader',
        'youtube-playlist-to-mp3',
        'playlist-downloader',
        'batch-video-downloader',
        'youtube-shorts-download',
        'vimeo-video-download',
        'facebook-video-download',
        'twitter-x-video-download',
        'reddit-video-download',
        'soundcloud-audio-download',
    ],
    'xinpianchang-video-download': [
        'bilibili-video-download',
        'weibo-video-download',
        'haokan-video-download',
        'douyin-no-watermark',
    ],
    'youtube-playlist-downloader': [
        'youtube-download',
        'youtube-playlist-to-mp3',
        'playlist-downloader',
        'batch-video-downloader',
        'youtube-shorts-download',
        'vimeo-video-download',
        'soundcloud-audio-download',
    ],
    'playlist-downloader': [
        'youtube-playlist-downloader',
        'batch-video-downloader',
        'tiktok-collection-download',
        'douyin-collection-download',
        'youtube-download',
        'bilibili-video-download',
    ],
    'batch-video-downloader': [
        'playlist-downloader',
        'youtube-playlist-downloader',
        'youtube-download',
        'tiktok-collection-download',
        'douyin-collection-download',
        'bilibili-video-download',
    ],
    'youtube-shorts-download': [
        'youtube-download',
        'naver-video-download',
        'tiktok-no-watermark',
        'douyin-no-watermark',
        'instagram-reels-download',
        'facebook-video-download',
        'vimeo-video-download',
        'snapchat-video-download',
    ],
    'facebook-video-download': [
        'instagram-video-download',
        'twitter-x-video-download',
        'pinterest-video-download',
        'reddit-video-download',
        'snapchat-video-download',
        'youtube-download',
    ],
    'instagram-video-download': [
        'instagram-reels-download',
        'facebook-video-download',
        'twitter-x-video-download',
        'pinterest-video-download',
        'snapchat-video-download',
        'reddit-video-download',
    ],
    'twitter-x-video-download': [
        'facebook-video-download',
        'instagram-video-download',
        'reddit-video-download',
        'pinterest-video-download',
        'vimeo-video-download',
        'snapchat-video-download',
    ],
    'reddit-video-download': [
        'twitter-x-video-download',
        'facebook-video-download',
        'instagram-video-download',
        'pinterest-video-download',
        'vimeo-video-download',
        'snapchat-video-download',
    ],
    'pinterest-video-download': [
        'instagram-video-download',
        'facebook-video-download',
        'twitter-x-video-download',
        'reddit-video-download',
        'snapchat-video-download',
        'xiaohongshu-video-download',
    ],
    'snapchat-video-download': [
        'instagram-reels-download',
        'tiktok-no-watermark',
        'douyin-no-watermark',
        'facebook-video-download',
        'pinterest-video-download',
        'youtube-download',
        'youtube-shorts-download',
    ],
    'vimeo-video-download': [
        'google-drive-video-downloader',
        'youtube-download',
        'youtube-shorts-download',
        'facebook-video-download',
        'twitter-x-video-download',
        'reddit-video-download',
        'pinterest-video-download',
        'instagram-video-download',
    ],
    'soundcloud-audio-download': [
        'youtube-download',
        'youtube-shorts-download',
        'twitter-x-video-download',
        'reddit-video-download',
        'instagram-video-download',
        'facebook-video-download',
        'vimeo-video-download',
    ],
};

const prioritizeDownloads = (
    anchorSlug: string | null,
    limit: number,
    excludeSlugs: string[] = [],
    audience: LinkAudience = 'all',
    lang?: string,
): FeaturedDownloadLink[] => {
    const excluded = new Set(excludeSlugs.filter(Boolean));
    if (anchorSlug) excluded.add(anchorSlug);

    const orderedCandidates = [
        ...(anchorSlug ? topicalRelatedDownloadSlugs[anchorSlug] ?? [] : []),
        ...strategicDownloadOrder,
        ...featuredDownloadLinks.map((item) => item.slug),
    ];

    const links: FeaturedDownloadLink[] = [];
    const seen = new Set<string>();

    for (const slug of orderedCandidates) {
        if (seen.has(slug) || excluded.has(slug)) continue;
        if (!matchesAudience(slug, audience)) continue;
        if (lang && !isDownloadAvailableInLanguage(slug, lang)) continue;
        seen.add(slug);

        const entry = entryByDownloadSlug.get(slug);
        if (!entry) continue;

        links.push({ slug: entry.downloadSlug, platform: entry.platform });
        if (links.length >= limit) break;
    }

    return links;
};

export const getHubDownloadLinks = (
    limit = 8,
    audience: LinkAudience = 'all',
    lang?: string,
): FeaturedDownloadLink[] => prioritizeDownloads(null, limit, [], audience, lang);

export const getRelatedDownloadLinks = (
    currentDownloadSlug: string,
    limit = 4,
    audience: LinkAudience = 'all',
    lang?: string,
): FeaturedDownloadLink[] => prioritizeDownloads(currentDownloadSlug, limit, [], audience, lang);

export const getHubGuideLinks = (
    limit = 6,
    audience: LinkAudience = 'all',
    lang?: string,
): FeaturedGuideLink[] =>
    [...featuredGuideLinks]
        .filter((item) => matchesAudience(getGuidePageDownloadSlug(item.slug), audience))
        .filter((item) => !lang || isDownloadAvailableInLanguage(getGuidePageDownloadSlug(item.slug), lang))
        .sort((a, b) => getGuidePriority(a.slug) - getGuidePriority(b.slug))
        .slice(0, limit);

export const getRelatedGuideLinks = (
    currentGuideSlug: string,
    limit = 4,
    audience: LinkAudience = 'all',
    lang?: string,
): FeaturedGuideLink[] =>
    [...featuredGuideLinks]
        .filter((item) => item.slug !== currentGuideSlug)
        .filter((item) => !lang || isDownloadAvailableInLanguage(getGuidePageDownloadSlug(item.slug), lang))
        .filter((item) => matchesAudience(getGuidePageDownloadSlug(item.slug), audience))
        .sort((a, b) => getGuidePriority(a.slug) - getGuidePriority(b.slug))
        .slice(0, limit);
