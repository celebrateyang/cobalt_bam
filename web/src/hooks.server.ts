import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit';
import { building } from '$app/environment';
import { agentDiscoveryLinkHeader } from '$lib/seo/agent-discovery';

import { getPreferredLanguage, getRequestCountry, isLangPrefixedPath } from '$lib/seo/language-routing';
import {
    getLegacyRedirectTarget,
    getLocalizedRoute,
    shouldNoindexLocalizedPath,
} from '$lib/seo/indexing';

const shouldSkipLangRedirect = (pathname: string) => {
    if (pathname === '/') return true;
    if (pathname === '/agents') return true;
    if (pathname === '/sitemap.xml') return true;
    if (pathname === '/version.json') return true;
    if (pathname.startsWith('/api')) return true;
    if (pathname.startsWith('/_app')) return true;
    if (pathname.startsWith('/cdn-cgi')) return true;

    const lastSegment = pathname.split('/').at(-1) ?? '';
    if (lastSegment.includes('.')) return true;

    return false;
};

export const handle: Handle = async ({ event, resolve }) => {
    const pathname = event.url.pathname;
    const localizedRoute = getLocalizedRoute(pathname);
    const documentLanguage = localizedRoute?.lang ?? 'en';
    // Keep utm_source and other parameters across redirects so analytics keeps
    // the visit's source. Prerendering forbids reading url.search (and has none).
    const search = building ? '' : event.url.search;
    const isNavigationRequest =
        event.request.method === 'GET' || event.request.method === 'HEAD';

    if (isNavigationRequest) {
        const legacyRedirectTarget = getLegacyRedirectTarget(pathname);
        if (legacyRedirectTarget) throw redirect(308, `${legacyRedirectTarget}${search}`);
    }

    if (
        isNavigationRequest &&
        !shouldSkipLangRedirect(pathname) &&
        !isLangPrefixedPath(pathname)
    ) {
        throw redirect(302, `/${getPreferredLanguage({
            cookieHeader: event.request.headers.get('cookie'),
            acceptLanguage: event.request.headers.get('accept-language'),
            country: getRequestCountry(event.request),
            userAgent: event.request.headers.get('user-agent'),
        })}${pathname}${search}`);
    }

    const response = await resolve(event, {
        transformPageChunk: ({ html }) =>
            html.replace('__FSV_DOCUMENT_LANGUAGE__', documentLanguage)
                .replace('__FSV_DOCUMENT_DIRECTION__', documentLanguage === 'fa' ? 'rtl' : 'ltr'),
    });
    if (
        localizedRoute &&
        shouldNoindexLocalizedPath(localizedRoute.path, localizedRoute.lang)
    ) {
        response.headers.set('X-Robots-Tag', 'noindex, follow');
    }

    // HTTP-only crawlers can discover the same guide linked from the HTML head.
    if (response.headers.get('Content-Type')?.includes('text/html')) {
        const existingLinks = response.headers.get('Link');
        response.headers.set('Link', existingLinks ? `${existingLinks}, ${agentDiscoveryLinkHeader}` : agentDiscoveryLinkHeader);
    }

    // Apply COOP/COEP headers to enable SharedArrayBuffer for libav.
    // Third-party embeds and payment SDKs need normal cross-origin behavior.
    const isAccountPage = /^\/[a-z]{2}\/account(?:\/|$)/.test(pathname);
    if (!pathname.includes('youtube-video-downloader') && !isAccountPage) {
        response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        response.headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    }

    return response;
};
