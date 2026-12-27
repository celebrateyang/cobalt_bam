import type { PageLoad } from './$types';

import { guidePages } from '$lib/seo/guide-pages';
import {
    getGuidePriority,
    isDownloadAvailableInLanguage,
} from '$lib/seo/internal-links';
import { getGuideContent } from '$lib/seo/guide-content';
import { loadPlatformCopy } from '$lib/seo/platform-copy';

export const prerender = true;

const languages = ['en', 'zh', 'th', 'ru', 'ja', 'es', 'vi', 'ko', 'fr', 'de', 'id'];

export const entries = () => languages.map((lang) => ({ lang }));

export const load: PageLoad = async ({ params }) => {
    await loadPlatformCopy(params.lang);
    const guides = guidePages
        .filter((guide) => isDownloadAvailableInLanguage(guide.landingSlug, params.lang))
        .map((guide) => {
            const content = getGuideContent(guide, params.lang);
            return {
                slug: guide.slug,
                landingSlug: guide.landingSlug,
                platform: guide.platform,
                title: content.title,
                lede: content.lede,
            };
        })
        .sort((a, b) => {
            const priorityDiff = getGuidePriority(a.slug) - getGuidePriority(b.slug);
            return priorityDiff !== 0 ? priorityDiff : a.title.localeCompare(b.title, params.lang);
        });

    return {
        lang: params.lang,
        guides,
    };
};
