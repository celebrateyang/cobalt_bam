import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, open, rm, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import ffmpegStatic from "ffmpeg-static";
import match from "./match.js";
import { extract } from "./url.js";
import { normalizeRequest } from "./request.js";
import { env } from "../config.js";
import { clipSeconds, clipTimes, groupClips, locateSongs, nameClips, sampleRate } from "./song-recognition.js";

const maxDuration = 3 * 60 * 60;
const maxBytes = 600 * 1024 * 1024;
const cacheMs = 24 * 60 * 60 * 1000;
const bytesPerSecond = sampleRate * 2;

const failure = (code) => Object.assign(new Error(code), { code });

/** Resolve a share link to an audio file URL this server can read. */
async function resolveAudio(url) {
    const request = await normalizeRequest({ url, downloadMode: "audio", audioFormat: "best" });
    if (!request.success) throw failure("UNSUPPORTED_SOURCE");
    const parsed = extract(request.data.url);
    if (!parsed?.host || !parsed.patternMatch) throw failure("UNSUPPORTED_SOURCE");
    const { body } = await match({
        host: parsed.host, patternMatch: parsed.patternMatch, params: request.data, authType: "none",
    });
    if (!["tunnel", "redirect"].includes(body?.status) || !body.url) throw failure("AUDIO_UNAVAILABLE");
    if (body.duration > maxDuration) throw failure("TOO_LONG");
    const audio = new URL(body.url);
    const languages = ["douyin", "kuaishou", "bilibili"].includes(parsed.host) ? ["zh"] : [];
    // Our own tunnels are read over loopback instead of through the CDN.
    if (env.apiURL && audio.origin === new URL(env.apiURL).origin) {
        return { languages, href: `http://127.0.0.1:${env.apiPort}${audio.pathname}${audio.search}` };
    }
    return { languages, href: audio.href };
}

async function fetchAudio(url, directory, signal) {
    const { href, languages } = await resolveAudio(url);
    const response = await fetch(href, { signal });
    if (!response.ok || !response.body) throw failure("AUDIO_UNAVAILABLE");
    const source = join(directory, "source");
    let size = 0;
    await pipeline(Readable.fromWeb(response.body), new Transform({
        transform(chunk, _, done) {
            size += chunk.length;
            done(size > maxBytes ? failure("TOO_LONG") : null, chunk);
        },
    }), createWriteStream(source), { signal });
    const pcm = join(directory, "pcm");
    await new Promise((resolve, reject) => {
        const child = spawn(process.platform === "win32" ? ffmpegStatic : "/usr/bin/ffmpeg", [
            "-nostdin", "-v", "error", "-i", source, "-map", "0:a:0", "-t", String(maxDuration),
            "-ac", "1", "-ar", String(sampleRate), "-f", "s16le", pcm,
        ], { signal, stdio: "ignore", windowsHide: true });
        child.on("error", reject);
        child.on("close", code => code ? reject(failure("AUDIO_UNAVAILABLE")) : resolve());
    });
    await rm(source, { force: true });
    return { path: pcm, languages };
}

const wav = (pcm) => {
    const header = Buffer.alloc(44);
    header.write("RIFF", 0); header.writeUInt32LE(36 + pcm.length, 4); header.write("WAVEfmt ", 8);
    header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
    header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(bytesPerSecond, 28);
    header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
    header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([header, pcm]);
};

async function transcribe(pcm, languages, signal) {
    for (let attempt = 0; ; attempt++) {
        const form = new FormData();
        form.append("model", process.env.SONG_RECOGNITION_MODEL || "gpt-transcribe");
        for (const language of languages) form.append("languages[]", language);
        form.append("file", new Blob([wav(pcm)], { type: "audio/wav" }), "sample.wav");
        const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
            method: "POST", body: form,
            headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
            signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
        });
        if (response.ok) return String((await response.json()).text ?? "");
        if (attempt >= 2 || (response.status !== 429 && response.status < 500)) {
            console.warn("[song-recognition] transcription failed", response.status);
            throw failure("TRANSCRIPTION_FAILED");
        }
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
    }
}

