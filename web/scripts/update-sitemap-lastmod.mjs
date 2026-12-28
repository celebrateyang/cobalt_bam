// Gives every sitemap URL the date its page content last changed.
//
// Bing uses <lastmod> to decide what to recrawl, so stamping every URL with the
// build date (or one fixed date) teaches it to ignore the field. After
// `vite build`, this script fingerprints each prerendered page (title, meta
// tags, canonical and the visible text of <main>), compares the fingerprint
// with seo-lastmod.json and:
//   - keeps the stored date for pages whose content did not change,
//   - sets today's date (UTC) for pages that changed or are new,
//   - rewrites <lastmod> in the built sitemap.xml files,
//   - adds changed URLs to .indexnow-pending.json for `pnpm indexnow:submit`.
//
// Commit seo-lastmod.json after a build that changed it, so the next build
// (on any machine) starts from the same dates.
//
// Usage: node scripts/update-sitemap-lastmod.mjs [--check]
//   --check  report what would change without writing anything.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const pagesDir = join(webRoot, '.svelte-kit/output/prerendered/pages');
const sitemapFiles = [
    join(pagesDir, 'sitemap.xml'),
    join(webRoot, '.svelte-kit/cloudflare/sitemap.xml'),
];
const manifestPath = join(webRoot, 'seo-lastmod.json');
const pendingPath = join(webRoot, '.indexnow-pending.json');
const checkOnly = process.argv.includes('--check');
const today = new Date().toISOString().slice(0, 10);

const decode = (value) =>
    value
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&apos;', "'")
        .replaceAll('&amp;', '&');

const readJson = (path, fallback) => {
    if (!existsSync(path)) return fallback;
    return JSON.parse(readFileSync(path, 'utf8'));
};

const htmlPathFor = (pathname) => {
    const clean = pathname.replace(/\/+$/, '');
    if (!clean) return null;
    const file = join(pagesDir, `${clean.slice(1)}.html`);
    return existsSync(file) ? file : null;
};

const pick = (html, re) => decode(html.match(re)?.[1]?.trim() ?? '');

// Only what a reader or a crawler sees as the page's content. Asset hashes,
// scripts and class names change on every build and must not count.
const fingerprint = (html) => {
    const head = [
        pick(html, /<title[^>]*>([\s\S]*?)<\/title>/),
        pick(html, /<meta[^>]+name="description"[^>]*content="([^"]*)"/),
        pick(html, /<meta[^>]+name="robots"[^>]*content="([^"]*)"/),
        pick(html, /<link[^>]+rel="canonical"[^>]*href="([^"]*)"/),
    ];
    const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? html.match(/<body[\s\S]*<\/body>/)?.[0] ?? html;
    const text = decode(
        main
            .replace(/<script[\s\S]*?<\/script>/g, ' ')
            .replace(/<style[\s\S]*?<\/style>/g, ' ')
            .replace(/<!--[\s\S]*?-->/g, ' ')
            .replace(/<[^>]+>/g, ' '),
    )
        .replace(/\s+/g, ' ')
        .trim();
    return createHash('sha256').update([...head, text].join('\n')).digest('hex').slice(0, 16);
};

const main = () => {
    if (!existsSync(sitemapFiles[0])) {
        throw new Error(`No built sitemap at ${sitemapFiles[0]}. Run vite build first.`);
    }

    const sitemap = readFileSync(sitemapFiles[0], 'utf8');
    const manifest = readJson(manifestPath, {});
    const pending = new Set(readJson(pendingPath, []));
    const changed = [];
    const nextManifest = {};

    const urlRe = /<url>([\s\S]*?)<\/url>/g;
    const patched = sitemap.replace(urlRe, (block, inner) => {
        const loc = decode(inner.match(/<loc>([\s\S]*?)<\/loc>/)?.[1]?.trim() ?? '');
        if (!loc) return block;
        const { pathname } = new URL(loc);
        const file = htmlPathFor(pathname);
        const sourceLastmod = inner.match(/<lastmod>([\s\S]*?)<\/lastmod>/)?.[1]?.trim();
        if (!file) return block;

        const hash = fingerprint(readFileSync(file, 'utf8'));
        const previous = manifest[pathname];
        let lastmod;
        if (!previous) {
            // First time this URL is seen. Without a stored fingerprint there is
            // nothing to compare with, so keep the date the route declares.
            lastmod = sourceLastmod ?? today;
            if (Object.keys(manifest).length > 0) {
                lastmod = today;
                changed.push(loc);
            }
        } else if (previous.hash !== hash) {
            lastmod = today;
            changed.push(loc);
        } else {
            lastmod = previous.lastmod;
        }
        nextManifest[pathname] = { hash, lastmod };

        const tag = `<lastmod>${lastmod}</lastmod>`;
        return sourceLastmod
            ? block.replace(/<lastmod>[\s\S]*?<\/lastmod>/, tag)
            : block.replace(/(<loc>[\s\S]*?<\/loc>)/, `$1\n        ${tag}`);
    });

    const sorted = Object.fromEntries(Object.entries(nextManifest).sort(([a], [b]) => a.localeCompare(b)));
    console.log(
        `[sitemap-lastmod] ${Object.keys(sorted).length} prerendered URLs, ${changed.length} changed since the last recorded build`,
    );
    for (const loc of changed.slice(0, 20)) console.log(`  changed: ${loc}`);
    if (changed.length > 20) console.log(`  … and ${changed.length - 20} more`);

    if (checkOnly) return;

    for (const file of sitemapFiles) {
        if (existsSync(file)) writeFileSync(file, patched);
    }
    // One line per URL keeps the committed diff readable.
    const lines = Object.entries(sorted).map(([path, entry]) => `    ${JSON.stringify(path)}: ${JSON.stringify(entry)}`);
    writeFileSync(manifestPath, `{\n${lines.join(',\n')}\n}\n`);
    for (const loc of changed) pending.add(loc);
    writeFileSync(pendingPath, `${JSON.stringify([...pending].sort(), null, 1)}\n`);
    if (pending.size) {
        console.log(`[sitemap-lastmod] ${pending.size} URLs wait for IndexNow; run pnpm indexnow:submit after deploying.`);
    }
};

main();
