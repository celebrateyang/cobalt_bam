import type { RequestHandler } from './$types';

import env from '$lib/env';
import { supportedSeoLanguages } from '$lib/seo/site';
import { seoLandingSlugs } from '$lib/seo/landing-pages';
import { getGuidePage, guideSlugs } from '$lib/seo/guide-pages';
import { getLearnPage, learnSlugs } from '$lib/seo/learn-pages';
import { getLearnSeoLanguages } from '$lib/seo/learn-locales';
import { getDownloadSeoLanguages, getGuideSeoLanguages } from '$lib/seo/route-locales';
import { isTiktokLanding, tiktokContentUpdatedAt } from '$lib/seo/tiktok-content';
import { getPlatformDownloadConfig } from '$lib/seo/platform-download-landings';
import { shouldNoindexLocalizedPath } from '$lib/seo/indexing';

const site = env.HOST ? `https://${env.HOST}` : 'https://freesavevideo.online';
const languages = [...supportedSeoLanguages];
const lastModified = {
    site: '2026-09-06',
};

// List every public page in every language it is routed in. Bing (and ChatGPT
// through it) relies on the translations, so do not trim this for Google alone.
const hubPages = [
    { path: '', changefreq: 'daily', priority: '1.0' },
    { path: '/download', changefreq: 'weekly', priority: '0.8' },
    { path: '/guide', changefreq: 'weekly', priority: '0.7' },
    { path: '/faq', changefreq: 'weekly', priority: '0.7' },
];
const priorityLandingLastModified = new Set([
    'youtube-download',
    'youtube-shorts-download',
    'youtube-playlist-downloader',
    'tiktok-no-watermark',
    'tiktok-collection-download',
    'tiktok-mp3-download',
    'instagram-video-download',
    'instagram-reels-download',
]);

const escapeXml = (value: string): string =>
    value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&apos;');

const normalizePath = (path: string) => (path === '/' ? '' : path);

const buildAlternateLinks = (
    path: string,
    availableLanguages: readonly string[] = languages,
): string => {
    const normalized = normalizePath(path);
    const withoutLang = normalized.replace(/^\/[^/]+/, '');
    const alternateLanguages = availableLanguages.filter(
        (lang) => !shouldNoindexLocalizedPath(withoutLang || '/', lang),
    );
    const defaultLanguage = alternateLanguages.includes('en')
        ? 'en'
        : alternateLanguages[0] ?? 'en';

    return [
        ...alternateLanguages.map((lang) => {
            const href = `${site}/${lang}${withoutLang}`;
            return `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}" />`;
        }),
        `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${site}/${defaultLanguage}${withoutLang}`)}" />`,
    ].join('');
};

const urlEntry = (
    loc: string,
    lastmod: string | undefined,
    changefreq: string,
    priority: string,
    alternates = '',
) => `
    <url>
        <loc>${escapeXml(loc)}</loc>
        ${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}
        <changefreq>${changefreq}</changefreq>
        <priority>${priority}</priority>${alternates}
    </url>`;

function generateSitemap(): string {
    const urls: string[] = [];
    urls.push(urlEntry(`${site}/agents`, '2026-10-05', 'monthly', '0.7'));

    for (const lang of ['en', 'zh']) {
        const path = `/${lang}/clipboard`;
        urls.push(urlEntry(`${site}${path}`, '2026-09-05', 'monthly', '0.8', buildAlternateLinks(path, ['en', 'zh'])));
    }

    for (const { path: page, changefreq, priority } of hubPages) {
        for (const lang of languages) {
            const path = `/${lang}${page}`;
            urls.push(urlEntry(`${site}${path}`, lastModified.site, changefreq, priority, buildAlternateLinks(path)));
        }
    }

    for (const slug of [undefined, ...learnSlugs]) {
        const availableLanguages = getLearnSeoLanguages(slug);
        const updatedAt = slug ? getLearnPage(slug)?.updatedAt : lastModified.site;
        for (const lang of availableLanguages) {
            const path = slug ? `/${lang}/learn/${slug}` : `/${lang}/learn`;
            urls.push(urlEntry(`${site}${path}`, updatedAt, 'weekly', '0.8', buildAlternateLinks(path, availableLanguages)));
        }
    }

    for (const slug of seoLandingSlugs) {
        const availableLanguages = getDownloadSeoLanguages(slug);
        const platformConfig = getPlatformDownloadConfig(slug);
        for (const lang of availableLanguages) {
            const path = `/${lang}/download/${slug}`;
            urls.push(
                urlEntry(
                    `${site}${path}`,
                    platformConfig ? platformConfig.updatedAt ?? '2026-10-27' : slug === 'aparat-video-downloader' ? '2026-10-25' : isTiktokLanding(slug)
                        ? tiktokContentUpdatedAt
                        : slug === 'dailymotion-video-downloader'
                        ? '2026-10-11'
                        : slug === 'xinpianchang-video-download'
                        ? '2026-09-19'
                        : slug === 'wechat-channels-video-downloader'
                        ? '2026-12-02'
                        : ['de', 'th'].includes(lang) && priorityLandingLastModified.has(slug)
                          ? '2026-09-21'
                          : slug === 'youtube-download' && lang === 'id'
                            ? '2026-09-06'
                            : undefined,
                    'weekly',
                    '0.9',
                    buildAlternateLinks(path, availableLanguages),
                ),
            );
        }
    }

    for (const slug of guideSlugs) {
        const guide = getGuidePage(slug);
        if (!guide) continue;
        const availableLanguages = getGuideSeoLanguages(slug);
        for (const lang of availableLanguages) {
            const path = `/${lang}/guide/${slug}`;
            urls.push(
                urlEntry(
                    `${site}${path}`,
                    isTiktokLanding(guide.landingSlug)
                        ? tiktokContentUpdatedAt
                        : ['youtube-download-guide', 'youtube-shorts-download-guide'].includes(slug) && ['en', 'zh'].includes(lang)
                          ? '2026-09-06'
                          : undefined,
                    'monthly',
                    '0.7',
                    buildAlternateLinks(path, availableLanguages),
                ),
            );
        }
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('')}
</urlset>`;
}

export const GET: RequestHandler = () => {
    const sitemap = generateSitemap();

    return new Response(sitemap, {
        headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600'
        }
    });
};

export const prerender = true;
