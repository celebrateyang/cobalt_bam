import ffmpeg from "ffmpeg-static";
import { spawn } from "child_process";
import { Readable } from "node:stream";
import { create as contentDisposition } from "content-disposition-header";

import { env } from "../config.js";
import { destroyInternalStream } from "./manage.js";
import { hlsExceptions } from "../processing/service-config.js";
import { closeResponse, pipe, estimateTunnelLength, estimateAudioMultiplier } from "./shared.js";
import { renderGenericDownload } from "./generic-render.js";

const metadataTags = new Set([
    "album",
    "composer",
    "genre",
    "copyright",
    "title",
    "artist",
    "album_artist",
    "track",
    "date",
    "sublanguage"
]);

const convertMetadataToFFmpeg = (metadata) => {
    const args = [];

    for (const [name, value] of Object.entries(metadata)) {
        if (metadataTags.has(name)) {
            if (name === "sublanguage") {
                args.push('-metadata:s:s:0', `language=${value}`);
                continue;
            }
            args.push('-metadata', `${name}=${value.replace(/[\u0000-\u0009]/g, '')}`); // skipcq: JS-0004
        } else {
            throw `${name} metadata tag is not supported.`;
        }
    }

    return args;
}

const killProcess = (p) => {
    p?.kill('SIGTERM'); // ask the process to terminate itself gracefully

    setTimeout(() => {
        if (p?.exitCode === null)
            p?.kill('SIGKILL'); // brutally murder the process if it didn't quit
    }, 5000);
}

export const selectFfmpegExecutable = (
    streamInfo,
    platform = process.platform,
) =>
    (['amazon', 'bilibili', 'cctv', 'dailymotion', 'iqiyi', 'sooplive'].includes(streamInfo?.service)
        || streamInfo?.isHLS === true) && platform !== 'win32'
        ? '/usr/bin/ffmpeg'
        : ffmpeg;

const getCommand = (args, streamInfo) => {
    const executable = selectFfmpegExecutable(streamInfo);

    if (typeof env.processingPriority === 'number' && !isNaN(env.processingPriority)) {
        return ['nice', ['-n', env.processingPriority.toString(), executable, ...args]]
    }
    return [executable, args]
}

const toRawHeaders = (headers) =>
    Object.entries(headers || {})
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([key, value]) => `${key}: ${value}\r\n`)
        .join('');

const isDiagnosticService = (streamInfo) =>
    streamInfo?.service === 'niconico';

const isGenericHostService = (service) => {
    const value = String(service || "");
    return value.includes(".") && !hlsExceptions.has(value);
};

export const selectMp4MovFlags = (streamInfo) => {
    // ADTS-to-ASC produces AAC extradata only after the first audio packet.
    // Delay iQIYI and NAVER HLS MP4 headers until that configuration is available.
    const delayHeader = (streamInfo.service === 'iqiyi'
        || (streamInfo.service === 'naver' && streamInfo.isHLS === true))
        && streamInfo.type !== 'mute';
    return 'faststart+frag_keyframe+empty_moov' + (delayHeader ? '+delay_moov' : '');
};

export const selectHlsAudioArgs = (streamInfo, format) => {
    if (streamInfo.type === 'mute' || !streamInfo.isHLS || !hlsExceptions.has(streamInfo.service)) {
        return [];
    }

    // Dailymotion and NAVER manifests can advertise AAC-LC. Preserve it instead of
    // spending CPU re-encoding AAC to AAC; keep the legacy policy for unknown
    // codecs, other containers, and other services with HLS workarounds.
    if (['dailymotion', 'naver'].includes(streamInfo.service) && format === 'mp4'
        && streamInfo.hlsAudioCodec === 'mp4a.40.2') {
        return ['-c:a', 'copy', '-bsf:a', 'aac_adtstoasc'];
    }

    return streamInfo.service === 'youtube' && format === 'webm'
        ? ['-c:a', 'libopus']
        : ['-c:a', 'aac', '-bsf:a', 'aac_adtstoasc'];
};

const redactUrl = (value) => {
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) {
        return value;
    }

    try {
        const url = new URL(value);
        return `${url.origin}${url.pathname}${url.search ? '?<redacted>' : ''}`;
    } catch {
        return '<invalid-url>';
    }
};

const sanitizeRawHeaders = (headers) =>
    String(headers || '')
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
            const [name] = line.split(':', 1);
            if (!name) return '<invalid-header>';

            if (/^(cookie|authorization|proxy-authorization)$/i.test(name)) {
                return `${name}: <redacted>`;
            }

            return `${name}: <present>`;
        })
        .join('\\r\\n');

