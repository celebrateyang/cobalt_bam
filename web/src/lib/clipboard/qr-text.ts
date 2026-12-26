// Text travels inside the QR link's fragment, so it never reaches a server.
// app.html moves the fragment into session storage before analytics scripts
// load. Keep the prefix and the storage key in sync with that script.
export const QR_TEXT_HASH_PREFIX = '#t=';
export const QR_TEXT_STORAGE_KEY = 'fsv_qr_text';

// About 300 Chinese characters. Denser codes are hard to scan from a screen.
export const QR_TEXT_MAX_BYTES = 900;

type QrTextWindow = Window & { __fsvQrText?: string };

export const qrTextByteLength = (text: string): number =>
    new TextEncoder().encode(text).length;

export const encodeQrText = (text: string): string => {
    let binary = '';
    for (const byte of new TextEncoder().encode(text)) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const decodeQrText = (value: string): string | null => {
    if (!value || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
    try {
        const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
        return null;
    }
};

export const buildQrTextUrl = (origin: string, lang: string, text: string): string =>
    `${origin}/${lang}/clipboard/text${QR_TEXT_HASH_PREFIX}${encodeQrText(text)}`;

/** Returns the encoded text this tab was opened with, or null. */
export const readIncomingQrText = (): string | null => {
    const target = window as QrTextWindow;

    // Covers a second code opened in the same tab, which does not reload the page.
    if (window.location.hash.startsWith(QR_TEXT_HASH_PREFIX)) {
        const value = window.location.hash.slice(QR_TEXT_HASH_PREFIX.length);
        window.history.replaceState(
            window.history.state,
            '',
            window.location.pathname + window.location.search,
        );
        target.__fsvQrText = value;
        try {
            window.sessionStorage.setItem(QR_TEXT_STORAGE_KEY, value);
        } catch {
            // Storage can be blocked; the in-memory copy still works.
        }
        return value;
    }

    if (target.__fsvQrText !== undefined) return target.__fsvQrText;
    try {
        return window.sessionStorage.getItem(QR_TEXT_STORAGE_KEY);
    } catch {
        return null;
    }
};

export const clearIncomingQrText = (): void => {
    delete (window as QrTextWindow).__fsvQrText;
    try {
        window.sessionStorage.removeItem(QR_TEXT_STORAGE_KEY);
    } catch {
        // Nothing was stored.
    }
};
