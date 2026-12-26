<script lang="ts">
    import { page } from '$app/stores';
    import { t } from '$lib/i18n/translations';

    // Suggests a computer for clips that are large for a phone, before the
    // download starts or after it failed.
    export let sourceUrl: string;
    export let failed = false;

    let copied = false;
    let copyFailed = false;

    async function copyLink() {
        try {
            await navigator.clipboard.writeText(sourceUrl);
            copied = true; copyFailed = false;
        } catch {
            copied = false; copyFailed = true;
        }
    }
</script>

<section class="mobile-tip" role={failed ? 'status' : undefined}>
    <p>{$t(failed ? 'dialog.youtube_clip.mobile_failed' : 'dialog.youtube_clip.mobile_tip')}</p>
    <div class="actions">
        <button type="button" on:click={copyLink}>{$t(copied ? 'dialog.mobile_large.copied' : 'dialog.mobile_large.copy')}</button>
        <a href="/{$page.params.lang || 'en'}/clipboard" target="_blank" rel="noopener noreferrer">{$t('dialog.mobile_large.transfer')}</a>
    </div>
    {#if copyFailed}
        <p role="status">{$t('dialog.mobile_large.copy_failed')}</p>
        <input aria-label={$t('dialog.mobile_large.video_link')} value={sourceUrl} readonly
            on:focus={event => event.currentTarget.select()} />
    {/if}
</section>

<style>
    .mobile-tip {
        display: flex; flex-direction: column; gap: 8px; padding: 12px 14px;
        border-radius: var(--border-radius); background: var(--accent-background); color: var(--button-text);
        font-size: 0.85rem; line-height: 1.45;
    }
    p { margin: 0; }
    .actions { display: flex; flex-wrap: wrap; gap: 4px 18px; }
    .actions button, .actions a {
        font: inherit; font-weight: 500; padding: 4px 0; border: none; box-shadow: none; background: transparent;
        color: var(--accent-strong, var(--accent)); cursor: pointer; text-decoration: underline;
    }
    input {
        font: inherit; width: 100%; box-sizing: border-box; padding: 8px 10px; color: inherit;
        border: 1px solid var(--gray); border-radius: 8px; background: transparent;
    }
</style>