const redactFfmpegArgs = (args) =>
    args.map((arg, index) => {
        if (args[index - 1] === '-headers') {
            return sanitizeRawHeaders(arg);
        }

        return redactUrl(arg);
    });

const summarizeHeaders = (headers) => {
    const keys = Object.keys(headers || {});
    return {
        keys,
        hasCookie: keys.some(key => key.toLowerCase() === 'cookie'),
        hasUserAgent: keys.some(key => key.toLowerCase() === 'user-agent'),
    };
};

const buildInputArgs = (url, streamInfo) => {
    if (streamInfo?.isHLS) {
        const args = [
            '-protocol_whitelist', 'file,http,https,tcp,tls,crypto',
            '-allowed_extensions', 'ALL',
        ];

        if (streamInfo?.service === 'cctv') {
            args.push(
                '-fflags', '+discardcorrupt',
                '-err_detect', 'ignore_err',
            );
        }

        const rawHeaders = toRawHeaders(streamInfo?.headers);
        if (rawHeaders) {
            args.push('-headers', rawHeaders);
        }

        args.push(
            '-f', 'hls',
            '-i', url,
        );

        return args;
    }

    return ['-i', url];
}

export const render = async (res, streamInfo, ffargs, estimateMultiplier, inputStream, spawnProcess = spawn) => {
    if (streamInfo.genericDownload) {
        return renderGenericDownload(res, streamInfo, getCommand(['-loglevel', 'warning', '-xerror', ...ffargs], streamInfo));
    }
    let process;
    let finalized = false;
    let muxBytes = 0;
    let stderrBuffer = '';
    const urls = Array.isArray(streamInfo.urls) ? streamInfo.urls : [streamInfo.urls];
    const diagnostics = isDiagnosticService(streamInfo);
    const executable = selectFfmpegExecutable(streamInfo);
    const shutdown = (reason = 'unknown', error) => {
        if (finalized) return;
        finalized = true;

        if (diagnostics) {
            console.log('[ffmpeg.render][niconico] shutdown:', {
                reason,
                error: error?.message || error?.toString?.(),
                exitCode: process?.exitCode,
                signalCode: process?.signalCode,
                muxBytes,
                headersSent: res.headersSent,
                writableEnded: res.writableEnded,
                stderr: stderrBuffer.slice(-2000),
            });
        }

        killProcess(process);
        if (streamInfo.service === 'youtube' && error) {
            // Once headers have been sent, terminating the connection is the
            // only way to prevent a partial stream looking like a clean EOF.
            if (res.headersSent) res.destroy();
            else { res.statusCode = 502; res.end(); }
        } else {
            closeResponse(res);
        }
        urls.map(destroyInternalStream);
    };

    try {
        const args = [
            '-loglevel', 'warning',
            ...ffargs,
        ];

        if (diagnostics) {
            console.log('[ffmpeg.render][niconico] spawn:', {
                executable,
                type: streamInfo.type,
                filename: streamInfo.filename,
                urlCount: urls.length,
                urls: urls.map(redactUrl),
                headers: summarizeHeaders(streamInfo.headers),
                args: redactFfmpegArgs(args),
            });
        }

        // Probe before starting FFmpeg: the output data listener below starts
        // draining the pipe, so awaiting a CDN probe afterwards loses headers.
        const estimatedLength = Number.isSafeInteger(streamInfo.estimatedLength) && streamInfo.estimatedLength > 0
            ? streamInfo.estimatedLength
            : await estimateTunnelLength(streamInfo, estimateMultiplier);

        process = spawnProcess(...getCommand(args, streamInfo), {
            windowsHide: true,
            stdio: [
                inputStream ? 'pipe' : 'inherit', 'inherit', 'pipe',
                'pipe'
            ],
        });

        const [, , ffmpegError, muxOutput] = process.stdio;

        if (inputStream && process.stdin) {
            inputStream.on('error', error => shutdown('input-stream-error', error));
            process.stdin.on('error', error => shutdown('ffmpeg-stdin-error', error));
            inputStream.pipe(process.stdin);
        }

        ffmpegError?.on('data', chunk => {
            stderrBuffer += chunk.toString();
            if (stderrBuffer.length > 8000) {
                stderrBuffer = stderrBuffer.slice(-8000);
            }
        });

        muxOutput?.on('data', chunk => {
            muxBytes += chunk.length;
        });

        res.setHeader('Connection', 'keep-alive');
        res.setHeader('Content-Disposition', contentDisposition(streamInfo.filename));
        // 添加 CORS 相关头以支持跨域请求
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

        res.setHeader('Estimated-Content-Length', estimatedLength);

        if (streamInfo.service === 'youtube') {
            // Do not end the response on stdout EOF: FFmpeg's exit status is
            // known only after the output pipe has closed.
            muxOutput.on('error', error => shutdown('pipe', error));
            res.on('error', error => shutdown('response-error', error));
            res.on('close', () => { if (!res.writableFinished) shutdown('response-close'); });
            muxOutput.pipe(res, { end: false });
        } else {
            pipe(muxOutput, res, error => shutdown('pipe', error));
        }

        process.on('close', (code, signal) => {
            const inputFailed = streamInfo.inputFailed?.() === true;
            if (code !== 0 || muxBytes === 0 || inputFailed) {
                console.warn('[ffmpeg.render] process failed:', {
                    inputFailed,
                    executable,
                    service: streamInfo.service,
                    type: streamInfo.type,
                    code,
                    signal,
                    muxBytes,
                    stderr: stderrBuffer.slice(-2000),
                });
            }
            shutdown('process-close', streamInfo.service === 'youtube' && (code !== 0 || muxBytes === 0 || inputFailed)
                ? new Error('ffmpeg_failed') : undefined);
        });
        process.on('error', error => shutdown('process-error', error));
        res.on('finish', () => shutdown('response-finish'));
    } catch (e) {
        shutdown('exception', e);
    }
}

