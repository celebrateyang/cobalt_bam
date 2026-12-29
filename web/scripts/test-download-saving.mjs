import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { File } from "node:buffer";
import { test } from "node:test";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const load = (path, dependencies, globals = {}) => {
    const source = readFileSync(new URL(path, root), "utf8");
    const compiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    vm.runInNewContext(compiled, {
        exports, Error, File, ...globals,
        require: name => {
            assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
            return dependencies[name];
        },
    }, { filename: fileURLToPath(new URL(path, root)) });
    return exports;
};

const fixture = (pref = "download", browserWindow) => {
    const settings = { save: { savingMethod: pref } };
    const device = { is: { iOS: false }, supports: { share: true, directDownload: true } };
    const dialogs = [], events = [], callbacks = [], timers = [], dom = [];
    const navigator = {
        userActivation: { isActive: true },
        share: async () => {},
        canShare: () => true,
        clipboard: { writeText: async () => {} },
    };
    const deps = {
        "svelte/store": { get: store => store },
        "$lib/state/settings": { default: settings },
        "$lib/device": { device },
        "$lib/i18n/translations": { t: key => key },
        "$lib/state/dialogs": { createDialog: dialog => dialogs.push(dialog) },
        "$lib/analytics/saving": { trackSave: (...args) => events.push(args) },
        "$lib/state/referral-gift": { offerReferralGift: (...args) => events.push(["gift", ...args]) },
    };
    class MockURL extends URL {
        static createObjectURL() { dom.push("create"); return "blob:media"; }
        static revokeObjectURL(url) { dom.push(`revoke:${url}`); }
    }
    const api = load("src/lib/download.ts", deps, {
        navigator, URL: MockURL,
        document: {
            body: { appendChild: () => dom.push("append") },
            createElement: () => ({ click: () => dom.push("click"), remove: () => dom.push("remove") }),
        },
        window: browserWindow ?? { location: { href: "https://example.com/en" }, open: () => ({}) },
        setTimeout: (callback, delay) => timers.push({ callback, delay }),
    });
    const file = new File(["media"], "video.mp4", { type: "video/mp4" });
    const params = { file, onSaveResult: result => callbacks.push(result) };
    return { api, params, device, navigator, dialogs, callbacks, timers, dom, events };
};

const episodes = load('src/lib/youtube-clip/episodes.ts', {});

const tunnelFixture = (mobile = false, storage = { getDirectory() {} }, diskAvailable = true, { spaceFits = true, leftoverFiles = 0 } = {}) => {
    const pipelines = [], downloads = [], states = [], dialogs = [];
    const releases = [], subtitleNotices = [], finalizes = [], apiRequests = [];
    let nextApiResponse = null;
    const page = { params: { lang: 'en' }, route: { id: '/[lang]' } };
    const settings = { save: { localProcessing: 'disabled', downloadMode: 'auto' } };
    let probes = 0;
    const visited = [];
    const source = readFileSync(new URL('src/lib/api/saving-handler.ts', root), 'utf8');
    const compiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    const dependencies = {
        '$lib/env': { default: { ENABLE_DEPRECATED_YOUTUBE_HLS: false } },
        '$lib/device': { device: { is: { mobile } } },
        '$lib/storage/opfs-probe?worker': { default: class {
            postMessage() { queueMicrotask(() => this.onmessage({ data: { available: diskAvailable, fits: diskAvailable ? spaceFits : undefined } })); }
            terminate() {}
        } },
        '$lib/api/mobile-large-download': load('src/lib/api/mobile-large-download.ts', { '$lib/storage/space': { mergeSpaceBytes: size => size * 2 } }, { URL }),
        '$lib/storage/opfs': { getFileStorageUsage: async () => ({ files: leftoverFiles }) },
        '$app/navigation': { goto: async path => visited.push(path) },
        '$app/stores': { page },
        '$lib/state/settings': { default: settings },
        '$lib/settings/lazy-get': { default: state => (section, key) => key === 'downloadMode' && state[section][key] !== 'auto' ? state[section][key] : undefined },
        '$lib/api/suno-home-mode': load('src/lib/api/suno-home-mode.ts', {}, { URL }),
        '$lib/i18n/translations': { t: key => key, loadTranslations: async () => {} },
        '$lib/api/points': {
            releasePointsHold: async (...args) => releases.push(args),
            finalizePointsHold: async (...args) => finalizes.push(args),
        },
        'svelte/store': { get: value => value },
        '$lib/state/clerk': { clerkEnabled: false },
        '$lib/auth/download-auth': { requireDownloadAuth: async () => true },
        '$lib/api/reddit-photo-handoff': { redditPhotoHandoff: () => null },
        '$lib/api/repeat-error-cache': { repeatErrorCache: { lookup: () => null } },
        '$lib/state/omnibox': { downloadButtonState: { set: state => states.push(state) } },
        '$lib/state/task-manager/queue': { queue: {}, updateItem: () => {} },
        '$lib/api/duplicate-download': load('src/lib/api/duplicate-download.ts', {}, { URL }),
        '$lib/state/queue-visibility': { queueVisible: { set: () => {} } },
        '$lib/task-manager/queue': { createSavePipeline: (...args) => pipelines.push(args) },
        '$lib/download': { downloadFile: (...args) => downloads.push(args) },
        '$lib/history': { addToHistory: () => {} },
        '$lib/state/dialogs': { createDialog: dialog => dialogs.push(dialog) },
        '$lib/state/subtitle-download': { subtitleDownloadNotice: { set: value => subtitleNotices.push(value) } },
        '$lib/util': { uuid: () => 'task-test' },
        '$lib/api/api-url': { currentApiURL: () => 'https://api.example.com/' },
        '$lib/api/api': { default: {
            probeCobaltTunnel: async () => { probes++; return 200; },
            request: async (request) => { apiRequests.push({ ...request }); return nextApiResponse; },
        } },
    };
    vm.runInNewContext(compiled, {
        exports, URL, setTimeout, clearTimeout, console: { log: () => {} },
        navigator: { storage },
        window: { location: { origin: 'https://example.com' } },
        require: name => dependencies[name] || (name === '$lib/youtube-clip/episodes' ? episodes : {}),
    });
    return { dependencies, savingHandler: exports.savingHandler, buildSaveRequest: exports.buildSaveRequest, page, settings, pipelines, downloads, states, dialogs, releases, subtitleNotices, probes: () => probes, visited,
        finalizes, apiRequests, setNextApiResponse: (value) => { nextApiResponse = value; } };
};

