<script lang="ts">
    import { onDestroy } from "svelte";
    import { t } from "$lib/i18n/translations";
    import DialogContainer from "./DialogContainer.svelte";
    import type { YoutubeMobileQualityOption } from "$lib/types/dialog";

    export let id: string;
    export let sourceUrl: string;
    export let transferPath: string;
    export let bodyText: string;
    export let options: YoutubeMobileQualityOption[];
    export let onDecision: (choice: string | null) => void;

    let close: () => void;
    let guide = false;
    let copied = false;
    let copyFailed = false;
    let decided = false;
    const decide = (choice: string | null) => {
        if (decided) return;
        decided = true;
        onDecision(choice);
        close();
    };
    onDestroy(() => { if (!decided) onDecision(null); });
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(sourceUrl);
            copied = true;
            copyFailed = false;
        } catch {
            copyFailed = true;
        }
    };
</script>

<DialogContainer {id} managedCancel={true} bind:close ariaLabel={$t("dialog.youtube_mobile_quality.title")}>
    <div class="dialog-body youtube-mobile-quality">
        <h2>{$t("dialog.youtube_mobile_quality.title")}</h2>
        <p>{bodyText}</p>
        {#each options as option (option.value)}
            <button type="button" class:recommended={option.recommended} on:click={() => decide(option.value)}>
                {#if option.recommended}<span class="badge">{$t("dialog.youtube_mobile_quality.recommended")}</span>{/if}
                <span>{option.text}</span>
                {#if option.note}<span class="note">{option.note}</span>{/if}
            </button>
        {/each}
        {#if guide}
            <p>{$t("dialog.mobile_large.steps")}</p>
            <input aria-label={$t("dialog.mobile_large.video_link")} value={sourceUrl} readonly on:focus={(event) => event.currentTarget.select()} />
            <button type="button" on:click={copyLink}>{$t(copied ? "dialog.mobile_large.copied" : "dialog.mobile_large.copy")}</button>
            {#if copyFailed}<p role="status">{$t("dialog.mobile_large.copy_failed")}</p>{/if}
            <p>{$t("dialog.mobile_large.transfer_limit")}</p>
            <a href={transferPath} target="_blank" rel="noopener noreferrer">{$t("dialog.mobile_large.transfer")}</a>
        {:else}
            <button type="button" on:click={() => guide = true}>{$t("dialog.mobile_large.desktop")}</button>
        {/if}
        <p class="keep-open">{$t("dialog.mobile_large.keep_open")}</p>
        <button type="button" on:click={() => decide(null)}>{$t("dialog.mobile_large.cancel")}</button>
    </div>
</DialogContainer>

<style>
    .youtube-mobile-quality { display: flex; flex-direction: column; gap: 12px; width: min(400px, calc(100vw - 64px)); max-height: 80vh; overflow-y: auto; }
    h2 { margin: 0; font-size: 1.2rem; }
    p { margin: 0; line-height: 1.6; white-space: pre-line; }
    input, button { font: inherit; padding: 10px; border: 1px solid var(--gray); border-radius: 8px; color: inherit; background: transparent; }
    input { width: 100%; box-sizing: border-box; }
    button { cursor: pointer; white-space: normal; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; }
    .recommended { border-color: var(--accent); color: var(--accent); }
    .badge { font-size: 0.75rem; font-weight: 600; text-transform: uppercase; }
    .note { font-size: 0.85rem; opacity: 0.8; color: var(--secondary); }
    a { color: var(--accent); }
    .keep-open { font-size: 0.85rem; opacity: 0.75; }
</style>
