import type { GuidePage } from '$lib/seo/guide-pages';
import { EN_BRAND, getSeoLandingLocale, getSeoLandingPage, type SeoLandingFaqItem } from '$lib/seo/landing-pages';
import { getPlatformGuideCopy } from '$lib/seo/platform-copy';
import { getTiktokGuideContent } from '$lib/seo/tiktok-content';
import { getYoutubeGuideContent } from '$lib/seo/youtube-guide-content';

export type GuideContent = {
    title: string;
    metaTitle: string;
    metaDescription: string;
    metaKeywords: string[];
    lede: string;
    stepsTitle: string;
    steps: string[];
    sections: Array<{ title: string; paragraphs: string[] }>;
    featuresTitle: string;
    features: string[];
    faqTitle: string;
    faqs: SeoLandingFaqItem[];
    disclaimer: string;
};

/** Copy for one guide page. Load the language with loadPlatformCopy first. */
export const getGuideContent = (guide: GuidePage, lang: string): GuideContent => {
    const landing = getSeoLandingLocale(getSeoLandingPage(guide.landingSlug)!, lang);
    const shared = {
        stepsTitle: landing.stepsTitle,
        steps: landing.steps,
        faqTitle: landing.faqTitle,
        disclaimer: landing.disclaimer,
        sections: [],
    };

    const dedicated = getTiktokGuideContent(guide.slug, lang) ?? getYoutubeGuideContent(guide.slug, lang);
    if (dedicated) {
        const content = { ...landing, ...dedicated };
        return {
            ...shared,
            ...content,
            title: dedicated.metaTitle,
            metaTitle: `${dedicated.metaTitle} - ${EN_BRAND}`,
        };
    }

    const copy = getPlatformGuideCopy(guide.landingSlug, lang);
    if (copy) {
        return {
            ...shared,
            title: copy.title,
            metaTitle: `${copy.title} - ${EN_BRAND}`,
            metaDescription: copy.description,
            metaKeywords: [copy.title],
            lede: copy.description,
            sections: copy.sections,
            featuresTitle: '',
            features: [],
            // The questions stay on the download page; a guide does not repeat them.
            faqs: [],
        };
    }

    const title = guide.enTitle ?? landing.h1;
    return {
        ...shared,
        title,
        metaTitle: `${title} - ${EN_BRAND}`,
        metaDescription: guide.enDescription ?? landing.metaDescription,
        metaKeywords: landing.metaKeywords,
        lede: landing.lede,
        stepsTitle: guide.enStepsTitle ?? landing.stepsTitle,
        steps: guide.enSteps ?? landing.steps,
        featuresTitle: guide.enFeaturesTitle ?? landing.featuresTitle,
        features: guide.enFeatures ?? landing.features,
        faqs: guide.enFaqs ?? landing.faqs,
    };
};
