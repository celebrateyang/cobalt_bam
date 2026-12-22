<script lang="ts">
    import IconClock from '@tabler/icons-svelte/IconClock.svelte';
    import IconCopy from '@tabler/icons-svelte/IconCopy.svelte';
    import IconCheck from '@tabler/icons-svelte/IconCheck.svelte';
    import { t } from '$lib/i18n/translations';
    import api from '$lib/api/api';
    import { formatTime, generate, shareUrl } from '$lib/timestamps.js';
    import env from '$lib/env';

    export let data: { lang: string };
    let link = '';
    let duration = '5:00';
    let step = 30;
    let lines = false;
    let credit = true;
    let busy = false;
    let failed = false;
    let edited: string | undefined;
    let copied = '';
    let manualCopy = '';
    let revision = 0;

    $: generated = generate(duration, step, lines);
    $: comment = edited ?? generated.text;
    $: output = comment.trim() + (credit ? '\nFreeSaveVideo' : '');
    $: if (output !== copied) copied = '';
    $: if (output !== manualCopy) manualCopy = '';

    async function lookup() {
        const url = shareUrl(link);
        if (!url) { failed = true; return; }
        const current = revision;
        busy = true;
        failed = false;
        try {
            const response = await api.duration(url);
            if (revision !== current) return;
            if (response.status === 'ok' && Number.isSafeInteger(response.duration) && response.duration > 0) {
                duration = formatTime(response.duration);
            } else failed = true;
        } catch {
            if (revision === current) failed = true;
        } finally {
            busy = false;
        }
    }

    async function copy() {
        const text = output;
        try {
            await navigator.clipboard.writeText(text);
            copied = text;
            manualCopy = '';
        } catch {
            manualCopy = text;
        }
    }

    function selectText(node: HTMLTextAreaElement) {
        node.focus();
        node.select();
    }
</script>

<svelte:head>
    <title>{$t('timestamps.title')} | FreeSaveVideo</title>
    <meta name="description" content={$t('timestamps.intro')} />
    <link rel="canonical" href={`https://${env.HOST || 'freesavevideo.online'}/${data.lang}/tools/timestamp-generator`} />
</svelte:head>

<main tabindex="-1" data-first-focus data-focus-ring-hidden>
    <header>
        <h1><IconClock size={32} />{$t('timestamps.title')}</h1>
        <p>{$t('timestamps.intro')}</p>
        <small>{data.lang === 'zh' ? '抖音 · 快手 · YouTube · 哔哩哔哩' : 'Douyin · Kuaishou · YouTube · Bilibili'} · TikTok · Vimeo · Dailymotion · Instagram</small>
    </header>
    <div class="panels">
        <section>
            <form on:submit|preventDefault={lookup}>
                <label for="link">{$t('timestamps.url')}</label>
                <div class="row">
                    <input id="link" type="text" dir="ltr" placeholder="https://…" bind:value={link}
                        on:input={() => { revision++; failed = false; }} />
                    <button disabled={busy || !link.trim()}>{busy ? '…' : $t('timestamps.fetch')}</button>
                </div>
                {#if failed}<p role="alert">{$t('timestamps.failure')}</p>{/if}
            </form>
            <label for="duration">{$t('timestamps.duration')} <small>MM:SS / HH:MM:SS</small></label>
            <input id="duration" dir="ltr" bind:value={duration} placeholder="5:00"
                on:input={() => { revision++; failed = false; }} />
            <label for="step">{$t('timestamps.step')}</label>
            <div class="row presets">
                {#each [5, 10, 30, 60] as preset}
                    <button aria-pressed={step === preset} on:click={() => step = preset}>{preset}</button>
                {/each}
                <input id="step" type="number" min="1" step="1" bind:value={step} />
            </div>
            <label class="toggle"><input type="checkbox" bind:checked={lines} />{$t('timestamps.lines')}</label>
            {#if generated.error}<p role="alert">{$t('timestamps.' + generated.error)}</p>{/if}
        </section>
        <section>
            <div class="row heading">
                <label for="preview">{$t('timestamps.preview')}</label>
                {#if edited !== undefined}
                    <button disabled={!!generated.error} on:click={() => edited = undefined}>{$t('timestamps.reset')}</button>
                {/if}
            </div>
            <textarea id="preview" rows="6" spellcheck="false" value={comment}
                on:input={(event) => edited = event.currentTarget.value}></textarea>
            <label class="toggle"><input type="checkbox" bind:checked={credit} />{$t('timestamps.credit')}</label>
            {#if credit}<small>FreeSaveVideo</small>{/if}
            <button class="primary" disabled={!comment.trim()} on:click={copy}>
                {#if copied}<IconCheck size={19} />{:else}<IconCopy size={19} />{/if}
                {$t(copied ? 'timestamps.copied' : 'timestamps.copy')}
            </button>
            <p role="status">{$t(manualCopy ? 'timestamps.fallback' : 'timestamps.hint')}</p>
            {#if manualCopy}
                <textarea readonly aria-label={$t('timestamps.fallback')} value={manualCopy} use:selectText></textarea>
            {/if}
        </section>
    </div>
</main>

<style>
    main { width: min(960px, calc(100% - 32px)); margin: 0 auto; padding: 32px 0 80px; }
    header { margin-bottom: 22px; display: grid; gap: 10px; }
    h1, .row, .toggle, .primary { display: flex; align-items: center; gap: 10px; }
    h1 { font-size: clamp(23px, 4vw, 32px); line-height: 1.2; margin: 0; }
    p, small { margin: 0; color: var(--secondary); line-height: 1.5; font-weight: 400; }
    .panels { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    section, form { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    section { padding: 22px; background: var(--button); border: 1px solid var(--button-stroke); border-radius: 20px; }
    label { font-weight: 600; line-height: 1.4; }
    label small { display: inline-block; }
    form, .presets { margin-bottom: 8px; }
    input:not([type=checkbox]), textarea, button {
        font: inherit; color: inherit; background: var(--button-elevated); border: 1px solid var(--button-stroke);
        padding: 10px 12px; border-radius: 12px; min-width: 0; min-height: 44px;
    }
    input:not([type=checkbox]), textarea { flex: 1; font-size: 16px; width: 100%; box-sizing: border-box; }
    #duration { flex: none; }
    #link { flex-basis: 80px; }
    .presets { gap: 6px; }
    .presets button { flex: 1; padding-inline: 4px; }
    #step { flex: 2; min-width: 65px; }
    .toggle { cursor: pointer; font-weight: 400; }
    input[type=checkbox] { appearance: auto; width: 18px; height: 18px; accent-color: var(--accent); flex: none; }
    textarea { resize: vertical; min-height: 150px; line-height: 1.8; font-family: monospace; }
    button { cursor: pointer; font-weight: 600; }
    button:disabled { opacity: .55; cursor: default; }
    button:hover:enabled, button[aria-pressed=true] { border-color: var(--accent); background: rgba(var(--accent-rgb), .15); }
    .primary { justify-content: center; background: #2855cc; color: white; }
    .primary:hover:enabled { background: #2045a8; }
    .heading { justify-content: space-between; }
    section p { font-size: 14px; }
    [role=alert] { color: var(--red, #c84941); }
    :is(input, textarea, button):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    @media (max-width: 820px) {
        .panels { grid-template-columns: 1fr; }
        main { padding-top: 16px; }
        section { padding: 16px; }
    }
</style>
