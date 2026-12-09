// Clerk navigates after sign-in or sign-up, for example to the
// fallbackRedirectUrl once a Google OAuth return completes. Without router
// functions it sets window.location, which unloads the page and drops any
// download running in this tab (seen on 2026-12-09 for a 41-minute video
// interrupted 30 s after a Google sign-up). Same-origin targets go through
// SvelteKit's client router instead, so the document and queue stay alive.

export type ClerkNavigate = (to: string) => Promise<unknown> | void;

type Deps = {
    goto: (url: string, options: { replaceState: boolean; noScroll: boolean; keepFocus: boolean }) => Promise<unknown>;
    location: Pick<Location, "href" | "assign" | "replace">;
};

export const createClerkNavigate = (deps: Deps, replace: boolean): ClerkNavigate => (to: string) => {
    let target: URL;
    try {
        target = new URL(to, deps.location.href);
    } catch {
        return replace ? deps.location.replace(to) : deps.location.assign(to);
    }

    const current = new URL(deps.location.href);
    if (target.origin !== current.origin) {
        return replace ? deps.location.replace(target.href) : deps.location.assign(target.href);
    }

    return deps.goto(`${target.pathname}${target.search}${target.hash}`, {
        replaceState: replace,
        noScroll: true,
        keepFocus: true,
    }).catch(() => {
        // A path SvelteKit cannot route still has to be reached.
        if (replace) deps.location.replace(target.href);
        else deps.location.assign(target.href);
    });
};
