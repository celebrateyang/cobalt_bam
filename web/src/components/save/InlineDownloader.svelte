<script lang="ts">
    import { onMount } from 'svelte';

    // A downloader that works without JavaScript: server-rendered HTML (what
    // crawlers and AI assistants read) is a plain GET form that opens the home
    // downloader with ?u=<link>; in the browser it is replaced by the real
    // Omnibox so visitors can save without leaving the article.
    export let lang = 'en';
    export let inputId = 'inline-video-link';
    export let label = 'Paste a public video link';
    export let buttonLabel = 'Continue';
    export let hint = 'Opens FreeSaveVideo with your link ready to process.';
    export let placeholder = 'https://...';

    let OmniboxComponent: typeof import('$components/save/Omnibox.svelte').default | null = null;

    onMount(() => {
        void import('$components/save/Omnibox.svelte')
            .then((module) => { OmniboxComponent = module.default; })
            .catch((error) => { console.debug('Downloader controls failed to load', error); });
    });
</script>

<div class="inline-downloader">
    {#if OmniboxComponent}
        <p class="inline-label">{label}</p>
        <svelte:component this={OmniboxComponent} />
    {:else}
        <form action={`/${lang}`} method="GET">
            <label for={inputId}>{label}</label>
            <div class="row">
                <input id={inputId} name="u" type="url" required {placeholder} aria-describedby={`${inputId}-hint`} />
                <button type="submit">{buttonLabel} <span aria-hidden="true">&rarr;</span></button>
            </div>
            <p id={`${inputId}-hint`}>{hint}</p>
        </form>
    {/if}
</div>

<style>
    .inline-downloader { margin-top: 24px; max-width: 640px; }
    .inline-label, label { display: block; margin: 0 0 8px; font-size: 13px; font-weight: 600; }
    .row { display: flex; gap: 8px; }
    input { flex: 1; min-width: 0; padding: 12px; border: 1px solid var(--line, var(--input-border)); border-radius: 8px; background: var(--background, var(--primary)); color: var(--ink, var(--secondary)); font-size: 15px; }
    input:focus-visible { outline: 2px solid var(--accent, var(--blue)); outline-offset: 2px; }
    button { cursor: pointer; flex-shrink: 0; padding: 12px 16px; border: 0; border-radius: 8px; background: var(--accent, var(--secondary)); color: var(--background, var(--primary)); font-weight: 600; }
    form > p { margin: 8px 0 0; font-size: 11px; color: var(--muted, var(--gray)); }
    @media (max-width: 480px) { .row { flex-direction: column; } }
</style>
