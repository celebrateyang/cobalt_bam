import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { compile, preprocess } from 'svelte/compiler';
import * as svelteInternal from 'svelte/internal';
import * as svelte from 'svelte';
import * as svelteStore from 'svelte/store';

// Load the real route/data modules without a production build or network calls.
// Framework context and components absent from the initial SEO HTML are stubbed.
const root = fileURLToPath(new URL('../', import.meta.url));
const cache = new Map();
const testPage = svelteStore.writable({ params: { lang: 'en' }, url: new URL('https://freesavevideo.online/en/faq') });
const testTranslations = svelteStore.writable(key => key);
const framework = {
    '$env/static/public': {},
    '@sveltejs/kit': {
        redirect(status, location) { throw Object.assign(new Error('redirect'), { status, location }); },
        error(status, message) { throw Object.assign(new Error(message), { status }); },
    },
    'svelte/internal': svelteInternal,
    svelte,
    'svelte/store': svelteStore,
    '$app/stores': { page: testPage },
    '$app/environment': { browser: false, dev: false, building: false },
    '$lib/i18n/translations': { t: testTranslations },
    '$components/save/SupportedServices.svelte': { __esModule: true, default: svelteInternal.create_ssr_component(() => '') },
    // The subtitle control only appears after a user selects a video; it is not part of the initial SEO HTML.
    '$components/save/SubtitleDownload.svelte': { __esModule: true, default: svelteInternal.create_ssr_component(() => '') },
};

function evaluate(source, filename) {
    const js = ts.transpileModule(source, { compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
    } }).outputText;
    const module = { exports: {} };
    const require = name => {
        if (name in framework) return framework[name];
        const target = name.startsWith('$lib/') ? resolve(root, 'src/lib', name.slice(5))
            : name.startsWith('$i18n/') ? resolve(root, 'i18n', name.slice(6))
            : resolve(dirname(filename), name);
        return load(target);
    };
    new Function('require', 'module', 'exports', js)(require, module, module.exports);
    return module.exports;
}

function load(filename) {
    filename = resolve(root, filename);
    if (!existsSync(filename)) filename += '.ts';
    if (!cache.has(filename)) {
        const source = readFileSync(filename, 'utf8');
        cache.set(filename, filename.endsWith('.json') ? JSON.parse(source) : evaluate(source, filename));
    }
    return cache.get(filename);
}

async function component(file) {
    const filename = resolve(root, file);
    const source = readFileSync(filename, 'utf8');
    const processed = await preprocess(source, {
        script: ({ content, attributes }) => attributes.lang === 'ts' ? {
            code: ts.transpileModule(content, { compilerOptions: {
                target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
                verbatimModuleSyntax: true,
            } }).outputText,
        } : undefined,
    }, { filename });
    return evaluate(compile(processed.code, { filename, generate: 'ssr' }).js.code, filename).default;
}

// Preload real nested components for this synchronous SSR module loader.
framework['$components/save/InlineDownloader.svelte'] = { __esModule: true, default: await component('src/components/save/InlineDownloader.svelte') };
framework['$components/learn/AlternativeArticle.svelte'] = { __esModule: true, default: await component('src/components/learn/AlternativeArticle.svelte') };
framework['$components/save/GoogleDriveDownloadForm.svelte'] = { __esModule: true, default: await component('src/components/save/GoogleDriveDownloadForm.svelte') };
framework['$components/save/AparatDownloadForm.svelte'] = { __esModule: true, default: await component('src/components/save/AparatDownloadForm.svelte') };
framework['$components/aparat/AparatDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/aparat/AparatDownloadPage.svelte') };
framework['$components/save/SupportLink.svelte'] = { __esModule: true, default: await component('src/components/save/SupportLink.svelte') };
framework['$components/social/PlatformDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/social/PlatformDownloadPage.svelte') };
framework['$components/social/ThreadsDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/social/ThreadsDownloadPage.svelte') };
framework['$components/social/RutubeDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/social/RutubeDownloadPage.svelte') };
framework['$components/youtube/YouTubeDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/youtube/YouTubeDownloadPage.svelte') };
framework['$components/suno/SunoDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/suno/SunoDownloadPage.svelte') };
framework['$components/wechat/WechatChannelsDownloadPage.svelte'] = { __esModule: true, default: await component('src/components/wechat/WechatChannelsDownloadPage.svelte') };
for (const name of ['SourceDownloadForm', 'RedditDownloadPage', 'PinterestDownloadPage']) {
    framework[`$components/social/${name}.svelte`] = { __esModule: true, default: await component(`src/components/social/${name}.svelte`) };
}

function setTestLocale(lang, path = 'faq') {
    testPage.set({ params: { lang }, url: new URL(`https://freesavevideo.online/${lang}/${path}`) });
    testTranslations.set(key => {
        const [namespace, ...parts] = key.split('.');
        const resource = load(`i18n/${lang}/${namespace}.json`);
        const dottedKey = parts.join('.');
        return resource[dottedKey] ?? parts.reduce((value, part) => value?.[part], resource) ?? key;
    });
}

framework['$components/home/PlatformMark.svelte'] = {
    __esModule: true,
    default: await component('src/components/home/PlatformMark.svelte'),
};

const escapeText = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const routes = load('src/lib/seo/route-locales.ts');
const links = load('src/lib/seo/internal-links.ts');
const { supportedLanguages } = load('src/lib/seo/language-routing.ts');
const { seoLandingSlugs, getSeoLandingPage, getSeoLandingLocale } = load('src/lib/seo/landing-pages.ts');

test('focused platform forms accept source pages and reject lookalikes, feeds and cross-platform input', () => {
    const { parsePlatformDownloadInput: parse } = load('src/lib/seo/platform-download-input.ts');
    const inputs = {
        loom: ['https://www.loom.com/share/aa3d8b08bee74d05af5b42989e9f33e9', 'https://loom.com/embed/aa3d8b08bee74d05af5b42989e9f33e9', 'https://www.loom.com/share/Meet-AI-workflows-aa3d8b08bee74d05af5b42989e9f33e9?sid=test'],
        tumblr: ['https://www.tumblr.com/example-blog/696499862852780032', 'https://example-blog.tumblr.com/post/696499862852780032/a-video', 'https://www.tumblr.com/blog/view/example-blog/696499862852780032', 'https://tumblr.com/example-blog/696499862852780032/title?source=share'],
        rutube: ['https://rutube.ru/video/0123456789abcdef0123456789abcdef/', 'https://rutube.ru/shorts/0123456789abcdef0123456789abcdef/', 'https://rutube.ru/play/embed/0123456789abcdef0123456789abcdef'],
        bluesky: ['https://bsky.app/profile/example.bsky.social/post/3abc123', 'https://bsky.app/profile/did:plc:abc123/post/3abc123', 'https://bsky.app/profile/example.com/post/3abc123'],
        vk: ['https://vk.com/video-123456_456789', 'https://m.vkvideo.ru/clip-123456_456789', 'https://vk.ru/video123456_456789?list=test'],
        threads: ['https://www.threads.com/@user/post/ABC_123', 'https://threads.net/@user/post/ABC_123', 'https://threads.com/t/ABC_123', 'https://www.threads.com/share/ABC_123'],
        streamable: ['https://streamable.com/abc123', 'https://streamable.com/e/abc123', 'https://streamable.com/o/abc123', 'https://streamable.com/s/abc123'],
        twitch: ['https://clips.twitch.tv/AValidClip-Slug123', 'https://www.twitch.tv/channel/clip/AValidClip-Slug123'],
    };
    const invalid = {
        loom: ['https://loom.com/share/folder/aa3d8b08bee74d05af5b42989e9f33e9', 'https://loom.com/workspace/123', 'https://loom.com/share/not-a-video', 'https://cdn.loom.com/video.mp4'],
        tumblr: ['https://www.tumblr.com/dashboard', 'https://example-blog.tumblr.com/', 'https://www.tumblr.com/tagged/video', 'https://media.tumblr.com/post/123', 'https://evil.example/tumblr.com/example/123', 'https://sub.example.tumblr.com/post/123'],
        rutube: ['https://rutube.ru/channel/123', 'https://rutube.ru/plst/123', 'https://rutube.ru/video/shortid', 'https://rutube.ru/video/private/0123456789abcdef0123456789abcdef'],
        bluesky: ['https://bsky.app/profile/example.bsky.social', 'https://video.bsky.app/watch/abc/video.m3u8', 'https://example.com/profile/user/post/123'],
        vk: ['https://vk.com/wall-123_456', 'https://vkvideo.ru/@user', 'https://vk.com/clips123', 'https://vk.com/video123'],
        threads: ['https://threads.com/@user', 'https://threads.com/', 'https://cdninstagram.com/video.mp4'],
        streamable: ['https://streamable.com/upload', 'https://streamable.com/login', 'https://streamable.com/123456789', 'https://cdn.streamable.com/video.mp4'],
        twitch: ['https://twitch.tv/channel', 'https://twitch.tv/videos/1234', 'https://clips.twitch.tv/embed?clip=test', 'https://twitch.tv/channel/clips'],
    };
    for (const [platform, urls] of Object.entries(inputs)) {
        for (const url of urls) {
            assert.equal(parse(platform, url), url, `${platform}: ${url}`);
            assert.equal(parse(platform, `Share: ${url}`), url);
            const lookalike = new URL(url); lookalike.hostname += '.example.com';
            const credentials = new URL(url); credentials.username = 'example';
            for (const bad of [lookalike.href, credentials.href, url + ' ' + url, url.replace('https:', 'ftp:'), url.replace(new URL(url).host, new URL(url).host + ':8443')]) assert.equal(parse(platform, bad), null, bad);
            for (const other of Object.keys(inputs).filter(other => other !== platform)) assert.equal(parse(other, url), null, `${other}: ${url}`);
        }
        for (const url of invalid[platform]) assert.equal(parse(platform, url), null, url);
    }
});