const remux = async (streamInfo, res) => {
    const format = streamInfo.filename.split('.').pop();
    const urls = Array.isArray(streamInfo.urls) ? streamInfo.urls : [streamInfo.urls];

    console.log('[ffmpeg.remux] Type:', streamInfo.type);
    console.log('[ffmpeg.remux] Format:', format);
    console.log('[ffmpeg.remux] URLs:', urls.map(redactUrl));
    console.log('[ffmpeg.remux] URLs length:', urls.length);

    let inputStream;
    let args;
    let inputCount = urls.length;

    if (
        streamInfo.service === 'iqiyi' &&
        streamInfo.iqiyiTsConcat === true &&
        urls.length > 1
    ) {
        // iq.com exposes the complete program as several progressive TS objects.
        // Fetch them serially with Node and present one continuous MPEG-TS input
        // to ffmpeg. This avoids hundreds of byte-range requests and the TLS
        // instability seen when the Linux static ffmpeg reads this CDN itself.
        inputStream = Readable.from((async function* () {
            for (const url of urls) {
                const sourceResponse = await fetch(url, {
                    headers: streamInfo.headers,
                    redirect: 'follow',
                    signal: AbortSignal.timeout(120_000),
                });
                if (!sourceResponse.ok || !sourceResponse.body) {
                    throw new Error(`iQIYI TS source fetch failed (${sourceResponse.status})`);
                }
                yield* Readable.fromWeb(sourceResponse.body);
            }
        })());
        args = ['-f', 'mpegts', '-i', 'pipe:0'];
        inputCount = 1;
    } else if (streamInfo.service === 'iqiyi' && urls.length === 1) {
        // The Linux ffmpeg-static build can segfault while reading this CDN over
        // HTTPS. Let Node handle HTTP/TLS and stream the bytes to stdin.
        // Single objects can be MPEG-TS or legacy FLV/F4V. Auto-detect the
        // demuxer rather than forcing FLV bytes through the MPEG-TS reader.
        let sourceResponse;
        try {
            sourceResponse = await fetch(urls[0], {
                headers: streamInfo.headers,
                redirect: 'follow',
                signal: AbortSignal.timeout(120_000),
            });
        } catch (error) {
            console.warn('[ffmpeg.remux][iqiyi] source fetch error:', {
                error: error?.message || String(error),
            });
            return closeResponse(res);
        }

        if (!sourceResponse.ok || !sourceResponse.body) {
            console.warn('[ffmpeg.remux][iqiyi] source fetch failed:', {
                status: sourceResponse.status,
                hasBody: Boolean(sourceResponse.body),
            });
            return closeResponse(res);
        }

        inputStream = Readable.fromWeb(sourceResponse.body);
        args = ['-i', 'pipe:0'];
    } else if (streamInfo.service === 'iqiyi' && urls.length > 1) {
        // Older UGC entries expose multiple standalone F4V fragments instead
        // of the progressive MPEG-TS object used by current videos.
        inputStream = Readable.from([
            urls.map(url => `file '${url}'`).join('\n'),
        ]);
        args = [
            '-protocol_whitelist', 'file,http,https,tcp,tls,crypto,pipe',
            '-f', 'concat',
            '-safe', '0',
            '-i', 'pipe:0',
        ];
        inputCount = 1;
    } else {
        args = urls.flatMap(url => buildInputArgs(url, streamInfo));
    }

    // if the stream type is merge, we expect two URLs
    if (streamInfo.type === 'merge' && inputCount !== 2) {
        console.log('[ffmpeg.remux] ERROR: merge type requires exactly 2 URLs');
        return closeResponse(res);
    }

    if (streamInfo.subtitles) {
        args.push(
            '-i', streamInfo.subtitles,
            '-map', `${inputCount}:s`,
            '-c:s', format === 'mp4' ? 'mov_text' : 'webvtt',
        );
    }

    if (inputCount === 2) {
        args.push(
            '-map', '0:v',
            '-map', '1:a',
        );
    } else {
        args.push(
            '-map', '0:v:0',
            '-map', '0:a:0?'
        );
    }

    const shouldTranscodeCorruptCctv =
        streamInfo.service === 'cctv' &&
        streamInfo.isHLS === true &&
        urls.length === 1;
    const shouldTranscodeUnknownHlsAudio =
        !shouldTranscodeCorruptCctv &&
        streamInfo.type !== 'mute' &&
        streamInfo.isHLS === true &&
        format === 'mp4' &&
        isGenericHostService(streamInfo.service);

    if (shouldTranscodeCorruptCctv) {
        args.push(
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '21',
            ...(streamInfo.type === 'mute' ? ['-an'] : ['-c:a', 'aac', '-b:a', '192k'])
        );
    } else if (shouldTranscodeUnknownHlsAudio) {
        args.push(
            '-c:v', 'copy',
            '-c:a', 'aac',
            '-b:a', '192k',
        );
    } else {
        args.push(
            '-c:v', 'copy',
            ...(streamInfo.type === 'mute' ? ['-an'] : ['-c:a', 'copy'])
        );
    }

    if (format === 'mp4') {
        args.push('-movflags', selectMp4MovFlags(streamInfo));
        if (streamInfo.service === 'iqiyi' && streamInfo.type !== 'mute') {
            // iQIYI's progressive MPEG-TS object carries AAC in ADTS framing.
            // MP4 requires AudioSpecificConfig instead.
            args.push('-bsf:a', 'aac_adtstoasc');
        }
    }

    if (!shouldTranscodeCorruptCctv) {
        args.push(...selectHlsAudioArgs(streamInfo, format));
    }

    if (streamInfo.metadata) {
        args.push(...convertMetadataToFFmpeg(streamInfo.metadata));
    }

    args.push('-f', format === 'mkv' ? 'matroska' : format, 'pipe:3');

    console.log('[ffmpeg.remux] Final FFmpeg args:', redactFfmpegArgs(args));
    console.log('[ffmpeg.remux] About to call render...');

    await render(res, streamInfo, args, undefined, inputStream);
}