// Unofficial endpoint: keep requests sequential and spaced, and treat a failure as "no match".
export const createLyricsSearch = ({ request = fetch, delay = 250 } = {}) => {
    let failures = 0;
    return async (phrase, signal) => {
        if (failures >= 5) throw failure("LYRICS_UNAVAILABLE");
        await new Promise(resolve => setTimeout(resolve, delay));
        try {
            const url = new URL("https://music.163.com/api/search/get?type=1006&limit=10");
            url.searchParams.set("s", phrase);
            const response = await request(url, {
                headers: { Referer: "https://music.163.com/" },
                signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(8000)]),
            });
            const data = await response.json();
            if (data.code !== 200) throw new Error("unexpected answer");
            failures = 0;
            return (data.result?.songs ?? []).map(song => ({ title: song.name, lyrics: song.lyrics?.txt ?? "" }));
        } catch {
            signal?.throwIfAborted();
            failures++;
            return [];
        }
    };
};

/** Default work: link in, songs out. Every step reports through `update`. */
export async function recognizeSongs(url, { signal, update, spend }) {
    const directory = await mkdtemp(join(tmpdir(), "songs-"));
    let file;
    try {
        update({ stage: "audio", progress: 0 });
        const { path, languages } = await fetchAudio(url, directory, signal);
        const duration = Math.floor((await stat(path)).size / bytesPerSecond);
        if (duration < 5) throw failure("AUDIO_UNAVAILABLE");
        file = await open(path);
        const read = async (from, to) => {
            const start = Math.floor(from) * bytesPerSecond;
            const length = Math.max(0, Math.min(Math.ceil(to), duration) * bytesPerSecond - start);
            const buffer = Buffer.alloc(length);
            await file.read(buffer, 0, length, start);
            return buffer;
        };
        const times = clipTimes(duration);
        spend(times.length * clipSeconds);
        const clips = new Array(times.length);
        let next = 0, finished = 0;
        await Promise.all(Array.from({ length: 6 }, async () => {
            while (next < times.length) {
                const index = next++;
                const time = times[index];
                clips[index] = { time, text: await transcribe(await read(time, time + clipSeconds), languages, signal) };
                update({ stage: "listen", progress: ++finished / times.length, duration });
            }
        }));
        const search = createLyricsSearch();
        const named = await nameClips(clips, phrase => search(phrase, signal),
            (done, total) => update({ stage: "names", progress: done / total }));
        const songs = await locateSongs(groupClips(named), async (from, to) => {
            const buffer = await read(from, to);
            return new Int16Array(buffer.buffer, buffer.byteOffset, buffer.length >> 1);
        });
        return { duration, songs };
    } finally {
        await file?.close();
        await rm(directory, { recursive: true, force: true });
    }
}

/** One job runs at a time; finished results are reused so a video is paid for once. */
export function createJobs({
    work = recognizeSongs, now = Date.now,
    dailySeconds = (Number(process.env.SONG_RECOGNITION_DAILY_MINUTES) || 240) * 60,
} = {}) {
    const jobs = new Map();
    let spent = { day: "", seconds: 0 };
    const spend = (seconds) => {
        const day = new Date(now()).toISOString().slice(0, 10);
        if (spent.day !== day) spent = { day, seconds: 0 };
        if (spent.seconds + seconds > dailySeconds) throw failure("DAILY_LIMIT");
        spent.seconds += seconds;
    };
    return {
        start(key, url, owner) {
            for (const [id, job] of jobs) if (job.status !== "running" && now() - job.at > cacheMs) jobs.delete(id);
            const existing = [...jobs.values()].find(job => job.key === key && job.owner === owner && job.status !== "failed");
            if (existing) return existing;
            if ([...jobs.values()].some(job => job.status === "running")) throw failure("BUSY");
            const job = { id: randomUUID(), key, owner, at: now(), status: "running", stage: "audio", progress: 0 };
            jobs.set(job.id, job);
            job.finished = work(url, {
                signal: AbortSignal.timeout(20 * 60 * 1000), spend,
                update: change => Object.assign(job, change),
            }).then(
                result => Object.assign(job, result, { status: "done", at: now() }),
                (error) => {
                    console.warn("[song-recognition] job failed", error?.code || error?.name);
                    Object.assign(job, { status: "failed", at: now(), code: typeof error?.code === "string" ? error.code : "FAILED" });
                },
            );
            return job;
        },
        get: (id, owner) => {
            const job = jobs.get(id);
            return job?.owner === owner ? job : null;
        },
    };
}
