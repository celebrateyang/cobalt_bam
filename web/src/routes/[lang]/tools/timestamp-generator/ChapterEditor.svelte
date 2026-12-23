<script lang="ts">
    import { onDestroy } from 'svelte';
    import MusicAnalysis from './MusicAnalysis.svelte';
    export let lang: string;
    let localFile: File | undefined;
    import IconX from '@tabler/icons-svelte/IconX.svelte';
    import IconPlayerPlay from '@tabler/icons-svelte/IconPlayerPlay.svelte';
    import { t } from '$lib/i18n/translations';
    import { formatTime } from '$lib/timestamps.js';
    import { parseTrackList, trackSeconds, type Track } from '$lib/music-timestamps.js';

    export let tracks: Track[];
    export let duration: string;
    export let draft: string;
    let source = '';
    let player: HTMLVideoElement;
    let ready = false;
    let audio = false;
    let feedback = '';
    $: label = (key: string) => String($t('timestamps.' + key));
    onDestroy(() => { if (source) URL.revokeObjectURL(source); });

    function load(file?: File) {
        if (!file) return;
        localFile = file;
        if (source) URL.revokeObjectURL(source);
        ready = false;
        feedback = '';
        audio = file.type.startsWith('audio/');
        source = URL.createObjectURL(file);
    }

    function importList() {
        const rows = parseTrackList(draft);
        if (!rows.length || rows.length > 1000) {
            feedback = rows.length ? 'limit' : 'none';
            return;
        }
        if (tracks.length && !confirm(label('replace'))) return;
        tracks = rows;
        draft = '';
        feedback = '';
    }

    function mark() {
        const time = Math.floor(player.currentTime);
        if (tracks.some(track => trackSeconds(track.stamp) === time)) {
            feedback = 'duplicate';
            return;
        }
        const index = tracks.findIndex(track => !track.stamp.trim());
        if (index >= 0) tracks[index].stamp = formatTime(time);
        else if (tracks.length < 1000) tracks = [...tracks, { stamp: formatTime(time), title: '' }];
        else { feedback = 'limit'; return; }
        feedback = '';
    }
</script>

<div class="editor">
    <details>
        <summary>{label('manual')}</summary>
        <div class="inputs">
        <label>{label('pasteList')}
            <textarea rows="4" maxlength="50000" placeholder={'0:00 Intro\n3:42 Track 02'} bind:value={draft}></textarea>
        </label>
        <button disabled={!draft.trim()} on:click={importList}>{label('apply')}</button>
        <label class="file">{label('local')}
            <input type="file" accept="audio/*,video/*" on:change={e => load(e.currentTarget.files?.[0])} />
        </label>
        {#if source}
            {#key source}
                <!-- svelte-ignore a11y-media-has-caption -->
                <video bind:this={player} class:audio src={source} controls playsinline preload="metadata"
                    on:loadedmetadata={() => {
                        ready = Number.isFinite(player.duration) && player.duration > 0;
                        if (ready) duration = formatTime(Math.ceil(player.duration));
                        else feedback = 'mediaError';
                    }}
                    on:error={() => { ready = false; feedback = 'mediaError'; }}></video>
            {/key}
            <button class="mark" disabled={!ready} on:click={mark}>{label('mark')}</button>
            {#if ready && localFile}
                {#key source}
                    <MusicAnalysis {lang} {player} {audio} file={localFile} bind:tracks />
                {/key}
            {/if}
        {/if}
        </div>
    </details>
    {#if feedback}<small role="alert">{label(feedback)}</small>{/if}
    <div class="sheet">
        <div class="list">
            {#each tracks as track, i}
                <div class="row">
                    <input aria-label={label('points') + ' ' + (i+1)} placeholder="0:00" bind:value={track.stamp} />
                    <input aria-label={label('track') + ' ' + (i+1)} placeholder={label('track')} bind:value={track.title} />
                    {#if ready}
                        <button aria-label={label('seek')} disabled={trackSeconds(track.stamp) === null}
                            on:click={() => player.currentTime = trackSeconds(track.stamp) ?? 0}><IconPlayerPlay size={16}/></button>
                    {/if}
                    <button aria-label={label('remove')} on:click={() => {
                        tracks = tracks.filter((_, j) => i !== j);
                        feedback = '';
                    }}><IconX size={16}/></button>
                </div>
            {/each}
        </div>
        <button disabled={tracks.length >= 1000} on:click={() => tracks = [...tracks, { stamp: '', title: '' }]}>+ {label('add')}</button>
    </div>
</div>

<style>
    .editor { display: flex; flex-direction: column; gap: 14px; }
    details { order: 1; border-top: 1px solid var(--edge); padding-top: 12px; }
    summary { cursor: pointer; color: var(--muted-strong); }
    .inputs { margin-top: 12px; }
    .inputs, .sheet, label, .list { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
    .editor, .editor * { font: inherit; box-sizing: border-box; }
    .editor { font-size: 14px; }
    .row { display: grid; gap: 6px; grid-template-columns: minmax(72px, 22%) minmax(0,1fr); grid-auto-flow: column; grid-auto-columns: 34px; }
    .list { max-height: 340px; overflow: auto; scrollbar-width: thin; padding: 3px; }
    input, textarea, button { min-width: 0; color: var(--text); border-radius: 10px; padding: 9px;
        background: var(--button); border: 1px solid var(--edge); box-shadow: none; }
    textarea, input { user-select: text; -webkit-user-select: text; resize: vertical; font-size: 16px; }
    button { cursor: pointer; color: var(--accent-strong); background: var(--tint); font-weight: 600; }
    button:hover { border-color: var(--accent); }
    button:disabled { opacity: .5; cursor: default; }
    .mark { background: #4a771d; color: white; }
    video { width: 100%; max-height: 240px; border-radius: 12px; background: #121712; }
    video.audio { height: 54px; background: transparent; }
    small { color: var(--muted-strong); }
</style>