test('WeChat Channels landing renders its own downloader, citeable answer and matching schema in zh and en', async () => {
    const { shouldNoindexLocalizedPath } = load('src/lib/seo/indexing.ts');
    assert.deepEqual(routes.getDownloadSeoLanguages('wechat-channels-video-downloader'), ['en', 'zh']);
    assert.equal(shouldNoindexLocalizedPath('/download/wechat-channels-video-downloader', 'zh'), false);
    assert.equal(shouldNoindexLocalizedPath('/download/wechat-channels-video-downloader', 'en'), false);
    for (const lang of ['zh', 'en']) {
        setTestLocale(lang, 'download/wechat-channels-video-downloader');
        const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
        const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
        const data = await loader.load({ params: { lang, slug: 'wechat-channels-video-downloader' } });
        const rendered = detail.render({ data });
        const locale = getSeoLandingLocale(data.landing, lang);
        assert(rendered.html.includes('id="wcp-url"'), lang);
        assert(rendered.html.includes('weixin.qq.com/sph/'), lang);
        assert(!rendered.html.includes('hero-omnibox'), lang);
        assert.equal((rendered.html.match(/<h1[\s>]/g) || []).length, 1, lang);
        assert(rendered.html.includes(escapeText(locale.quickAnswer)), lang);
        assert(rendered.html.includes(`datetime="${locale.reviewedAt}"`), lang);
        const schema = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
        const faq = schema.find(item => item['@type'] === 'FAQPage');
        assert.equal(faq.mainEntity.length, locale.faqs.length, lang);
        for (const item of faq.mainEntity) {
            assert(rendered.html.includes(escapeText(item.name)), item.name);
            assert(rendered.html.includes(escapeText(item.acceptedAnswer.text)), item.name);
        }
        const howTo = schema.find(item => item['@type'] === 'HowTo');
        for (const step of howTo.step) assert(rendered.html.includes(escapeText(step.text)), step.text);
        const app = schema.find(item => item['@type'] === 'WebPage').mainEntity;
        assert.equal(app.offers, undefined, 'points may apply, so the page must not claim a free offer');
        for (const feature of app.featureList) assert(rendered.html.includes(escapeText(feature)), feature);
    }
});

test('Suno landing renders its audio-first form and matching SEO facts', async () => {
    setTestLocale('en', 'download/suno-downloader');
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const data = await loader.load({ params: { lang: 'en', slug: 'suno-downloader' } });
    const rendered = detail.render({ data });
    assert(rendered.html.includes('id="suno-url"'));
    assert(rendered.html.includes('Download audio'));
    assert(rendered.html.includes('Audio format'));
    assert(rendered.html.includes('separate original Suno export'));
    assert(!rendered.html.includes('hero-omnibox'));
    const schema = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
    const howTo = schema.find(item => item['@type'] === 'HowTo');
    for (const step of howTo.step) assert(rendered.html.includes(escapeText(step.text)));
});

test('Threads landing renders localized content and metadata for each supported language', async () => {
    const { threadsLocales } = load('src/lib/seo/threads-locales.ts');
    const { threadsGuidance } = load('src/lib/seo/threads-guidance.ts');
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    assert.deepEqual(Object.keys(threadsLocales).sort(), [...supportedLanguages].sort());
    assert.deepEqual(Object.keys(threadsGuidance).sort(), [...supportedLanguages].sort());
    for (const lang of supportedLanguages) {
        setTestLocale(lang, 'download/threads-video-downloader');
        const data = await loader.load({ params: { lang, slug: 'threads-video-downloader' } });
        const rendered = detail.render({ data });
        const copy = threadsLocales[lang];
        const guidance = threadsGuidance[lang];
        for (const text of [copy.label, copy.action, copy.hint, copy.mediaTitle, copy.linkDescription]) {
            assert(rendered.html.includes(escapeText(text)), `${lang}: ${text}`);
        }
        for (const text of [guidance.title, guidance.iphone, guidance.android, guidance.troubleshootingTitle, guidance.troubleshooting, guidance.accountTitle, guidance.account]) {
            assert(rendered.html.includes(escapeText(text)), `${lang}: missing localized guidance`);
        }
        if (lang !== 'en') {
            assert(rendered.html.includes(escapeText(copy.h1)), lang);
            assert(rendered.head.includes(escapeText(copy.title)), lang);
            assert(rendered.head.includes(escapeText(copy.description)), lang);
            assert(!rendered.html.includes('Start with the post link.'), lang);
        }
    }
    setTestLocale('en');
});

test('Suno has complete localized pages and matching FAQ and HowTo schema', async () => {
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const { sunoLocales } = load('src/lib/seo/suno-locales.ts');
    assert.deepEqual([...routes.getDownloadSeoLanguages('suno-downloader')].sort(), [...supportedLanguages].sort());
    for (const lang of supportedLanguages) {
        setTestLocale(lang, 'download/suno-downloader');
        const data = await loader.load({ params: { lang, slug: 'suno-downloader' } });
        const content = getSeoLandingLocale(data.landing, lang);
        const rendered = detail.render({ data });
        const schema = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
        assert(rendered.head.includes(escapeText(content.metaTitle)), lang);
        assert(rendered.html.includes(escapeText(content.faqs[0].q)), lang);
        assert.equal(schema.find(item => item['@type'] === 'FAQPage').mainEntity[0].acceptedAnswer.text, content.faqs[0].a, lang);
        for (const step of schema.find(item => item['@type'] === 'HowTo').step) assert(rendered.html.includes(escapeText(step.text)), lang);
        if (lang !== 'en') {
            assert.equal(sunoLocales[lang].ui.length, 56, lang);
            assert(rendered.html.includes(escapeText(sunoLocales[lang].ui[24])) === false, lang); // validation appears only after submission
            assert(rendered.html.includes(escapeText(sunoLocales[lang].ui[22])), lang);
            assert.notEqual(content.metaTitle, getSeoLandingLocale(data.landing, 'en').metaTitle, lang);
        }
    }
});

test('the long YouTube video page accepts one video and is linked from the YouTube page', async () => {
    const { parsePlatformDownloadInput: parse } = load('src/lib/seo/platform-download-input.ts');
    const video = 'https://www.youtube.com/watch?v=abcdefghi_1';
    for (const value of [video, 'https://youtu.be/abcdefghi_1?si=share', 'https://m.youtube.com/watch?list=PL123&v=abcdefghi_1&t=90', 'https://www.youtube.com/live/abcdefghi_1?feature=share', 'Look: ' + video]) {
        assert.equal(parse('youtube-long', value), video, value);
    }
    for (const value of ['', 'https://www.youtube.com/@channel', 'https://www.youtube.com/playlist?list=PL1234567890', 'https://www.youtube.com/watch?v=short', 'https://youtube.com.evil.test/watch?v=abcdefghi_1', 'https://user:pass@youtu.be/abcdefghi_1']) {
        assert.equal(parse('youtube-long', value), null, value);
    }
    const page = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    for (const lang of ['en', 'de']) {
        const rendered = page.render({ data: await loader.load({ params: { lang, slug: 'youtube-download' } }) });
        assert.equal(rendered.html.includes('/en/download/youtube-long-video-downloader'), lang === 'en', lang);
    }
});

test('focused landing pages have usable SSR, accurate schemas and deliberate locale routes', async () => {
    const { platformDownloadConfigs } = load('src/lib/seo/platform-download-landings.ts');
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const { capabilityServices } = load('src/lib/seo/capabilities.ts');
    const xml = await load('src/routes/sitemap.xml/+server.ts').GET().text();
    assert.equal(platformDownloadConfigs.length, 14);
    for (const config of platformDownloadConfigs) {
        assert(capabilityServices.some(item => item.landingSlug === config.slug), config.slug);
        assert.deepEqual(routes.getDownloadSeoLanguages(config.slug).sort(), [...config.languages].sort());
        for (const lang of config.languages) {
            setTestLocale(lang, `download/${config.slug}`);
            const data = await loader.load({ params: { lang, slug: config.slug } });
            const content = getSeoLandingLocale(data.landing, lang);
            const rendered = detail.render({ data });
            assert(rendered.html.includes(`id="${config.id}-source-url"`));
            assert(!rendered.html.includes('hero-omnibox'));
            assert(!rendered.html.includes('class="services"'));
            assert.doesNotMatch(rendered.html, /unlimited|guaranteed|no registration/i);
            if (!['threads', 'rutube'].includes(config.id)) assert.doesNotMatch(rendered.html, /credits?|pricing|points/i);
            if (content.quickAnswer) {
                assert(rendered.html.includes(escapeText(content.quickAnswer)));
                assert(rendered.html.includes(`<time datetime="${content.reviewedAt}">${content.reviewedAt}</time>`));
                assert(rendered.html.includes(`href="/${lang}/about/general" rel="author"`));
                for (const related of data.relatedPages) assert(rendered.html.includes(`href="/${lang}/download/${related.slug}"`));
                for (const guide of data.relatedLearnPages) assert(rendered.html.includes(`href="/en/learn/${guide.slug}"`));
                for (const source of content.sources) {
                    assert(rendered.html.includes(`href="${source.href}"`));
                    assert(rendered.html.includes(escapeText(source.note)));
                }
                const service = capabilityServices.find(item => item.landingSlug === config.slug);
                // The long-video check has no public sample to link.
                const check = config.id === 'youtube-long' ? load('src/lib/seo/youtube-long-landing.ts').youtubeLongVideoCheck : service.validation;
                // The English evidence text is rendered verbatim; translated pages restate it in their own language.
                if (lang === 'en') {
                    assert(rendered.html.includes(escapeText(check.summary)));
                    assert(rendered.html.includes(escapeText(check.scope)));
                }
                const context = load('src/lib/seo/llms.ts').buildLlmsFullText();
                if (check.sourceUrl) assert(rendered.html.includes(`href="${check.sourceUrl}"`));
                assert(context.includes(check.summary));
                assert(context.includes(check.scope));
                assert.doesNotMatch(rendered.html, /sign[ -]?in|log[ -]?in|registration/i);
            }
            for (const text of [content.h1, content.lede, ...content.steps, ...content.features, ...content.faqs.map(item => item.a), ...content.sections.flatMap(item => item.paragraphs)]) assert(rendered.html.includes(escapeText(text)), `${config.slug}/${lang}: ${text}`);
            const schema = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
            const application = schema.find(item => item['@type'] === 'WebPage').mainEntity;
            assert.equal(application.offers, undefined);
            assert(!application.knowsAbout.includes('playlist download'));
            assert(!application.knowsAbout.includes('batch download'));
            assert.deepEqual(application.featureList, content.features);
            assert.equal(schema.find(item => item['@type'] === 'HowTo').totalTime, undefined);
            assert.deepEqual(schema.find(item => item['@type'] === 'FAQPage').mainEntity.map(item => item.acceptedAnswer.text), content.faqs.map(item => item.a));
            assert.equal(
                xml.includes(`<loc>https://freesavevideo.online/${lang}/download/${config.slug}</loc>`),
                (lang === 'en' && !['loom', 'tumblr'].includes(config.id))
                    || (lang === 'zh' && ['cctv', 'kugou'].includes(config.id))
                    || (lang === 'ru' && config.id === 'ok')
                    || (lang === 'ja' && config.id === 'niconico'),
                `${config.slug} must respect the index-focus sitemap selection`,
            );
            const directory = await load('src/routes/[lang]/download/+page.ts').load({ params: { lang } });
            assert(directory.cards.some(item => item.slug === config.slug));
        }
        for (const lang of supportedLanguages.filter(lang => !config.languages.includes(lang))) {
            assert(!loader.entries().some(item => item.slug === config.slug && item.lang === lang));
            assert(!xml.includes(`<loc>https://freesavevideo.online/${lang}/download/${config.slug}</loc>`));
            await assert.rejects(loader.load({ params: { lang, slug: config.slug } }), error => error.status === 308 && error.location === `/en/download/${config.slug}`);
        }
    }
    setTestLocale('en');
});

