import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

function loadFunction(path, name, globals) {
    let source = readFileSync(new URL(path, import.meta.url), 'utf8');
    if (path.endsWith('.svelte')) source = source.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
    const ast = ts.createSourceFile('test.ts', source, ts.ScriptTarget.Latest, true);
    const declaration = ast.statements.find(s => ts.isVariableStatement(s) &&
        s.declarationList.declarations.some(d => d.name.getText(ast) === name));
    assert.ok(declaration, name);
    const code = ts.transpileModule(declaration.getText(ast), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText.replace(/^export /gm, '');
    const context = vm.createContext({ Number, Math, Date, ...globals });
    vm.runInContext(code, context);
    return vm.runInContext(name, context);
}

test('balance profile reads never activate; explicit download actions reuse the activation response', async () => {
    const calls = [];
    const response = () => new Response(JSON.stringify({ data: { user: { points: 0, download_protection_active: true } } }));
    const fetchProfile = loadFunction('../src/lib/points/ui.ts', 'fetchCurrentUserPointsProfile', {
        getClerkToken: async () => 'token',
        fetchUserPoints: async () => { calls.push('read'); return response(); },
        startDownloadProtection: async () => { calls.push('start'); return response(); },
    });
    await fetchProfile();
    const profile = await fetchProfile(true);
    assert.deepEqual(calls, ['read', 'start']);
    assert.equal(profile.points, 0);
    assert.equal(profile.downloadProtectionActive, true);
});

test('protected downloads skip cost confirmation and the extra metadata estimate', async () => {
    const confirm = loadFunction('../src/lib/api/saving-handler.ts', 'confirmPointsPreview', {
        estimatePointsForUrl: () => assert.fail('free download must not estimate again'),
        createDialog: () => assert.fail('no new-user notice or cost confirmation'),
    });
    assert.equal(await confirm('https://example.com/video', { points: 0, downloadProtectionActive: true }), true);
});

test('expired protection keeps normal cost confirmation without a first-download subsidy', async () => {
    let dialog;
    const globals = {
        t: (key, args) => args ? `${key}:${args.required}` : key, get: value => value,
        createDialog: value => { dialog = value; value.buttons[1].action(); },
    };
    const confirm = loadFunction('../src/lib/api/saving-handler.ts', 'confirmPointsPreview', {
        ...globals,
        askDownloadPoints: loadFunction('../src/lib/api/saving-handler.ts', 'askDownloadPoints', globals),
        isYouTubeDownloadPageRoute: () => false, isHomePageRoute: () => true,
        estimatePointsForUrl: async () => ({ points: 220, hasEstimate: true }),
    });
    assert.equal(await confirm('https://example.com/video', { points: 20, downloadProtectionActive: false }), 220);
    assert.equal(dialog.bodyText, 'dialog.points_preview.balance:220');
    assert.ok(!dialog.bodyText.includes('first_grace'));
});

for (const protectedDownload of [true, false]) {
    test(`batch zero-balance precheck: protection ${protectedDownload ? 'active' : 'expired'}`, async () => {
        const events = [];
        const download = loadFunction('../src/components/dialog/BatchDialog.svelte', 'downloadSelected', {
            running: false, pointsCheckLoading: false, selectedCountValue: 1,
            COLLECTION_SELECTION_LIMIT: 20, clerkEnabled: true, pointsPreviewReady: true,
            pointsPreviewLoading: false, $isSignedIn: true,
            items: [{ url: 'https://example.com/video' }], selected: [true], pointsPreviewRequired: 1000,
            fetchUserPointsProfile: async action => {
                assert.equal(action, true);
                events.push('activate');
                return { points: 0, membershipActive: false, downloadProtectionActive: protectedDownload };
            },
            showPointsInsufficient: () => events.push('insufficient'),
            showPointsError: () => assert.fail('unexpected error'),
            confirmBatchDownloadReadiness: async () => { events.push('readiness'); return null; },
        });
        await download();
        assert.deepEqual(events, protectedDownload ? ['activate', 'readiness'] : ['activate', 'insufficient']);
    });
}

test('homepage failed platform handoff still starts protection on the explicit download click', async () => {
    const events = [];
    const submit = loadFunction('../src/components/save/Omnibox.svelte', 'submit', {
        trackDownload() {}, readingClipboard: false, pasteHint: false, submitInFlight: false, $dialogs: [], isDisabled: false, isLoading: false, isDownloadable: true,
        downloadButtonState: { set() {} }, clerkEnabled: true,
        requireDownloadAuth: async () => true, rememberLinkForAuthReturn() {}, clearRememberedLink() {},
        fetchCurrentUserPointsProfile: async action => { assert.equal(action, true); events.push('activate'); return { points: 0 }; },
        detectedUrls: ['https://example.com/unsupported'], getDouyinGuideReason: () => 'browse',
        showDouyinGuideDialog: () => events.push('handoff'),
    });
    await submit();
    assert.deepEqual(events, ['activate', 'handoff']);
});

test('Clerk outage offers retry and does not continue to the download', async () => {
    const events = [];
    let dialog;
    const path = '../src/lib/auth/download-auth.ts';
    const checkDownloadAuth = loadFunction(path, 'checkDownloadAuth', {
        get: () => false, isSignedIn: {}, initClerk: async () => null,
    });
    const auth = loadFunction(path, 'requireDownloadAuth', {
        checkDownloadAuth, trackDownload: e => events.push(e), get: () => k => k, t: {},
        createDialog: value => { dialog = value; }, DIALOG_CLOSE_SETTLE_MS: 0,
        setTimeout: callback => callback(),
    });
    assert.equal(await auth({ retry: () => events.push('retry') }), false);
    assert.equal(dialog.bodyText, 'save.auth_unavailable');
    dialog.buttons.find(b => b.main).action();
    assert.deepEqual(events, ['auth_check', 'auth_error', 'retry']);
});

for (const [reason, clipboard] of [
    ['clipboard_unavailable', undefined],
    ['clipboard_denied', { readText: async () => { throw Error('denied'); } }],
    ['clipboard_no_link', { readText: async () => 'no link' }],
]) {
    test(reason + ' focuses the field without submitting', async () => {
        const events = [];
        const paste = loadFunction('../src/components/save/Omnibox.svelte', 'pasteClipboard', {
            trackDownload: e => events.push(e), navigator: { clipboard }, extractUrls: () => [],
            linkInput: { focus: () => events.push('focus') }, pasteHint: false, readingClipboard: false,
            $dialogs: [], isDisabled: false, isLoading: false, submitInFlight: false,
        });
        await paste();
        assert.deepEqual(events, ['paste', reason, 'focus']);
    });
}

test('an async saving failure resets the button and allows another attempt', async () => {
    const events = [];
    const submit = loadFunction('../src/components/save/Omnibox.svelte', 'submit', {
        submitInFlight: false, $dialogs: [], isDisabled: false, isLoading: false, isDownloadable: true,
        readingClipboard: false, pasteHint: false, trackDownload: e => events.push(e),
        downloadButtonState: { set: e => events.push(e) }, clerkEnabled: false,
        detectedUrls: ['https://x.com/example/status/123'], getDouyinGuideReason: () => null,
        isBatchInput: false, isBilibiliVideoPage: () => true, isBilibiliUrl: () => false,
        isDouyinUrl: () => false, isTikTokUrl: () => false, parseAparatInput: () => null,
        isYouTubePlaylistCandidateUrl: () => false, isPodcastFeedCandidateUrl: () => false,
        savingHandler: async () => { events.push('saving'); throw Error('failed'); },
        createDialog: d => events.push(d.id), $t: k => k,
    });
    const expected = ['click', 'think', 'saving', 'submit_error', 'download-submit-error', 'idle'];
    await submit();
    await submit();
    assert.deepEqual(events, [...expected, ...expected]);
});

test('Clarity receives only the event name and cannot interrupt the action', () => {
    const events = [];
    const track = loadFunction('../src/lib/analytics/download.ts', 'trackDownload', {
        window: { clarity: (...args) => { events.push(args); throw Error('blocked'); } },
    });
    track('api_start');
    assert.deepEqual(events, [['event', 'dl_api_start']]);
});

for (const [event, reply] of [
    ['api_ok', { status: 'redirect' }],
    ['api_auth_error', { status: 'error', error: { code: 'error.api.auth.clerk.missing' } }],
    ['api_error', { status: 'error', error: { code: 'error.api.points.insufficient' } }],
    ['api_timeout', new DOMException('timeout', 'TimeoutError')],
    ['api_network_error', new TypeError('offline')],
    ['api_invalid_response', new SyntaxError('bad json')],
]) {
    test('download POST reports ' + event + ' without the URL', async () => {
        const events = [];
        const request = loadFunction('../src/lib/api/api.ts', 'request', {
            trackDownload: e => events.push(e), getServerInfo() {}, cachedInfo: {}, get: () => ({}),
            getAuthorization() {}, getClerkEmailHeaderValue() {}, getClerkToken() {}, AbortSignal,
            currentApiURL: () => 'https://api.example.com/', createTraceId: () => 'test',
            fetch: async (_, options) => {
                events.push(options.method);
                if (reply instanceof Error) throw reply;
                return { json: async () => reply };
            },
        });
        await request({ url: 'https://example.com/private' });
        assert.deepEqual(events, ['api_start', 'POST', event]);
    });
}
