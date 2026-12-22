// PCM is decoded to 12 kHz mono. Keep four small feature vectors per second,
// not a decoded copy of the whole recording.
export const sampleRate = 12000;
const frameSize = sampleRate / 4;
const size = 1024;
const windowFn = Float64Array.from({ length: size }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (size - 1)));
const edges = [45, 75, 120, 180, 250, 350, 480, 650, 870, 1150, 1500, 2000, 2700, 3600, 4700, 6000];
const cos = windowFn.map((_, i) => Math.cos(2 * Math.PI * i / size));
const sin = windowFn.map((_, i) => Math.sin(2 * Math.PI * i / size));

/** @param {Float64Array} re @param {Float64Array} im */
function fft(re, im) {
    im.fill(0);
    for (let i = 1, j = 0; i < size; i++) {
        let bit = size >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) [re[i], re[j]] = [re[j], re[i]];
    }
    for (let half = 1; half < size; half *= 2) {
        for (let i = 0; i < size; i += 2 * half) {
            for (let k = 0; k < half; k++) {
                const a = i + k, b = a + half, p = k * size / (2 * half);
                const r = cos[p] * re[b] + sin[p] * im[b];
                const m = cos[p] * im[b] - sin[p] * re[b];
                re[b] = re[a] - r;
                im[b] = im[a] - m;
                re[a] += r;
                im[a] += m;
            }
        }
    }
}

/** @typedef {{db:number, bands:Float32Array}} Feature */
export function createAnalyzer() {
    const frame = new Int16Array(frameSize);
    const real = new Float64Array(size), imag = new Float64Array(size);
    /** @type {Feature[]} */
    const frames = [];
    let used = 0;
    function summarize() {
        let energy = 0;
        for (const sample of frame) energy += sample * sample;
        const db = 10 * Math.log10(1e-10 + energy / frameSize / 32768 ** 2);
        const bands = new Float32Array(edges.length);
        if (db > -72) {
            for (const offset of [250, 1726]) {
                for (let i = 0; i < size; i++) real[i] = frame[offset + i] * windowFn[i];
                fft(real, imag);
                for (let k = 3, band = 0; k < size / 2; k++) {
                    if (k * sampleRate / size > edges[band]) band++;
                    bands[band] += real[k] ** 2 + imag[k] ** 2;
                }
            }
            // Root-compressed, gain-independent power distribution.
            const total = bands.reduce((a, b) => a + b, 0);
            if (total) for (let i = 0; i < bands.length; i++) bands[i] = Math.sqrt(bands[i] / total);
        }
        frames.push({ db, bands });
    }
    return {
        /** @param {Int16Array} samples */
        push(samples) {
            for (let i = 0; i < samples.length;) {
                const count = Math.min(frameSize - used, samples.length - i);
                frame.set(samples.subarray(i, i + count), used);
                used += count;
                i += count;
                if (used === frameSize) { summarize(); used = 0; }
            }
        },
        get seconds() { return frames.length / 4; },
        finish() { return detectChanges(frames); },
    };
}

/** @param {Feature[]} frames */
function detectChanges(frames) {
    const n = frames.length;
    if (n < 64) return [];
    const sorted = frames.map(f => f.db).sort((a, b) => a - b);
    const loud = sorted[Math.floor(n * .8)];
    if (loud < -65) return [];
    const quiet = Math.min(-38, loud - 25);
    /** @param {number} start @param {number} end */
    function average(start, end) {
        const bands = new Float64Array(edges.length);
        let count = 0;
        for (let i = start; i < end; i++) {
            if (frames[i].db < quiet) continue;
            count++;
            for (let j = 0; j < bands.length; j++) bands[j] += frames[i].bands[j];
        }
        if (count < 6) return null;
        for (let j = 0; j < bands.length; j++) bands[j] /= count;
        return bands;
    }
    /** @param {Float64Array} a @param {Float64Array} b */
    function difference(a, b) {
        let d = 0;
        for (let j = 0; j < a.length; j++) d += (a[j] - b[j]) ** 2;
        return Math.sqrt(d / 2);
    }
    /** @type {{time:number, reason:string, score:number}[]} */
    const peaks = [];
    let silence = 0;
    const scores = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        if (frames[i].db < quiet) { silence++; continue; }
        if (i >= 32 && i <= n - 32) {
            // Require sound on both sides so applause tails and trailing silence
            // don't become tracks. Anchor a gap at the return of sound.
            if (silence >= 2 && i - silence >= 24 && average(i - silence - 16, i - silence) && average(i, i + 16)) {
                peaks.push({ time: i / 4, reason: 'gap', score: 2 + Math.min(12, silence) / 12 });
            }
            const a = average(i - 32, i - 16), b = average(i - 16, i);
            const c = average(i, i + 16), d = average(i + 16, i + 32);
            if (a && b && c && d) {
                // Penalize changes also present within either side (beats, fills).
                scores[i] = Math.max(0, (difference(b, c) + difference(a, d)) / 2
                    - .45 * (difference(a, b) + difference(c, d)));
            }
        }
        silence = 0;
    }
    const typical = scores.slice().sort()[Math.floor(n * .9)];
    const threshold = Math.max(.17, Math.min(.38, typical * 1.65));
    for (let i = 32; i <= n - 32; i++) {
        if (scores[i] >= threshold && scores[i] > scores[i - 1] && scores[i] >= scores[i + 1]) {
            peaks.push({ time: i / 4, reason: 'spectrum', score: scores[i] });
        }
    }
    /** @type {typeof peaks} */
    const chosen = [];
    for (const p of peaks.sort((a, b) => b.score - a.score)) {
        if (chosen.every(other => Math.abs(other.time - p.time) >= 12)) chosen.push(p);
        if (chosen.length >= 999) break;
    }
    return chosen.sort((a, b) => a.time - b.time).map(p => ({ time: Math.round(p.time), reason: p.reason }));
}

/**
 * Keep audio-only cuts visible and align titles to nearby cuts only.
 * @param {{time:number, reason:string}[]} cuts
 * @param {{time:number, title:string}[]} titles
 */
export function mergeCandidates(cuts, titles) {
    if (!cuts.length && !titles.length) return [];
    const rows = [{time: 0, reason: 'start'}, ...cuts].map(c => ({...c, title: ''}));
    for (const {time, title} of titles) {
        const match = rows.find(c => !c.title && c.reason !== 'screen' && Math.abs(c.time - time) <= 5);
        if (match) match.title = title;
        else if (!rows.some(c => c.time === time)) rows.push({time, title, reason: 'screen'});
    }
    return rows.sort((a,b) => a.time - b.time);
}