test('RUTUBE has dedicated localized pages and matching source, phone and FAQ guidance', async () => {
    const slug = 'rutube-video-downloader';
    const landing = getSeoLandingPage(slug);
    const { rutubeLocales } = load('src/lib/seo/rutube-locales.ts');
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const xml = await load('src/routes/sitemap.xml/+server.ts').GET().text();
    assert.deepEqual(routes.getDownloadSeoLanguages(slug), [...supportedLanguages]);
    assert.deepEqual(Object.keys(rutubeLocales).sort(), [...supportedLanguages].sort());
    for (const lang of supportedLanguages) {
        setTestLocale(lang, `download/${slug}`);
        const content = landing.locales[lang];
        const copy = rutubeLocales[lang];
        const rendered = detail.render({ data: await loader.load({ params: { lang, slug } }) });
        assert.match(rendered.html, /class="rutube-page(?:\s|\")/, lang);
        for (const value of [copy.label, copy.action, copy.hint, copy.iphone, copy.android, copy.linkDescription, ...content.faqs.map(faq => faq.a)]) {
            assert(rendered.html.includes(escapeText(value)), `${lang}: ${value}`);
        }
        assert(rendered.head.includes(escapeText(content.metaTitle)), lang);
        // Index focus: only the English variant is indexable and listed.
        assert.equal(xml.includes(`<loc>https://freesavevideo.online/${lang}/download/${slug}</loc>`), lang === 'en', lang);
        assert.equal(xml.includes(`hreflang="${lang}" href="https://freesavevideo.online/${lang}/download/${slug}"`), lang === 'en', lang);
        if (lang !== 'en') assert.notEqual(content.lede, landing.locales.en.lede, lang);
    }
    setTestLocale('en');
});

test('Aparat has real English and Persian pages without inventing Persian app routes', () => {
    const slug = 'aparat-video-downloader';
    assert.deepEqual(routes.getDownloadSeoLanguages(slug), ['en', 'fa']);
    assert.equal(links.isDownloadAvailableInLanguage(slug, 'zh'), false);
    assert.equal(links.isDownloadAvailableInLanguage('youtube-download', 'fa'), false);
    const routing = load('src/lib/seo/language-routing.ts');
    const indexing = load('src/lib/seo/indexing.ts');
    const path = '/fa/download/aparat-video-downloader';
    assert.equal(routing.isLangPrefixedPath(path), true);
    assert.deepEqual(indexing.getLocalizedRoute(path), { lang: 'fa', path: '/download/aparat-video-downloader' });
    assert.equal(indexing.getLocalizedRoute('/fa/download/youtube-download'), null);
    // Aparat is an Iranian platform, so its Persian page keeps its own indexing.
    assert.equal(indexing.shouldNoindexLocalizedPath('/download/aparat-video-downloader', 'fa'), false);
    assert.equal(indexing.shouldNoindexLocalizedPath('/download/aparat-video-downloader', 'en'), false);
});

test('Aparat input accepts page links while rejecting lookalikes, credentials and media URLs', () => {
    const { parseAparatInput: parse } = load('src/lib/seo/aparat-input.ts');
    assert.equal(parse('https://www.aparat.com/shorts/2112380547795222528?ref=share').url, 'https://www.aparat.com/shorts/2112380547795222528');
    assert.equal(parse('https://www.aparat.com/playlist/531891').playlist, true);
    assert.deepEqual(parse('https://www.aparat.com/v/7R9YB?playlist=531891'), {
        url: 'https://www.aparat.com/playlist/531891', playlist: true,
    });
    for (const input of ['https://aparat.com.evil.test/v/test', 'https://user:pass@aparat.com/v/test',
        'https://aparat.com:9000/v/test', 'https://aparat.com/channel', 'https://cdn.asset.aparat.com/test.mp4', 'https://aparat.com/shorts/not-a-number']) {
        assert.equal(parse(input), null, input);
    }
});

test('homepage sends Aparat playlist links to expansion before the single-video handler', () => {
    const { parseAparatInput } = load('src/lib/seo/aparat-input.ts');
    const source = readFileSync(resolve(root, 'src/components/save/Omnibox.svelte'), 'utf8');
    const gate = source.match(/\/\/ Only expand for services[^\n]*\n\s*if\s*\(([\s\S]*?)\)\s*\{/)[1];
    const bypassExpansion = new Function('url', 'parseAparatInput',
        'isBilibiliUrl', 'isDouyinUrl', 'isTikTokUrl', 'isYouTubePlaylistCandidateUrl', 'isPodcastFeedCandidateUrl',
        `return (${gate});`);
    const bypass = url => bypassExpansion(url, parseAparatInput, ...Array(5).fill(() => false));
    assert.equal(bypass('https://www.aparat.com/playlist/531891'), false);
    assert.equal(bypass('https://www.aparat.com/v/7R9YB?playlist=531891'), false);
    assert.equal(bypass('https://www.aparat.com/v/7R9YB'), true);
    assert.equal(bypass('https://www.aparat.com/shorts/2112380547795222528'), true);
    assert.equal(bypass('https://aparat.com.evil.test/playlist/531891'), true);
});

test('Aparat SSR localizes the whole landing and exposes honest matching machine-readable facts', async () => {
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const landing = getSeoLandingPage('aparat-video-downloader');
    for (const lang of ['en', 'fa']) {
        setTestLocale(lang, 'download/aparat-video-downloader');
        const content = getSeoLandingLocale(landing, lang);
        const rendered = detail.render({ data: { lang, slug: landing.slug, landing, guideSlug: null, relatedPages: [], relatedLearnPages: [] } });
        assert.ok(rendered.html.includes(escapeText(content.h1)));
        assert.equal((rendered.html.match(/<h1\b/g) || []).length, 1);
        assert.ok(rendered.html.includes(`dir="${lang === 'fa' ? 'rtl' : 'ltr'}"`));
        assert.ok(rendered.html.includes('id="aparat-url"'));
        assert.ok(rendered.html.includes('dir="ltr"'));
        assert.ok(rendered.html.includes('/fa/download/aparat-video-downloader'));
        for (const faq of content.faqs) assert.ok(rendered.html.includes(escapeText(faq.a)));
        const data = [...rendered.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, text]) => JSON.parse(text));
        assert.equal(data.length, 1);
        const graph = data[0]['@graph'];
        assert.equal(graph.find(item => item['@type'] === 'WebPage').inLanguage, lang);
        assert.equal(graph.find(item => item['@type'] === 'WebPage').dateModified, '2026-10-25');
        assert.deepEqual(graph.find(item => item['@type'] === 'FAQPage').mainEntity.map(item => item.acceptedAnswer.text), content.faqs.map(item => item.a));
        assert.equal(graph.find(item => item['@type'] === 'WebApplication').offers, undefined);
        assert.equal(graph.find(item => item['@type'] === 'WebApplication').aggregateRating, undefined);
        assert.ok(!rendered.head.includes('"totalTime"'));
    }
});

test('social source inputs reject unrelated sites, feeds, resource URLs and batches', () => {
    const { parseSocialDownloadInput: parse } = load('src/lib/seo/social-download-input.ts');
    assert.equal(parse('reddit', 'https://www.reddit.com/r/videos/comments/abc123/a_title/'), 'https://www.reddit.com/r/videos/comments/abc123/a_title/');
    assert.equal(parse('reddit', 'https://old.reddit.com/comments/abc123'), 'https://old.reddit.com/comments/abc123');
    assert.equal(parse('reddit', 'https://www.reddit.com/r/videos/s/AbC123'), 'https://www.reddit.com/r/videos/s/AbC123');
    assert.equal(parse('reddit', 'https://redd.it/abc123'), 'https://redd.it/abc123');
    assert.equal(parse('pinterest', 'https://www.pinterest.com/pin/1129136937861945132/'), 'https://www.pinterest.com/pin/1129136937861945132/');
    assert.equal(parse('pinterest', 'https://pin.it/AbC123'), 'https://pin.it/AbC123');
    assert.equal(parse('pinterest', 'https://www.pinterest.ca/pin/70437485604616/'), 'https://www.pinterest.ca/pin/70437485604616/');
    assert.equal(parse('pinterest', 'https://www.pinterest.com/pin/a-video--1129136937861945132/'), 'https://www.pinterest.com/pin/a-video--1129136937861945132/');
    for (const platform of ['reddit', 'pinterest']) {
        for (const value of ['https://reddit.com.evil.test/comments/abc123', 'https://pinterest.com.evil.test/pin/123/', 'https://user:pass@reddit.com/comments/abc123', 'https://www.reddit.com/r/videos/', 'https://www.pinterest.com/person/board/', 'https://v.redd.it/abc123/DASH_720.mp4', 'https://i.pinimg.com/image.jpg', 'javascript:alert(1)', 'https://redd.it/abc123 https://pin.it/AbC123']) {
            assert.equal(parse(platform, value), null, `${platform}: ${value}`);
        }
    }
});