const convertAudio = async (streamInfo, res) => {
    const args = [
        ...buildInputArgs(streamInfo.urls, streamInfo),
        '-vn',
        ...(streamInfo.audioCopy ? ['-c:a', 'copy'] : ['-b:a', `${streamInfo.audioBitrate}k`]),
    ];

    if (streamInfo.audioFormat === 'mp3' && streamInfo.audioBitrate === '8') {
        args.push('-ar', '12000');
    }

    if (streamInfo.audioFormat === 'opus') {
        args.push('-vbr', 'off');
    }

    if (streamInfo.audioFormat === 'mp4a' || streamInfo.audioFormat === 'm4a') {
        // AAC encoder configuration is available after the first packet.
        // Delay the streaming header so M4A includes AudioSpecificConfig.
        args.push(
            '-movflags', 'frag_keyframe+empty_moov+delay_moov',
            // Audio has no video keyframe interval to bound fragment size.
            '-frag_duration', '1000000',
        );
    }

    if (streamInfo.metadata) {
        args.push(...convertMetadataToFFmpeg(streamInfo.metadata));
    }

    args.push(
        '-f',
        streamInfo.audioFormat === 'm4a' ? 'ipod' : streamInfo.audioFormat,
        'pipe:3',
    );

    await render(
        res,
        streamInfo,
        args,
        estimateAudioMultiplier(streamInfo) * 1.1,
    );
}

const convertGif = async (streamInfo, res) => {
    const args = [
        '-i', streamInfo.urls,

        '-vf',
        'scale=-1:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse',
        '-loop', '0',

        '-f', 'gif', 'pipe:3',
    ];

    await render(
        res,
        streamInfo,
        args,
        60,
    );
}

export default {
    remux,
    convertAudio,
    convertGif,
}
