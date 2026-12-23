<script lang="ts">
    import { onMount } from 'svelte';
    import IconCopy from '@tabler/icons-svelte/IconCopy.svelte';
    import IconCheck from '@tabler/icons-svelte/IconCheck.svelte';
    import IconLink from '@tabler/icons-svelte/IconLink.svelte';
    import IconX from '@tabler/icons-svelte/IconX.svelte';
    import IconClock from '@tabler/icons-svelte/IconClock.svelte';
    import IconMusic from '@tabler/icons-svelte/IconMusic.svelte';
    import ChapterEditor from './ChapterEditor.svelte';
    import { metadataTracks, trackTimeline, type Track } from '$lib/music-timestamps.js';
    import { requireMembershipFeature } from '$lib/membership/gate';
    import { clerkUser } from '$lib/state/clerk';
    import { canRecognizeSongs, readChapters, recognizeSongs, type RecognitionStage } from '$lib/api/music-timestamps';
    import IconAdjustments from '@tabler/icons-svelte/IconAdjustments.svelte';
    import IconSparkles from '@tabler/icons-svelte/IconSparkles.svelte';
    import IconPencil from '@tabler/icons-svelte/IconPencil.svelte';
    import IconMessage from '@tabler/icons-svelte/IconMessage.svelte';
    import IconChevronLeft from '@tabler/icons-svelte/IconChevronLeft.svelte';
    import IconChevronRight from '@tabler/icons-svelte/IconChevronRight.svelte';
    import { t } from '$lib/i18n/translations';
    import api from '$lib/api/api';
    import { formatTime, generate, shareUrl, detectPlatform, platforms, smartStep,
        paginate, parseDuration, validBudget, phoneLink, readPhoneLink } from '$lib/timestamps.js';
    import env from '$lib/env';

    export let data: { lang: string };
    let platform = platforms[data.lang === 'zh' ? 0 : 2];
    let budget = platform.budget;
    const chineseNames: Record<string, string> = { douyin: '抖音', kuaishou: '快手', bilibili: '哔哩哔哩' };
    let link = '';
    let duration = '5:00';
    let songs = false;
    let checking = false;
    let owner = '';
    let tracks: Track[] = [];
    let songDuration = '';
    let draft = '';
    let recognition = false;
    let recognized = false;
    let stage: { name: RecognitionStage; progress: number } | null = null;
    const stageLabels = { audio: 'stageAudio', listen: 'stageListen', names: 'stageNames' };
    const recognitionErrors: Record<string, string> = {
        BUSY: 'recognizeBusy', DAILY_LIMIT: 'dailyLimit', TOO_LONG: 'videoTooLong', UNSUPPORTED_SOURCE: 'unsupported',
    };
    let smart = true;
    let fixed = 30;
    let opening = '';
    let lines = false;
    let credit = true;
    let busy = false;
    let failure = '';
    let revision = 0;
    let edited: string | undefined;
    let editing = false;
    let part = 0;
    let manualCopy = '';
    let completed = new Set<number>();
    let hover: number | null = null;
    let source: HTMLInputElement;
    let desktop = false;
    let qr = '';
    let received = '';
    let receivedCopied = false;
    let receivedFailed = false;

    onMount(() => {
        desktop = matchMedia('(hover: hover) and (pointer: fine)').matches;
        const receive = async () => {
            const text = await readPhoneLink(location.hash);
            if (!text) return;
            received = text;
            receivedCopied = false;
            receivedFailed = false;
        };
        receive();
        addEventListener('hashchange', receive);
        return () => removeEventListener('hashchange', receive);
    });

    $: label = (key: string) => String($t('timestamps.' + key));
    $: step = smart ? smartStep(duration, budget, opening, credit) : fixed;
    $: if (owner && owner !== $clerkUser?.id) {
        owner = '';
        recognition = false;
        recognized = false;
        tracks = [];
        songDuration = '';
        draft = '';
        switchMode(false);
    }
    $: generated = songs ? trackTimeline(tracks, songDuration) : generate(duration, step, lines);
    $: body = songs ? generated.text : edited ?? generated.text;
    $: result = paginate(body, opening, credit, budget, songs);
    $: error = result.error || (songs || edited === undefined ? generated.error : '');
    $: if (result) {
        part = 0;
        completed = new Set();
    }
    $: output = result.parts[part] ?? '';
    $: copied = completed.has(part);
    $: drawQr(desktop && platform.id === 'douyin' && !error ? output : '');
    $: if (output !== manualCopy) manualCopy = '';
    $: seconds = parseDuration(songs ? songDuration : duration);
    $: marks = Array.from(body.matchAll(songs
        ? /^(\d{1,4}:[0-5]\d(?::[0-5]\d)?)/gm
        : /(?:^|\s)(\d{1,4}:[0-5]\d(?::[0-5]\d)?)/g), m => parseDuration(m[1]));
    $: ratio = validBudget(budget) ? output.length / budget : 0;
    $: visibleMarks = marks.filter(n => n < seconds);
    $: current = hover === null || !visibleMarks.length ? null :
        visibleMarks.reduce((a, b) => Math.abs(a - Number(hover)) <= Math.abs(b - Number(hover)) ? a : b);

    function choose(p: typeof platform) {
        platform = p;
        budget = p.budget;
    }

    function switchMode(value: boolean) {
        revision++;
        failure = '';
        editing = false;
        songs = value;
    }

    async function openSongs() {
        if (songs || checking) return;
        checking = true;
        try {
            recognition = !!$clerkUser?.id && await canRecognizeSongs();
            if ((recognition || await requireMembershipFeature('music_timestamp')) && $clerkUser?.id) {
                owner = $clerkUser.id;
                switchMode(true);
            }
        } finally {
            checking = false;
        }
    }

    function updateLink(text: string) {
        link = text;
        revision++;
        failure = '';
        const detected = detectPlatform(text);
        if (detected && platform !== detected) choose(detected);
    }

    async function paste() {
        try { updateLink(await navigator.clipboard.readText()); }
        catch { failure = 'pasteFail'; source.focus(); }
    }

    async function recognize(url: string, currentRevision: number) {
        const active = () => revision === currentRevision;
        stage = { name: 'audio', progress: 0 };
        try {
            const { duration: length, songs: found } = await recognizeSongs(url, active, job => {
                stage = { name: job.stage, progress: job.progress };
            });
            if (!active()) return;
            if (!found.length) { failure = 'none'; return; }
            if (tracks.length && !confirm(label('replace'))) return;
            songDuration = length ? formatTime(length) : '';
            tracks = found.map(song => ({ stamp: formatTime(song.time), title: song.title || label('unknownSong') }));
            recognized = true;
        } catch (err) {
            if (active()) failure = recognitionErrors[err instanceof Error ? err.message : ''] ?? 'recognizeFailed';
        } finally {
            stage = null;
        }
    }

    async function lookup() {
        const url = shareUrl(link);
        if (busy) return;
        if (!url || !detectPlatform(url)) { failure = songs ? 'unsupported' : 'failure'; return; }
        const currentRevision = revision;
        busy = true;
        failure = '';
        try {
            if (songs) {
                recognized = false;
                // Existing chapters are exact and free, so they come before recognition.
                const info = recognition ? await readChapters(url).catch(() => undefined) : await readChapters(url);
                if (revision !== currentRevision) return;
                if (info === null) { switchMode(false); return; }
                const rows = info ? metadataTracks(info) : [];
                if (recognition && rows.length < 2) { await recognize(url, currentRevision); return; }
                if (!info) return;
                if (!rows.length) {
                    if (!tracks.length) songDuration = info.duration ? formatTime(info.duration) : '';
                    failure = 'none';
                    return;
                }
                if (rows.length > 1000) { failure = 'limit'; return; }
                if (tracks.length && !confirm(label('replace'))) return;
                songDuration = info.duration ? formatTime(info.duration) : '';
                tracks = rows;
                return;
            }
            const response = await api.duration(url);
            if (revision !== currentRevision) return;
            if (response.status === 'ok' && Number.isSafeInteger(response.duration) && response.duration > 0) {
                duration = formatTime(response.duration);
            } else failure = 'failure';
        } catch (err) {
            if (revision === currentRevision) failure = songs
                ? err instanceof Error && err.message === 'unsupported' ? 'unsupported' : 'loadError'
                : 'failure';
        } finally {
            busy = false;
        }
    }

    async function drawQr(text: string) {
        qr = '';
        if (!text) return;
        try {
            const url = await phoneLink(location.origin + location.pathname, text);
            if (!url) return;
            const { default: QRCode } = await import('qrcode');
            const image = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'L', margin: 3 });
            if (text === output && platform.id === 'douyin') qr = 'data:image/svg+xml,' + encodeURIComponent(image);
        } catch {
            // The written tip still tells people to post from their phone.
        }
    }

    async function copyReceived() {
        try {
            await navigator.clipboard.writeText(received);
            receivedCopied = true;
            receivedFailed = false;
        } catch {
            receivedFailed = true;
        }
    }

    async function copy() {
        const text = output;
        if (!text) return;
        const index = part;
        const pages = result;
        try {
            await navigator.clipboard.writeText(text);
            if (pages !== result) return;
            completed = new Set(completed).add(index);
            manualCopy = '';
        } catch {
            manualCopy = text;
        }
    }

    // Browsers keep the old content in place when something is added above it.
    function reveal(node: HTMLElement) {
        const frame = requestAnimationFrame(() => requestAnimationFrame(() => node.scrollIntoView({ block: 'center' })));
        return { destroy: () => cancelAnimationFrame(frame) };
    }

    function selectText(node: HTMLTextAreaElement) {
        node.focus();
        node.select();
    }

    function keyboardScroll(node: HTMLElement) {
        const observer = new ResizeObserver(() => {
            node.tabIndex = node.scrollHeight > node.clientHeight ? 0 : -1;
        });
        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    }
