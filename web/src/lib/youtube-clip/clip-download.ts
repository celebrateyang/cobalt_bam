import { get } from 'svelte/store';
import api from '$lib/api/api';
import settings from '$lib/state/settings';
import { device } from '$lib/device';
import { downloadFile } from '$lib/download';
import { buildSaveRequest } from '$lib/api/saving-handler';
import { finalizePointsHold, releasePointsHold, settleClipMembership } from '$lib/api/points';
import { removeFromFileStorage } from '$lib/storage/opfs';
import type { CobaltPointsInfo, CobaltSaveRequestBody } from '$lib/types/api';
import { watchConnection } from '$lib/youtube-clip/connection-status';
import ClipDownloadWorker from '$lib/youtube-clip/download-worker?worker';

export type ClipOptions = {
    sourceUrl: string;
    start: number;
    end: number;
    audioOnly: boolean;
    quality: '360' | '480' | '720' | '1080';
    audioFormat?: CobaltSaveRequestBody['audioFormat'];
    audioBitrate?: CobaltSaveRequestBody['audioBitrate'];
    rename?: (filename: string) => string;
};
export type ClipProgress = {
    waiting?: boolean;
    // The connection dropped; the transfer continues once it is back.
    reconnecting?: boolean;
    // Still connected as far as the browser knows, but no data arrives.
    stalled?: boolean;
    height?: number;
    clipStart?: number;
    received: number;
    estimated?: number;
    speed: number;
};
export type ClipFile = { file: File; storageName?: string; height?: number; clipStart?: number; received: number };
// Balance and price of a clip the user cannot afford yet.
export type PointsShortage = { current: number; required: number };
export type ClipResult =
    | ({ state: 'ready' } & ClipFile)
    | { state: 'failed'; errorKey: 'failure' | 'unsupported' | 'busy' | 'points'; shortage?: PointsShortage }
    | { state: 'cancelled' }
    // The points or membership outcome is unconfirmed; retry() asks again.
    | { state: 'settlement'; retry: () => Promise<ClipResult> };

const BUSY_RETRY_MS = 10_000;
const BUSY_LIMIT_MS = 20 * 60_000;
// A server can go offline during a transfer. A new request reaches another one.
const TRANSFER_ATTEMPTS = 3;
const TRANSFER_RETRY_MS = 3_000;

const settle = async (points: CobaltPointsInfo | undefined, ok: boolean): Promise<boolean> => {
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
};

const isTunnelUrl = (value: unknown) => {
    if (typeof value !== 'string') return false;
    try {
        const url = new URL(value);
        return (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'))
            && url.pathname === '/tunnel' && !url.username && !url.password;
    } catch { return false; }
};

const pause = (ms: number, signal: AbortSignal) => new Promise<void>(resolve => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); }
    signal.addEventListener('abort', done);
});

const receive = (url: string, filename: string, signal: AbortSignal, onProgress: (progress: ClipProgress) => void) =>
    new Promise<{ file: File; storageName?: string; clipStart?: number; received: number } | 'busy' | null>(resolve => {
        if (signal.aborted) return resolve(null);
        const worker = new ClipDownloadWorker();
        const progress: ClipProgress = { received: 0, speed: 0 };
        let startedAt = 0;
        const connection = watchConnection(() => {
            if (connection.state.stalled) progress.speed = 0;
            report();
        });
        const report = () => onProgress({ ...progress, ...connection.state });
        const finish = (value: Parameters<typeof resolve>[0]) => {
            signal.removeEventListener('abort', abort);
            connection.stop();
            worker.terminate();
            resolve(value);
        };
        let storageName: string | undefined;
        const abort = () => {
            finish(null);
            // The terminated worker needs a moment to release its file lock.
            releaseClipFile(storageName, 2_000);
        };
        signal.addEventListener('abort', abort);
        worker.onmessage = ({ data }) => {
            if (data.stage === 'storage') storageName = data.storageName;
            if (data.stage === 'waiting') onProgress({ ...progress, waiting: true });
            if (data.stage === 'start') {
                progress.estimated = data.estimated; progress.clipStart = data.clipStart;
                // Measure transfer speed from the first response byte, not
                // from the request (which includes server preparation).
                startedAt = performance.now();
                onProgress({ ...progress });
            }
            if (data.stage === 'reconnecting') {
                connection.lost();
                progress.speed = 0;
                report();
            }
            if (data.stage === 'progress' && Number.isFinite(data.received)) {
                progress.received = data.received;
                const elapsed = (performance.now() - startedAt) / 1000;
                progress.speed = elapsed > 0.5 ? data.received / elapsed : 0;
                connection.received();
                report();
            }
            if (data.stage === 'error') {
                console.warn('[youtube-clip] download failed:', data.error);
                finish(data.error === 'busy' ? 'busy' : null);
            }
            if (data.stage === 'done' && data.file instanceof File) {
                finish({ file: data.file, storageName: data.storageName, clipStart: progress.clipStart, received: data.received });
            }
        };
        worker.onerror = () => finish(null);
        worker.onmessageerror = () => finish(null);
        worker.postMessage({ url, filename });
    });

