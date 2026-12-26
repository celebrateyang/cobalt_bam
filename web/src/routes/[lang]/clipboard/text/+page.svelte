<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import QRCode from "qrcode";
    import { page } from "$app/stores";
    import { t } from "$lib/i18n/translations";
    import {
        QR_TEXT_MAX_BYTES,
        buildQrTextUrl,
        clearIncomingQrText,
        decodeQrText,
        qrTextByteLength,
        readIncomingQrText,
    } from "$lib/clipboard/qr-text";

    let text = "";
    let canvas: HTMLCanvasElement | null = null;
    let qrFailed = false;

    let receivedText: string | null = null;
    let receivedInvalid = false;
    let receivedField: HTMLTextAreaElement | null = null;
    let copyState: "idle" | "copied" | "failed" = "idle";
    let copyTimer: ReturnType<typeof setTimeout> | undefined;

    $: lang = $page.params.lang || "en";
    $: hasText = text.trim().length > 0;
    $: isTooLong = qrTextByteLength(text) > QR_TEXT_MAX_BYTES;
    $: showQr = hasText && !isTooLong && !qrFailed;
    $: if (canvas) void drawQr(canvas, text, lang, hasText && !isTooLong);

    async function drawQr(
        target: HTMLCanvasElement,
        value: string,
        currentLang: string,
        canDraw: boolean,
    ) {
        qrFailed = false;
        if (!canDraw) return;
        try {
            // A canvas keeps the text out of the DOM, unlike an image URL.
            await QRCode.toCanvas(
                target,
                buildQrTextUrl(window.location.origin, currentLang, value),
                {
                    errorCorrectionLevel: "L",
                    margin: 3,
                    // Whole pixels per module; a fixed width would make them uneven.
                    scale: 10,
                    color: { dark: "#000000", light: "#ffffff" },
                },
            );
            // The library sets a fixed inline size; let the stylesheet scale it.
            target.style.width = "";
            target.style.height = "";
        } catch {
            qrFailed = true;
        }
    }

    function loadIncoming() {
        const encoded = readIncomingQrText();
        if (encoded === null) return;
        receivedText = decodeQrText(encoded);
        receivedInvalid = receivedText === null;
        copyState = "idle";
    }

    function writeOwnText() {
        clearIncomingQrText();
        receivedText = null;
        receivedInvalid = false;
        copyState = "idle";
    }

    async function copyReceived() {
        if (receivedText === null) return;
        let copied = false;
        try {
            await navigator.clipboard.writeText(receivedText);
            copied = true;
        } catch {
            // In-app browsers often block the async clipboard API.
            receivedField?.focus();
            receivedField?.setSelectionRange(0, receivedText.length);
            try {
                copied = document.execCommand("copy");
            } catch {
                copied = false;
            }
        }
        copyState = copied ? "copied" : "failed";
        clearTimeout(copyTimer);
        if (copied) {
            copyTimer = setTimeout(() => {
                copyState = "idle";
            }, 2500);
        }
    }

    onMount(() => {
        loadIncoming();
        window.addEventListener("hashchange", loadIncoming);
        return () => window.removeEventListener("hashchange", loadIncoming);
    });

    onDestroy(() => clearTimeout(copyTimer));
</script>

<svelte:head>
    <title>{$t("clipboard.qr_text.seo_title")}</title>
    <meta name="description" content={$t("clipboard.qr_text.seo_description")} />
    <meta property="og:title" content={$t("clipboard.qr_text.seo_title")} />
    <meta property="og:description" content={$t("clipboard.qr_text.seo_description")} />
</svelte:head>

