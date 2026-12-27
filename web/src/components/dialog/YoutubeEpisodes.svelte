<script lang="ts">
    import { onDestroy, tick } from 'svelte';
    import { t } from '$lib/i18n/translations';
    import type { CobaltSaveRequestBody } from '$lib/types/api';
    import { autoSaveClip, downloadClip, releaseClipFile, type ClipOptions, type ClipResult, type PointsShortage } from '$lib/youtube-clip/clip-download';
    import { device } from '$lib/device';
    import MobileClipTip from './MobileClipTip.svelte';
    import { addFilenameSuffix, type EpisodeRange } from '$lib/youtube-clip/episodes';
    import IconDownload from '@tabler/icons-svelte/IconDownload.svelte';
    import IconCircleCheck from '@tabler/icons-svelte/IconCircleCheck.svelte';

    export let episodes: EpisodeRange[];
    export let sourceUrl: string;
    export let audioOnly: boolean;
    export let quality: ClipOptions['quality'];
    export let audioFormat: CobaltSaveRequestBody['audioFormat'] = undefined;
    export let audioBitrate: CobaltSaveRequestBody['audioBitrate'] = undefined;
    export let onGetPoints: (shortage: PointsShortage) => void;
    // Set once downloading starts; type and quality then stay fixed.
    export let started = false;

    type Item = EpisodeRange & {
        number: number;
        selected: boolean;
        status: 'idle' | 'pending' | 'active' | 'done' | 'failed' | 'settlement';
        waiting: boolean;
        reconnecting: boolean;
        stalled: boolean;
        received: number;
        estimated?: number;
        speed: number;
        errorKey: string;
        shortage?: PointsShortage;
        fileUrl: string;
        filename: string;
        storageName?: string;
        savedAt?: number;
        retry?: () => Promise<ClipResult>;
    };
    let items: Item[] = episodes.map((range, i) => ({ ...range, number: i + 1, selected: i === 0, status: 'idle',
        waiting: false, reconnecting: false, stalled: false, received: 0, speed: 0, errorKey: '', fileUrl: '', filename: '' }));
    let running = false;
    let statusBox: HTMLElement | undefined;
    const controller = new AbortController();

    const formatTime = (value: number) => [Math.floor(value / 3600), Math.floor(value / 60) % 60, Math.floor(value) % 60]
        .map(part => String(part).padStart(2, '0')).join(':');
    const formatMB = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    const percent = (item: Item) => item.estimated ? Math.min(99, Math.floor(item.received / item.estimated * 100)) : undefined;

    $: selectable = items.filter(item => item.status === 'idle' || item.status === 'failed');
    $: chosen = selectable.filter(item => item.selected);
    $: allSelected = selectable.length > 0 && chosen.length === selectable.length;
    $: active = items.find(item => item.status === 'active');
    $: suggestComputer = device.is.mobile && !audioOnly && !active
        && items.some(item => item.status === 'failed' && item.errorKey === 'failure');
    $: doneCount = items.filter(item => item.status === 'done').length;

    const refresh = () => { items = items; };

    function toggleAll() {
        const selected = !allSelected;
        for (const item of selectable) item.selected = selected;
        refresh();
    }
    function releaseItem(item: Item, delayMs?: number) {
        if (item.fileUrl) URL.revokeObjectURL(item.fileUrl);
        item.fileUrl = '';
        releaseClipFile(item.storageName, delayMs);
        item.storageName = undefined;
    }
    // Saved episodes also stay in private storage so they can be saved again.
    // Give that space back when the next episode may not fit.
    async function makeRoom() {
        const estimate: StorageEstimate | undefined = await navigator.storage?.estimate?.().catch(() => undefined);
        const { quota = 0, usage = 0 } = estimate ?? {};
        const largest = Math.max(1024 ** 3, ...items.map(item => item.received));
        if (!quota || quota - usage > largest * 1.5) return;
        for (const item of items) {
            if (item.savedAt && Date.now() - item.savedAt > 60_000) releaseItem(item, 0);
        }
    }
    async function apply(item: Item, result: ClipResult) {
        item.waiting = false; item.reconnecting = false; item.stalled = false;
        if (result.state === 'ready') {
            item.storageName = result.storageName;
            if (controller.signal.aborted) { releaseItem(item); return; }
            item.received = result.received;
            item.filename = result.file.name;
            item.fileUrl = URL.createObjectURL(result.file);
            item.status = 'done';
            if (await autoSaveClip(result.file)) item.savedAt = Date.now();
        } else if (result.state === 'settlement') {
            item.status = 'settlement'; item.retry = result.retry;
        } else if (result.state === 'failed') {
            item.status = 'failed'; item.errorKey = result.errorKey; item.shortage = result.shortage;
            // The remaining episodes would fail for the same reason.
            if (result.errorKey === 'points') {
                for (const other of items) if (other.status === 'pending') other.status = 'idle';
            }
        }
        refresh();
    }
    async function run() {
        if (running) return;
        running = true;
        try {
            for (let item; !controller.signal.aborted && (item = items.find(entry => entry.status === 'pending')); ) {
                const current = item;
                current.status = 'active'; current.received = 0; current.speed = 0;
                current.estimated = undefined; current.errorKey = '';
                refresh();
                await makeRoom();
                const label = $t('dialog.youtube_clip.episode', { number: String(current.number).padStart(String(items.length).length, '0') });
                const result = await downloadClip({ sourceUrl, start: current.start, end: current.end, audioOnly, quality,
                    audioFormat, audioBitrate, rename: name => addFilenameSuffix(name, label) }, controller.signal, progress => {
                    current.waiting = progress.waiting === true;
                    current.reconnecting = progress.reconnecting === true;
                    current.stalled = progress.stalled === true;
                    current.received = progress.received;
                    current.estimated = progress.estimated;
                    current.speed = progress.speed;
                    refresh();
                });
                await apply(current, result);
            }
        } finally { running = false; }
    }
    function enqueue(list: Item[]) {
        if (!list.length) return;
        started = true;
        for (const item of list) { item.status = 'pending'; item.selected = false; }
        refresh();
        void run();
        // The button is replaced by the live status: keep that in view.
        void tick().then(() => statusBox?.scrollIntoView({ block: 'nearest' }));
    }
    async function retrySettlement(item: Item) {
        const retry = item.retry;
        if (!retry) return;
        item.retry = undefined;
        refresh();
        await apply(item, await retry());
    }
    onDestroy(() => {
        controller.abort();
        for (const item of items) releaseItem(item);
    });
