<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { get } from "svelte/store";
    import { t } from "$lib/i18n/translations";
    import { copyURL, openFile, saveWithFeedback } from "$lib/download";
    import { device } from "$lib/device";
    import { offerReferralGift } from "$lib/state/referral-gift";
    import { trackSave, type SaveContext, type SaveOutcome } from "$lib/analytics/saving";
    import AmazonWorker from "$lib/download/amazon-worker?worker";
    import { downloadAmazonMp4 } from "@freesavevideo/amazon-direct/runner";
    import {
        detectFreeSaveVideoExtensionInstalled,
        getFreeSaveVideoExtensionStoreUrl,
        isChromiumLike,
        isEdgeBrowser,
        openFreeSaveVideoExtensionStore,
        type ExtensionStoreBrowser,
    } from "$lib/extension/freesavevideo";

    import DialogContainer from "$components/dialog/DialogContainer.svelte";
    import ExtensionInstallPrompt from "$components/dialog/ExtensionInstallPrompt.svelte";
    import SubtitleDownload from "$components/save/SubtitleDownload.svelte";
    import SaveLocationHint from "$components/save/SaveLocationHint.svelte";

    import IconCheck from "@tabler/icons-svelte/IconCheck.svelte";
    import IconCopy from "@tabler/icons-svelte/IconCopy.svelte";
    import IconDownload from "@tabler/icons-svelte/IconDownload.svelte";
    import IconLoader2 from "@tabler/icons-svelte/IconLoader2.svelte";
    import IconX from "@tabler/icons-svelte/IconX.svelte";

    export let id: string;
    const giftKey = {};
    export let dismissable = true;
    export let title = "Video preview and download";
    export let filename: string;
    export let service: string | undefined = undefined;
    export let subtitleSourceUrl: string | undefined = undefined;
    export let urls: string[] = [];
    export let extensionUrls: string[] = [];
    export let mediaType: "video" | "audio" | "image" = "video";
    export let autoSave = true;
    export let amazonHls = false;
    export let skipDirectFetch = false;
    export let noticeText = "";
    export let showExtensionInstallLink = false;
    export let extensionPromptTitleKey = "";
    export let extensionPromptBodyKey = "";
    export let extensionPromptKey = "preview";

    const EXTENSION_DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
    const MAX_RESUME_ATTEMPTS = 128;

    let close: () => void;
    let controller: AbortController | null = null;
    let activeUrl = "";
    let file: File | null = null;
    let filePreviewUrl = "";
    let progress = 0;
    let receivedBytes = 0;
    let totalBytes: number | null = null;
    let startedAt = 0;
    let status: "idle" | "downloading" | "done" | "fallback" | "error" = "idle";
    let statusText = "Preparing download...";
    let copied = false;
    let extensionStarted = false;
    let autoSaved = false;
    let saveStarted = false;
    let saving = false;
    let previewFailed = false;
    let extensionInstalled = false;
    let extensionCheckComplete = false;
    let extensionPromptDismissed = false;
    let extensionStoreOpened = false;
    let extensionInstallPoll: number | undefined;

    $: displayProgress = Math.max(0, Math.min(100, Math.round(progress)));
    $: sizeText = totalBytes
        ? `${formatBytes(receivedBytes)} / ${formatBytes(totalBytes)}`
        : receivedBytes > 0
            ? formatBytes(receivedBytes)
            : "";
    $: speedText = status === "downloading"
        ? formatSpeed(receivedBytes, startedAt)
        : "";
    $: primaryUrl = uniqueUrls()[0] || activeUrl;
    $: showExtensionPrompt = Boolean(extensionPromptTitleKey && extensionPromptBodyKey) &&
        isChromiumLike() &&
        extensionCheckComplete &&
        !extensionInstalled &&
        !extensionPromptDismissed;

    const formatBytes = (value: number) => {
        if (!Number.isFinite(value) || value <= 0) return "0 B";
        const units = ["B", "KB", "MB", "GB"];
        let size = value;
        let unit = 0;
        while (size >= 1024 && unit < units.length - 1) {
            size /= 1024;
            unit += 1;
        }
        return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
    };

    const formatSpeed = (bytes: number, started: number) => {
        if (!bytes || !started) return "";
        const elapsedSeconds = Math.max(0.1, (Date.now() - started) / 1000);
        return `${formatBytes(bytes / elapsedSeconds)}/s`;
    };

    const uniqueUrls = () => {
        const list = urls.filter((value): value is string => (
            typeof value === "string" && value.length > 0
        ));
        return list.filter((value, index) => list.indexOf(value) === index);
    };

    const uniqueExtensionUrls = () => extensionUrls.filter((value, index, list) => (
        typeof value === "string" &&
        value.length > 0 &&
        list.indexOf(value) === index
    ));

    const extensionDismissedStorageKey = () => `fsv:${extensionPromptKey || "preview"}-extension-dismissed-at`;

    const readExtensionPromptDismissed = () => {
        try {
            const dismissedAt = Number(localStorage.getItem(extensionDismissedStorageKey()) || "0");
            return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < EXTENSION_DISMISS_MS;
        } catch {
            return false;
        }
    };

    const dismissExtensionPrompt = () => {
        extensionPromptDismissed = true;
        try {
            localStorage.setItem(extensionDismissedStorageKey(), String(Date.now()));
        } catch {
            // Best effort only.
        }
    };

    const maybeRetryAfterExtensionInstall = () => {
        if (!extensionStoreOpened) return;
        extensionStoreOpened = false;
        if (status === "error" || status === "fallback") {
            void start();
        }
    };

    const checkExtensionAfterFocus = async () => {
        const installed = await detectFreeSaveVideoExtensionInstalled();
        extensionInstalled = installed;
        extensionCheckComplete = true;
        if (installed) maybeRetryAfterExtensionInstall();
    };

    const startExtensionInstallPolling = () => {
        if (extensionInstallPoll !== undefined) return;
        const startedAt = Date.now();
        extensionInstallPoll = window.setInterval(() => {
            if (Date.now() - startedAt > 90_000) {
                if (extensionInstallPoll !== undefined) {
                    window.clearInterval(extensionInstallPoll);
                    extensionInstallPoll = undefined;
                }
                return;
            }

            void detectFreeSaveVideoExtensionInstalled().then((installed) => {
                extensionInstalled = installed;
                extensionCheckComplete = true;
                if (!installed) return;
                if (extensionInstallPoll !== undefined) {
                    window.clearInterval(extensionInstallPoll);
                    extensionInstallPoll = undefined;
                }
                maybeRetryAfterExtensionInstall();
            });
        }, 1500);
    };

    const openExtensionStore = (browser?: ExtensionStoreBrowser) => {
        extensionStoreOpened = true;
        startExtensionInstallPolling();
        openFreeSaveVideoExtensionStore(browser);
    };

    const isExpectedResponse = (response: Response) => {
        const contentType = response.headers.get("content-type")?.toLowerCase() || "";
        if (mediaType === "audio") return contentType.startsWith("audio/") || contentType === "";
        if (mediaType === "image") return contentType.startsWith("image/") || contentType === "";
        return contentType.startsWith("video/") ||
            contentType === "application/octet-stream" ||
            contentType === "binary/octet-stream" ||
            contentType === "";
    };

    const looksLikeHtmlError = (chunks: Uint8Array[]) => {
        const first = chunks[0];
        if (!first?.length) return false;

        const sample = new TextDecoder("utf-8", { fatal: false })
            .decode(first.slice(0, 1024))
            .trimStart()
            .toLowerCase();

        return sample.startsWith("<!doctype html") ||
            sample.startsWith("<html") ||
            sample.includes("access denied") ||
            sample.includes("permission to access");
    };

    const requestExtensionDownload = (url: string) => new Promise<boolean>((resolve) => {
        const requestId = `preview-extension-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const timeout = window.setTimeout(() => {
            cleanup();
            resolve(false);
        }, 3500);

        const cleanup = () => {
            window.clearTimeout(timeout);
            window.removeEventListener("message", onMessage);
        };

        const onMessage = (event: MessageEvent) => {
            if (event.source !== window) return;
            if (event.origin !== window.location.origin) return;

            const data = event.data;
            if (!data || data.source !== "freesavevideo-extension") return;
            if (data.type !== "FSV_EXTENSION_DOWNLOAD_RESULT") return;
            if (data.requestId !== requestId) return;

            cleanup();
            if (data.ok === true) extensionInstalled = true;
            resolve(data.ok === true);
        };

        window.addEventListener("message", onMessage);
        window.postMessage({
            source: "freesavevideo-page",
            type: "FSV_EXTENSION_DOWNLOAD",
            requestId,
            url,
            filename,
        }, window.location.origin);
    });

    // Saves that bypass saveWithFeedback (auto-save, extension, browser
    // handoff, copy) must still report media_save so direct-bridge services
    // are counted in analytics.
    let saveContext: SaveContext;
    $: saveContext = { source: "preview", service };
    const trackPreviewSave = (method: string, outcome: SaveOutcome) => {
        trackSave("attempt", method, saveContext);
        trackSave(outcome, method, saveContext);
    };

    const openDirectDownload = (url: string) => {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = amazonHls ? filename.replace(/\.mp4$/i, ".m3u8") : filename;
        anchor.target = "_blank";
        anchor.rel = "noreferrer noopener nofollow";
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        offerReferralGift("browser_handoff", giftKey);
    };

    const downloadFromUrl = async (url: string, signal: AbortSignal) => {
        activeUrl = url;
        statusText = "Downloading media...";
        progress = 0;
        receivedBytes = 0;
        totalBytes = null;
        startedAt = Date.now();

        if (amazonHls) {
            const blob = await downloadAmazonMp4(() => new AmazonWorker(), url, signal, (state) => {
                receivedBytes = state.bytes;
                progress = state.percent;
                statusText = state.stage === "remuxing" ? "Preparing MP4 file..." : "Downloading video...";
            });
            signal.throwIfAborted();
            completeDownload(new File([blob], filename, { type: "video/mp4" }));
            return;
        }

        const chunks: Uint8Array[] = [];
        let contentType = "";
        let resumeAttempts = 0;

        while (!totalBytes || receivedBytes < totalBytes) {
            const resumeOffset = receivedBytes;
            const response = await fetch(url, {
                cache: "no-store",
                referrerPolicy: "no-referrer",
                headers: resumeOffset > 0 ? { Range: `bytes=${resumeOffset}-` } : undefined,
                signal,
            });

            if (!response.ok || !response.body || !isExpectedResponse(response)) {
                await response.body?.cancel().catch(() => undefined);
                throw new Error("bad_response");
            }

            contentType ||= response.headers.get("content-type") || "";
            const contentRange = response.headers.get("content-range") || "";
            const rangeMatch = /^bytes\s+(\d+)-\d+\/(\d+|\*)$/i.exec(contentRange);
            if (resumeOffset > 0 && (response.status !== 206 || Number(rangeMatch?.[1]) !== resumeOffset)) {
                await response.body.cancel().catch(() => undefined);
                throw new Error("range_not_supported");
            }

            const rangeTotal = Number(rangeMatch?.[2]);
            const length = Number(response.headers.get("content-length"));
            if (Number.isFinite(rangeTotal) && rangeTotal > 0) {
                totalBytes = rangeTotal;
            } else if (resumeOffset === 0 && Number.isFinite(length) && length > 0) {
                totalBytes = length;
            }

            const reader = response.body.getReader();
            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    if (!value) continue;

                    chunks.push(value);
                    receivedBytes += value.length;
                    if (totalBytes) {
                        progress = Math.min(99, (receivedBytes / totalBytes) * 100);
                    }
                }
            } catch (error) {
                if (signal.aborted || !receivedBytes || resumeAttempts >= MAX_RESUME_ATTEMPTS) throw error;
                resumeAttempts += 1;
                statusText = "Connection interrupted. Resuming download...";
                continue;
            }

            if (!totalBytes || receivedBytes >= totalBytes) break;
            if (receivedBytes === resumeOffset || resumeAttempts >= MAX_RESUME_ATTEMPTS) {
                throw new Error("size_mismatch");
            }
            resumeAttempts += 1;
            statusText = "Connection interrupted. Resuming download...";
        }

        if (receivedBytes < 1024) {
            throw new Error("too_small");
        }

        if (looksLikeHtmlError(chunks)) {
            throw new Error("html_error");
        }

        if (totalBytes && receivedBytes !== totalBytes) {
            throw new Error("size_mismatch");
        }

        // Generic CDN MIME types are suitable for transport, but WebKit needs
        // the actual media type for blob playback and the native share sheet.
        const genericContentType = !contentType || /^(?:application|binary)\/octet-stream(?:;|$)/i.test(contentType);
        const blob = new Blob(chunks, {
            type: genericContentType ? (
                mediaType === "audio" ? "audio/mpeg" :
                mediaType === "image" ? "image/jpeg" :
                "video/mp4"
            ) : contentType,
        });

        if (blob.size < 1024) {
            throw new Error("empty_file");
        }

        completeDownload(new File([blob], filename, {
            type: blob.type || "application/octet-stream",
        }));
    };

    const completeDownload = (downloadedFile: File) => {
        file = downloadedFile;
        if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
        filePreviewUrl = URL.createObjectURL(file);
        previewFailed = false;
        progress = 100;
        status = "done";
        statusText = get(t)("save.result.ready");

        // iOS needs a fresh tap after the asynchronous transfer. Keep the ready
        // file available for both Files download and native Save Video sharing.
        if (autoSave && !autoSaved && !device.is.iOS) {
            autoSaved = true;
            saveStarted = true;
            openFile(file, giftKey);
            trackPreviewSave("download", "download");
        }
    };

    const start = async () => {
        controller?.abort();
        controller = new AbortController();
        const signal = controller.signal;
        file = null;
        previewFailed = false;
        autoSaved = false;
        saveStarted = false;
        if (filePreviewUrl) {
            URL.revokeObjectURL(filePreviewUrl);
            filePreviewUrl = "";
        }
        extensionStarted = false;
        status = "downloading";
        statusText = "Preparing download...";

        const candidates = skipDirectFetch ? [] : uniqueUrls();
        for (const candidate of candidates) {
            try {
                await downloadFromUrl(candidate, signal);
                return;
            } catch (error) {
                if (signal.aborted) return;
                console.warn("[preview-download-dialog] candidate failed", error);
            }
        }

        const extensionCandidates = uniqueExtensionUrls();
        if (extensionCandidates.length) {
            status = "fallback";
            statusText = "Trying browser extension fallback...";
            for (const extensionCandidate of extensionCandidates) {
                const started = await requestExtensionDownload(extensionCandidate);
                if (signal.aborted) return;
                if (started) {
                    extensionStarted = true;
                    saveStarted = true;
                    progress = 100;
                    status = "done";
                    statusText = "Download started in Chrome.";
                    offerReferralGift("extension_handoff", giftKey);
                    trackPreviewSave("extension", "download");
                    return;
                }
            }
        }

        // Only count a failure when an automatic path was actually tried.
        if (candidates.length || extensionCandidates.length) trackPreviewSave("auto", "failed");
        status = "fallback";
        statusText = amazonHls
            ? "Video download could not finish. Retry, or copy the media playlist URL."
            : "Direct fetch was blocked. Use the browser download link or copy the URL.";
        progress = 0;
        receivedBytes = 0;
        totalBytes = null;
        startedAt = 0;
    };

    const save = async (method: "download" | "share" = "download") => {
        if (saving) return;
        if (file) {
            saving = true;
            try {
                const savingMethod = method === "download" && device.is.iOS
                    && !device.supports.directDownload && device.supports.share ? "share" : method;
                const outcome = await saveWithFeedback(savingMethod, { file, saveContext });
                saveStarted = outcome === "download" || outcome === "shared";
                statusText = get(t)(`save.result.${outcome}`);
            } finally {
                saving = false;
            }
        } else {
            const url = primaryUrl || activeUrl;
            if (url) {
                openDirectDownload(url);
                trackPreviewSave("handoff", "download");
                statusText = get(t)("save.result.download");
            }
        }
    };

    const copy = async () => {
        const url = primaryUrl || activeUrl;
        if (!url) return;
        try {
            await copyURL(url);
        } catch (error) {
            trackPreviewSave("copy", "failed");
            throw error;
        }
        trackPreviewSave("copy", "copied");
        copied = true;
        setTimeout(() => {
            copied = false;
        }, 1500);
    };

    onMount(() => {
        extensionPromptDismissed = readExtensionPromptDismissed();
        void detectFreeSaveVideoExtensionInstalled().then((installed) => {
            extensionInstalled = installed;
            extensionCheckComplete = true;
        }).catch(() => {
            extensionCheckComplete = true;
        });
        window.addEventListener("focus", checkExtensionAfterFocus);
        void start();
    });

    onDestroy(() => {
        controller?.abort();
        window.removeEventListener("focus", checkExtensionAfterFocus);
        if (extensionInstallPoll !== undefined) {
            window.clearInterval(extensionInstallPoll);
        }
        if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    });
</script>

<DialogContainer {id} {dismissable} bind:close>
    <div class="dialog-body preview-download-dialog">
        <header class="header">
            <div>
                <h2>{title}</h2>
                <p>{filename}</p>
            </div>
            <div class="header-actions">
                {#if status === "downloading"}
                    <span class="spin">
                        <IconLoader2 />
                    </span>
                {:else if status === "done"}
                    <IconCheck />
                {/if}
                <button type="button" class="close-button" aria-label="Close" on:click={close}>
                    <IconX />
                </button>
            </div>
        </header>

        {#if showExtensionInstallLink}
            <a class="media-notice install-link" href={getFreeSaveVideoExtensionStoreUrl()} target="_blank" rel="noopener noreferrer">{$t(isEdgeBrowser() ? "home.extension.add_edge" : "home.extension.add_chrome")}</a>
        {:else if noticeText}
            <p class="media-notice" role="note">{noticeText}</p>
        {/if}

        <div class="preview-frame" class:preview-frame--audio={mediaType === "audio"}>
            {#if mediaType === "audio"}
                <audio src={filePreviewUrl || activeUrl} controls></audio>
            {:else if mediaType === "image" && (filePreviewUrl || activeUrl)}
                <img src={filePreviewUrl || activeUrl} alt={filename} referrerpolicy="no-referrer" />
            {:else if filePreviewUrl || activeUrl}
                <video src={filePreviewUrl || activeUrl} controls playsinline muted on:error={() => previewFailed = true}></video>
            {:else}
                <div class="preview-placeholder">Preparing preview...</div>
            {/if}
        </div>

        {#if device.is.iOS}
            <p class="media-notice" role="note">{$t("save.ios_help")}</p>
        {/if}
        {#if previewFailed}
            <p class="media-notice" role="status">{$t("save.result.failed")}</p>
        {/if}

        <div class="progress-area">
            <div class="progress-label">
                <span>{statusText}</span>
                {#if sizeText || speedText}
                    <span>{[sizeText, speedText].filter(Boolean).join(" | ")}</span>
                {/if}
            </div>
            <div class="progress-track">
                <div class="progress-fill" style={`width: ${displayProgress}%`}></div>
            </div>
        </div>

        {#if showExtensionPrompt}
            <ExtensionInstallPrompt
                titleKey={extensionPromptTitleKey}
                bodyKey={extensionPromptBodyKey}
                onInstall={openExtensionStore}
                onDismiss={dismissExtensionPrompt}
            />
        {/if}

        {#if saveStarted}
            <SaveLocationHint afterClick compact />
        {/if}

        <div class="actions">
            {#if status === "fallback" || status === "error"}
                <button type="button" class="button elevated" on:click={() => save()}>
                    <IconDownload />
                    {amazonHls ? "Open media playlist" : $t("button.download")}
                </button>
            {:else}
                <button
                    type="button"
                    class="button elevated"
                    disabled={status !== "done" || extensionStarted || saving}
                    on:click={() => save()}
                >
                    <IconDownload />
                    {$t(device.is.iOS && file
                        ? device.supports.directDownload ? "save.action.files" : "save.action.share"
                        : "button.download")}
                </button>
            {/if}

            {#if device.is.iOS && file && device.supports.share && device.supports.directDownload}
                <button type="button" class="button elevated" disabled={saving} on:click={() => save("share")}>
                    {$t("save.action.share")}
                </button>
            {/if}

            {#if subtitleSourceUrl}
                <SubtitleDownload url={subtitleSourceUrl} {filename} inActionBar />
            {/if}

            <button
                type="button"
                class="button elevated"
                disabled={!primaryUrl && !activeUrl}
                on:click={copy}
            >
                <IconCopy />
                {copied ? $t("button.copied") : $t("button.copy")}
            </button>
        </div>
    </div>
</DialogContainer>

<style>
    .preview-download-dialog {
        width: min(720px, calc(100vw - 32px));
        max-height: min(860px, calc(100vh - 32px));
        display: flex;
        flex-direction: column;
        gap: 16px;
        overflow-y: auto;
    }

    .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        color: var(--text);
    }

    .header,
    .preview-frame,
    .progress-area,
    .actions {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        flex-shrink: 0;
    }

    .header h2 {
        margin: 0;
        font-size: 1.2rem;
    }

    .header p {
        margin: 4px 0 0;
        color: var(--subtext);
        overflow-wrap: anywhere;
    }

    .header :global(svg) {
        color: var(--secondary);
        flex: 0 0 auto;
    }

    .media-notice {
        margin: 0;
        padding: 11px 13px;
        border: 1px solid color-mix(in srgb, var(--secondary) 30%, var(--button-stroke));
        border-radius: 10px;
        background: color-mix(in srgb, var(--secondary) 9%, var(--background));
        color: var(--subtext);
        font-size: .88rem;
        line-height: 1.5;
    }

    .install-link {
        color: var(--text);
        text-decoration: underline;
    }

    .header-actions {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        flex: 0 0 auto;
    }

    .close-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        padding: 0;
        border: 1px solid var(--button-stroke);
        border-radius: 999px;
        background: var(--button-hover);
        color: var(--text);
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
    }

    .close-button:hover {
        background: var(--button);
        border-color: var(--secondary);
        transform: translateY(-1px);
    }

    .close-button :global(svg) {
        width: 18px;
        height: 18px;
        color: currentColor;
    }

    .spin {
        display: inline-flex;
        animation: spin 1s linear infinite;
    }

    .preview-frame {
        border-radius: 18px;
        overflow: hidden;
        background: #000;
        border: 1px solid var(--button-stroke);
        aspect-ratio: 16 / 9;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .preview-frame--audio {
        aspect-ratio: auto;
        min-height: 96px;
        background: var(--button-hover);
    }

    .preview-frame video,
    .preview-frame img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #000;
    }

    .preview-frame audio {
        width: calc(100% - 32px);
    }

    .preview-placeholder {
        color: #fff;
        opacity: 0.72;
    }

    .progress-area {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .progress-label {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        color: var(--subtext);
        font-size: 0.9rem;
    }

    .progress-track {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: var(--button-hover);
        overflow: hidden;
    }

    .progress-fill {
        height: 100%;
        border-radius: inherit;
        background: var(--secondary);
        transition: width 0.2s ease;
    }

    .actions {
        --subtitle-action-height: 36px;
        --subtitle-action-padding: 7px 12px;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
    }

    .actions .button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: var(--subtitle-action-height);
    }

    .actions .button :global(svg) {
        width: 18px;
        height: 18px;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }
</style>