test('Direct Bridge settles protected downloads silently but asks if protection expired', async () => {
    for (const protectedDownload of [true, false]) {
        const f = tunnelFixture();
        f.dependencies['$lib/state/clerk'].clerkEnabled = true;
        f.dependencies['$lib/api/points'].finalizePointsHold = async id => {
            f.finalizes.push(id);
            return { ok: true, status: 'finalized', charged: 0, direct: { url: directUrl, directUrl } };
        };
        const directUrl = 'https://cdn.example.com/media.mp4';
        f.setNextApiResponse({ status: 'redirect', service: 'bilibili', url: '', pendingDirect: true,
            filename: 'media.mp4', points: { outcome: 'held', required: 32, holdId: 'bridge',
                chargePolicy: protectedDownload ? 'new_user_protection' : 'standard' } });
        const pending = f.savingHandler({ request: { url: 'https://www.bilibili.com/video/BV1zy4y1L7Xd' },
            pointsProfile: { points: 200, downloadProtectionActive: true } });
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(f.dialogs.map(d => d.type), [protectedDownload ? 'preview-download' : 'small']);
        if (!protectedDownload) f.dialogs[0].buttons[0].action();
        await pending;
        assert.deepEqual(f.finalizes, protectedDownload ? ['bridge'] : []);
        assert.equal(f.releases.length, protectedDownload ? 0 : 1);
    }
});

test('Direct Bridge membership skips estimates and points prompts unless the API requires points', async () => {
    for (const covered of [true, false]) {
        const f = tunnelFixture();
        f.dependencies['$lib/state/clerk'].clerkEnabled = true;
        let estimates = 0;
        f.dependencies['$lib/api/api'].default.expand = async () => { estimates++; };
        const directUrl = 'https://cdn.example.com/media.mp4';
        const points = covered ? { outcome: 'member', required: 32 }
            : { outcome: 'held', required: 32, holdId: 'bridge' };
        f.setNextApiResponse({ status: 'redirect', service: 'bilibili', pendingDirect: !covered,
            url: covered ? directUrl : '', directUrl: covered ? directUrl : undefined,
            filename: 'media.mp4', points });
        const pending = f.savingHandler({ request: { url: 'https://www.bilibili.com/video/BV1zy4y1L7Xd' },
            pointsProfile: { points: 200, membershipActive: true } });
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(estimates, 0);
        assert.deepEqual(f.dialogs.map(d => d.type), [covered ? 'preview-download' : 'small']);
        if (!covered) f.dialogs[0].buttons[0].action();
        await pending;
        assert.equal(f.finalizes.length, 0);
        assert.equal(f.releases.length, covered ? 0 : 1);
    }
});

