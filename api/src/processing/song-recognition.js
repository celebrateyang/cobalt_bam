// Names the songs in a compilation or DJ mix: short samples are transcribed,
// the words are looked up in a lyrics search, and every candidate is verified
// against its full lyrics before its title is accepted.

export const sampleRate = 16000;
export const clipSeconds = 20;
export const stepSeconds = 45;

const minCoverage = 0.3;
// Traditional transcripts share few characters with Simplified lyrics. A search
// which keeps answering with one title makes up for the lower overlap.
const agreedCoverage = 0.12;
const agreement = 5;
const frame = sampleRate / 4;

export const clipTimes = (duration) => {
    const times = [];
    for (let t = Math.min(12, Math.max(0, duration - clipSeconds)); t + clipSeconds <= duration || !times.length; t += stepSeconds) {
        times.push(Math.floor(t));
    }
    return times;
};

// CJK and Thai have no word spaces, so compare characters there and words elsewhere.
const tokens = (text) => text.normalize("NFKC").toLowerCase()
    .match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]|[\p{L}\p{N}']+/gu) ?? [];

export const wordPairs = (text) => {
    const list = tokens(text);
    return new Set(list.slice(1).map((token, i) => `${list[i]} ${token}`));
};

/** Share of the heard word pairs which also occur in the lyrics. */
export const coverage = (heard, lyrics) => {
    if (heard.size < 5) return 0;
    let found = 0;
    for (const pair of heard) if (lyrics.has(pair)) found++;
    return found / heard.size;
};

/** The most distinctive lines to search for, longest first. */
export const searchPhrases = (text) => {
    const lines = text.split(/[\n,.?!;:\u2026\uff0c\u3002\uff1f\uff01\u3001\uff1b\uff1a]+|(?<=\p{Script=Han})\s+/u)
        .map(line => ({ line: line.trim(), size: tokens(line).length }))
        .filter(({ size }) => size >= 5);
    return [...new Map(lines.map(item => [item.line, item])).values()]
        .sort((a, b) => Math.min(b.size, 14) - Math.min(a.size, 14))
        .slice(0, 3)
        .map(({ line, size }) => size > 18 ? line.slice(0, 40) : line);
};

export const cleanTitle = (name) => {
    const title = String(name ?? "").replace(/\s*[([\uff08\u3010\u3014].*$/u, "").replace(/\s+/g, " ").trim();
    // Medleys contain the lyrics of several songs and would match all of them.
    return /[+\uff0b]|\u4e32\u70e7|medley/i.test(String(name)) ? "" : title.slice(0, 100);
};

/**
 * @param {{time:number,text:string}[]} clips
 * @param {(phrase:string)=>Promise<{title:string,lyrics:string}[]>} search
 */
export async function nameClips(clips, search, onProgress = () => {}) {
    const library = new Map();
    const agreed = new Map();
    const heard = clips.map(clip => wordPairs(clip.text));
    const best = (pairs, index) => {
        const { title: usual, score: overlap } = agreed.get(index) ?? {};
        let result = usual ? { title: usual, score: overlap } : { title: "", score: 0 };
        for (const [title, versions] of library) {
            const score = Math.max(...versions.map(lyrics => coverage(pairs, lyrics)));
            // Covers and remixes share lyrics. Prefer the title that more versions carry.
            const ranked = score + Math.min(versions.length, 4) * 0.02;
            if (score >= minCoverage && ranked > result.score) result = { title, score: ranked };
        }
        return result;
    };
    for (const [i, clip] of clips.entries()) {
        if (heard[i].size >= 5 && best(heard[i], i).score < 0.5) {
            for (const phrase of searchPhrases(clip.text)) {
                const votes = new Map();
                for (const song of await search(phrase)) {
                    const title = cleanTitle(song.title);
                    const lyrics = wordPairs(song.lyrics ?? "");
                    const score = coverage(heard[i], lyrics);
                    if (!title || score < agreedCoverage) continue;
                    const vote = votes.get(title) ?? { count: 0, score: 0 };
                    votes.set(title, { count: vote.count + 1, score: Math.max(vote.score, score) });
                    if (score >= minCoverage) library.set(title, [...library.get(title) ?? [], lyrics]);
                }
                for (const [title, { count, score }] of votes) if (count >= agreement) agreed.set(i, { title, score });
                if (best(heard[i], i).title) break;
            }
        }
        onProgress(i + 1, clips.length);
    }
    const named = clips.map((clip, i) => ({ time: clip.time, ...best(heard[i], i), sung: heard[i].size >= 5 }));
    // A title heard only once needs stronger evidence than a repeated one, and a
    // few stray words which match nothing else are not worth a song of their own.
    const counts = new Map();
    for (const { title } of named) counts.set(title, (counts.get(title) ?? 0) + 1);
    return named.map(({ time, title, score, sung }, i) => {
        const long = heard[i].size >= 12;
        const accepted = title && (counts.get(title) > 1 || (long && score >= 0.55 && library.get(title)?.length > 1)
            || agreed.get(i)?.title === title);
        return { time, title: accepted ? title : "", sung: sung && (accepted || long) };
    });
}

/** Merge neighbouring samples of one song. Untitled groups need two sung samples. */
export function groupClips(named) {
    const groups = [];
    let unknown = [];
    const flush = () => {
        if (unknown.length >= 2) groups.push({ title: "", first: unknown[0], last: unknown.at(-1) });
        unknown = [];
    };
    for (const { time, title, sung } of named) {
        if (!sung) continue;
        if (!title) { unknown.push(time); continue; }
        const last = groups.at(-1);
        if (last?.title === title) {
            // A misheard sample between two samples of the same song belongs to it.
            unknown = [];
            last.last = time;
            continue;
        }
        flush();
        groups.push({ title, first: time, last: time });
    }
    flush();
    return groups;
}

const size = 512;
const cosine = Float64Array.from({ length: size }, (_, i) => Math.cos(2 * Math.PI * i / size));
const edges = [2, 4, 6, 9, 13, 18, 25, 35, 48, 66, 90, 128];

// A few Goertzel-style bins per band are enough to tell two arrangements apart.
function describe(samples, start) {
    let energy = 0;
    for (let i = start; i < start + frame; i++) energy += samples[i] ** 2;
    const db = 10 * Math.log10(1e-10 + energy / frame / 32768 ** 2);
    const bands = new Float64Array(edges.length - 1);
    for (const offset of [start + 700, start + 2600]) {
        for (let b = 0; b < bands.length; b++) {
            const step = Math.max(1, Math.floor((edges[b + 1] - edges[b]) / 4));
            for (let k = edges[b]; k < edges[b + 1]; k += step) {
                let re = 0, im = 0;
                for (let i = 0; i < size; i++) {
                    const value = samples[offset + i] * (0.5 - 0.5 * cosine[i]);
                    re += value * cosine[k * i % size];
                    im -= value * cosine[(k * i + size * 3 / 4) % size];
                }
                bands[b] += re * re + im * im;
            }
        }
    }
    const total = bands.reduce((a, b) => a + b, 0);
    if (total) for (let b = 0; b < bands.length; b++) bands[b] = Math.sqrt(bands[b] / total);
    return { db, bands };
}

/**
 * Find where one song hands over to the next inside a short stretch of audio.
 * @param {Int16Array} samples @returns {number} seconds from the start
 */
export function findBoundary(samples) {
    const frames = [];
    for (let i = 0; i + frame <= samples.length; i += frame) frames.push(describe(samples, i));
    const n = frames.length;
    if (n < 24) return n / 8;
    const loud = frames.map(f => f.db).sort((a, b) => a - b)[Math.floor(n * 0.7)];
    const quiet = Math.min(-36, loud - 22);
    let gap = { length: 0, end: 0 };
    for (let i = 0, run = 0; i < n; i++) {
        if (frames[i].db < quiet) { run++; continue; }
        if (run > gap.length && i > run) gap = { length: run, end: i };
        run = 0;
    }
    if (gap.length >= 2) return gap.end / 4;
    const mean = (from, to) => {
        const sum = new Float64Array(edges.length - 1);
        for (let i = from; i < to; i++) for (let b = 0; b < sum.length; b++) sum[b] += frames[i].bands[b] / (to - from);
        return sum;
    };
    const side = Math.min(24, Math.floor(n / 3));
    let best = { score: -1, at: n / 2 };
    for (let i = side; i <= n - side; i++) {
        const a = mean(i - side, i), b = mean(i, i + side);
        const score = Math.sqrt(a.reduce((sum, value, k) => sum + (value - b[k]) ** 2, 0));
        if (score > best.score) best = { score, at: i };
    }
    return best.at / 4;
}

/**
 * @param {{title:string,first:number,last:number}[]} groups
 * @param {(from:number,to:number)=>Promise<Int16Array>|Int16Array} read
 */
export async function locateSongs(groups, read) {
    const songs = [];
    for (const [i, group] of groups.entries()) {
        let time = 0;
        if (i) {
            const from = groups[i - 1].last + clipSeconds / 2;
            const to = Math.max(from + 8, group.first + 6);
            time = Math.round(from + findBoundary(await read(from, to)));
        }
        songs.push({ time: Math.max(time, songs.length ? songs.at(-1).time + 1 : 0), title: group.title });
    }
    return songs;
}
