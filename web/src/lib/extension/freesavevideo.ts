export const FREESAVEVIDEO_EXTENSION_ID = "pcpbaaiagdihbnbpbcdkeofheepadcid";
export const FREESAVEVIDEO_EDGE_EXTENSION_ID = "eeaemlajahjnejfellnhljndadajokgj";
export const FREESAVEVIDEO_EXTENSION_STORE_URL =
    "https://chromewebstore.google.com/detail/freesavevideo-downloader/pcpbaaiagdihbnbpbcdkeofheepadcid";
export const FREESAVEVIDEO_EDGE_EXTENSION_STORE_URL =
    "https://microsoftedge.microsoft.com/addons/detail/freesavevideo-downloader/eeaemlajahjnejfellnhljndadajokgj";

export type ExtensionStoreBrowser = "chrome" | "edge";

export const isEdgeBrowser = () => {
    if (typeof navigator === "undefined") return false;
    return /\bEdg(?:A|iOS)?\//.test(navigator.userAgent || "");
};

export const getPreferredExtensionStoreBrowser = (): ExtensionStoreBrowser =>
    isEdgeBrowser() ? "edge" : "chrome";

export const getFreeSaveVideoExtensionStoreUrl = (
    browser: ExtensionStoreBrowser = getPreferredExtensionStoreBrowser(),
) => browser === "edge"
    ? FREESAVEVIDEO_EDGE_EXTENSION_STORE_URL
    : FREESAVEVIDEO_EXTENSION_STORE_URL;

export const isChromiumLike = () => {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    return /\b(?:Chrome|Chromium|Edg)\//.test(ua) &&
        !/\b(?:OPR|Opera|SamsungBrowser|CriOS|FxiOS)\//.test(ua);
};

// Chrome Web Store and Edge Add-ons builds have different IDs; try the
// one matching this browser first, then the other.
const getExtensionIds = () => isEdgeBrowser()
    ? [FREESAVEVIDEO_EDGE_EXTENSION_ID, FREESAVEVIDEO_EXTENSION_ID]
    : [FREESAVEVIDEO_EXTENSION_ID, FREESAVEVIDEO_EDGE_EXTENSION_ID];

export const sendExternalExtensionMessage = async <T,>(message: Record<string, unknown>) => {
    for (const extensionId of getExtensionIds()) {
        const response = await sendExternalExtensionMessageTo<T>(extensionId, message);
        if (response !== null) return response;
    }
    return null;
};

const sendExternalExtensionMessageTo = <T,>(extensionId: string, message: Record<string, unknown>) =>
    new Promise<T | null>((resolve) => {
        const runtime = (globalThis as typeof globalThis & {
            chrome?: {
                runtime?: {
                    sendMessage?: (
                        extensionId: string,
                        message: Record<string, unknown>,
                        callback: (response?: T) => void,
                    ) => void;
                    lastError?: { message?: string };
                };
            };
        }).chrome?.runtime;

        if (!runtime?.sendMessage) {
            resolve(null);
            return;
        }

        try {
            runtime.sendMessage(extensionId, message, (response?: T) => {
                if (runtime.lastError) {
                    resolve(null);
                    return;
                }
                resolve(response ?? null);
            });
        } catch {
            resolve(null);
        }
    });

const detectExtensionInstalledExternally = async () => {
    const response = await sendExternalExtensionMessage<{ ok?: boolean }>({
        type: "FSV_EXTERNAL_PING",
    });
    return response?.ok === true;
};

const detectExtensionInstalledFromBridge = (timeoutMs = 900) => new Promise<boolean>((resolve) => {
    if (typeof window === "undefined") {
        resolve(false);
        return;
    }

    const requestId = `fsv-extension-ping-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const timeout = window.setTimeout(() => {
        cleanup();
        resolve(false);
    }, timeoutMs);

    const cleanup = () => {
        window.clearTimeout(timeout);
        window.removeEventListener("message", onMessage);
    };

    const onMessage = (event: MessageEvent) => {
        if (event.source !== window) return;
        if (event.origin !== window.location.origin) return;

        const data = event.data;
        if (!data || data.source !== "freesavevideo-extension") return;
        if (data.type === "FSV_EXTENSION_READY") {
            cleanup();
            resolve(true);
            return;
        }
        if (data.type !== "FSV_EXTENSION_PONG") return;
        if (data.requestId !== requestId) return;

        cleanup();
        resolve(data.ok === true);
    };

    window.addEventListener("message", onMessage);
    window.postMessage({
        source: "freesavevideo-page",
        type: "FSV_EXTENSION_PING",
        requestId,
    }, window.location.origin);
});

export const detectFreeSaveVideoExtensionInstalled = async () => (
    await detectExtensionInstalledFromBridge() ||
    await detectExtensionInstalledExternally()
);

export const openFreeSaveVideoExtensionStore = (browser?: ExtensionStoreBrowser) => {
    if (typeof window === "undefined") return;
    window.open(getFreeSaveVideoExtensionStoreUrl(browser), "_blank", "noopener,noreferrer");
};