for (const decision of ['cancel', 'finalized', 'released', 'failed', 'same price', 'changed price']) {
    test(`Direct Bridge waits for approval and successful settlement: ${decision}`, async () => {
        const f = tunnelFixture();
        f.dependencies['$lib/state/clerk'].clerkEnabled = true;
        const estimated = decision.endsWith('price');
        const success = decision === 'finalized' || decision === 'same price';
        const cancel = decision === 'cancel' || decision === 'changed price';
        if (estimated) f.dependencies['$lib/api/api'].default.expand = async () => ({
            items: [{ duration: decision === 'same price' ? 960 : 900 }],
        });
        f.dependencies['$lib/i18n/translations'].t = (key, data) => data ? key + ':' + data.required : key;
        f.dependencies['$lib/api/points'].finalizePointsHold = async id => {
            f.finalizes.push(id);
            return { ok: decision !== 'failed', status: success ? 'finalized' : decision,
                direct: success ? { url: directUrl, directUrl } : undefined };
        };
        const directUrl = 'https://cdn.example.com/media.mp4';
        f.setNextApiResponse({ status: 'redirect', service: 'bilibili', url: '', pendingDirect: true,
            filename: 'media.mp4', points: { before: 200, required: 32, holdId: 'bridge' } });
        const pending = f.savingHandler({ request: { url: 'https://www.bilibili.com/video/BV1zy4y1L7Xd' },
            pointsProfile: { points: 200 } });
        await new Promise(resolve => setImmediate(resolve));
        if (estimated) {
            assert.equal(f.apiRequests.length, 0);
            f.dialogs[0].buttons[1].action();
            await new Promise(resolve => setImmediate(resolve));
        }
        assert.equal(f.apiRequests[0].confirmDirectPoints, true);
        if (decision !== 'same price') {
            assert.equal(f.dialogs.length, estimated ? 2 : 1);
            assert.equal(f.dialogs.at(-1).bodyText, 'dialog.points_preview.balance_enough:32');
            assert.equal(f.finalizes.length, 0);
            f.dialogs.at(-1).buttons[cancel ? 0 : 1].action();
        } else {
            assert.equal(f.dialogs.at(-1).type, 'preview-download');
        }
        await pending;
        assert.equal(f.dialogs.some(d => d.type === 'preview-download'), success);
        assert.deepEqual(f.finalizes, cancel ? [] : decision === 'failed' ? ['bridge', 'bridge'] : ['bridge']);
        assert.equal(f.releases.length, success ? 0 : 1);
    });
}

test('homepage automatic mode requests Suno music while respecting other modes and pages', () => {
    const f = tunnelFixture();
    for (const url of ['https://suno.com/s/WJiQeJWd58rYp4je', 'https://www.suno.com/song/d888a71c-c35a-44bd-bfaa-03bc2f8580e7?sh=test', 'suno.com/s/abc']) {
        assert.equal(f.buildSaveRequest(url).downloadMode, 'audio', url);
    }
    for (const url of ['https://suno.com.evil.test/s/abc', 'https://suno.com/profile/user', 'https://example.com/s/abc']) {
        assert.equal(f.buildSaveRequest(url).downloadMode, undefined, url);
    }
    f.settings.save.downloadMode = 'mute';
    assert.equal(f.buildSaveRequest('https://suno.com/s/abc').downloadMode, 'mute');
    f.settings.save.downloadMode = 'audio';
    assert.equal(f.buildSaveRequest('https://suno.com/s/abc').downloadMode, 'audio');
    f.settings.save.downloadMode = 'auto';
    f.page.route.id = '/[lang]/download/[slug]';
    assert.equal(f.buildSaveRequest('https://suno.com/s/abc').downloadMode, undefined);
});

test('the audio format setting is always sent, so the API never falls back to mp3', () => {
    const f = tunnelFixture();
    f.settings.save.audioFormat = 'best';
    assert.equal(f.buildSaveRequest('https://www.youtube.com/watch?v=aNbNkv0-5Po').audioFormat, 'best');
    f.settings.save.audioFormat = 'mp3';
    assert.equal(f.buildSaveRequest('https://www.youtube.com/watch?v=aNbNkv0-5Po').audioFormat, 'mp3');
});

const mobileLargeArgs = {
    request: { url: 'https://youtube.com/watch?v=HB8CZzDnKHI', queueId: 'large-test', localProcessing: 'disabled' },
    response: { status: 'tunnel', type: 'merge', service: 'youtube', url: 'https://api.example.com/tunnel?id=large', filename: 'large.mp4',
        estimatedSizeBytes: 780700000, points: { holdId: 'hold-large' } },
};

test('large mobile downloads wait for confirmation, then keep the same server pipeline and skip repeat prompts', async () => {
    const f = tunnelFixture(true);
    const pending = f.savingHandler(mobileLargeArgs);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.dialogs[0].type, 'mobile-large-download');
    assert.equal(f.dialogs[0].transferPath, '/en/clipboard');
    f.dialogs[0].onDecision(true);
    await pending;
    assert.equal(f.pipelines.length, 1);
    assert.equal(f.releases.length, 0);
    await f.savingHandler(mobileLargeArgs);
    assert.equal(f.dialogs.length, 1);
});

test('desktop storage warning releases the hold when cancelled', async () => {
    const f = tunnelFixture(false, {});
    const pending = f.savingHandler(mobileLargeArgs);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.dialogs[0].type, 'small');
    f.dialogs[0].buttons[1].action();
    assert.equal(await pending, null);
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.releases[0][0], 'hold-large');
});

