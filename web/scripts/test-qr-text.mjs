import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import QRCode from 'qrcode';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const compiled = ts.transpileModule(read('../src/lib/clipboard/qr-text.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function runtime({ hash = '', stored = {}, blockStorage = false, pathname = '/zh/clipboard/text' } = {}) {
    const exports = {};
    const location = { hash, pathname, search: '' };
    const sessionStorage = {
        getItem: (key) => { if (blockStorage) throw new Error('blocked'); return stored[key] ?? null; },
        setItem: (key, value) => { if (blockStorage) throw new Error('blocked'); stored[key] = value; },
        removeItem: (key) => { delete stored[key]; },
    };
    const history = {
        state: null,
        replaceState: (_state, _title, url) => { location.hash = ''; location.replaced = url; },
    };
    const window = { location, history, sessionStorage };
    const context = { exports, window, location, history, sessionStorage,
        TextEncoder, TextDecoder, Uint8Array, btoa, atob };
    runInNewContext(compiled, context);
    return { ...exports, window, location, stored, context };
}

test('text survives the round trip exactly', () => {
    const { encodeQrText, decodeQrText } = runtime();
    for (const text of ['hello', '\u4f60\u597d\n\u7b2c\u4e8c\u884c\t', '\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67 ok',
        '\ufeffbom', 'https://a.com/?x=1&y=2#z', ' spaces ']) {
        const encoded = encodeQrText(text);
        assert.match(encoded, /^[A-Za-z0-9_-]+$/);
        assert.equal(decodeQrText(encoded), text);
    }
});

test('damaged codes are rejected', () => {
    const { decodeQrText, encodeQrText } = runtime();
    assert.equal(decodeQrText(''), null);
    assert.equal(decodeQrText('%%%'), null);
    assert.equal(decodeQrText(encodeQrText('\u4f60\u597d').slice(0, -2)), null);
});

test('the longest allowed text fits in a QR code', () => {
    const { buildQrTextUrl, qrTextByteLength, QR_TEXT_MAX_BYTES } = runtime();
    const text = '\u4f60'.repeat(QR_TEXT_MAX_BYTES / 3);
    assert.equal(qrTextByteLength(text), QR_TEXT_MAX_BYTES);
    const url = buildQrTextUrl('https://freesavevideo.online', 'zh', text);
    assert.ok(QRCode.create(url, { errorCorrectionLevel: 'L' }).version <= 27);
});

test('opening a link clears the address and keeps the text for a refresh', () => {
    const first = runtime({ hash: '#t=aGk' });
    assert.equal(first.readIncomingQrText(), 'aGk');
    assert.equal(first.location.replaced, '/zh/clipboard/text');
    const refreshed = runtime({ stored: first.stored });
    assert.equal(refreshed.readIncomingQrText(), 'aGk');
    refreshed.clearIncomingQrText();
    assert.equal(refreshed.readIncomingQrText(), null);
});

test('blocked storage still shows the text', () => {
    const page = runtime({ hash: '#t=aGk', blockStorage: true });
    assert.equal(page.readIncomingQrText(), 'aGk');
    assert.equal(page.readIncomingQrText(), 'aGk');
});

test('app.html removes the text from the address before analytics load', () => {
    const html = read('../src/app.html');
    const start = html.indexOf('if (/^\\/[a-z]{2}\\/clipboard\\/text');
    assert.ok(start > 0 && start < html.indexOf('clarity.ms'));
    const snippet = html.slice(start, html.indexOf('window.deferredPrompt = null;'));

    const page = runtime({ hash: '#t=aGk' });
    runInNewContext(snippet, page.context);
    assert.equal(page.location.hash, '');
    assert.equal(page.stored[page.QR_TEXT_STORAGE_KEY], 'aGk');
    assert.equal(page.readIncomingQrText(), 'aGk');

    const other = runtime({ hash: '#t=aGk', pathname: '/zh/clipboard' });
    runInNewContext(snippet, other.context);
    assert.equal(other.location.hash, '#t=aGk');
});
