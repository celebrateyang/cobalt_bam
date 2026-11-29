// Cache a small number of bounded blocks so FFmpeg's 32 KiB reads do not
// generate excessive requests to the media host on long clips.
/**
 * @param {string[]} urls
 * @param {number[]} sizes
 * @param {{blockSize?: number, fetch?: typeof fetch, delay?: (ms: number) => Promise<void>}} options
 */
export function createRangeReader(urls, sizes, options = {}) {
    const blockSize = options.blockSize ?? 2 * 1024 * 1024;
    const request = options.fetch ?? fetch;
    const delay = options.delay ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
    /** @type {Map<number, Uint8Array>[]} */
    const caches = urls.map(() => new Map());
    /** @type {Map<number, Promise<Uint8Array>>[]} */
    const pending = urls.map(() => new Map());
    let transferred = 0;

    /** @param {number} index @param {number} offset */
    async function block(index, offset) {
        const cache = caches[index];
        const value = cache.get(offset);
        if (value !== undefined) {
            cache.delete(offset); cache.set(offset, value);
            return value;
        }
        const active = pending[index].get(offset);
        if (active) return active;
        const promise = (async () => {
            const last = Math.min(offset + blockSize - 1, sizes[index] - 1);
            for (let attempt = 0; ; attempt++) {
                const res = await request(urls[index], { headers: { Range: `bytes=${offset}-${last}` }, signal: AbortSignal.timeout(30000) });
                if (res.status === 429 && attempt < 2) {
                    const retryAfter = Number(res.headers.get('Retry-After'));
                    await delay(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 65) * 1000 : 60000);
                    continue;
                }
                if (res.status !== 206 || res.headers.get('Content-Range') !== `bytes ${offset}-${last}/${sizes[index]}`) {
                    throw new Error(`range_unavailable:${res.status}`);
                }
                const bytes = new Uint8Array(await res.arrayBuffer());
                if (bytes.length !== last - offset + 1) throw new Error('short_read');
                transferred += bytes.length;
                cache.set(offset, bytes);
                while (cache.size > 2) {
                    const oldest = cache.keys().next().value;
                    if (oldest === undefined) break;
                    cache.delete(oldest);
                }
                return bytes;
            }
        })();
        pending[index].set(offset, promise);
        try { return await promise; } finally { pending[index].delete(offset); }
    }

    return {
        get transferred() { return transferred; },
        /** @param {number} index @param {number} pos @param {number} length */
        async read(index, pos, length) {
            if (!Number.isInteger(index) || index < 0 || index >= urls.length || !Number.isSafeInteger(pos)
                || !Number.isSafeInteger(length) || pos < 0 || length <= 0 || pos >= sizes[index]) throw new Error('invalid_range');
            const count = Math.min(length, sizes[index] - pos);
            const output = new Uint8Array(count);
            for (let written = 0; written < count;) {
                const absolute = pos + written;
                const offset = Math.floor(absolute / blockSize) * blockSize;
                const data = await block(index, offset);
                const within = absolute - offset;
                const take = Math.min(count - written, data.length - within);
                if (take <= 0) throw new Error('short_read');
                output.set(data.subarray(within, within + take), written);
                written += take;
            }
            return output;
        },
    };
}