<div class="qr-text" data-clarity-mask="true">
    {#if receivedText !== null}
        <h1>{$t("clipboard.qr_text.received_title")}</h1>
        <p class="hint">{$t("clipboard.qr_text.received_hint")}</p>
        <textarea
            class="text-field received"
            bind:this={receivedField}
            value={receivedText}
            readonly
            rows="8"
            aria-label={$t("clipboard.qr_text.received_title")}
        ></textarea>
        <button class="primary" type="button" on:click={copyReceived}>
            {copyState === "copied"
                ? $t("clipboard.qr_text.copied")
                : $t("clipboard.qr_text.copy")}
        </button>
        <p class="status" role="status">
            {copyState === "failed" ? $t("clipboard.qr_text.copy_failed") : ""}
        </p>
        <button type="button" on:click={writeOwnText}>
            {$t("clipboard.qr_text.write_own")}
        </button>
    {:else}
        <h1>{$t("clipboard.qr_text.title")}</h1>
        <p class="hint">{$t("clipboard.qr_text.description")}</p>
        {#if receivedInvalid}
            <p class="status" role="alert">{$t("clipboard.qr_text.invalid")}</p>
        {/if}

        <div class="composer">
            <div class="composer-input">
                <textarea
                    class="text-field"
                    bind:value={text}
                    rows="10"
                    placeholder={$t("clipboard.qr_text.placeholder")}
                    aria-label={$t("clipboard.qr_text.title")}
                    aria-describedby="qr-text-limit"
                ></textarea>
                <p id="qr-text-limit" class="hint" class:error={isTooLong} role="status">
                    {isTooLong
                        ? $t("clipboard.qr_text.too_long")
                        : $t("clipboard.qr_text.limit")}
                    {#if isTooLong}
                        <a href="/{lang}/clipboard">{$t("clipboard.qr_text.nav_transfer")}</a>
                    {/if}
                </p>
            </div>

            <div class="qr-panel">
                <canvas
                    bind:this={canvas}
                    class:hidden={!showQr}
                    role="img"
                    aria-label={$t("clipboard.qr_text.qr_hint")}
                ></canvas>
                {#if !showQr}
                    <div class="qr-placeholder">
                        {qrFailed
                            ? $t("clipboard.qr_text.too_long")
                            : $t("clipboard.qr_text.qr_empty")}
                    </div>
                {/if}
                {#if showQr}
                    <p class="hint">{$t("clipboard.qr_text.qr_hint")}</p>
                {/if}
            </div>
        </div>

        <p class="hint">{$t("clipboard.qr_text.privacy")}</p>
    {/if}
</div>

<style>
    .qr-text {
        display: flex;
        flex-direction: column;
        gap: var(--padding);
        max-width: 900px;
        padding: 30px 15px;
    }

    h1 {
        margin: 0;
        font-size: 24px;
        line-height: 1.3;
        letter-spacing: -0.3px;
    }

    p {
        margin: 0;
    }

    .hint {
        color: var(--subtext);
        font-size: 14px;
        line-height: 1.5;
    }

    .hint.error,
    .status {
        color: var(--red);
        font-size: 14px;
        line-height: 1.5;
    }

    .hint a {
        color: var(--blue);
        text-decoration: underline;
    }

    .status:empty {
        display: none;
    }

    .composer {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 360px);
        gap: calc(var(--padding) * 2);
        align-items: start;
    }

    .composer-input {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .text-field {
        width: 100%;
        min-height: 240px;
        padding: var(--padding);
        border: 1.5px solid var(--input-border);
        border-radius: var(--border-radius);
        background: var(--button);
        color: var(--button-text);
        /* 16px stops iOS from zooming the page when the field gets focus. */
        font-size: 16px;
        line-height: 1.5;
        resize: vertical;
        user-select: text;
        -webkit-user-select: text;
    }

    .text-field.received {
        min-height: 180px;
    }

    .qr-panel {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        text-align: center;
    }

    canvas,
    .qr-placeholder {
        width: 100%;
        max-width: 360px;
        aspect-ratio: 1;
        height: auto;
        border-radius: var(--border-radius);
    }

    canvas.hidden {
        display: none;
    }

    .qr-placeholder {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: calc(var(--padding) * 2);
        border: 1.5px dashed var(--input-border);
        color: var(--subtext);
        font-size: 14px;
        line-height: 1.5;
    }

    .primary {
        min-height: 48px;
        background: var(--button-active-bg);
        color: var(--button-active-text);
        font-size: 16px;
    }

    @media (hover: hover) {
        .primary:hover {
            background: var(--button-active-bg);
            opacity: 0.9;
        }
    }

    @media screen and (max-width: 1100px) {
        .composer {
            grid-template-columns: minmax(0, 1fr);
        }

        .text-field {
            min-height: 160px;
        }
    }

    @media screen and (max-width: 750px) {
        .qr-text {
            padding: var(--padding) 0;
        }
    }
</style>