// Requests, downloads and settles one server-cut clip.
export const downloadClip = async (
    options: ClipOptions, signal: AbortSignal, onProgress: (progress: ClipProgress) => void, attempt = 1,
): Promise<ClipResult> => {
    const { start, end, audioOnly, quality } = options;
    const base = buildSaveRequest(options.sourceUrl);
    const waitUntil = Date.now() + BUSY_LIMIT_MS;
    let response: Awaited<ReturnType<typeof api.request>> | undefined;
    for (;;) {
        response = await api.request({ ...base, downloadMode: audioOnly ? 'audio' : 'auto',
            audioFormat: options.audioFormat ?? base.audioFormat, audioBitrate: options.audioBitrate ?? base.audioBitrate,
            videoQuality: quality, localProcessing: 'disabled', subtitleLang: undefined, youtubeHLS: false,
            batch: false, queueId: crypto.randomUUID(), youtubeClip: { start, end, mode: 'server' } }).catch(() => undefined);
        if (response?.status !== 'error' || response.error.code !== 'error.api.youtube.clip.busy') break;
        // Every server is cutting its maximum number of clips.
        if (signal.aborted) return { state: 'cancelled' };
        if (Date.now() > waitUntil) return { state: 'failed', errorKey: 'busy' };
        onProgress({ received: 0, speed: 0, waiting: true });
        await pause(BUSY_RETRY_MS, signal);
        if (signal.aborted) return { state: 'cancelled' };
    }
    if (!response || response.status === 'error') {
        if (signal.aborted) return { state: 'cancelled' };
        const code = response?.status === 'error' ? response.error.code : '';
        if (code === 'error.api.points.insufficient') {
            const context = response?.status === 'error' ? response.error.context : undefined;
            const current = Number(context?.current ?? NaN), required = Number(context?.required ?? NaN);
            return { state: 'failed', errorKey: 'points',
                ...(Number.isFinite(current) && Number.isFinite(required) ? { shortage: { current, required } } : {}) };
        }
        return { state: 'failed', errorKey: code === 'error.api.youtube.clip.unsupported' ? 'unsupported' : 'failure' };
    }

    const { points } = response;
    const conclude = async (ok: boolean, result: ClipResult): Promise<ClipResult> =>
        await settle(points, ok).catch(() => false) ? result
            : signal.aborted ? { state: 'cancelled' } : { state: 'settlement', retry: () => conclude(ok, result) };
    if (signal.aborted) return conclude(false, { state: 'cancelled' });

    // Accept only the server clip shape. Never treat any other response,
    // such as a complete download, as the requested clip.
    if (response.status !== 'tunnel' || response.type !== 'youtube-clip' || response.service !== 'youtube'
        || response.youtubeClip?.version !== 3 || response.youtubeClip.start !== start || response.youtubeClip.end !== end
        || (audioOnly ? response.youtubeClip.audioOnly !== true
            : !Number.isInteger(response.youtubeClip.height) || response.youtubeClip.height! > Number(quality))
        || response.duration !== end - start || !isTunnelUrl(response.url) || !response.filename) {
        return conclude(false, { state: 'failed', errorKey: 'failure' });
    }
    const height = response.youtubeClip.height;
    onProgress({ height, received: 0, speed: 0 });
    const filename = options.rename?.(response.filename) ?? response.filename;
    const received = await receive(response.url, filename, signal, progress => onProgress({ ...progress, height }))
        .catch(() => null);
    if (received && received !== 'busy' && !signal.aborted) {
        return conclude(true, { state: 'ready', height, ...received });
    }
    if (received && received !== 'busy' && received.storageName) void removeFromFileStorage(received.storageName);
    const failed = await conclude(false, signal.aborted ? { state: 'cancelled' }
        : { state: 'failed', errorKey: received === 'busy' ? 'busy' : 'failure' });
    // Only after the first reservation was released: never hold points twice.
    if (failed.state !== 'failed' || received === 'busy' || attempt >= TRANSFER_ATTEMPTS) return failed;
    onProgress({ received: 0, speed: 0, waiting: true });
    await pause(TRANSFER_RETRY_MS, signal);
    return signal.aborted ? { state: 'cancelled' } : downloadClip(options, signal, onProgress, attempt + 1);
};

// Hand a finished file to the browser right away, like other downloads. iOS and
// the share/ask preferences need a tap, so the caller must show a save button.
export const autoSaveClip = async (file: File) =>
    get(settings).save.savingMethod === 'download' && device.supports.directDownload && !device.is.iOS
        && await downloadFile({ file }).catch(() => 'failed') === 'download';

// The browser may still be copying the file, or asking whether to allow several
// downloads, so private storage is released with a delay.
export const releaseClipFile = (storageName: string | undefined, delayMs = 5 * 60_000) => {
    if (storageName) setTimeout(() => void removeFromFileStorage(storageName), delayMs);
};