test('warns when the browser exposes storage but the worker cannot use it', async () => {
    const f = tunnelFixture(false, { getDirectory() {} }, false);
    const pending = f.savingHandler(mobileLargeArgs);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.dialogs[0].bodyText, 'dialog.youtube_storage.storage_unavailable');
    f.dialogs[0].buttons[0].action();
    await pending;
    assert.equal(f.pipelines.length, 1);
});

test('declining large mobile download releases its hold and starts no download', async () => {
    const f = tunnelFixture(true);
    const pending = f.savingHandler(mobileLargeArgs);
    await new Promise(resolve => setImmediate(resolve));
    f.dialogs[0].onDecision(false);
    assert.equal(await pending, null);
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.downloads.length, 0);
    assert.equal(f.releases[0][0], 'hold-large');
    assert.equal(f.states.at(-1), 'idle');
});

test('a phone can switch a large SOOP video to the smaller version', async () => {
    const f = tunnelFixture(true);
    const response = { status: 'local-processing', type: 'remux', service: 'sooplive', tunnel: [],
        source: { kind: 'hls', urls: ['https://cdn.example.com/v.m3u8'] },
        output: { type: 'video/mp4', filename: 'soop.mp4' }, estimatedSizeBytes: 3124399500,
        smallerQuality: { quality: '144', label: '540p', estimatedSizeBytes: 520733250 }, points: { holdId: 'hold-soop' } };
    f.setNextApiResponse({ ...response, estimatedSizeBytes: 520733250, smallerQuality: undefined, points: { holdId: 'hold-small' } });
    const pending = f.savingHandler({ request: { url: 'https://vod.sooplive.com/player/216250039', queueId: 'soop-test' }, response });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.dialogs[0].type, 'mobile-large-download');
    assert.match(f.dialogs[0].smallerText, /497 MB/);
    f.dialogs[0].onDecision('smaller');
    await pending;
    assert.deepEqual(f.releases.map(([id, reason]) => [id, reason]), [['hold-soop', 'mobile_large_lower_quality']]);
    assert.equal(f.apiRequests[0].videoQuality, '144');
    assert.equal(f.apiRequests[0].queueId, 'soop-test');
    assert.equal(f.pipelines.length, 1);
    assert.equal(f.pipelines[0][0].points.holdId, 'hold-small');
    assert.equal(f.dialogs.length, 1);
});

test('desktop large downloads do not show a warning', async () => {
    const f = tunnelFixture(false);
    await f.savingHandler(mobileLargeArgs);
    assert.equal(f.dialogs.length, 0);
    assert.equal(f.pipelines.length, 1);
});

test('Amazon Direct Bridge opens a download dialog without a queue task', async () => {
    const f = tunnelFixture();
    const url = 'https://m.media-amazon.com/replay/720.m3u8';
    await f.savingHandler({
        request: { url: 'https://www.amazon.com/live/video/example', localProcessing: 'forced' },
        response: { status: 'redirect', service: 'amazon', url, directUrl: url, directUrlCandidates: [url], filename: 'replay.mp4' },
    });
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.downloads.length, 0);
    assert.equal(f.dialogs.length, 1);
    assert.equal(f.dialogs[0].type, 'preview-download');
    assert.equal(f.dialogs[0].amazonHls, true);
    assert.deepEqual(Array.from(f.dialogs[0].urls), [url]);
});

test('all preview Direct Bridge platforms retain the shared manual saving UI on mobile', async () => {
    const services = ['amazon', 'youporn', 'aparat', 'deeplearningai', 'suno', 'magnific', 'bilibili',
        'bilibili_cdn', 'douyin', 'tencent_video', 'twitter', 'wechat_channels', 'xiaohongshu'];
    for (const service of services) {
        const f = tunnelFixture(true);
        const url = 'https://cdn.example.com/video.mp4';
        await f.savingHandler({
            request: { url: `https://example.com/${service}`, localProcessing: 'never' },
            response: { status: 'redirect', service, url, directUrl: url, filename: 'video.mp4' },
        });
        assert.equal(f.dialogs.length, 1, service);
        assert.equal(f.dialogs[0].type, 'preview-download', service);
        assert.equal(f.dialogs[0].subtitleSourceUrl, `https://example.com/${service}`);
        assert.equal(f.downloads.length, 0, `${service} must use the dialog's saving actions`);
    }
});

test('server processing tunnels enter the visible queue without opening a blank tab', async () => {
    for (const type of ['remux', 'merge', 'mute', 'audio', 'gif']) {
        const f = tunnelFixture();
        await f.savingHandler({
            request: { url: 'https://v.youku.com/v_show/id_test.html', localProcessing: 'never' },
            response: { status: 'tunnel', type, isHLS: true, url: 'https://api.example.com/tunnel?id=test', filename: 'video.mp4' },
        });
        assert.equal(f.pipelines.length, 1);
        assert.equal(f.pipelines[0][0].tunnel[0], 'https://api.example.com/tunnel?id=test');
        assert.equal(f.downloads.length, 0);
        assert.equal(f.probes(), 0);
    }
});

