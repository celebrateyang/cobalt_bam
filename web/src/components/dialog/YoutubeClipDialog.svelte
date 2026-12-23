<script lang="ts">
    import { onDestroy } from 'svelte';
    import { t } from '$lib/i18n/translations';
    import api from '$lib/api/api';
    import { buildSaveRequest } from '$lib/api/saving-handler';
    import { finalizePointsHold, releasePointsHold, settleClipMembership } from '$lib/api/points';
    import type { CobaltPointsInfo, CobaltSaveRequestBody } from '$lib/types/api';
    import ClipDownloadWorker from '$lib/youtube-clip/download-worker?worker';
    import DialogContainer from './DialogContainer.svelte';
    import IconScissors from '@tabler/icons-svelte/IconScissors.svelte';
    import IconCircleCheck from '@tabler/icons-svelte/IconCircleCheck.svelte';
    import IconAlertCircle from '@tabler/icons-svelte/IconAlertCircle.svelte';
    import IconDownload from '@tabler/icons-svelte/IconDownload.svelte';
    import IconMovie from '@tabler/icons-svelte/IconMovie.svelte';

    export let id: string;
    export let sourceUrl: string;
    export let sourceDuration: number;
    export let limit: number;
    export let notice: string;
    export let downloadMode: CobaltSaveRequestBody['downloadMode'] = undefined;
    export let audioFormat: CobaltSaveRequestBody['audioFormat'] = undefined;
    export let audioBitrate: CobaltSaveRequestBody['audioBitrate'] = undefined;

    const totalSeconds = Math.max(1, Math.floor(sourceDuration));
    const maxClipSeconds = Math.max(1, Math.floor(limit * 60));
    const qualities = ['360', '480', '720', '1080'] as const;
    const quickMinutes = [1, 5, 10, 30];

    // YouTube Music links are always processed as audio by the API.
    const musicOnly = /^(?:https?:\/\/)?music\.youtube\.com\//i.test(sourceUrl.trim());
    const clipModes = musicOnly ? ['audio'] as const : ['video', 'audio'] as const;
    let clipMode: 'video' | 'audio' = musicOnly || downloadMode === 'audio' ? 'audio' : 'video';

    let close: () => void;
    let startText = '00:00:00';
    let endText = formatTime(Math.min(totalSeconds, maxClipSeconds, 10 * 60));
    let state: 'editing' | 'processing' | 'settling' | 'ready' | 'failed' | 'settlement'
        | 'full-processing' | 'full-ready' = 'editing';
    let errorKey = '';
    let worker: Worker | undefined;
    let points: CobaltPointsInfo | undefined;
    let fileUrl = '';
    let filename = 'youtube-clip.webm';
    let closed = false;
    let settlementAction: boolean | undefined;
    let receivedBytes = 0;
    let estimatedBytes: number | undefined;
    let clipStart: number | undefined;
    let downloadStartedAt = 0;
    let speed = 0;
    let fullUrl = '';
    let clipQuality: typeof qualities[number] = '720';
    let actualHeight: number | undefined;
    let requestedRange = { start: 0, end: 0 };

    function formatTime(value: number) {
        const s = Math.max(0, Math.floor(value));
        return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, '0')).join(':');
    }
    function formatMB(bytes: number) {
        return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    }
    function parseTime(value: string): number | null {
        const m = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
        if (!m) return null;
        const parts = m.slice(1).filter(v => v !== undefined).map(Number);
        if (parts.slice(1).some(v => v >= 60)) return null;
        const result = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
        return Number.isSafeInteger(result) ? result : null;
    }
    $: start = parseTime(startText);
    $: end = parseTime(endText);
    $: length = start !== null && end !== null && end > start ? end - start : 0;
    $: validation = start === null || end === null ? 'invalid'
        : end <= start ? 'order' : end > sourceDuration ? 'beyond'
        : end - start > limit * 60 ? 'too_long' : '';
    // Slider positions follow valid text input; invalid text keeps the last position.
    let sliderStart = 0;
    let sliderEnd = totalSeconds;
    $: if (start !== null) sliderStart = Math.min(start, totalSeconds);
    $: if (end !== null) sliderEnd = Math.min(end, totalSeconds);
    $: selectionLeft = (Math.min(sliderStart, sliderEnd) / totalSeconds) * 100;
    $: selectionWidth = (Math.abs(sliderEnd - sliderStart) / totalSeconds) * 100;
    $: progressPercent = estimatedBytes ? Math.min(99, Math.floor(receivedBytes / estimatedBytes * 100)) : undefined;

    function onStartSlider(event: Event) {
        const value = Number((event.currentTarget as HTMLInputElement).value);
        const currentEnd = end ?? totalSeconds;
        startText = formatTime(Math.min(value, Math.max(0, currentEnd - 1)));
    }
    function onEndSlider(event: Event) {
        const value = Number((event.currentTarget as HTMLInputElement).value);
        const currentStart = start ?? 0;
        endText = formatTime(Math.max(value, Math.min(totalSeconds, currentStart + 1)));
    }
    function setLength(seconds: number) {
        const from = start ?? 0;
        const clipped = Math.min(seconds, maxClipSeconds, totalSeconds - from);
        if (clipped <= 0) return;
        startText = formatTime(from);
        endText = formatTime(from + clipped);
    }

    async function settle(ok: boolean): Promise<boolean> {
        if (points?.outcome === 'held') {
            if (!points.holdId) return false;
            const result = ok ? await finalizePointsHold(points.holdId, 'youtube_clip_done')
                : await releasePointsHold(points.holdId, 'youtube_clip_failed');
            return result.ok && result.status === (ok ? 'finalized' : 'released');
        }
        if (points?.outcome === 'member') {
            if (!Number.isSafeInteger(points.memberUsageId)) return false;
            return (await settleClipMembership(points.memberUsageId!, ok)).ok;
        }
        // Anonymous/API-key downloads do not have points metadata. Never
        // interpret an unrecognized authenticated settlement as success.
        return !points;
    }
    async function finish(ok: boolean) {
        state = 'settling'; settlementAction = ok;
        if (!await settle(ok).catch(() => false)) { state = 'settlement'; return; }
        settlementAction = undefined;
        state = ok ? 'ready' : 'failed';
        if (!ok && !errorKey) errorKey = 'failure';
    }
    function isTunnelUrl(value: unknown) {
        if (typeof value !== 'string') return false;
        try {
            const url = new URL(value);
            return (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'))
                && url.pathname === '/tunnel' && !url.username && !url.password;
        } catch { return false; }
    }
    async function run() {
        if (validation || start === null || end === null) return;
        state = 'processing'; errorKey = ''; receivedBytes = 0; estimatedBytes = undefined; speed = 0;
        clipStart = undefined; actualHeight = undefined; requestedRange = { start, end };
        if (fileUrl) { URL.revokeObjectURL(fileUrl); fileUrl = ''; }
        const audioOnly = clipMode === 'audio';
        const base = buildSaveRequest(sourceUrl);
        const request = { ...base, downloadMode: audioOnly ? 'audio' as const : 'auto' as const,
            audioFormat: audioFormat ?? base.audioFormat, audioBitrate: audioBitrate ?? base.audioBitrate,
            videoQuality: clipQuality, localProcessing: 'disabled' as const, subtitleLang: undefined, youtubeHLS: false,
            batch: false, queueId: crypto.randomUUID(), youtubeClip: { start, end, mode: 'server' as const } };
        const response = await api.request(request).catch(() => undefined);
        if (!response || response.status === 'error') {
            state = 'failed';
            errorKey = response?.status === 'error' && response.error.code === 'error.api.youtube.clip.unsupported' ? 'unsupported' : 'failure';
            return;
        }
        points = response.points;
        if (closed) { await settle(false).catch(() => false); return; }
        // Accept only the server clip shape. Never treat any other response,
        // such as a complete download, as the requested clip.
        if (response.status !== 'tunnel' || response.type !== 'youtube-clip' || response.service !== 'youtube'
            || response.youtubeClip?.version !== 3 || response.youtubeClip.start !== start || response.youtubeClip.end !== end
            || (audioOnly ? response.youtubeClip.audioOnly !== true
                : !Number.isInteger(response.youtubeClip.height) || response.youtubeClip.height! > Number(clipQuality))
            || response.duration !== end - start || !isTunnelUrl(response.url) || !response.filename) {
            await finish(false); return;
        }
        actualHeight = response.youtubeClip.height;
        filename = response.filename;
        try {
            worker = new ClipDownloadWorker();
            worker.onmessage = async ({ data }) => {
                if (closed || state !== 'processing') return;
                if (data.stage === 'start') {
                    estimatedBytes = data.estimated; clipStart = data.clipStart;
                    // Measure transfer speed from the first response byte, not
                    // from the request (which includes server preparation).
                    downloadStartedAt = performance.now();
                }
                if (data.stage === 'progress' && Number.isFinite(data.received)) {
                    receivedBytes = data.received;
                    const elapsed = (performance.now() - downloadStartedAt) / 1000;
                    speed = elapsed > 0.5 ? receivedBytes / elapsed : 0;
                }
                if (data.stage === 'error') {
                    console.warn('[youtube-clip] download failed:', data.error);
                    worker?.terminate(); await finish(false);
                }
                if (data.stage === 'done' && data.file instanceof File) {
                    receivedBytes = data.received;
                    worker?.terminate(); fileUrl = URL.createObjectURL(data.file); await finish(true);
                }
            };
            worker.onerror = async () => { if (!closed && state === 'processing') { worker?.terminate(); await finish(false); } };
            worker.onmessageerror = async () => { if (!closed && state === 'processing') { worker?.terminate(); await finish(false); } };
            worker.postMessage({ url: response.url, filename });
        } catch {
            worker?.terminate();
            await finish(false);
        }
    }
    async function downloadFull() {
        state = 'full-processing'; errorKey = '';
        const request = { ...buildSaveRequest(sourceUrl), downloadMode: 'auto' as const,
            videoQuality: '360' as const, localProcessing: 'disabled' as const, subtitleLang: undefined,
            youtubeHLS: false, batch: false, queueId: crypto.randomUUID(), youtubeFull360: true as const };
        const response = await api.request(request).catch(() => undefined);
        if (closed) return;
        if (response?.status === 'redirect' && response.service === 'youtube' && response.youtubeFull360?.version === 1
            && response.youtubeFull360.height === 360 && response.directUrl === response.url) {
            try {
                const url = new URL(response.url);
                if (url.protocol === 'https:' && (url.hostname === 'googlevideo.com' || url.hostname.endsWith('.googlevideo.com'))
                    && !url.username && !url.password && !url.port) {
                    fullUrl = url.href; filename = response.filename; state = 'full-ready'; return;
                }
            } catch { /* Invalid response is not a safe media link. */ }
        }
        state = 'failed';
        errorKey = response?.status === 'error' && !['error.api.youtube.full360.unsupported', 'error.api.upstream.incomplete'].includes(response.error.code)
            ? 'failure' : 'full_unsupported';
    }
    function backToEditing() {
        state = 'editing'; errorKey = '';
    }
    function cancel() {
        closed = true;
        worker?.terminate();
        if (state === 'processing' && points) void settle(false).catch(() => false);
        close();
    }
    onDestroy(() => {
        if (!closed && state === 'processing' && points) void settle(false).catch(() => false);
        closed = true; worker?.terminate(); if (fileUrl) URL.revokeObjectURL(fileUrl);
    });
</script>

<DialogContainer {id} managedCancel={true} dismissable={false} bind:close ariaLabel={$t('dialog.youtube_clip.title')}>
    <div class="dialog-body youtube-clip">
        <header class="clip-header">
            <div class="clip-icon" class:success={state === 'ready'} class:error={state === 'failed'}>
                {#if state === 'ready'}<IconCircleCheck />{:else if state === 'failed'}<IconAlertCircle />{:else}<IconScissors />{/if}
            </div>
            <div class="clip-heading">
                <h2>{$t('dialog.youtube_clip.title')}</h2>
                <p class="muted">{notice}</p>
            </div>
        </header>

        {#if state === 'editing'}
            <section class="panel">
                <div class="time-row">
                    <label class="time-field">
                        <span>{$t('dialog.youtube_clip.start')}</span>
                        <input bind:value={startText} placeholder="00:00:00" inputmode="numeric" autocomplete="off" spellcheck="false" />
                    </label>
                    <span class="time-arrow" aria-hidden="true">→</span>
                    <label class="time-field">
                        <span>{$t('dialog.youtube_clip.end')}</span>
                        <input bind:value={endText} placeholder="00:00:00" inputmode="numeric" autocomplete="off" spellcheck="false" />
                    </label>
                </div>

                <div class="range">
                    <div class="range-track"></div>
                    <div class="range-selection" class:invalid={!!validation} style="left: {selectionLeft}%; width: {selectionWidth}%"></div>
                    <input type="range" min="0" max={totalSeconds} step="1" value={sliderStart} on:input={onStartSlider}
                        aria-label={$t('dialog.youtube_clip.start')} />
                    <input type="range" min="0" max={totalSeconds} step="1" value={sliderEnd} on:input={onEndSlider}
                        aria-label={$t('dialog.youtube_clip.end')} />
                </div>
                <div class="range-scale muted"><span>00:00:00</span><span>{formatTime(totalSeconds)}</span></div>

                <div class="length-row">
                    <div>
                        <span class="muted">{$t('dialog.youtube_clip.length')}</span>
                        <strong class:invalid-text={validation === 'too_long'}>{formatTime(length)}</strong>
                    </div>
                    <div class="align-end">
                        <span class="muted">{$t('dialog.youtube_clip.limit')}</span>
                        <strong>{formatTime(maxClipSeconds)}</strong>
                    </div>
                </div>

                <div class="chips" role="group" aria-label={$t('dialog.youtube_clip.quick_length')}>
                    {#each quickMinutes as minutes}
                        <button type="button" class="chip" class:selected={length === minutes * 60}
                            disabled={minutes * 60 > maxClipSeconds} on:click={() => setLength(minutes * 60)}>
                            {minutes} {$t('dialog.youtube_clip.minutes')}
                        </button>
                    {/each}
                    <button type="button" class="chip" class:selected={length === Math.min(maxClipSeconds, totalSeconds - (start ?? 0))}
                        on:click={() => setLength(maxClipSeconds)}>{$t('dialog.youtube_clip.max_length')}</button>
                </div>

                {#if validation}<p class="alert" role="alert">{$t(`dialog.youtube_clip.${validation}`)}</p>{/if}
            </section>

            {#if clipModes.length > 1}
                <section class="field">
                    <span class="field-label">{$t('dialog.youtube_clip.type')}</span>
                    <div class="segmented two" role="radiogroup" aria-label={$t('dialog.youtube_clip.type')}>
                        {#each clipModes as mode}
                            <button type="button" role="radio" aria-checked={clipMode === mode}
                                class:selected={clipMode === mode} on:click={() => clipMode = mode}>{$t(`dialog.youtube_clip.type_${mode}`)}</button>
                        {/each}
                    </div>
                </section>
            {/if}

            {#if clipMode === 'video'}
            <section class="field">
                <span class="field-label">{$t('dialog.youtube_clip.quality')}</span>
                <div class="segmented" role="radiogroup" aria-label={$t('dialog.youtube_clip.quality')}>
                    {#each qualities as quality}
                        <button type="button" role="radio" aria-checked={clipQuality === quality}
                            class:selected={clipQuality === quality} on:click={() => clipQuality = quality}>{quality}p</button>
                    {/each}
                </div>
                <p class="hint">{$t('dialog.youtube_clip.quality_notice')} {$t('dialog.youtube_clip.keyframe_note')}</p>
            </section>
            {/if}

            <button type="button" class="primary" disabled={!!validation} on:click={run}>
                <IconDownload size={20} /> {$t('dialog.youtube_clip.download')}
            </button>

            {#if clipMode === 'video'}
            <div class="divider muted"><span>{$t('dialog.youtube_clip.or')}</span></div>

            <section class="full-card">
                <div class="full-icon"><IconMovie size={22} /></div>
                <div class="full-text">
                    <strong>{$t('dialog.youtube_clip.full_title')}</strong>
                    <p class="hint">{$t('dialog.youtube_clip.full_note')}</p>
                </div>
                <button type="button" class="secondary" on:click={downloadFull}>{$t('dialog.youtube_clip.full_start')}</button>
            </section>
            {/if}

        {:else if state === 'full-processing'}
            <section class="panel status">
                <p role="status">{$t('dialog.youtube_clip.full_processing')}</p>
                <div class="bar indeterminate"><div></div></div>
            </section>

        {:else if state === 'full-ready'}
            <section class="panel status">
                <p>{$t('dialog.youtube_clip.full_ready')}</p>
                <a class="primary" href={fullUrl} download={filename} target="_blank" rel="noreferrer noopener nofollow">
                    <IconDownload size={20} /> {$t('dialog.youtube_clip.full_start')}
                </a>
            </section>

        {:else if state === 'processing' || state === 'settling'}
            <section class="panel status">
                <div class="summary">
                    <span>{formatTime(requestedRange.start)} – {formatTime(requestedRange.end)}</span>
                    <span class="badge">{clipMode === 'audio' ? $t('dialog.youtube_clip.type_audio') : `${actualHeight ?? clipQuality}p`}</span>
                </div>
                <p role="status">{$t('dialog.youtube_clip.server_processing')}</p>
                {#if state === 'processing' && progressPercent !== undefined && receivedBytes > 0}
                    <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progressPercent}
                        aria-label={$t('dialog.youtube_clip.server_processing')}>
                        <div style="width: {progressPercent}%"></div>
                    </div>
                    <div class="progress-meta muted">
                        <span>{progressPercent}%</span>
                        <span>{formatMB(receivedBytes)} / ~{formatMB(estimatedBytes || 0)}{speed ? ` · ${formatMB(speed)}/s` : ''}</span>
                    </div>
                {:else}
                    <div class="bar indeterminate"><div></div></div>
                    {#if receivedBytes > 0}<p class="muted">{formatMB(receivedBytes)}</p>{/if}
                {/if}
            </section>

        {:else if state === 'ready'}
            <section class="panel status">
                <p role="status" class="ready-title">{$t('dialog.youtube_clip.ready')}</p>
                <p class="filename" title={filename}>{filename}</p>
                <dl class="facts">
                    <div><dt>{$t('dialog.youtube_clip.actual_start')}</dt><dd>{formatTime(clipStart ?? requestedRange.start)}</dd></div>
                    <div><dt>{$t('dialog.youtube_clip.end')}</dt><dd>{formatTime(requestedRange.end)}</dd></div>
                    {#if clipMode === 'video'}<div><dt>{$t('dialog.youtube_clip.resolution')}</dt><dd>{actualHeight}p</dd></div>{/if}
                    <div><dt>{$t('dialog.youtube_clip.size')}</dt><dd>{formatMB(receivedBytes)}</dd></div>
                </dl>
                <a class="primary" href={fileUrl} download={filename}><IconDownload size={20} /> {$t('dialog.youtube_clip.save')}</a>
                <button type="button" class="secondary" on:click={backToEditing}>{$t('dialog.youtube_clip.another')}</button>
            </section>

        {:else if state === 'settlement'}
            <section class="panel status">
                <p class="alert" role="alert">{$t('dialog.youtube_clip.settlement')}</p>
                <button type="button" class="primary" on:click={() => finish(settlementAction === true)}>{$t('dialog.youtube_clip.try_again')}</button>
            </section>

        {:else}
            <section class="panel status">
                <p class="alert" role="alert">{$t(`dialog.youtube_clip.${errorKey || 'failure'}`)}</p>
                <button type="button" class="primary" on:click={backToEditing}>{$t('dialog.youtube_clip.try_again')}</button>
            </section>
        {/if}

        {#if state !== 'settling' && state !== 'settlement'}
            <button type="button" class="text-button" on:click={cancel}>
                {$t(['ready', 'failed', 'full-ready'].includes(state) ? 'dialog.youtube_clip.close' : 'dialog.youtube_clip.cancel')}
            </button>
        {/if}
    </div>
</DialogContainer>

<style>
    .youtube-clip {
        width: min(460px, calc(100vw - 48px));
        max-height: 86vh;
        overflow-y: auto;
        gap: 14px;
        align-items: stretch;
        text-align: left;
        color: var(--button-text);
    }
    h2, p { margin: 0; }
    .muted { color: var(--muted-strong, var(--gray)); font-size: 0.85rem; }
    .hint { color: var(--muted-strong, var(--gray)); font-size: 0.78rem; line-height: 1.45; }

    .clip-header { display: flex; gap: 12px; align-items: flex-start; }
    .clip-icon {
        flex: none; width: 42px; height: 42px; border-radius: 12px;
        display: grid; place-items: center;
        background: var(--accent-background); color: var(--accent-strong, var(--accent));
    }
    .clip-icon.success { color: var(--green); }
    .clip-icon.error { color: var(--red); background: rgba(237, 34, 54, 0.1); }
    .clip-heading { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .clip-heading h2 { font-size: 1.15rem; line-height: 1.3; }
    .clip-heading p { line-height: 1.45; }

    .panel {
        display: flex; flex-direction: column; gap: 12px;
        padding: 14px; border-radius: var(--border-radius);
        background: var(--button); box-shadow: var(--button-box-shadow);
    }

    .time-row { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: end; }
    .time-field { display: grid; gap: 6px; font-size: 0.8rem; color: var(--muted-strong, var(--gray)); }
    .time-field input {
        font: inherit; font-size: 1.05rem; font-variant-numeric: tabular-nums; letter-spacing: 0.02em;
        width: 100%; box-sizing: border-box; padding: 10px 12px; text-align: center;
        color: var(--button-text); background: var(--popup-bg);
        border: 1.5px solid var(--button-stroke); border-radius: 10px; outline: none;
    }
    .time-field input:focus { border-color: var(--accent); }
    .time-arrow { padding-bottom: 11px; color: var(--muted-strong, var(--gray)); }

    .range { position: relative; height: 26px; }
    .range-track, .range-selection {
        position: absolute; top: 50%; height: 6px; transform: translateY(-50%); border-radius: 999px; pointer-events: none;
    }
    .range-track { left: 0; right: 0; background: var(--button-elevated); }
    .range-selection { background: var(--accent); }
    .range-selection.invalid { background: var(--red); opacity: 0.6; }
    .range input[type="range"] {
        position: absolute; inset: 0; width: 100%; margin: 0;
        background: transparent; pointer-events: none; -webkit-appearance: none; appearance: none;
    }
    .range input[type="range"]::-webkit-slider-runnable-track { background: transparent; }
    .range input[type="range"]::-moz-range-track { background: transparent; }
    .range input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none; pointer-events: auto; cursor: grab;
        width: 18px; height: 18px; border-radius: 50%;
        background: var(--white); border: 3px solid var(--accent); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
    }
    .range input[type="range"]::-moz-range-thumb {
        pointer-events: auto; cursor: grab;
        width: 14px; height: 14px; border-radius: 50%;
        background: var(--white); border: 3px solid var(--accent); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
    }
    .range-scale { display: flex; justify-content: space-between; margin-top: -6px; font-size: 0.72rem; font-variant-numeric: tabular-nums; }

    .length-row { display: flex; justify-content: space-between; gap: 12px; }
    .length-row > div { display: flex; flex-direction: column; gap: 2px; }
    .length-row strong { font-size: 1.05rem; font-variant-numeric: tabular-nums; }
    .align-end { align-items: flex-end; }
    .invalid-text { color: var(--red); }

    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip {
        font: inherit; font-size: 0.8rem; padding: 6px 12px; border-radius: 999px; cursor: pointer;
        color: var(--button-text); background: var(--popup-bg); border: 1.5px solid var(--button-stroke);
    }
    .chip:hover:not(:disabled) { border-color: var(--accent); }
    .chip.selected { background: var(--accent-background); border-color: var(--accent); color: var(--accent-strong, var(--accent)); }
    .chip:disabled { opacity: 0.4; cursor: default; }

    .field { display: flex; flex-direction: column; gap: 8px; }
    .field-label { font-size: 0.85rem; font-weight: 500; }
    .segmented {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px;
        border-radius: var(--border-radius); background: var(--button); box-shadow: var(--button-box-shadow);
    }
    .segmented.two { grid-template-columns: repeat(2, 1fr); }
    .segmented button {
        font: inherit; font-size: 0.9rem; padding: 8px 0; border: none; border-radius: 8px; cursor: pointer;
        color: var(--button-text); background: transparent;
    }
    .segmented button:hover:not(.selected) { background: var(--button-hover-transparent); }
    .segmented button.selected { background: var(--button-active-bg); color: var(--button-active-text); font-weight: 500; }

    .primary, .secondary, .text-button {
        font: inherit; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        border-radius: var(--border-radius); cursor: pointer; text-decoration: none; text-align: center;
    }
    .primary {
        padding: 12px 16px; font-weight: 600; border: none;
        background: var(--accent); color: var(--white);
        transition: background 0.15s, opacity 0.15s;
    }
    .primary:hover:not(:disabled) { background: var(--accent-hover, var(--accent)); }
    .primary:disabled { opacity: 0.45; cursor: default; }
    .secondary {
        padding: 10px 14px; border: none;
        background: var(--button-elevated); color: var(--button-text);
    }
    .secondary:hover { background: var(--button-elevated-hover); }
    .text-button { padding: 6px; border: none; box-shadow: none; background: transparent; color: var(--muted-strong, var(--gray)); font-size: 0.9rem; }
    .text-button:hover { color: var(--button-text); }

    .divider { display: flex; align-items: center; gap: 10px; font-size: 0.78rem; }
    .divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--button-stroke); }

    .full-card {
        display: grid; grid-template-columns: auto 1fr; gap: 10px 12px; align-items: center;
        padding: 12px 14px; border-radius: var(--border-radius); border: 1.5px dashed var(--button-stroke);
    }
    .full-icon { color: var(--muted-strong, var(--gray)); display: grid; place-items: center; }
    .full-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .full-text strong { font-size: 0.9rem; }
    .full-card .secondary { grid-column: 1 / -1; }

    .alert {
        font-size: 0.85rem; line-height: 1.45; padding: 8px 10px; border-radius: 8px;
        color: var(--red); background: rgba(237, 34, 54, 0.08);
    }

    .status { gap: 12px; }
    .summary { display: flex; justify-content: space-between; align-items: center; font-variant-numeric: tabular-nums; font-weight: 500; }
    .badge {
        font-size: 0.75rem; padding: 3px 8px; border-radius: 999px;
        background: var(--accent-background); color: var(--accent-strong, var(--accent));
    }
    .bar { position: relative; height: 8px; border-radius: 999px; overflow: hidden; background: var(--button-elevated); }
    .bar > div { height: 100%; border-radius: inherit; background: var(--accent); transition: width 0.25s ease; }
    .bar.indeterminate > div { width: 35%; position: absolute; animation: clip-indeterminate 1.3s ease-in-out infinite; }
    @keyframes clip-indeterminate { from { left: -35%; } to { left: 100%; } }
    @media (prefers-reduced-motion: reduce) { .bar.indeterminate > div { animation: none; left: 0; width: 100%; opacity: 0.5; } }
    .progress-meta { display: flex; justify-content: space-between; font-variant-numeric: tabular-nums; }

    .ready-title { font-weight: 600; font-size: 1rem; color: var(--accent-strong, var(--accent)); }
    .filename { font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0; }
    .facts div { padding: 8px 10px; border-radius: 8px; background: var(--popup-bg); }
    .facts dt { font-size: 0.72rem; color: var(--muted-strong, var(--gray)); }
    .facts dd { margin: 2px 0 0; font-weight: 500; font-variant-numeric: tabular-nums; }

    @media (max-width: 420px) {
        .time-row { grid-template-columns: 1fr 1fr; }
        .time-arrow { display: none; }
    }
</style>
