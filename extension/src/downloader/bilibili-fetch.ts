import type { BilibiliJob } from './bilibili-job';
import { mergeFragmentedMp4 } from './mp4-merge';

const FLUSH_BYTES = 16 * 1024 * 1024;
const STALL_MS = 60_000;

type Progress = (received: number, total?: number) => void;

// Bilibili's CDN rejects requests that do not name the site as the referring page.
const withReferer = async <T>(url: string, referer: string, run: () => Promise<T>) => {
    const id = 100000 + Math.floor(Math.random() * 1000000000);
    await chrome.declarativeNetRequest.updateSessionRules({ addRules: [{
        id, priority: 1,
        condition: { urlFilter: `|${url}|`, isUrlFilterCaseSensitive: true, excludedResourceTypes: [] },
        action: {
            type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
            requestHeaders: [{ header: 'Referer', operation: 'set' as chrome.declarativeNetRequest.HeaderOperation, value: referer }],
        },
    }] });
    try {
        return await run();
    } finally {
        await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [id] });
    }
};

const fetchFile = async (url: string, signal: AbortSignal, progress: Progress) => {
    const stall = new AbortController();
    const abort = () => stall.abort(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const keepAlive = () => {
        clearTimeout(timer);
        timer = setTimeout(() => stall.abort(new Error('The Bilibili download stalled. Please retry.')), STALL_MS);
    };
    try {
        // Hand full batches to a Blob so the browser can keep long videos on disk.
        const saved: Blob[] = [];
        let pending: BlobPart[] = [];
        let pendingBytes = 0;
        let received = 0;
        let total: number | undefined;
        do {
            keepAlive();
            // The CDN refuses requests without a Range header. It may also answer
            // with only part of the file, so continue until everything is here.
            const response = await fetch(url, {
                headers: { Range: `bytes=${received}-` },
                credentials: 'omit', cache: 'no-store', signal: stall.signal,
            });
            const range = response.headers.get('content-range')?.match(/^bytes (\d+)-\d+\/(\d+)$/);
            const usable = response.status === 206 ? Number(range?.[1]) === received : response.status === 200 && received === 0;
            if (!usable || !response.body) {
                await response.body?.cancel().catch(() => {});
                throw new Error(`Bilibili returned ${response.status}. Reload the video page and try again.`);
            }
            total = range ? Number(range[2]) : Number(response.headers.get('content-length')) || undefined;
            const before = received;
            const reader = response.body.getReader();
            for (;;) {
                const { value, done } = await reader.read();
                if (done) break;
                keepAlive();
                pending.push(value as BlobPart);
                pendingBytes += value.byteLength;
                received += value.byteLength;
                if (pendingBytes >= FLUSH_BYTES) { saved.push(new Blob(pending)); pending = []; pendingBytes = 0; }
                progress(received, total);
            }
            if (received === before) break;
        } while (total !== undefined && received < total);
        if (!received || (total !== undefined && received !== total)) {
            throw new Error('The Bilibili download was incomplete. Please retry.');
        }
        return new Blob([...saved, ...pending]);
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
    }
};

const fetchTrack = async (urls: string[], referer: string, signal: AbortSignal, progress: Progress) => {
    let lastError: unknown;
    for (const url of urls) {
        signal.throwIfAborted();
        try {
            return await withReferer(url, referer, () => fetchFile(url, signal, progress));
        } catch (error) {
            signal.throwIfAborted();
            lastError = error;
        }
    }
    throw lastError instanceof Error ? lastError : new Error('Bilibili download failed.');
};

export async function fetchBilibiliBlob(job: BilibiliJob, signal: AbortSignal,
    onProgress: (state: { bytes: number; total?: number; merging?: boolean }) => void) {
    const state = job.tracks.map(() => ({ bytes: 0, total: undefined as number | undefined }));
    const report = (merging = false) => {
        const known = state.every((track) => track.total !== undefined);
        onProgress({
            bytes: state.reduce((sum, track) => sum + track.bytes, 0),
            total: known ? state.reduce((sum, track) => sum + (track.total || 0), 0) : undefined,
            merging,
        });
    };
    // One failed track makes the result useless, so stop the other one as well.
    const group = new AbortController();
    const abort = () => group.abort(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    try {
        signal.throwIfAborted();
        const files = await Promise.all(job.tracks.map((urls, index) =>
            fetchTrack(urls, job.referer, group.signal, (bytes, total) => {
                state[index] = { bytes, total };
                report();
            }).catch((error) => { group.abort(error); throw error; })));
        report(true);
        return await mergeFragmentedMp4(files, /\.m4a$/i.test(job.filename) ? 'audio/mp4' : 'video/mp4');
    } finally {
        signal.removeEventListener('abort', abort);
    }
}