test('ordinary proxy tunnels retain the existing browser handoff', async () => {
    const f = tunnelFixture();
    await f.savingHandler({
        request: { url: 'https://example.com/video', localProcessing: 'never' },
        response: { status: 'tunnel', type: 'proxy', url: 'https://api.example.com/tunnel?id=test', filename: 'video.mp4' },
    });
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.downloads.length, 1);
    assert.equal(f.probes(), 1);
    assert.equal(f.subtitleNotices.at(-1)?.url, 'https://example.com/video');
});

test("CDN downloads open once without a false blocked-popup dialog or Referer", async () => {
    for (const host of ["video.twimg.com", "v.tiktokcdn.com", "v.tiktokcdn-us.com", "v.tiktokcdn-eu.com"]) {
        const url = `https://${host}/video.mp4`;
        const calls = [], navigation = [], links = [];
        const opened = {
            opener: {},
            document: {
                createElement: tag => {
                    assert.equal(tag, "a");
                    return {
                        click() {
                            assert.equal(opened.opener, null);
                            assert.equal(this.target, "_self");
                            assert.equal(this.rel, "noreferrer");
                            assert.equal(this.referrerPolicy, "no-referrer");
                            assert.equal(links[0], this);
                            navigation.push(this.href);
                        },
                        remove() { links.splice(links.indexOf(this), 1); },
                    };
                },
                body: { appendChild: link => links.push(link) },
            },
        };
        const f = fixture("download", {
            location: { href: "https://example.com/en" },
            // Model the actual browser behavior that caused the false warning.
            open: (...args) => { calls.push(args); return args[2]?.includes("noopener") ? null : opened; },
        });
        assert.equal(await f.api.downloadFile({ url, onSaveResult: f.params.onSaveResult }), "download");
        assert.deepEqual(calls, [["", "_blank"]]);
        assert.deepEqual(navigation, [url]);
        assert.equal(links.length, 0);
        assert.equal(f.dialogs.length, 0);
        assert.deepEqual(f.callbacks, ["download"]);
    }
});

test("genuinely blocked tabs keep the manual download fallback", async () => {
    for (const url of ["https://video.twimg.com/video.mp4", "https://example.com/video.mp4"]) {
        const calls = [];
        const f = fixture("download", {
            location: { href: "https://example.com/en" },
            open: (...args) => { calls.push(args); return null; },
        });
        assert.equal(await f.api.downloadFile({ url, onSaveResult: f.params.onSaveResult }), "dialog");
        assert.equal(calls.length, 1);
        assert.equal(f.dialogs.length, 1);
        assert.equal(f.dialogs[0].url, url);
        assert.equal(f.dialogs[0].bodyText, "dialog.saving.blocked");
        assert.deepEqual(f.callbacks, ["dialog"]);
    }
});

test("ordinary URLs open directly without an extra tab or dialog", () => {
    const calls = [];
    const f = fixture("download", {
        location: { href: "https://example.com/en" },
        open: (...args) => { calls.push(args); return {}; },
    });
    assert.equal(f.api.openURL("https://example.com/video.mp4"), true);
    assert.deepEqual(calls, [["https://example.com/video.mp4", "_blank"]]);
    assert.equal(f.dialogs.length, 0);
});

test("browser handoff does not release a blob before the browser consumes it", async () => {
    const f = fixture();
    assert.equal(await f.api.downloadFile(f.params), "download");
    assert.deepEqual(f.dom, ["create", "append", "click", "remove"]);
    assert.deepEqual(f.callbacks, ["download"]);
    assert.equal(f.timers[0].delay, 60_000);
    f.timers[0].callback();
    assert.equal(f.dom.at(-1), "revoke:blob:media");
});

test("share feedback waits for the native share operation", async () => {
    const f = fixture("share");
    let finish;
    f.navigator.share = () => new Promise(resolve => { finish = resolve; });
    const pending = f.api.downloadFile(f.params);
    assert.deepEqual(f.callbacks, []);
    finish();
    assert.equal(await pending, "shared");
    assert.deepEqual(f.callbacks, ["shared"]);
});

test("share cancellation is handled and never marked as a download", async () => {
    const f = fixture("share");
    f.navigator.share = async () => { throw Object.assign(new Error("cancel"), { name: "AbortError" }); };
    assert.equal(await f.api.downloadFile(f.params), "cancelled");
    assert.deepEqual(f.callbacks, ["cancelled"]);
});

test("file-specific sharing support is checked", async () => {
    const f = fixture("share");
    let called = false;
    f.navigator.canShare = () => false;
    f.navigator.share = async () => { called = true; };
    assert.equal(await f.api.downloadFile(f.params), "failed");
    assert.equal(called, false);
});