test('Reddit and Pinterest SSR expose distinct usable pages and only their visible claims in every locale', async () => {
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    for (const [slug, platform] of [['reddit-video-download', 'reddit'], ['pinterest-video-download', 'pinterest']]) {
        const landing = getSeoLandingPage(slug);
        for (const lang of routes.getDownloadSeoLanguages(slug)) {
            const content = getSeoLandingLocale(landing, lang);
            assert.equal(content.faqs.length, 3, `${slug}/${lang}`);
            assert.equal(content.facts.length, 3);
            if (lang !== 'en') {
                assert.notEqual(content.lede, landing.locales.en.lede, lang);
                assert.notEqual(content.facts[0], landing.locales.en.facts[0], lang);
            }
            setTestLocale(lang, `download/${slug}`);
            const result = detail.render({ data: { lang, slug, landing, guideSlug: null, relatedPages: [], relatedLearnPages: [] } });
            assert(result.html.includes(`class="${platform}-page `));
            assert(result.html.includes(`id="${platform}-source-url"`));
            assert(!result.html.includes('class="services"'));
            assert(!result.html.includes('hero-omnibox'));
            for (const text of [content.h1, content.lede, ...content.facts, ...content.faqs.map(faq => faq.a)]) {
                assert(result.html.includes(escapeText(text)), `${slug}/${lang}: ${text}`);
            }
            const schema = [...result.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
            const application = schema.find(item => item['@type'] === 'WebPage').mainEntity;
            assert.deepEqual(application.featureList, content.features);
            assert(!application.knowsAbout.includes('playlist download'));
            assert(!application.knowsAbout.includes('batch download'));
            assert.equal(application.offers, undefined);
            assert.equal(schema.find(item => item['@type'] === 'HowTo').totalTime, undefined);
            assert.deepEqual(schema.find(item => item['@type'] === 'FAQPage').mainEntity.map(item => item.acceptedAnswer.text), content.faqs.map(faq => faq.a));
        }
    }
});

test('Dailymotion landing is fully localized in every supported language with accurate download limits', async () => {
    const slug = 'dailymotion-video-downloader';
    assert.deepEqual(routes.getDownloadSeoLanguages(slug), [...supportedLanguages]);
    assert(links.featuredDownloadLinks.some(item => item.slug === slug));
    const detail = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const landing = getSeoLandingPage(slug);
    const { dailymotionUiLocales } = load('src/lib/seo/dailymotion-ui.ts');
    assert.deepEqual(Object.keys(landing.locales).sort(), [...supportedLanguages].sort());
    assert.deepEqual(Object.keys(dailymotionUiLocales).sort(), [...supportedLanguages].sort());
    for (const lang of supportedLanguages) {
        const content = landing.locales[lang];
        const ui = dailymotionUiLocales[lang];
        assert.deepEqual(getSeoLandingLocale(landing, lang).faqs, content.faqs);
        assert.equal(content.faqs.length, 6, lang);
        assert.equal(content.steps.length, 4, lang);
        assert.equal(content.supportedLinks.length, 3, lang);
        if (lang !== 'en') {
            assert.notEqual(content.lede, landing.locales.en.lede, lang);
            for (const faq of content.faqs) assert(!landing.locales.en.faqs.some(item => item.a === faq.a), lang);
        }
        setTestLocale(lang, `download/${slug}`);
        const result = detail.render({ data: { lang, slug, landing, guideSlug: null, relatedPages: [], relatedLearnPages: [] } });
        assert(result.html.includes('id="dailymotion-url"'));
        assert(result.html.includes('name="u"'));
        assert(result.html.includes(escapeText(landing.locales[lang].h1)));
        assert(result.html.includes(escapeText(landing.locales[lang].faqs[2].a)), lang);
        for (const label of [ui.urlLabel, ui.continueLabel, ui.exampleTitle, ui.formatsTitle]) {
            assert(result.html.includes(escapeText(label)), `${lang}: ${label}`);
        }
        assert(result.head.includes(escapeText(content.metaTitle)), lang);
        if (lang !== 'en') {
            assert(!result.html.includes('Continue to download'), lang);
            assert(!result.html.includes('Supported video URL formats'), lang);
        }
        if (lang === 'fr') {
            assert(result.html.includes('Liens vid\u00e9o compatibles'));
            assert(result.html.includes('Continuer le t\u00e9l\u00e9chargement'));
            assert(!result.html.includes('Continue to download'));
            assert(!result.html.includes('Supported video URL formats'));
            assert(result.head.includes(escapeText(landing.locales.fr.metaTitle)));
        }
        const schema = [...result.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
        assert.equal(schema.find(item => item['@type'] === 'WebPage').inLanguage, lang);
        assert.equal(schema.find(item => item['@type'] === 'WebPage').mainEntity.operatingSystem, ui.browserLabel);
        assert.deepEqual(schema.find(item => item['@type'] === 'FAQPage').mainEntity.map(item => item.acceptedAnswer.text), content.faqs.map(item => item.a));
        assert(!schema.find(item => item['@type'] === 'HowTo').totalTime);
        assert(!schema.find(item => item['@type'] === 'WebPage').mainEntity.offers);
        assert(!schema.find(item => item['@type'] === 'WebPage').mainEntity.knowsAbout.includes('playlist download'));
    }
    setTestLocale('en');
    const xml = await load('src/routes/sitemap.xml/+server.ts').GET().text();
    for (const lang of supportedLanguages) {
        assert.equal(xml.includes(`<loc>https://freesavevideo.online/${lang}/download/${slug}</loc>`), lang === 'en', lang);
        assert.equal(xml.includes(`hreflang="${lang}" href="https://freesavevideo.online/${lang}/download/${slug}"`), lang === 'en', lang);
    }
});

test('remux delegates its canonical link to the shared language layout', () => {
    const layout = readFileSync(resolve(root, 'src/routes/[lang]/+layout.svelte'), 'utf8');
    const remux = readFileSync(resolve(root, 'src/routes/[lang]/remux/+page.svelte'), 'utf8');
    const canonicalLinks = source => [...source.matchAll(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/g)];
    assert.equal(canonicalLinks(remux).length, 0, 'remux must not duplicate the layout canonical');
    const layoutLinks = canonicalLinks(layout);
    assert.equal(layoutLinks.length, 1, 'the shared layout must own exactly one canonical');
    assert.match(layoutLinks[0][0], /href=\{canonicalUrl\}/);
    assert.match(remux, /url:\s*canonicalUrl/, 'keep the localized URL in WebApplication JSON-LD');
    // Render the real canonical declarations in isolation from the browser-only UI.
    // Remux is dynamic SSR, so this check must not depend on prerendered HTML files.
    const source = `<script>export let canonicalUrl;</script><svelte:head>${layoutLinks.map(match => match[0]).join('')}</svelte:head>`;
    const filename = resolve(root, 'src/routes/[lang]/+layout.svelte');
    const head = evaluate(compile(source, { filename, generate: 'ssr' }).js.code, filename).default;
    for (const lang of supportedLanguages) {
        const canonicalUrl = `https://freesavevideo.online/${lang}/remux`;
        const rendered = canonicalLinks(head.render({ canonicalUrl }).head);
        assert.equal(rendered.length, 1, lang);
        assert(rendered[0][0].includes(`href="${canonicalUrl}"`), lang);
    }
});

test('all directory, home and related links resolve in their advertised language', async () => {
    const downloads = load('src/routes/[lang]/download/+page.ts');
    const guides = load('src/routes/[lang]/guide/+page.ts');
    for (const lang of supportedLanguages) {
        const data = await downloads.load({ params: { lang } });
        assert(data.cards.length > 0);
        for (const card of data.cards) {
            assert(routes.getDownloadSeoLanguages(card.slug).includes(lang), `${lang}/${card.slug}`);
            if (card.guideSlug) assert(routes.getGuideSeoLanguages(card.guideSlug).includes(lang));
        }
        for (const guide of (await guides.load({ params: { lang } })).guides) {
            assert(routes.getGuideSeoLanguages(guide.slug).includes(lang));
        }
        const home = links.getHubDownloadLinks(8, 'all', lang);
        assert(home.slice(0, 3).some(item => item.slug === 'youtube-download'), `${lang}: ${home.map(item => item.slug).join(', ')}`);
        for (const item of home) assert(routes.getDownloadSeoLanguages(item.slug).includes(lang));
        for (const slug of seoLandingSlugs) {
            for (const item of links.getRelatedDownloadLinks(slug, 6, 'all', lang)) {
                assert(routes.getDownloadSeoLanguages(item.slug).includes(lang));
                assert.notEqual(item.slug, slug);
            }
        }
        for (const item of links.getHubGuideLinks(6, 'all', lang)) assert(routes.getGuideSeoLanguages(item.slug).includes(lang));
    }
    assert.deepEqual(routes.getDownloadSeoLanguages('youtube-playlist-to-mp3'), ['en', 'zh']);
    assert.deepEqual(routes.getDownloadSeoLanguages('batch-video-downloader'), ['en']);
    // Chinese-platform pages are routed in every supported language (AI crawlers request them),
    // while their Chinese pages stay indexable.
    assert.deepEqual(routes.getDownloadSeoLanguages('bilibili-video-download'), [...supportedLanguages]);
    assert.equal(load('src/lib/seo/indexing.ts').shouldNoindexLocalizedPath('/download/bilibili-video-download', 'zh'), false);
    assert.equal(load('src/lib/seo/indexing.ts').shouldNoindexLocalizedPath('/guide/douyin-download-guide', 'zh'), false);
    assert.equal(load('src/lib/seo/indexing.ts').shouldNoindexLocalizedPath('/download/bilibili-video-download', 'ko'), true);
    assert.deepEqual(routes.getDownloadSeoLanguages('does-not-exist'), []);
    const detail = load('src/routes/[lang]/download/[slug]/+page.ts');
    assert(detail.entries().some(item => item.lang === 'en' && item.slug === 'youtube-playlist-to-mp3'));
    assert.equal((await detail.load({ params: { lang: 'en', slug: 'youtube-playlist-to-mp3' } })).lang, 'en');
});

test('both root redirect implementations preserve queries and avoid shared language caching', async () => {
    const edge = load('functions/index.ts');
    const server = load('src/routes/+page.server.ts');
    for (const headers of [
        { 'accept-language': 'zh-CN, en;q=0.5' },
        { cookie: 'preferred-language=ja', 'accept-language': 'en' },
        { cookie: 'preferred-language=%invalid', 'accept-language': 'de;q=0,en;q=1' },
        { 'cf-ipcountry': 'JP', 'user-agent': 'Googlebot' },
    ]) {
        const request = new Request('https://freesavevideo.online/?utm_source=test&x=1', { headers });
        const response = await edge.onRequest({ request });
        let serverHeaders;
        assert.throws(() => server.load({ request, url: new URL(request.url), cookies: { get: () => undefined }, setHeaders: value => { serverHeaders = value; } }), error => {
            assert.equal(error.status, 302);
            assert.equal(response.headers.get('location'), `https://freesavevideo.online${error.location}`);
            assert(error.location.endsWith('?utm_source=test&x=1'));
            assert(!error.location.includes('/?'));
            return true;
        });
        assert.equal(response.headers.get('cache-control'), 'private, no-store');
        assert.equal(serverHeaders['Cache-Control'], 'private, no-store');
    }
});

test('language and legacy redirects in hooks keep the query string', async () => {
    const { handle } = load('src/hooks.server.ts');
    const run = async (path) => {
        const url = new URL(`https://freesavevideo.online${path}`);
        const request = new Request(url, { headers: { 'accept-language': 'en' } });
        try {
            await handle({ event: { url, request }, resolve: () => new Response('') });
        } catch (error) {
            return error;
        }
        assert.fail(`${path} did not redirect`);
    };
    const lang = await run('/download?utm_source=chatgpt.com&x=1');
    assert.equal(lang.status, 302);
    assert.equal(lang.location, '/en/download?utm_source=chatgpt.com&x=1');
    const legacy = await run('/en/about?utm_source=chatgpt.com');
    assert.equal(legacy.status, 308);
    assert.equal(legacy.location, '/en/about/general?utm_source=chatgpt.com');
});

test('alternative articles replace the combined URL with independent indexable pages', async () => {
    const { learnSlugs, getLearnPage } = load('src/lib/seo/learn-pages.ts');
    const { getLegacyRedirectTarget } = load('src/lib/seo/indexing.ts');
    const route = load('src/routes/[lang]/learn/[slug]/+page.ts');
    const legacySlug = 'cobalt-tools-savefrom-alternative';
    assert(!learnSlugs.includes(legacySlug), 'The old article must leave the hub and sitemap');
    assert(route.entries().some(({ slug }) => slug === legacySlug), 'Prerender the permanent redirect');
    for (const suffix of ['', '/']) {
        assert.equal(getLegacyRedirectTarget(`/en/learn/${legacySlug}${suffix}`), '/en/learn/cobalt-tools-alternative');
    }
    await assert.rejects(route.load({ params: { lang: 'en', slug: legacySlug } }), {
        status: 308, location: '/en/learn/cobalt-tools-alternative',
    });
    await assert.rejects(route.load({ params: { lang: 'fa', slug: 'savefrom-alternative' } }), { status: 404 });
    const articleComponent = await component('src/routes/[lang]/learn/[slug]/+page.svelte');
    const sitemap = await load('src/routes/sitemap.xml/+server.ts').GET().text();
    assert(!sitemap.includes(`/learn/${legacySlug}`));
    for (const slug of ['cobalt-tools-alternative', 'savefrom-alternative', '9xbuddy-alternative', 'jdownloader-online-alternative']) {
        const article = getLearnPage(slug);
        assert(article);
        assert(!sitemap.includes(`/en/learn/${slug}</loc>`));
        const result = await route.load({ params: { lang: 'en', slug } });
        assert.equal(result.article, article);
        const rendered = articleComponent.render({ data: result });
        assert(rendered.html.includes(article.title));
        if (article.alternativeLanding) {
            assert(rendered.html.includes('href="/en/about/general" rel="author"'));
            assert.doesNotMatch(rendered.html, /credits?|download points|points (?:required|balance|usage)|\b(?:sign[ -]?in|log[ -]?in|registration)\b/i);
            assert(rendered.html.includes(escapeText(article.alternativeLanding.intro)));
            assert(rendered.html.includes(`href="${article.alternativeLanding.downloadHref}"`));
            assert(rendered.html.includes(escapeText(article.alternativeLanding.action)));
            assert(!rendered.html.includes('A SaveFrom alternative with no pop-up ads. Paste your link'));
            for (const source of article.sources) assert(rendered.html.includes(`href="${source.href}"`));
            for (const section of article.sections) {
                assert(rendered.html.includes(escapeText(section.heading)));
                for (const paragraph of section.body) assert(rendered.html.includes(escapeText(paragraph)));
            }
            if (!['cobalt-tools-alternative', 'savefrom-alternative'].includes(slug)) {
                await assert.rejects(route.load({ params: { lang: 'zh', slug } }), { status: 404 });
            }
        }
        const other = slug === 'cobalt-tools-alternative' ? 'savefrom-alternative' : 'cobalt-tools-alternative';
        assert(rendered.html.includes(`href="/en/learn/${other}"`));
        const structured = [...rendered.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
            .map(([, json]) => JSON.parse(json));
        assert(structured.some(item => item['@type'] === 'Article' && item.mainEntityOfPage.endsWith(`/learn/${slug}`)));
        assert(structured.some(item => item['@type'] === 'FAQPage' && item.mainEntity.length === article.faqs.length));
        if (slug === 'cobalt-tools-alternative') {
            assert(rendered.html.includes('href="https://api.cobalt.tools/"'));
            assert(rendered.html.includes('October 23, 2026'));
        }
    }
});

test('SaveFrom landing exposes its downloader handoff and known mistaken URLs redirect without inventing translations', async () => {
    const { getLearnPage } = load('src/lib/seo/learn-pages.ts');
    const { getLegacyRedirectTarget } = load('src/lib/seo/indexing.ts');
    const route = load('src/routes/[lang]/learn/[slug]/+page.ts');
    for (const lang of ['en', 'zh']) {
        assert.equal(getLegacyRedirectTarget(`/${lang}/learn/savefrom-tools-alternative`), `/${lang}/learn/savefrom-alternative`);
        await assert.rejects(route.load({ params: { lang, slug: 'savefrom-tools-alternative' } }), {
            status: 308, location: `/${lang}/learn/savefrom-alternative`,
        });
    }
    await assert.rejects(route.load({ params: { lang: 'fa', slug: 'savefrom-alternative' } }), { status: 404 });
    const page = await component('src/routes/[lang]/learn/[slug]/+page.svelte');
    const html = page.render({ data: { lang: 'en', article: getLearnPage('savefrom-alternative') } }).html;
    assert.match(html, /<form[^>]*action="\/en"[^>]*method="GET"/);
    assert.match(html, /<input[^>]*name="u"[^>]*type="url"/);
    assert(readFileSync(resolve(root, 'src/components/save/Omnibox.svelte'), 'utf8').includes('searchParams.get("u")'));
    for (const file of ['src/routes/[lang]/download/+page.svelte', 'src/components/youtube/YouTubeDownloadPage.svelte']) {
        assert(readFileSync(resolve(root, file), 'utf8').includes('/learn/savefrom-alternative`'));
    }
});

test('both alternatives render real localized articles, hubs, schemas and handoffs in every app language', async () => {
    const { supportedLanguages } = load('src/lib/seo/language-routing.ts');
    const { getLearnSeoLanguages, localizedAlternativeSlugs } = load('src/lib/seo/learn-locales.ts');
    const { getLearnPage } = load('src/lib/seo/learn-pages.ts');
    const { getAlternativeUi } = load('src/lib/seo/alternative-copy.ts');
    const route = load('src/routes/[lang]/learn/[slug]/+page.ts');
    const hub = load('src/routes/[lang]/learn/+page.ts');
    const page = await component('src/routes/[lang]/learn/[slug]/+page.svelte');
    const hubPage = await component('src/routes/[lang]/learn/+page.svelte');
    const directory = await component('src/routes/[lang]/download/+page.svelte');
    const downloadRoute = load('src/routes/[lang]/download/+page.ts');
    assert.deepEqual(getLearnSeoLanguages(), supportedLanguages);
    assert.deepEqual(getLearnSeoLanguages('9xbuddy-alternative'), ['en']);
    for (const lang of supportedLanguages) {
        const ui = getAlternativeUi(lang);
        assert(hub.entries().some(entry => entry.lang === lang));
        const hubData = await hub.load({ params: { lang } });
        const hubHtml = hubPage.render({ data: hubData }).html;
        const directoryHtml = directory.render({ data: await downloadRoute.load({ params: { lang } }) }).html;
        if (lang !== 'en') assert.equal(hubData.pages.length, 2);
        for (const slug of localizedAlternativeSlugs) {
            assert.deepEqual(getLearnSeoLanguages(slug), supportedLanguages);
            assert(route.entries().some(entry => entry.lang === lang && entry.slug === slug));
            const data = await route.load({ params: { lang, slug } });
            const { article } = data;
            const rendered = page.render({ data });
            assert(hubHtml.includes(`href="/${lang}/learn/${slug}"`));
            assert(directoryHtml.includes(`href="/${lang}/learn/${slug}"`));
            assert(rendered.html.includes(escapeText(article.title)));
            assert(rendered.html.includes(escapeText(ui.note)));
            if (lang !== 'en') {
                assert.notEqual(article.title, getLearnPage(slug).title);
                assert.notEqual(article.summary, getLearnPage(slug).summary);
                assert(article.sections.length >= 5 && article.faqs.length >= 4);
                assert.doesNotMatch(rendered.html, /href="\/en(?:\/|"|\?)|action="\/en"|\uFFFD|\?\?/);
                assert.doesNotMatch(rendered.html, /Quick answer|On this page|Common questions|Available formats depend/);
                for (const section of article.sections) {
                    assert(rendered.html.includes(escapeText(section.heading)));
                    assert(section.body.length > 0);
                    for (const paragraph of section.body) assert(rendered.html.includes(escapeText(paragraph)));
                }
            }
            if (slug === 'savefrom-alternative') {
                assert(rendered.html.includes(`action="/${lang}" method="GET"`));
                assert.match(rendered.html, /<input[^>]*name="u"[^>]*type="url"[^>]*required/);
            }
            const schemas = [...rendered.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json));
            const structuredArticle = schemas.find(item => item['@type'] === 'Article');
            assert.equal(structuredArticle.inLanguage, lang);
            assert.equal(structuredArticle.mainEntityOfPage, `https://freesavevideo.online/${lang}/learn/${slug}`);
            const faq = schemas.find(item => item['@type'] === 'FAQPage');
            assert.equal(faq.mainEntity.length, article.faqs.length);
            for (const item of faq.mainEntity) {
                assert(rendered.html.includes(escapeText(item.name)));
                assert(rendered.html.includes(escapeText(item.acceptedAnswer.text)));
            }
        }
    }
    for (const lang of ['fa', 'it', 'xx']) {
        await assert.rejects(hub.load({ params: { lang } }), { status: 404 });
        await assert.rejects(route.load({ params: { lang, slug: 'cobalt-tools-alternative' } }), { status: 404 });
    }
});

test('rendered FAQ and learning hub contain parseable JSON-LD', async () => {
    for (const [file, props, type] of [
        ['src/routes/[lang]/faq/+page.svelte', {}, 'FAQPage'],
        ['src/routes/[lang]/learn/+page.svelte', { data: { lang: 'en', pages: [{ title: '</script><unsafe>', slug: 'sample', description: 'Example' }] } }, 'ItemList'],
    ]) {
        const rendered = (await component(file)).render(props);
        const schemas = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
        assert(schemas.some(schema => schema['@type'] === type), file);
        assert(!rendered.head.includes('</script><unsafe>'));
    }
});

test('localized directory SSR exposes valid task links and localized headings', async () => {
    const page = await component('src/routes/[lang]/download/+page.svelte');
    const loader = load('src/routes/[lang]/download/+page.ts');
    const { getDirectoryCopy } = load('src/lib/seo/directory-copy.ts');
    for (const lang of supportedLanguages) {
        const rendered = page.render({ data: await loader.load({ params: { lang } }) });
        assert(rendered.html.includes(getDirectoryCopy(lang).title));
        assert(!/yt-dlp/i.test(rendered.html));
        const schemas = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
        const itemList = schemas.find(schema => schema['@type'] === 'ItemList');
        assert(itemList);
        for (const item of itemList.itemListElement) assert(rendered.html.includes(item.url.replace('https://freesavevideo.online', '')));
        if (lang !== 'en') assert.notEqual(getDirectoryCopy(lang).title, getDirectoryCopy('en').title);
        for (const match of rendered.html.matchAll(/href="\/([^/]+)\/download\/([^"?#]+)"/g)) {
            assert(routes.getDownloadSeoLanguages(match[2]).includes(match[1]), match[0]);
        }
        for (const match of rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(match[1]);
    }
    const youtube = getSeoLandingPage('youtube-download');
    assert(youtube.locales.id);
    assert.notEqual(getSeoLandingLocale(youtube, 'id').h1, getSeoLandingLocale(youtube, 'en').h1);
});

test('platform catalog matches the backend version and all logo references are local assets', () => {
    const catalog = load('src/lib/data/platform-directory.json');
    const dockerfile = readFileSync(resolve(root, '../Dockerfile'), 'utf8');
    assert.equal(catalog.sourceVersion, dockerfile.match(/ARG YTDLP_VERSION=([\d.]+)/)[1]);
    assert(catalog.primary.length >= 28);
    assert(catalog.additional.length > 500);
    const ids = new Set();
    for (const platform of [...catalog.primary, ...catalog.additional]) {
        assert(!ids.has(platform.id), platform.id);
        ids.add(platform.id);
        if (platform.logo) assert(existsSync(resolve(root, `static/platforms/${platform.logo}.svg`)));
        if (platform.image) assert(existsSync(resolve(root, `static${platform.image}`)));
    }
});

test('tools and FAQ SSR use localized copy and fixed route paths for every language', async () => {
    const toolsPage = await component('src/routes/[lang]/free-video-tools/+page.svelte');
    const faqPage = await component('src/routes/[lang]/faq/+page.svelte');
    const { toolCapabilities } = load('src/lib/seo/capabilities.ts');
    const { getSeoRuntimeContent } = load('src/lib/seo/runtime-content.ts');
    try {
        for (const lang of supportedLanguages) {
            setTestLocale(lang, 'free-video-tools');
            const faq = load(`i18n/${lang}/faq.json`);
            const remux = load(`i18n/${lang}/remux.json`);
            const rendered = toolsPage.render({ data: { lang } });
            assert(rendered.html.includes(escapeText(faq.items.what_is.q)), lang);
            assert(rendered.html.includes(escapeText(remux.seo.description)), lang);
            assert(!rendered.html.includes('faq.actions.'), lang);
            for (const tool of toolCapabilities) {
                const localizedTool = getSeoRuntimeContent(lang).freeTools.find(item => `/${item.path}` === tool.path);
                assert(localizedTool, `${lang}: missing tool ${tool.id}`);
                assert(rendered.html.includes(escapeText(localizedTool.title)), `${lang}/${tool.id}`);
                assert(rendered.html.includes(`href="/${lang}${tool.path}"`), `${lang}/${tool.id}`);
            }
            for (const schema of rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(schema[1]);

            setTestLocale(lang);
            const faqHtml = faqPage.render({}).html;
            assert(faqHtml.includes(escapeText(faq.actions.guides)), lang);
            assert(faqHtml.includes(escapeText(faq.actions.directory)), lang);
            assert(faqHtml.includes(`href="/${lang}/guide"`), lang);
        }
    } finally {
        testTranslations.set(key => key);
        testPage.set({ params: { lang: 'en' }, url: new URL('https://freesavevideo.online/en/faq') });
    }
});

test('every advertised download and guide detail renders localized shared labels', async t => {
    const { getSeoRuntimeContent } = load('src/lib/seo/runtime-content.ts');
    const englishLabels = getSeoRuntimeContent('en').labels;
    for (const lang of supportedLanguages) {
        for (const [key, value] of Object.entries(getSeoRuntimeContent(lang).labels)) {
            assert.equal(typeof value, 'string', `${lang}/${key}`);
            assert(value.trim().length > 0, `${lang}/${key}`);
            if (lang !== 'en') assert.notEqual(value, englishLabels[key], `${lang}/${key}`);
        }
    }

    const seenLanguages = new Set();
    let renderedCount = 0;
    for (const kind of ['download', 'guide']) {
        const page = await component(`src/routes/[lang]/${kind}/[slug]/+page.svelte`);
        const loader = load(`src/routes/[lang]/${kind}/[slug]/+page.ts`);
        for (const params of loader.entries()) {
            setTestLocale(params.lang, `${kind}/${params.slug}`);
            const labels = getSeoRuntimeContent(params.lang).labels;
            const html = page.render({ data: await loader.load({ params }) }).html;
            const context = `${params.lang}/${kind}/${params.slug}`;
            const hasLabel = (tag, value) => [...html.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`, 'g'))]
                .some(match => match[1] === escapeText(value));
            if (kind === 'download' && params.slug === 'youtube-download') {
                const copy = load('src/lib/youtube/copy.ts').getYouTubeCopy(params.lang);
                assert(html.includes(escapeText(copy.input)), context);
                assert(html.includes(escapeText(copy.placeholder)), context);
                assert(html.includes('id="youtube-query"'), context);
                assert(!html.includes('class="omnibox'), context);
            } else if (kind === 'download' && load('src/lib/seo/platform-download-landings.ts').getPlatformDownloadConfig(params.slug)) {
                const config = load('src/lib/seo/platform-download-landings.ts').getPlatformDownloadConfig(params.slug);
                const form = params.slug === 'threads-video-downloader'
                    ? load('src/lib/seo/threads-locales.ts').threadsLocales[params.lang]
                    : params.slug === 'rutube-video-downloader'
                    ? load('src/lib/seo/rutube-locales.ts').rutubeLocales[params.lang]
                    : load('src/lib/seo/platform-download-input.ts').getPlatformFormCopy(params.lang, load('src/lib/seo/platform-download-input.ts').getPlatformFormKind(config.id));
                assert(html.includes(`id="${config.id}-source-url"`), context);
                assert(html.includes(escapeText(form.action)), context);
                assert(html.includes(escapeText(form.label)), context);
                assert(!html.includes('class="omnibox'), context);
            } else if (kind === 'download' && ['reddit-video-download', 'pinterest-video-download'].includes(params.slug)) {
                const platform = params.slug.startsWith('reddit') ? 'reddit' : 'pinterest';
                assert(html.includes(`id="${platform}-source-url"`), context);
                assert(!html.includes('class="omnibox'), context);
            } else if (kind === 'download' && params.slug === 'suno-downloader') {
                const ui = load('src/lib/seo/suno-locales.ts').sunoLocales[params.lang]?.ui;
                assert(html.includes('id="suno-url"'), context);
                assert(html.includes(escapeText(ui?.[22] ?? 'Download audio')), context);
                assert(html.includes(escapeText(ui?.[12] ?? 'What would you like to save?')), context);
                if (ui) {
                    assert.equal(ui.length, 56, context);
                    assert(ui.every(value => typeof value === 'string' && value.trim()), context);
                    assert(html.includes(escapeText(load('src/lib/seo/suno-audio-copy.ts').sunoAudioCopy[params.lang].limitation)), context);
                    assert(!html.includes('Download audio</button>'), context);
                }
            } else if (kind === 'download' && params.slug === 'wechat-channels-video-downloader') {
                const ui = load('src/lib/seo/wechat-channels-landing.ts').getWechatChannelsUi(params.lang);
                assert(html.includes('id="wcp-url"'), context);
                assert(html.includes(escapeText(ui.formLabel)), context);
                assert(html.includes(escapeText(ui.formButton)), context);
                assert(!html.includes('class="omnibox'), context);
            } else if (kind === 'download' && params.slug === 'aparat-video-downloader') {
                const ui = load('src/lib/seo/aparat-landing.ts').aparatUi[params.lang];
                assert(html.includes(escapeText(ui.label)), context);
                assert(html.includes('id="aparat-url"'), context);
                assert(!html.includes('class="omnibox'), context);
            } else if (kind === 'download') {
                const focused = params.slug === 'dailymotion-video-downloader'
                    || params.slug === 'suno-downloader'
                    || params.slug === 'google-drive-video-downloader'
                    || load('src/lib/seo/tiktok-content.ts').isTiktokLanding(params.slug)
                    || (params.lang === 'en' && params.slug === 'vimeo-video-download')
                    || (params.lang === 'de' && load('src/lib/seo/de-priority-landings.ts').isDePriorityLanding(params.slug))
                    || (params.lang === 'th' && load('src/lib/seo/th-priority-landings.ts').isThPriorityLanding(params.slug));
                if (!focused) assert(hasLabel('h2', labels.toolsWithoutPoints), context);
                assert(hasLabel('h3', labels.corePages), context);
                assert(hasLabel('h3', labels.similarDownloads), context);
            } else {
                if (!params.slug.startsWith('tiktok-')) assert(hasLabel('h2', labels.toolsWithoutPoints), context);
                const eyebrow = html.match(/<p class="eyebrow[^\"]*">([^<]*)<\/p>/);
                assert.equal(eyebrow?.[1], escapeText(labels.downloadGuide), context);
            }
            if (params.lang !== 'en') {
                assert(!/>(Free tools without points|Download guide|Core pages|Similar downloads)</.test(html), context);
            }
            seenLanguages.add(params.lang);
            renderedCount++;
        }
    }
    assert.deepEqual([...seenLanguages].sort(), [...supportedLanguages, 'fa'].sort());
    t.diagnostic(`Verified localized shared labels on ${renderedCount} detail pages across ${seenLanguages.size} languages`);
});

test('English Vimeo landing exposes a working SSR entry and accurate download schema', async () => {
    const page = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const params = { lang: 'en', slug: 'vimeo-video-download' };
    setTestLocale(params.lang, `download/${params.slug}`);
    const data = await loader.load({ params });
    const rendered = page.render({ data });
    assert(rendered.html.includes('id="vimeo-url" name="u" type="url"'));
    assert(rendered.html.includes('action="/en" method="GET"') || rendered.html.includes('action="/en/" method="GET"'));
    assert(rendered.html.indexOf('id="vimeo-url"') < rendered.html.indexOf('How to download Vimeo videos'));
    assert(rendered.html.includes('Vimeo to MP4: what happens to your video?'));
    assert(!rendered.html.includes('Free tools without points'));
    const schemas = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    const faq = schemas.find(s => s['@type'] === 'FAQPage');
    assert.equal(faq.mainEntity.length, data.landing.locales.en.faqs.length);
    for (const question of faq.mainEntity) assert(rendered.html.includes(escapeText(question.name)));
    assert(!schemas.find(s => s['@type'] === 'HowTo').totalTime);
    const app = schemas.find(s => s['@type'] === 'WebPage').mainEntity;
    assert(!app.offers);
    assert(!app.knowsAbout.includes('playlist download'));
});

test('Google Drive landing has a focused download entry, discoverable English route and truthful schema', async () => {
    const slug = 'google-drive-video-downloader';
    assert.deepEqual(routes.getDownloadSeoLanguages(slug), ['en']);
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    assert.deepEqual(loader.entries().filter(entry => entry.slug === slug), [{lang:'en',slug}]);
    const directory = await load('src/routes/[lang]/download/+page.ts').load({params:{lang:'en'}});
    assert(directory.cards.some(card => card.slug === slug));
    assert(links.getRelatedDownloadLinks('vimeo-video-download', 6, 'international', 'en').some(link => link.slug === slug));
    const data = await loader.load({params:{lang:'en',slug}});
    setTestLocale('en', `download/${slug}`);
    const rendered = (await component('src/routes/[lang]/download/[slug]/+page.svelte')).render({data});
    assert(rendered.html.includes('id="google-drive-url" name="u" type="url"'));
    assert(rendered.html.includes('Download Google Drive video'));
    assert(rendered.html.indexOf('id="google-drive-url"') < rendered.html.indexOf('How to download a Google Drive video'));
    assert(!rendered.html.includes('Free tools without points'));
    assert(rendered.head.includes(data.landing.locales.en.metaTitle));
    assert(!rendered.html.includes('Other supported collection formats'));
    const schemas = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    const webpage = schemas.find(item => item['@type'] === 'WebPage');
    assert.equal(webpage.url, `https://freesavevideo.online/en/download/${slug}`);
    assert(!webpage.mainEntity.offers);
    assert(!webpage.mainEntity.knowsAbout.includes('playlist download'));
    assert(!schemas.find(item => item['@type'] === 'HowTo').totalTime);
    const faq = schemas.find(item => item['@type'] === 'FAQPage');
    assert.equal(faq.mainEntity.length, data.landing.locales.en.faqs.length);
    for (const question of faq.mainEntity) {
        assert(rendered.html.includes(escapeText(question.name)));
        assert(rendered.html.includes(escapeText(question.acceptedAnswer.text)));
    }
});

test('Google Drive form accepts video links, preserves access parameters and rejects unrelated targets', () => {
    const {parseGoogleDriveVideoInput:parse} = load('src/lib/seo/google-drive-input.ts');
    for (const suffix of ['view', 'preview']) {
        const url = `https://drive.google.com/file/d/example_ID-123/${suffix}?usp=sharing&resourcekey=example-key`;
        assert.equal(parse(` ${url} `), url);
    }
    for (const value of ['https://drive.google.com.evil.test/file/d/id/view', 'https://user:pass@drive.google.com/file/d/id/view', 'https://drive.google.com:8080/file/d/id/view', 'https://drive.google.com/drive/folders/id', 'https://docs.google.com/document/d/id/edit', 'javascript:alert(1)', 'http://drive.google.com/file/d/id/view', 'https://drive.google.com/file/d/id/view https://example.com']) assert.equal(parse(value), null, value);
});

test('dedicated YouTube workspace renders keyword controls and FAQ schema in every supported language', async () => {
    const page = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const { getYouTubeCopy } = load('src/lib/youtube/copy.ts');
    const english = getYouTubeCopy('en');
    for (const lang of supportedLanguages) {
        const data = await loader.load({ params: { lang, slug: 'youtube-download' } });
        const rendered = page.render({ data });
        const copy = getYouTubeCopy(lang);
        assert(rendered.html.includes(escapeText(copy.placeholder)), lang);
        assert(rendered.html.includes('2026 top songs'), lang);
        if (lang !== 'en') assert.notEqual(copy.search, english.search, lang);
        for (const schema of rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
            const value = JSON.parse(schema[1]);
            if (value['@type'] === 'FAQPage') for (const question of value.mainEntity) {
                assert(rendered.html.includes(escapeText(question.name)), lang);
            }
        }
    }
});

test('YouTube guides render distinct instructional content and matching FAQ schema', async () => {
    const page = await component('src/routes/[lang]/guide/[slug]/+page.svelte');
    const { getGuidePage } = load('src/lib/seo/guide-pages.ts');
    for (const lang of ['en', 'zh']) for (const slug of ['youtube-download-guide', 'youtube-shorts-download-guide']) {
        const guide = getGuidePage(slug);
        const landing = getSeoLandingPage(guide.landingSlug);
        const rendered = page.render({ data: { lang, slug, guide, landing } });
        assert(!rendered.html.includes(getSeoLandingLocale(landing, lang).lede));
        assert(rendered.html.includes('Android'));
        assert(rendered.html.includes('iPhone'));
        const faq = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(s => s['@type'] === 'FAQPage');
        assert.equal(faq.mainEntity.length, 4);
        for (const question of faq.mainEntity) assert(rendered.html.includes(question.name));
    }
});

test('TikTok pilot SSR separates download tasks from saving guides without duplicate FAQ or unrelated promotions', async () => {
    const download = await component('src/routes/[lang]/download/[slug]/+page.svelte');
    const guidePage = await component('src/routes/[lang]/guide/[slug]/+page.svelte');
    const { getGuidePage } = load('src/lib/seo/guide-pages.ts');
    const { tiktokLandingSlugs, getTiktokLandingContent, getTiktokGuideContent } = load('src/lib/seo/tiktok-content.ts');
    const loader = load('src/routes/[lang]/download/[slug]/+page.ts');
    const guideSlugs = ['tiktok-download-guide', 'tiktok-collection-download-guide', 'tiktok-mp3-download-guide'];
    for (const lang of ['en', 'zh']) for (const [index, slug] of tiktokLandingSlugs.entries()) {
        const content = getTiktokLandingContent(slug, lang);
        const guideContent = getTiktokGuideContent(guideSlugs[index], lang);
        assert.notEqual(content.lede, guideContent.lede);
        assert(!guideContent.faqs.some(faq => content.faqs.some(item => item.q === faq.q)), slug);
        setTestLocale(lang, `download/${slug}`);
        const renderedDownload = download.render({ data: await loader.load({ params: { lang, slug } }) });
        assert(renderedDownload.html.includes('id="tiktok-source-url"'));
        assert(renderedDownload.html.includes('name="u"'));
        assert(renderedDownload.html.includes(`action="/${lang}"`));
        assert(renderedDownload.html.includes(slug === 'tiktok-collection-download' ? '<textarea' : 'type="url"'));
        const webPage = [...renderedDownload.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
            .map(match => JSON.parse(match[1])).find(value => value['@type'] === 'WebPage');
        assert.equal(webPage.mainEntity.offers, undefined, 'do not advertise every TikTok task as a zero-price offer');
        const guide = getGuidePage(guideSlugs[index]);
        setTestLocale(lang, `guide/${guide.slug}`);
        const renderedGuide = guidePage.render({ data: { lang, slug: guide.slug, guide, landing: getSeoLandingPage(slug) } });
        for (const [result, expected] of [[renderedDownload, content], [renderedGuide, guideContent]]) {
            assert(result.html.includes(load('src/lib/extension/freesavevideo.ts').FREESAVEVIDEO_EXTENSION_STORE_URL));
            const summaries = [...result.html.matchAll(/<summary[^>]*>(.*?)<\/summary>/gs)].map(match => match[1]);
            assert.equal(summaries.length, expected.faqs.length, `${lang}/${slug}`);
            assert.equal(new Set(summaries).size, summaries.length);
            const schema = [...result.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
                .map(match => JSON.parse(match[1])).find(value => value['@type'] === 'FAQPage');
            assert.deepEqual(schema.mainEntity.map(value => value.name), expected.faqs.map(value => value.q));
            assert(!result.html.includes(`href="/${lang}/random-chat"`));
            assert(!result.html.includes(`href="/${lang}/discover"`));
            assert(!result.html.includes('Platform advantages'));
            for (const item of expected.faqs) assert(result.html.includes(escapeText(item.a)));
        }
        for (const section of guideContent.sections) assert(renderedGuide.html.includes(escapeText(section.title)));
    }
    assert.equal(getTiktokLandingContent('tiktok-no-watermark', 'fr'), null);
    assert.equal(getTiktokGuideContent('youtube-download-guide', 'en'), null);
});

test('TikTok sitemap dates track the edited pages without refreshing unrelated content', async () => {
    const { tiktokContentUpdatedAt } = load('src/lib/seo/tiktok-content.ts');
    const xml = await load('src/routes/sitemap.xml/+server.ts').GET().text();
    const entries = [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map(match => match[1]);
    const tiktokEntries = entries.filter(entry => /\/(download|guide)\/tiktok-/.test(entry));
    assert.equal(tiktokEntries.length, 1, 'only the English TikTok landing is indexable');
    for (const entry of tiktokEntries) assert(entry.includes(`<lastmod>${tiktokContentUpdatedAt}</lastmod>`));
    for (const entry of entries.filter(entry => !tiktokEntries.includes(entry))) {
        assert(!entry.includes(`<lastmod>${tiktokContentUpdatedAt}</lastmod>`));
    }
});

test('Korean guide hubs and usage notes do not fall back to English', async () => {
    const lang = 'ko';
    const index = await component('src/routes/[lang]/guide/+page.svelte');
    const indexData = await load('src/routes/[lang]/guide/+page.ts').load({ params: { lang } });
    const indexHtml = index.render({ data: indexData }).html;
    assert(!indexHtml.includes('Download Guides'));
    assert(!indexHtml.includes('Step-by-step download guides for popular platforms.'));
    const detail = await component('src/routes/[lang]/guide/[slug]/+page.svelte');
    const { getGuidePage } = load('src/lib/seo/guide-pages.ts');
    const slug = 'youtube-download-guide';
    const guide = getGuidePage(slug);
    const html = detail.render({ data: { lang, slug, guide, landing: getSeoLandingPage(guide.landingSlug) } }).html;
    assert(!html.includes('Copy the link and paste it into the downloader. Results depend on what the platform provides.'));
    assert(!html.includes('If a link fails, confirm it is publicly accessible and try again later or switch networks.'));
});

test('Spanish, French and Vietnamese SEO titles retain native diacritics', () => {
    const withoutDiacritics = value => value.normalize('NFD').replace(/\p{M}/gu, '');
    for (const lang of ['es', 'fr', 'vi']) {
        const homeTitle = load(`i18n/${lang}/general.json`).seo.home.title;
        const youtubeTitle = getSeoLandingLocale(getSeoLandingPage('youtube-download'), lang).metaTitle;
        assert.notEqual(homeTitle, withoutDiacritics(homeTitle), `${lang}: home title`);
        assert.notEqual(youtubeTitle, withoutDiacritics(youtubeTitle), `${lang}: YouTube title`);
    }
});

test('sitemap contains only indexed pages and the selected landing pages', async () => {
    const { shouldNoindexLocalizedPath } = load('src/lib/seo/indexing.ts');
    const response = load('src/routes/sitemap.xml/+server.ts').GET();
    const xml = await response.text();
    assert(xml.includes('<loc>https://freesavevideo.online/en/download/google-drive-video-downloader</loc>'));
    assert(!xml.includes('/zh/download/google-drive-video-downloader'));
    const hubs = ['/en', '/de', '/es', '/fr', '/en/download', '/de/download', '/es/download', '/ja/download'];
    for (const path of hubs) assert(xml.includes(`<loc>https://freesavevideo.online${path}</loc>`));
    const slugs = ['suno-downloader', 'youtube-download', 'youtube-long-video-downloader', 'aparat-video-downloader', 'dailymotion-video-downloader', 'google-drive-video-downloader', 'vk-video-downloader', 'rutube-video-downloader', 'streamable-video-downloader', 'threads-video-downloader', 'bluesky-video-downloader', 'twitch-clip-downloader', 'vimeo-video-download', 'reddit-video-download', 'pinterest-video-download', 'tiktok-no-watermark', 'wechat-channels-video-downloader', 'cctv-video-downloader', 'ok-ru-video-downloader', 'niconico-video-downloader', 'kugou-music-downloader', 'podcast-downloader'];
    const expected = new Set(hubs);
    for (const slug of slugs) expected.add(`/en/download/${slug}`);
    // WeChat Channels is a Chinese-market platform, so its Chinese page stays indexable.
    expected.add('/zh/download/wechat-channels-video-downloader');
    expected.add('/zh/download/cctv-video-downloader');
    // Market-specific platform pages: Kugou (zh), OK.ru (ru), Niconico (ja).
    expected.add('/zh/download/kugou-music-downloader');
    expected.add('/ru/download/ok-ru-video-downloader');
    expected.add('/ja/download/niconico-video-downloader');
    expected.add('/fa/download/aparat-video-downloader');
    const locations = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
    assert.equal(new Set(locations).size, locations.length);
    assert.deepEqual(new Set(locations.map(location => new URL(location).pathname)), expected);
    for (const location of locations) {
        const [, lang, ...path] = new URL(location).pathname.split('/');
        assert(!shouldNoindexLocalizedPath('/' + path.join('/'), lang), location);
    }
    const alternates = [...xml.matchAll(/<xhtml:link[^>]+href="([^"]+)"/g)].map(m => new URL(m[1]).pathname);
    for (const path of alternates) assert(expected.has(path), `hreflang points at non-indexable ${path}`);
    // Index-focus policy: translations noindex unless they are allowlisted hubs.
    assert.equal(shouldNoindexLocalizedPath('/', 'zh'), true);
    for (const lang of ['de', 'es', 'fr']) assert.equal(shouldNoindexLocalizedPath('/', lang), false, lang);
    assert.equal(shouldNoindexLocalizedPath('/download/youtube-download', 'de'), true);
    assert.equal(shouldNoindexLocalizedPath('/download', 'es'), false);
    assert.equal(shouldNoindexLocalizedPath('/download', 'fr'), true);
    assert.equal(shouldNoindexLocalizedPath('/', 'en'), false);
    assert(!xml.includes('<lastmod>undefined</lastmod>'));
    assert(!xml.includes('2026-09-03'));
});

test('English and Chinese home and FAQ copy avoid unsupported service and private-content promises', async () => {
    const faqPage = await component('src/routes/[lang]/faq/+page.svelte');
    const homeSections = await component('src/components/home/HomeDeferredSections.svelte');
    try {
        for (const lang of ['en', 'zh']) {
            const home = load(`i18n/${lang}/home.json`);
            const faq = load(`i18n/${lang}/faq.json`);
            assert.doesNotMatch(JSON.stringify({ home, faq }), /100\s*\+/, lang);
            assert.doesNotMatch(home.platforms.facebook.desc, /public and private|\u516c\u5f00\/\u79c1\u5bc6/, lang);
            if (lang === 'en') {
                assert.match(home.platforms.description, /supported services list/);
                assert.match(home.platforms.description, /source and parsing result/);
                assert.match(home.platforms.facebook.desc, /public Facebook videos and Reels/);
                assert.match(home.platforms.facebook.desc, /Private or login-required content is not supported/);
                assert.match(faq.items.supported_platforms.a, /Only publicly accessible content is supported/);
            } else {
                assert.match(home.platforms.description, /\u652f\u6301\u7684\u7f51\u7ad9/);
                assert.match(home.platforms.description, /\u5b9e\u9645\u89e3\u6790\u7ed3\u679c/);
                assert.match(home.platforms.facebook.desc, /\u516c\u5f00\u7684 Facebook/);
                assert.match(home.platforms.facebook.desc, /\u4e0d\u652f\u6301\u79c1\u5bc6\u6216\u5fc5\u987b\u767b\u5f55/);
                assert.match(faq.items.supported_platforms.a, /\u4ec5\u652f\u6301\u516c\u5f00\u53ef\u8bbf\u95ee\u7684\u5185\u5bb9/);
            }
            setTestLocale(lang, '');
            const homeHtml = homeSections.render({
                currentLocale: lang,
                canonicalUrl: `https://freesavevideo.online/${lang}`,
                platformCards: Object.entries(home.platforms)
                    .filter(([, value]) => typeof value === 'object')
                    .map(([slug, value]) => ({ slug, ...value })),
                guideDescription1: '',
                guideDescription2: '',
            }).html;
            assert(homeHtml.includes(escapeText(home.platforms.description)), lang);
            assert(homeHtml.includes(escapeText(home.platforms.facebook.desc)), lang);
            assert.doesNotMatch(homeHtml, /100\s*\+|public and private|\u516c\u5f00\/\u79c1\u5bc6/, lang);
            setTestLocale(lang);
            const rendered = faqPage.render({});
            assert(rendered.html.includes(escapeText(faq.items.supported_platforms.a)), lang);
            assert.doesNotMatch(rendered.html, /100\s*\+/, lang);
            const schema = [...rendered.head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
                .map(match => JSON.parse(match[1])).find(item => item['@type'] === 'FAQPage');
            assert(schema, lang);
            const supported = schema.mainEntity.find(item => item.name === faq.items.supported_platforms.q);
            assert.equal(supported?.acceptedAnswer.text, faq.items.supported_platforms.a, lang);
            assert.doesNotMatch(JSON.stringify(schema), /100\s*\+/, lang);
        }
    } finally {
        testTranslations.set(key => key);
        testPage.set({ params: { lang: 'en' }, url: new URL('https://freesavevideo.online/en/faq') });
    }
});

test('Thai downloader copy matches production account, public-content and logging behavior', () => {
    const faq = load('i18n/th/faq.json').items;
    const home = load('i18n/th/home.json');
    const privacy = readFileSync(resolve(root, 'i18n/th/about/privacy.md'), 'utf8');
    const about = readFileSync(resolve(root, 'i18n/th/about/general.md'), 'utf8');
    const appTemplate = readFileSync(resolve(root, 'src/app.html'), 'utf8');
    const hooks = readFileSync(resolve(root, 'src/hooks.server.ts'), 'utf8');

    assert.match(faq.youtube_supported.a, /YouTube/);
    assert.match(faq.youtube_supported.a, /สาธารณะ/);
    assert.match(faq.need_login.a, /เข้าสู่ระบบ/);
    assert.match(home.platforms.facebook.desc, /สาธารณะ/);
    assert.match(faq.supported_platforms.a, /yt-dlp/);
    assert.doesNotMatch(faq.supported_platforms.a, /100\+/);
    assert.doesNotMatch(privacy, /URL ต้นทาง/);
    assert.match(privacy, /2 วัน/);
    assert.doesNotMatch(about, /นโยบายไม่เก็บบันทึก/);
    assert.match(appTemplate, /lang="__FSV_DOCUMENT_LANGUAGE__"/);
    assert.match(hooks, /transformPageChunk/);
});

test('Japanese downloader copy matches production account, public-content and logging behavior', () => {
    const faq = load('i18n/ja/faq.json').items;
    const home = load('i18n/ja/home.json');
    const privacy = readFileSync(resolve(root, 'i18n/ja/about/privacy.md'), 'utf8');
    const about = readFileSync(resolve(root, 'i18n/ja/about/general.md'), 'utf8');

    assert.match(faq.youtube_supported.a, /YouTube/);
    assert.match(faq.youtube_supported.a, /公開/);
    assert.match(faq.need_login.a, /ログイン/);
    assert.match(home.platforms.facebook.desc, /公開/);
    assert.match(faq.supported_platforms.a, /yt-dlp/);
    assert.doesNotMatch(faq.supported_platforms.a, /100\+|100以上/);
    assert.doesNotMatch(privacy, /URL.*(?:保存|保持|記録)|(?:保存|保持|記録).*URL/);
    assert.match(privacy, /2 日/);
    assert.doesNotMatch(about, /ゼロログ/);
});
