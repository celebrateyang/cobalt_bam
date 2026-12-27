import { publicNoindexPaths, supportedSeoLanguages } from '$lib/seo/site';
import { isPersianAparatPath } from './scoped-locales';

const supportedLanguageSet = new Set<string>(supportedSeoLanguages);

const normalizePath = (path: string): string => {
    if (path !== '/' && path.endsWith('/')) return path.replace(/\/+$/, '');
    return path;
};

const isPathOrDescendant = (path: string, base: string): boolean =>
    path === base || path.startsWith(`${base}/`);

// Every translated page is indexable. A 2026-12-01 to 2026-12-27 experiment that
// noindexed most translations did not change Google's indexed count, and ChatGPT
// referrals (which rely on Bing) fell. Only private and trust pages are noindex.
export const shouldNoindexLocalizedPath = (path: string, _lang: string): boolean => {
    const normalizedPath = normalizePath(path || '/');

    if (publicNoindexPaths.some((base) => isPathOrDescendant(normalizedPath, base))) {
        return true;
    }

    // These pages remain publicly accessible for trust, support, and compliance,
    // but their localized variants are not useful search landing pages.
    if (isPathOrDescendant(normalizedPath, '/about') || normalizedPath === '/support') {
        return true;
    }

    return false;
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