test("a missing clipboard cannot report a copied link", async () => {
    const f = fixture("copy");
    f.navigator.clipboard = undefined;
    assert.equal(await f.api.downloadFile({ url: "https://example.com/video" }), "failed");
});

test("expired user activation on a remote URL keeps the manual download fallback", async () => {
    const f = fixture();
    f.navigator.userActivation.isActive = false;
    assert.equal(await f.api.downloadFile({ url: 'https://example.com/video', onSaveResult: f.params.onSaveResult }), "dialog");
    assert.equal(f.dialogs.length, 1);
    assert.deepEqual(f.callbacks, ["dialog"]);
    assert.deepEqual(f.dom, []);
});

test("ready desktop files download without a second prompt after activation expires", async () => {
    const f = fixture();
    f.navigator.userActivation.isActive = false;
    assert.equal(await f.api.downloadFile(f.params), "download");
    assert.equal(f.dialogs.length, 0);
    assert.deepEqual(f.callbacks, ["download"]);
    assert.equal(f.dom.filter(value => value === "click").length, 1);
    const forced = fixture();
    assert.equal(await forced.api.downloadFile({ ...forced.params, forceDialog: true }), "dialog");
    assert.deepEqual(forced.dom, []);
});

test("iPhone queue saving and repeat saving reuse the result and dialog callback", async () => {
    const f = fixture();
    f.device.is.iOS = true;
    const queue = { one: { state: "done", resultFile: f.params.file, filename: "ready.mp4", mimeType: "video/mp4" } };
    const { saveQueueFile } = load("src/lib/task-manager/save-file.ts", {
        "svelte/store": { get: store => store },
        "$lib/device": { device: f.device },
        "$lib/download": f.api,
        "$lib/state/task-manager/queue": {
            queue, updateItem: (id, update) => { queue[id] = update(queue[id]); },
        },
    });
    assert.equal(await saveQueueFile("one", "bulk"), "dialog");
    assert.equal(queue.one.saveRequested, false);
    assert.equal(f.dialogs[0].file.name, "ready.mp4");
    f.dialogs[0].onSaveResult("cancelled");
    assert.equal(queue.one.saveRequested, false);
    await saveQueueFile("one");
    assert.equal(f.dialogs[1].saveContext.repeat, true);
    assert.equal(queue.one.saveAttempts, 2);
    f.dialogs[1].onSaveResult("download");
    assert.equal(queue.one.saveRequested, true);
    assert.equal(queue.one.saveOutcome, "download");
    assert.equal(await f.dialogs[1].file.text(), "media");
    assert.deepEqual(f.dom, []);
});

// GA4 treats an event parameter named "source" as the traffic source.
test("saving telemetry does not include filenames, links or account data", () => {
    const calls = [];
    const { trackSave } = load("src/lib/analytics/saving.ts", {}, {
        window: { gtag: (...args) => calls.push(args), clarity: (...args) => calls.push(args) },
    });
    trackSave("cancelled", "share", { source: "queue", repeat: true, taskId: "private-task" });
    assert.deepEqual(JSON.parse(JSON.stringify(calls[0][2])), {
        action: "cancelled", method: "share", save_source: "queue", repeat: true,
    });
});

test("mobile bulk saving selects one pending file and excludes active folder writes", () => {
    const f = fixture();
    const { getQueueSaveCandidates } = load("src/lib/task-manager/save-file.ts", {
        "svelte/store": { get: store => store },
        "$lib/device": { device: f.device },
        "$lib/download": f.api,
        "$lib/state/task-manager/queue": { queue: {}, updateItem: () => {} },
    });
    const done = { state: "done", resultFile: f.params.file };
    const items = {
        handedOff: { ...done, saveRequested: true },
        pending: done,
        next: done,
        writing: { ...done, autoSave: { state: "saving" } },
        saved: { ...done, autoSave: { state: "saved" } },
        failed: { state: "error" },
    };
    const ids = (individual) => Array.from(getQueueSaveCandidates(items, individual), ([id]) => id);
    assert.deepEqual(ids(true), ["pending"]);
    assert.deepEqual(ids(false), ["handedOff", "pending", "next"]);
    items.pending = { ...done, saveRequested: true };
    assert.deepEqual(ids(true), ["next"]);
    items.next = { ...done, saveRequested: true };
    assert.deepEqual(ids(true), ["handedOff"]);
});

test("campaigns do not interrupt overseas users, processing, saving or errors", () => {
    const { canShowCampaign } = load("src/lib/curious-cat/visibility.ts", {});
    assert.equal(canShowCampaign("en", {}), false);
    assert.equal(canShowCampaign("zh", {}), true);
    for (const state of ["waiting", "running", "error", "done"]) {
        assert.equal(canShowCampaign("zh", { one: { state } }), false);
    }
    // A browser handoff is not proof that the user has saved the file.
    assert.equal(canShowCampaign("zh", { one: { state: "done", saveRequested: true } }), false);
    assert.equal(canShowCampaign("zh", { one: { state: "done", autoSave: { state: "saved" } } }), true);
});