</script>

<svelte:head>
    <title>{label('title')} | FreeSaveVideo</title>
    <meta name="description" content={label('intro')} />
    <link rel="canonical" href={`https://${env.HOST || 'freesavevideo.online'}/${data.lang}/tools/timestamp-generator`} />
</svelte:head>

<main tabindex="-1" data-first-focus data-focus-ring-hidden>
    {#if received}
        <section class="received" use:reveal>
            <div class="heading">
                <h2><IconMessage size={22} />{label('received')}</h2>
                <button aria-label={label('clear')} on:click={() => received = ''}><IconX size={18} /></button>
            </div>
            {#if receivedFailed}
                <textarea readonly aria-label={label('fallback')} value={received} use:selectText></textarea>
                <small role="status">{label('fallback')}</small>
            {:else}
                <div class="comment" dir="auto">{received}</div>
            {/if}
            <button class="primary" on:click={copyReceived}>
                {#if receivedCopied}<IconCheck size={20} />{:else}<IconCopy size={20} />{/if}
                {label(receivedCopied ? 'copied' : 'copy')}
            </button>
            <small>{label('phoneTip')}</small>
        </section>
    {/if}
    <header>
        <h1>{label('title')}</h1>
        <p>{label(songs ? recognition ? 'aboutAuto' : 'about' : 'intro')}</p>
        <div class="tabs modes">
            <button aria-pressed={!songs} disabled={checking} on:click={() => switchMode(false)}>
                <IconClock size={17} />{label('regular')}
            </button>
            <button aria-pressed={songs} disabled={checking} on:click={openSongs}>
                <IconMusic size={17} />{label('songs')}<strong>{checking ? '…' : 'PRO'}</strong>
            </button>
        </div>
        <form on:submit|preventDefault={lookup} class:compact={data.lang === 'zh'}>
            <IconLink size={21} />
            <input id="link" bind:this={source} value={link} placeholder={label('url')} aria-label={label('url')}
                on:input={e => updateLink(e.currentTarget.value)} />
            {#if link}
                <button type="button" aria-label={label('clear')} on:click={() => updateLink('')}><IconX size={18} /></button>
            {:else}
                <button type="button" class="paste" on:click={paste}>{label('paste')}</button>
            {/if}
            <button class="primary" disabled={busy || !link.trim()}>{busy ? '…' : label(songs ? recognition ? 'recognize' : 'read' : 'fetch')}</button>
        </form>
        {#if stage}
            <div class="stage" role="status">
                <span>{label(stageLabels[stage.name])}</span>
                {#if stage.name === 'audio'}<progress></progress>{:else}<progress value={stage.progress} max="1"></progress>{/if}
            </div>
        {/if}
        {#if failure}<p role="alert">{label(failure)}</p>{/if}
    </header>

    <div class="platforms" role="group" aria-label={label('platform')}>
        {#each platforms as p}
            <button aria-pressed={p.id === platform.id} on:click={() => choose(p)}>
                <img alt="" src={`/platforms/${p.id === 'douyin' ? 'tiktok' : p.id}.svg`} width="17" height="17" />
                {data.lang === 'zh' ? chineseNames[p.id] ?? p.name : p.name}
            </button>
        {/each}
    </div>

    <div class="timeline">
        <div class="summary">
            <strong><IconClock size={17} /> {seconds ? formatTime(seconds) : '—'}</strong>
            <span>{label('points')} <b>{marks.length}</b></span>
            {#if !songs && edited === undefined && !generated.error}
                <span>{smart ? label('smart') : label('fixed')} <b>{step} {label('seconds')}</b></span>
            {/if}
        </div>
        <div class="scale" aria-hidden="true"
            on:pointermove={e => hover = seconds * (e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.clientWidth}
            on:pointerleave={() => hover = null}>
            {#each visibleMarks as mark}
                <i style:left={100 * mark / seconds + '%'} class:active={current === mark}></i>
            {/each}
            {#if current !== null}
                <output style:left={`clamp(32px, ${100 * current / seconds}%, 100% - 32px)`}>{formatTime(current)}</output>
            {/if}
        </div>
        <div class="axis">
            {#each [0, 1, 2, 3, 4] as n}<span>{formatTime(Math.floor(seconds * n / 4))}</span>{/each}
        </div>
    </div>

    {#if songs}
        <section class="music">
            <h2><IconMusic size={22}/>{label('songs')}</h2>
            {#if recognized}<small>{label('checkNames')}</small>{/if}
            <ChapterEditor lang={data.lang} bind:tracks bind:duration={songDuration} bind:draft />
        </section>
    {/if}
    <div class="panels">
        <section class="controls">
            <h2><IconAdjustments size={22} />{label('settings')}</h2>
            <div class="pair">
                <label>{label('duration')}
                    {#if songs}
                    <input id="duration" dir="ltr" bind:value={songDuration} placeholder="MM:SS / HH:MM:SS"
                        on:input={() => { revision++; failure = ''; }} />
                    {:else}
                    <input id="duration" dir="ltr" bind:value={duration} placeholder="MM:SS / HH:MM:SS"
                        on:input={() => { revision++; failure = ''; }} />
                    {/if}
                </label>
                <label>{label('budget')}
                    <input id="budget" type="number" min="30" max="10000" bind:value={budget} />
                </label>
            </div>
            <small>{label('budgetHint')}</small>
            {#if !songs}
            <div class="modes">
                <button aria-pressed={smart} on:click={() => smart = true}><IconSparkles size={17} />{label('smart')}</button>
                <button aria-pressed={!smart} on:click={() => smart = false}>{label('fixed')}</button>
            </div>
            {#if !smart}
                <label for="step">{label('step')}</label>
                <div class="presets">
                    {#each [5, 10, 30, 60] as n}
                        <button aria-pressed={fixed === n} on:click={() => fixed = n}>{n}</button>
                    {/each}
                    <input id="step" type="number" min="1" step="1" bind:value={fixed} />
                </div>
            {/if}
            {/if}
            <div class="heading">
                <label for="opening">{label('opening')}</label>
                {#if !opening}
                    <button class="text" on:click={() => opening = label('example')}>{label('template')}</button>
                {/if}
            </div>
            <input id="opening" bind:value={opening} placeholder={label('example')} maxlength="10000" />
            {#if !songs}
                <label class="toggle">{label('lines')}<input type="checkbox" bind:checked={lines} disabled={edited !== undefined} /></label>
            {/if}
            <label class="toggle">{label('credit')}<input type="checkbox" bind:checked={credit} /></label>
        </section>

        <section class="preview">
            <div class="heading">
                <h2><IconMessage size={22} />{label('previewTitle')}</h2>
                {#if !songs}
                <button class="text" on:click={() => editing = !editing}>
                    <IconPencil size={16} />{editing ? label('done') : label('edit')}
                </button>
                {/if}
            </div>
            {#if !songs && edited !== undefined}
                <div class="heading note">
                    <small>{label('edited')}</small>
                    <button class="text" disabled={!!generated.error} on:click={() => { edited = undefined; editing = false; }}>{label('reset')}</button>
                </div>
            {/if}
            {#if songs && !output}
                {#if !error}<p>{label('empty')}</p>{/if}
            {:else if editing}
                <textarea id="preview" aria-label={label('preview')} value={body} rows="6" spellcheck="false"
                    on:input={e => edited = e.currentTarget.value}></textarea>
            {:else}
                {#key output}
                    <div class="comment" dir="auto" use:keyboardScroll role="region" aria-label={label('previewTitle')}>
                        {#each output.split(/(\b\d{1,4}:[0-5]\d(?::[0-5]\d)?)/g) as token, index}{#if index % 2}<b>{token}</b>{:else}{token}{/if}{/each}
                    </div>
                {/key}
            {/if}
            {#if error}<p role="alert">{label(error)}</p>{/if}
            {#if result.parts.length > 1}
                <div class="pages">
                    <span>{label('parts')}</span>
                    <button aria-label={label('prev')} disabled={!part} on:click={() => part--}><IconChevronLeft size={18}/></button>
                    <b aria-live="polite">{part + 1} / {result.parts.length}</b>
                    <button aria-label={label('next')} disabled={part + 1 === result.parts.length} on:click={() => part++}><IconChevronRight size={18}/></button>
                </div>
            {/if}
            {#if validBudget(budget) && !error}
                <div class="heading meter"><span>{label('remaining')} <b>{budget - output.length}</b></span><b>{output.length} / {budget}</b></div>
                <div class="track"><div class:warn={ratio >= .9} class:full={ratio >= 1} style:width={100 * ratio + '%'}></div></div>
            {/if}
            <button class="primary copy" disabled={!output} on:click={copy}>
                {#if copied}<IconCheck size={20} />{:else}<IconCopy size={20} />{/if}
                {label(copied ? 'copied' : result.parts.length > 1 ? 'copyPart' : 'copy')}
                {#if result.parts.length > 1}{part + 1}/{result.parts.length}{/if}
            </button>
            {#if platform.id === 'douyin'}
                <div class="phone">
                    {#if qr}<img src={qr} alt={label('scan')} width="260" height="260" />{/if}
                    <p>{#if qr}<strong>{label('scan')}</strong>{/if}{label('phoneTip')}</p>
                </div>
            {/if}
            <small role="status">{manualCopy ? label('fallback') : platform.id === 'douyin' ? '' : label('hint')}</small>
            {#if manualCopy}
                <textarea readonly aria-label={label('fallback')} value={manualCopy} use:selectText></textarea>
            {/if}
        </section>
    </div>
</main>

<style>
    main {
        --edge: color-mix(in srgb, var(--text) 13%, transparent);
        --ink: var(--accent-strong);
        --tint: rgba(var(--accent-rgb), .11);
        width: min(100%, 1040px);
        padding: 16px 10px 48px;
        color: var(--text);
        font-size: 15px;
        line-height: 1.45;
        background: radial-gradient(ellipse 60% 240px at 50% 0, var(--tint), transparent);
        font-variant-numeric: tabular-nums;
    }
    main, main * { box-sizing: border-box; }
    main { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    main * { font-family: inherit; }
    header { text-align: center; margin: 8px auto 18px; }
    h1, h2, p { margin: 0; }
    h1 { font-size: clamp(26px, 3vw, 38px); letter-spacing: -.035em; line-height: 1.25; font-weight: 750; }
    p, small, .meter { color: var(--muted-strong); }
    header p { margin-top: 8px; }
    .stage { display: grid; gap: 6px; max-width: 420px; margin: 14px auto 0; color: var(--ink); font-weight: 600; }
    .stage progress { width: 100%; height: 6px; accent-color: #6fa832; }
    small, .meter { font-size: 13px; }
    h2, form, button, .heading, .toggle, .summary, .summary strong, .pages, .axis {
        display: flex; align-items: center; gap: 8px;
    }
    h2 { font-size: 19px; line-height: 1.3; letter-spacing: -.02em; }
    h2 :global(svg), form > :global(svg) { color: var(--ink); }
    main :global(svg) { flex: none; }
    button, input, textarea { color: inherit; font: inherit; min-width: 0; border-radius: 12px; }
    input:not([type=checkbox]), textarea {
        width: 100%; background: var(--background); border: 1px solid var(--edge); padding: 10px 12px; font-size: 16px;
    }
    button { border: 1px solid transparent; box-shadow: none; background: transparent; justify-content: center; padding: 7px 10px;
        cursor: pointer; font-weight: 550; font-size: 14px; transition: background .16s, transform .16s; }
    button:enabled:hover { background: var(--button-hover); }
    button:enabled:active { transform: scale(.98); }
    button:disabled { opacity: .5; cursor: default; }
    main :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; box-shadow: none !important; }
    .primary { background: #4a771d; color: #fff; padding: 11px 20px; font-weight: 650; font-size: 16px; }
    .primary:enabled:hover { background: #395f13; }
    :global([data-theme=dark]) .primary { background: #9bcc50; color: #132004; }
    :global([data-theme=dark]) .primary:enabled:hover { background: #addd62; }
    form { padding: 6px 6px 6px 18px; max-width: 840px; margin: 22px auto 0; border: 1px solid var(--edge);
        border-radius: 18px; background: var(--background); box-shadow: 0 5px 20px #22360c0c; }
    form:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--tint); }
    #link { flex: 1; padding: 8px 3px; border: none; outline: none; }
    .paste { color: var(--ink); }
    .platforms { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; margin-bottom: 20px; }
    .platforms button { border-radius: 24px; gap: 6px; font-size: 13px; border-color: var(--edge); }
    .platforms img { object-fit: contain; }
    :global([data-theme=dark]) .platforms img { filter: brightness(0) invert(1); }
    button[aria-pressed=true], button[aria-pressed=true]:hover { background: var(--tint); color: var(--ink); border-color: rgba(var(--accent-rgb), .5); }
    .timeline { padding: 18px 26px 14px; border-radius: 20px; background: linear-gradient(112deg,#1c331d,#2d4b24 60%,#192d1a); color: #f9fff1; }
    .summary { flex-wrap: wrap; gap: 10px 20px; font-size: 13px; }
    .summary strong { font-size: 18px; margin-right: auto; }
    .summary span { color: #c7d5c3; }
    .summary b, .summary :global(svg) { color: #c3f57e; }
    .scale { position: relative; height: 32px; margin: 14px 0 7px; background: repeating-linear-gradient(to right,#d6f1b555 0 1px,transparent 1px 1%) bottom / 100% 35% no-repeat; border-bottom: 1px solid #a5cc8344; }
    .scale i { position: absolute; bottom: 0; width: 2px; height: 72%; background: #b4e965; border-radius: 4px; }
    .scale i:nth-child(5n+1), .scale i.active { height: 100%; }
    .scale i.active { background: white; }
    output { position: absolute; bottom: 100%; transform: translateX(-50%); background: #c3f57e; color: #19300e; font-size: 12px; font-weight: 700; padding: 3px 6px; border-radius: 6px; }
    .axis { justify-content: space-between; font-size: 12px; color: #d6e5cd; }
    .panels { margin-top: 18px; display: grid; grid-template-columns: minmax(0,.9fr) minmax(0,1.1fr); gap: 18px; }
    section { min-width: 0; display: flex; flex-direction: column; gap: 12px; border: 1px solid var(--edge);
        padding: 23px; background: var(--background); border-radius: 20px; box-shadow: 0 6px 24px #15250a08; }
    .controls h2 { margin-bottom: 5px; }
    .pair, .modes, .presets { display: grid; gap: 10px; grid-template-columns: repeat(2,minmax(0,1fr)); }
    .pair label { display: flex; flex-direction: column; justify-content: space-between; gap: 6px; }
    label { font-size: 14px; font-weight: 550; }
    .controls small { margin-top: -6px; }
    .modes { background: var(--button); border-radius: 14px; padding: 4px; gap: 4px; margin: 2px 0; }
    .modes button { min-height: 38px; padding: 6px; }
    .tabs.modes { max-width: 480px; margin: 18px auto 0; }
    .tabs strong { font-size: 10px; padding: 2px 5px; color: #f3ffd9; background: #405e22; border-radius: 6px; }
    .music { margin-top: 18px; }
    @media (max-width: 535px) {
        .tabs.modes { grid-template-columns: .9fr 1.1fr; }
        .tabs.modes button { font-size: 13px; gap: 4px; overflow-wrap: anywhere; }
        .tabs :global(svg) { display: none; }
    }
    .modes button[aria-pressed=true] { background: var(--background); box-shadow: 0 2px 6px #0001; border-color: var(--button-stroke); }
    .presets { grid-template-columns: repeat(4,1fr) 1.6fr; gap: 6px; margin-top: -6px; }
    .presets button, .pages button { border-color: var(--edge); padding: 6px; }
    #step { padding-inline: 6px; }
    .heading, .toggle { justify-content: space-between; }
    .heading { flex-wrap: wrap; }
    .text { font-size: 13px; color: var(--ink); padding: 3px 0; }
    .text:enabled:hover { background: transparent; text-decoration: underline; }
    #opening { margin: -6px 0 3px; }
    .toggle { cursor: pointer; font-weight: 450; }
    .toggle input { margin: 0; appearance: none; cursor: pointer; width: 38px; height: 22px; flex: none; padding: 3px;
        background: var(--input-border); border: none; border-radius: 20px; }
    .toggle input:checked { background: var(--accent-strong); }
    .toggle input::before { content: ''; display: block; width: 16px; height: 16px; background: white; border-radius: 50%; transition: transform .16s; }
    .toggle input:checked::before { transform: translateX(16px); }
    .toggle input:disabled { opacity: .45; cursor: default; }
    .comment, textarea { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--button); padding: 16px; border-radius: 14px;
        line-height: 2; font-size: 16px; min-height: 160px; max-height: 335px; flex: 1 0 160px; overflow-y: auto; user-select: text; }
    .comment { flex-basis: auto; line-height: 1.8; scrollbar-width: thin; scrollbar-color: var(--input-border) transparent; }
    .comment::-webkit-scrollbar { display: block; width: 6px; }
    .comment::-webkit-scrollbar-thumb { background: var(--input-border); border-radius: 5px; }
    .comment, .comment b, input, textarea { -webkit-user-select: text; user-select: text; }
    .comment b { font-weight: 600; color: var(--ink); white-space: nowrap; margin-right: .28em; }
    textarea { resize: vertical; }
    .note small { flex: 1 1 180px; }
    .meter { margin-top: auto; }
    .track { background: var(--button-elevated); border-radius: 8px; height: 6px; margin-top: -5px; overflow: hidden; }
    .track div { height: 100%; background: var(--accent); border-radius: inherit; }
    .track .warn { background: var(--orange); }
    .track .full { background: #d45642; }
    .pages { font-size: 14px; }
    .pages span:first-child { margin-right: auto; }
    .pages b { flex: none; }
    .copy { width: 100%; min-height: 48px; margin-top: 4px; }
    .phone { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 16px; padding: 14px; border-radius: 14px; background: var(--tint); font-size: 14px; }
    .phone img { flex: none; border-radius: 8px; background: #fff; }
    .phone p { flex: 1 1 170px; color: var(--text); }
    .phone strong { display: block; margin-bottom: 4px; font-size: 16px; }
    .received { overflow-anchor: none; margin-bottom: 22px; border-color: var(--accent); }
    .received .comment { flex: none; min-height: 0; }
    .preview > small { text-align: center; }
    [role=alert] { color: #bc402f; font-size: 14px; }
    :global([data-theme=dark]) [role=alert] { color: #ffa68f; }
    @media (max-width: 880px) {
        .panels { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; }
        main { padding: 8px 0 24px; max-width: 650px; }
        section, .timeline { padding: 16px; }
        .platforms { gap: 3px; margin-bottom: 12px; }
        .platforms button { padding: 6px 8px; }
        .summary { gap: 6px 12px; }
    }
    @media (max-width: 535px) {
        header { margin-bottom: 12px; }
        header p { font-size: 14px; }
        form { padding: 5px 5px 5px 10px; gap: 4px; margin-top: 16px; }
        form button { padding: 8px; font-size: 13px; max-width: 34%; overflow-wrap: anywhere; }
        form:not(.compact) { flex-wrap: wrap; padding: 7px; }
        form:not(.compact) .primary { width: 100%; max-width: none; }
        form:not(.compact) #link { flex-basis: 50%; font-size: 15px; }
        .paste { font-size: 12px; padding: 4px; }
        .platforms { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
        .platforms button { font-size: 11px; padding: 7px 1px; gap: 3px; }
        .platforms img { width: 14px; height: 14px; }
        .timeline { padding: 12px 15px; }
        .scale { height: 23px; }
        .summary { font-size: 12px; }
        .summary strong { font-size: 15px; }
        .axis { font-size: 11px; }
        .axis span:nth-child(even) { display: none; }
        .preview { padding-bottom: 14px; }
        .copy { position: sticky; bottom: calc(var(--sidebar-height-mobile) + 10px); box-shadow: 0 0 0 6px var(--background); }
    }
    @media (max-width: 460px) {
        .platforms button { flex-direction: column; border-radius: 12px; overflow-wrap: anywhere; }
    }
</style>
