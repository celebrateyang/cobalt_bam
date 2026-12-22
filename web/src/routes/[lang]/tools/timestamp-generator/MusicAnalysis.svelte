<script lang="ts">
    import { onDestroy, tick } from 'svelte';
    import languages from '$i18n/languages.json';
    import { t } from '$lib/i18n/translations';
    import { requireMembershipFeature } from '$lib/membership/gate';
    import { formatTime } from '$lib/timestamps.js';
    import type { Track } from '$lib/music-timestamps.js';
    import { mergeCandidates } from '$lib/music-analysis.js';
    import { scanTitles } from '$lib/music-ocr';
    import AnalysisWorker from '$lib/music-analysis-worker?worker';
    import IconPlayerPlay from '@tabler/icons-svelte/IconPlayerPlay.svelte';

    export let file: File;
    export let player: HTMLVideoElement;
    export let lang: string;
    export let audio: boolean;
    export let tracks: Track[];
    let language = lang;
    let cuts: {time:number, reason:string}[] = [];
    let titles: {time:number, title:string}[] = [];
    let rows: (ReturnType<typeof mergeCandidates>[number] & {keep:boolean})[] = [];
    let job: AbortController | undefined;
    let progress = 0;
    let notice = '';
    let show = false;
    let preview: HTMLCanvasElement;
    let rect = {x:0, y:0, w:1, h:0.2};
    let origin: {x:number,y:number} | undefined;
    $: label = (key:string) => String($t('timestamps.'+key));
    $: selected = rows.filter(row => row.keep);
    onDestroy(() => job?.abort());

    function point(e: PointerEvent) {
        const box = preview.getBoundingClientRect();
        const bound = (n:number) => Math.min(1, Math.max(0,n));
        return {x:bound((e.clientX-box.left)/box.width), y:bound((e.clientY-box.top)/box.height)};
    }
    function draw(e: PointerEvent) {
        if (!origin || job) return;
        const {x,y} = point(e);
        rect = {x:Math.min(x,origin.x), y:Math.min(y,origin.y),
            w:Math.abs(x-origin.x), h:Math.abs(y-origin.y)};
    }
    async function capture() {
        player.pause();
        show = true;
        await tick();
        if (player.readyState < 2) {
            player.addEventListener('loadeddata', capture, {once:true});
            player.preload = 'auto';
            return;
        }
        preview.width = Math.min(900,player.videoWidth);
        preview.height = preview.width * player.videoHeight / player.videoWidth;
        preview.getContext('2d')?.drawImage(player,0,0,preview.width,preview.height);
    }

    function detect(signal:AbortSignal):Promise<typeof cuts> {
        return new Promise((resolve,reject) => {
            const worker = new AnalysisWorker();
            const stop = () => { worker.terminate(); reject(new Error('Stopped')); };
            signal.addEventListener('abort', stop, {once:true});
            worker.onerror = stop;
            worker.onmessage = ({data}) => {
                if (data.error) stop();
                else if (data.changes) {
                    worker.terminate();
                    resolve(data.changes);
                } else progress = data.seconds;
            };
            worker.postMessage(file);
        });
    }

    async function analyze(screen:boolean) {
        if (job) return;
        job = new AbortController();
        const {signal} = job;
        progress = 0;
        notice = '';
        try {
            if (!await requireMembershipFeature('music_timestamp') || signal.aborted) return;
            player.pause();
            if (screen) titles = await scanTitles(player.src,rect,language,signal,n => progress = n);
            else cuts = await detect(signal);
            if (signal.aborted) return;
            const previous = new Map(rows.map(row => [row.time,row.keep]));
            rows = mergeCandidates(cuts,titles).map(row => ({...row,keep:previous.get(row.time) ?? true}));
            if (!(screen ? titles : cuts).length) notice = 'noMatch';
        } catch {
            if (!signal.aborted) notice = 'scanError';
        } finally {
            job = undefined;
        }
    }

    function apply() {
        const fill = tracks.length === selected.length && tracks.every(t => !t.stamp.trim());
        if (tracks.length && !confirm(label('replace'))) return;
        tracks = selected.map(({time,title},i) => ({
            stamp:formatTime(time), title:fill ? tracks[i].title || title : title
        }));
        notice = 'done';
    }
</script>

<section>
    <strong>{label('experiment')}</strong>
    <small>{label('caution')}</small>
    <button class="detect" disabled={!!job} on:click={() => analyze(false)}>{label('detect')}</button>
    {#if !audio}
        <button class="capture" disabled={!!job} on:click={capture}>{label('capture')}</button>
        {#if show}
            <small>{label('crop')}</small>
            <div class="frame">
                <canvas bind:this={preview} on:pointerdown={e => {
                    if (!job) { preview.setPointerCapture(e.pointerId); origin = point(e); }
                }} on:pointermove={draw} on:lostpointercapture={() => origin = undefined}></canvas>
                <div style:left={rect.x*100+'%'} style:top={rect.y*100+'%'}
                    style:width={rect.w*100+'%'} style:height={rect.h*100+'%'}></div>
            </div>
            <div class="actions">
                <select aria-label={label('ocr')} disabled={!!job} bind:value={language}>
                    {#each Object.entries(languages) as [code,name]}<option value={code}>{name}</option>{/each}
                </select>
                <button class="ocr" disabled={!!job || rect.w < .02 || rect.h < .005}
                    on:click={() => analyze(true)}>{label('ocr')}</button>
            </div>
        {/if}
    {/if}
    {#if job}
        <progress value={progress} max={player.duration}></progress>
        <button on:click={() => job?.abort()}>{label('cancel')} · {formatTime(Math.floor(progress))}</button>
    {/if}
    {#if notice}<small role="status">{label(notice)}</small>{/if}
    {#if rows.length}
        <div class="review">
            {#each rows as row}
                <div class="candidate">
                    <input type="checkbox" aria-label={formatTime(row.time)} bind:checked={row.keep} />
                    <button on:click={() => {
                        player.currentTime = Math.max(0,row.time-2);
                        player.play().catch(() => notice = 'mediaError');
                    }}><IconPlayerPlay size={14}/> {formatTime(row.time)}</button>
                    <span>{row.title || label(row.reason)}</span>
                </div>
            {/each}
        </div>
        <button class="accept" disabled={!!job || !selected.length || selected.length > 1000}
            on:click={apply}>{label('accept')} · {selected.length}</button>
        {#if selected.length > 1000}<small>{label('limit')}</small>{/if}
    {/if}
</section>

<style>
    section { display:grid; gap:9px; padding:14px; background:var(--tint); border:1px solid var(--edge); border-radius:16px; min-width:0; }
    small { color:var(--muted-strong); line-height:1.5; }
    button,select { font:inherit; border-radius:10px; border:1px solid var(--edge); background:var(--button); color:var(--text); padding:9px; cursor:pointer; min-width:0; }
    button:hover { border-color:var(--accent); }
    button:disabled { opacity:.5; cursor:default; }
    .accept,.detect { background:#4a771d; color:white; font-weight:600; }
    .frame { position:relative; overflow:hidden; }
    canvas,progress { display:block; width:100%; touch-action:none; cursor:crosshair; }
    .frame div { position:absolute; box-sizing:border-box; border:2px solid #a9ed57; box-shadow:0 0 0 100vmax #0008; pointer-events:none; }
    .actions,.candidate,.candidate button { display:flex; align-items:center; gap:6px; }
    .actions button { flex:1; }
    .candidate { padding:4px 0; overflow-wrap:anywhere; }
    .candidate button,input { flex:none; accent-color:#4a771d; }
    .review { max-height:228px; overflow:auto; }
</style>