test("automatic local download works after user activation expires and keeps manual fallback", async () => {
    const f = fixture(); f.navigator.userActivation.isActive = false;
    assert.equal(await f.api.downloadFile({ ...f.params, automatic: true }), "download");
    assert.equal(f.dialogs.length, 0); assert.ok(f.dom.includes("click"));
    for (const pref of ["ask", "share"]) {
        const g = fixture(pref); g.navigator.userActivation.isActive = false;
        assert.equal(await g.api.downloadFile({ ...g.params, automatic: true }), "dialog");
        assert.deepEqual(g.dom, []);
    }
    const iphone = fixture(); iphone.device.is.iOS = true;
    iphone.navigator.userActivation.isActive = false;
    assert.equal(await iphone.api.downloadFile({ ...iphone.params, automatic: true }), "dialog");
    assert.deepEqual(iphone.dom, []);
});

test("automatic queue saving reuses the result, allows manual repeat and skips a manual-save race", async () => {
    const f = fixture(); f.navigator.userActivation.isActive = false;
    const queue = { one: { state: "done", resultFile: f.params.file, filename: "ready.mp4", mimeType: "video/mp4" } };
    const { saveQueueFile } = load("src/lib/task-manager/save-file.ts", {
        "svelte/store": { get: store => store }, "$lib/device": { device: f.device }, "$lib/download": f.api,
        "$lib/state/task-manager/queue": { queue, updateItem: (id, update) => { queue[id] = update(queue[id]); } },
    });
    assert.equal(await saveQueueFile("one", "queue", true), "download");
    assert.equal(queue.one.saveRequested, true); assert.equal(queue.one.saveAttempts, 1);
    await saveQueueFile("one", "queue", true);
    assert.equal(queue.one.saveAttempts, 1);
    f.navigator.userActivation.isActive = true;
    assert.equal(await saveQueueFile("one"), "download");
    assert.equal(queue.one.saveAttempts, 2); assert.equal(await queue.one.resultFile.text(), "media");
});

test("tracking failure cannot block saving", () => {
    const { trackSave } = load("src/lib/analytics/saving.ts", {}, {
        window: { gtag: () => { throw new Error("analytics unavailable"); } },
    });
    assert.doesNotThrow(() => trackSave("download", "download"));
});

test("gift invitations follow successful handoffs, never cancelled, blocked or copy-only actions", async () => {
    const gifts = f => f.events.filter(event => event[0] === "gift").map(event => event[1]);
    const local = fixture();
    await local.api.downloadFile(local.params);
    assert.deepEqual(gifts(local), ["browser_handoff"]);

    const shared = fixture("share");
    await shared.api.downloadFile(shared.params);
    assert.deepEqual(gifts(shared), ["file_shared"]);

    const cancelled = fixture("share");
    cancelled.navigator.share = async () => { throw Object.assign(new Error("cancel"), { name: "AbortError" }); };
    await cancelled.api.downloadFile(cancelled.params);
    assert.deepEqual(gifts(cancelled), []);

    const blocked = fixture("download", { location: { href: "https://example.com/en" }, open: () => null });
    await blocked.api.downloadFile({ url: "https://example.com/video" });
    assert.deepEqual(gifts(blocked), []);

    const copied = fixture("copy");
    await copied.api.downloadFile({ url: "https://example.com/video" });
    assert.deepEqual(gifts(copied), []);
});

test("queue saving carries one task identity through repeated file wrappers and native sharing", async () => {
    const f = fixture();
    for (const method of ["download", "share"]) {
        await f.api.saveWithFeedback(method, {
            file: new File(["media"], "video.mp4"), saveContext: { taskId: "same-task", repeat: true },
        });
    }
    const identities = f.events.filter(event => event[0] === "gift").map(event => event[2]);
    assert.deepEqual(identities, ["same-task", "same-task"]);
});

const MB = 1024 * 1024;
const phoneAutoArgs = (response) => ({
    request: { url: 'https://youtube.com/watch?v=pdY5yREkdnw', queueId: 'phone-test', localProcessing: 'preferred',
        youtubeAutoQuality: true, youtubeAutoQualityMaxBytes: 200 * MB },
    response,
});
const phone720 = { status: 'local-processing', type: 'merge', service: 'youtube', tunnel: ['https://api.example.com/tunnel?id=v', 'https://api.example.com/tunnel?id=a'],
    output: { type: 'video/mp4', filename: 'talk.mp4' }, estimatedSizeBytes: 250 * MB, points: { holdId: 'hold-phone' },
    youtubeAutoQuality: { fromHeight: 1080, toHeight: 720, fromEstimatedSizeBytes: 520 * MB, toEstimatedSizeBytes: 250 * MB } };