</script>

<section class="episodes">
    <div class="episodes-head">
        <span>{$t('dialog.youtube_clip.episodes_count', { count: items.length })}</span>
        {#if selectable.length > 1}
            <button type="button" class="link" on:click={toggleAll}>
                {$t(allSelected ? 'dialog.youtube_clip.select_none' : 'dialog.youtube_clip.select_all')}
            </button>
        {:else if doneCount}
            <span class="muted">{doneCount} / {items.length}</span>
        {/if}
    </div>

    <ul>
        {#each items as item (item.number)}
            <li class:active={item.status === 'active'}>
                <svelte:element this={item.status === 'done' ? 'div' : 'label'} class="row">
                    {#if item.status === 'done'}
                        <span class="check"><IconCircleCheck size={20} /></span>
                    {:else}
                        <input type="checkbox" bind:checked={item.selected}
                            disabled={item.status !== 'idle' && item.status !== 'failed'} />
                    {/if}
                    <span class="name">
                        <strong>{$t('dialog.youtube_clip.episode', { number: item.number })}</strong>
                        <span class="muted">{formatTime(item.start)} – {formatTime(item.end)}</span>
                    </span>
                </svelte:element>
                <div class="side">
                    {#if item.status === 'pending'}
                        <span class="muted">{$t('dialog.youtube_clip.pending')}</span>
                    {:else if item.status === 'active'}
                        <span class="muted">{item.waiting ? $t('dialog.youtube_clip.waiting_short')
                            : percent(item) !== undefined && item.received ? `${percent(item)}%` : '…'}</span>
                    {:else if item.status === 'done'}
                        {#if item.fileUrl}
                            <a class="link" class:strong={!item.savedAt} href={item.fileUrl} download={item.filename}>
                                {$t(item.savedAt ? 'dialog.youtube_clip.save_again_short' : 'dialog.youtube_clip.save')}</a>
                        {:else}
                            <span class="muted">{$t('dialog.youtube_clip.done')}</span>
                        {/if}
                    {:else if item.status === 'failed'}
                        <button type="button" class="link" on:click={() => enqueue([item])}>{$t('dialog.youtube_clip.try_again')}</button>
                    {:else if item.status === 'settlement' && item.retry}
                        <button type="button" class="link" on:click={() => retrySettlement(item)}>{$t('dialog.youtube_clip.try_again')}</button>
                    {/if}
                </div>
                {#if item.status === 'active'}
                    <div class="bar" class:indeterminate={!item.received} role="progressbar" aria-valuemin="0" aria-valuemax="100"
                        aria-valuenow={percent(item)} aria-label={$t('dialog.youtube_clip.server_processing')}>
                        <div style="width: {percent(item) ?? 100}%"></div>
                    </div>
                    {#if item.received}
                        <p class="detail muted">{formatMB(item.received)}{item.estimated ? ` / ~${formatMB(item.estimated)}` : ''}{item.speed ? ` · ${formatMB(item.speed)}/s` : ''}</p>
                    {/if}
                {:else if item.status === 'failed' || item.status === 'settlement'}
                    {@const shortage = item.status === 'failed' && item.errorKey === 'points' ? item.shortage : undefined}
                    <div class="detail problem">
                        <p class="alert" role="alert">{$t(`dialog.youtube_clip.${item.status === 'settlement' ? 'settlement' : item.errorKey}`)}</p>
                        {#if shortage}
                            <button type="button" class="link strong" on:click={() => onGetPoints(shortage)}>{$t('button.buy_points')} &rarr;</button>
                        {/if}
                    </div>
                {/if}
            </li>
        {/each}
    </ul>

    {#if active}
        <div class="live" role="status" bind:this={statusBox}>
            <span class="spinner" aria-hidden="true"></span>
            <span>{active.waiting ? $t('dialog.youtube_clip.waiting')
                : active.reconnecting ? $t('dialog.youtube_clip.reconnecting')
                : active.stalled ? $t('dialog.youtube_clip.stalled')
                : $t(active.received ? 'dialog.youtube_clip.downloading_episode' : 'dialog.youtube_clip.preparing_episode', { number: active.number })}</span>
        </div>
    {/if}
    {#if suggestComputer}<MobileClipTip {sourceUrl} failed />{/if}
    {#if selectable.length && (chosen.length || !active)}
        <button type="button" class="primary" disabled={!chosen.length} on:click={() => enqueue(chosen)}>
            {#if chosen.length}
                <IconDownload size={20} /> {$t('dialog.youtube_clip.download_episodes', { count: chosen.length })}
            {:else}
                {$t('dialog.youtube_clip.select_first')}
            {/if}
        </button>
    {/if}
    <p class="hint">{$t(active ? 'dialog.youtube_clip.keep_open' : 'dialog.youtube_clip.episodes_note')}</p>
    {#if active && device.is.mobile}<p class="hint">{$t('dialog.youtube_clip.mobile_keep_on')}</p>{/if}
</section>

<style>
    .episodes { display: flex; flex-direction: column; gap: 12px; }
    .episodes-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 0.85rem; font-weight: 500; }
    p { margin: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    li {
        display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px 10px;
        padding: 10px 12px; border-radius: var(--border-radius); border: 1.5px solid transparent;
        background: var(--button); box-shadow: var(--button-box-shadow);
    }
    li.active { border-color: var(--accent); }
    .row { display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 28px; }
    label.row { cursor: pointer; }
    input[type="checkbox"] { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--accent); }
    .check { flex: none; display: grid; color: var(--green); }
    .name { display: flex; flex-wrap: wrap; gap: 0 10px; align-items: baseline; font-variant-numeric: tabular-nums; }
    .name strong { font-size: 0.95rem; font-weight: 500; }
    .side { font-size: 0.85rem; text-align: right; font-variant-numeric: tabular-nums; }
    .muted { color: var(--muted-strong, var(--gray)); font-size: 0.8rem; font-weight: 400; }
    .hint { color: var(--muted-strong, var(--gray)); font-size: 0.78rem; line-height: 1.45; }
    .detail { grid-column: 1 / -1; font-size: 0.78rem; font-variant-numeric: tabular-nums; }
    .problem { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 12px; }
    .alert { color: var(--red); }
    .link {
        font: inherit; font-size: 0.85rem; padding: 4px 0; border: none; box-shadow: none; background: transparent;
        color: var(--accent-strong, var(--accent)); cursor: pointer; text-decoration: underline;
    }
    .link.strong { font-weight: 600; }
    .primary {
        font: inherit; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        padding: 12px 16px; font-weight: 600; border: none; border-radius: var(--border-radius); cursor: pointer;
        background: var(--accent); color: var(--white);
    }
    .primary:hover:not(:disabled) { background: var(--accent-hover, var(--accent)); }
    .primary:disabled { background: var(--button-elevated); color: var(--button-text); cursor: default; }
    .live {
        display: flex; align-items: center; gap: 10px; padding: 12px 14px; font-size: 0.9rem; font-weight: 500;
        border-radius: var(--border-radius); background: var(--accent-background); color: var(--button-text);
    }
    .spinner {
        flex: none; width: 18px; height: 18px; box-sizing: border-box; border-radius: 50%;
        border: 2.5px solid var(--button-elevated); border-top-color: var(--accent); animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .bar { grid-column: 1 / -1; height: 6px; border-radius: 999px; overflow: hidden; background: var(--button-elevated); }
    .bar > div { height: 100%; border-radius: 999px; background: var(--accent); transition: width 0.2s; }
    .bar.indeterminate > div { animation: pulse 1.2s ease-in-out infinite alternate; }
    @keyframes pulse { from { opacity: 0.25; } to { opacity: 0.7; } }
    @media (prefers-reduced-motion: reduce) { .bar.indeterminate > div { animation: none; opacity: 0.5; } .spinner { animation-duration: 3s; } }
</style>