const phone360 = { status: 'redirect', service: 'youtube', url: 'https://rr1---sn-x.googlevideo.com/videoplayback?itag=18',
    directUrl: 'https://rr1---sn-x.googlevideo.com/videoplayback?itag=18', filename: 'talk.mp4', estimatedSizeBytes: 120 * MB,
    points: { holdId: 'hold-phone360' },
    youtubeAutoQuality: { fromHeight: 1080, toHeight: 360, fromEstimatedSizeBytes: 1040 * MB, toEstimatedSizeBytes: 120 * MB,
        alternatives: [{ height: 720, estimatedSizeBytes: 500 * MB }] } };

test('phones get one quality dialog: recommended first, then skipped heights, then the original', async () => {
    const f = tunnelFixture(true);
    const pending = f.savingHandler(phoneAutoArgs(phone360));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.dialogs.length, 1);
    assert.equal(f.dialogs[0].type, 'youtube-mobile-quality');
    assert.equal(JSON.stringify(f.dialogs[0].options.map(option => option.value)), JSON.stringify(['recommended', 'q:720', 'original']));
    assert.equal(f.dialogs[0].options[0].recommended, true);
    assert.equal(f.dialogs[0].options[0].note, 'dialog.youtube_mobile_quality.single_file');
    f.dialogs[0].onDecision('recommended');
    await pending;
    // The 360p single file opens the direct download dialog and settles its hold.
    assert.equal(f.dialogs[1].type, 'preview-download');
    assert.equal(JSON.stringify(f.dialogs[1].urls), JSON.stringify([phone360.directUrl]));
    assert.equal(f.finalizes[0][0], 'hold-phone360');
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.releases.length, 0);
});

test('a phone choosing another height re-requests it once, without the large-file warning', async () => {
    const f = tunnelFixture(true);
    f.setNextApiResponse({ ...phone720, youtubeAutoQuality: undefined, estimatedSizeBytes: 520 * MB, points: { holdId: 'hold-phone' } });
    const pending = f.savingHandler(phoneAutoArgs(phone360));
    await new Promise(resolve => setImmediate(resolve));
    f.dialogs[0].onDecision('q:720');
    await pending;
    assert.equal(f.releases[0][1], 'youtube_auto_quality_original');
    assert.equal(f.apiRequests.length, 1);
    assert.equal(f.apiRequests[0].videoQuality, '720');
    assert.equal(f.apiRequests[0].youtubeAutoQuality, false);
    assert.equal(f.apiRequests[0].youtubeAutoQualityMaxBytes, undefined);
    assert.equal(f.dialogs.length, 1);
    assert.equal(f.pipelines.length, 1);
});

test('a phone cancelling the quality dialog releases the hold and starts nothing', async () => {
    const f = tunnelFixture(true);
    const pending = f.savingHandler(phoneAutoArgs(phone720));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(JSON.stringify(f.dialogs[0].options.map(option => option.value)), JSON.stringify(['recommended', 'original']));
    assert.equal(f.dialogs[0].options[0].note, undefined);
    f.dialogs[0].onDecision(null);
    assert.equal(await pending, null);
    assert.equal(f.releases[0][1], 'youtube_mobile_quality_cancelled');
    assert.equal(f.pipelines.length, 0);
    assert.equal(f.states.at(-1), 'idle');
});

test('desktop keeps the two-button 720p dialog', async () => {
    const f = tunnelFixture(false);
    const pending = f.savingHandler(phoneAutoArgs(phone720));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.dialogs[0].type, 'small');
    f.dialogs[0].buttons[0].action();
    await pending;
    assert.equal(f.pipelines.length, 1);
});

test('a small YouTube merge that does not fit offers to clear leftover files', async () => {
    const url = 'https://www.youtube.com/watch?v=Y8cLVEl6daQ';
    const response = { status: 'local-processing', type: 'merge', service: 'youtube', tunnel: ['a', 'b'],
        output: { type: 'video/mp4', filename: 'v.mp4' }, estimatedSizeBytes: 141635173, points: { holdId: 'hold-small' } };
    const start = async (leftoverFiles) => {
        const f = tunnelFixture(false, { getDirectory() {} }, true, { spaceFits: false, leftoverFiles });
        const pending = f.savingHandler({ url, response });
        await new Promise(resolve => setTimeout(resolve, 10));
        assert.equal(f.dialogs.length, 1);
        assert.equal(f.dialogs[0].bodyText, 'dialog.youtube_storage.storage_low');
        return { f, pending, buttons: f.dialogs[0].buttons };
    };
    const cleared = await start(2);
    assert.equal(cleared.buttons.length, 3);
    cleared.buttons[0].action(); await cleared.pending;
    assert.deepEqual(cleared.f.visited, ['/en/settings/local']);
    assert.equal(cleared.f.releases[0][0], 'hold-small');
    assert.equal(cleared.f.pipelines.length, 0);

    const kept = await start(0);
    assert.equal(kept.buttons.length, 2, 'nothing to clear');
    kept.buttons[0].action(); await kept.pending;
    assert.equal(kept.f.pipelines.length, 1);
    assert.equal(kept.f.releases.length, 0);
});
