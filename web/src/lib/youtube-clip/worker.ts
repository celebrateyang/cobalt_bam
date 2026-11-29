import LibAV from '@imput/libav.js-encode-cli';
import { createRangeReader } from './range-reader.js';

type ClipTask = { urls: string[]; start: number; end: number; filename: string };

self.onmessage = async (event: MessageEvent<ClipTask>) => {
    const { urls, start, end, filename } = event.data;
    let av: Awaited<ReturnType<typeof LibAV.LibAV>> | undefined;
    let access: FileSystemSyncAccessHandle | undefined;
    let dir: FileSystemDirectoryHandle | undefined;
    let storageName: string | undefined;
    let success = false;
    try {
        if (urls.length !== 2 || !urls.every(url => typeof url === 'string' && url.length > 0)
            || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start) {
            throw new Error('invalid_clip');
        }
        const sizes: number[] = [];
        for (const url of urls) {
            const res = await fetch(url, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(30000) })
                .catch(() => { throw new Error('direct_unavailable'); });
            const range = /^bytes 0-0\/(\d+)$/.exec(res.headers.get('Content-Range') || '');
            if (res.status !== 206 || !range) throw new Error('direct_unavailable');
            const size = Number(range[1]);
            if (!Number.isSafeInteger(size) || size <= 0 || (await res.arrayBuffer()).byteLength !== 1) throw new Error('range_unavailable:invalid_size');
            sizes.push(size);
        }
        const root = await navigator.storage.getDirectory();
        dir = await root.getDirectoryHandle('fsv-youtube-clips', { create: true });
        // Clean up only stale files made by this feature, never active tasks.
        for await (const name of (dir as any).keys() as AsyncIterable<string>) {
            const created = Number(/^clip-(\d+)-[0-9a-f-]+\.webm$/i.exec(name)?.[1]);
            if (created && Date.now() - created > 24 * 60 * 60 * 1000) {
                await dir.removeEntry(name).catch(() => undefined);
            }
        }
        storageName = `clip-${Date.now()}-${crypto.randomUUID()}.webm`;
        const fileHandle = await dir.getFileHandle(storageName, { create: true });
        access = await fileHandle.createSyncAccessHandle();
        av = await LibAV.LibAV({ base: '/_libav', nothreads: true, noworker: true });
        const engine = av;
        const reader = createRangeReader(urls, sizes);
        let outputSize = 0;
        let writeError: unknown;
        let sourceReadFailed = false;
        engine.onblockread = (name, pos, length) => {
            const index = name.endsWith('input0') ? 0 : 1;
            void (async () => {
                const chunk = await reader.read(index, pos, length);
                self.postMessage({ stage: 'processing', sourceBytes: reader.transferred });
                await engine.ff_block_reader_dev_send(name, pos, chunk);
            })().catch(async (error) => {
                sourceReadFailed = true;
                console.warn('[youtube-clip] source read failed:', error instanceof Error ? error.message : 'unknown');
                await engine.ff_block_reader_dev_send(name, pos, null, { errorCode: -5 });
            });
        };
        await engine.mkblockreaderdev('input0', sizes[0]);
        await engine.mkblockreaderdev('input1', sizes[1]);
        await engine.mkwriterdev('progress.txt');
        const progressDecoder = new TextDecoder();
        let progressBuffer = '';
        engine.onwrite = (name, pos, data) => {
            if (name === 'progress.txt') {
                progressBuffer += progressDecoder.decode(data, { stream: true });
                const lines = progressBuffer.split('\n');
                progressBuffer = lines.pop() || '';
                for (const line of lines) {
                    const match = /^out_time_us=(\d+)\r?$/.exec(line);
                    if (match) self.postMessage({ stage: 'progress', seconds: Number(match[1]) / 1_000_000 });
                }
                return;
            }
            if (name !== 'clip.webm' || writeError || !access) return;
            try {
                if (access.write(data, { at: pos }) !== data.length) throw new Error('short_write');
                outputSize = Math.max(outputSize, pos + data.length);
            } catch (error) { writeError = error; }
        };
        await engine.mkwriterdev('clip.webm');
        const code = await engine.ffmpeg(['-nostdin', '-y', '-loglevel', 'error', '-xerror', '-progress', 'progress.txt',
            '-ss', String(start), '-i', 'input0', '-ss', String(start), '-i', 'input1',
            '-t', String(end - start), '-map', '0:v:0', '-map', '1:a:0',
            '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8',
            '-c:a', 'libopus', '-f', 'webm', 'clip.webm']);
        if (writeError) throw writeError;
        if (sourceReadFailed) throw new Error('direct_unavailable');
        if (code !== 0 || outputSize === 0) throw new Error('processing_failed');
        access.flush(); access.close(); access = undefined;
        const result = await fileHandle.getFile();
        if (result.size !== outputSize) throw new Error('short_write');
        // A truncated media source can otherwise end successfully with an
        // incomplete clip. Verify the produced file before reporting success.
        await engine.mkreadaheadfile('verify.webm', result);
        try {
            const probeCode = await engine.ffprobe(['-v', 'quiet', '-show_entries',
                'format=duration:stream=codec_type', '-of', 'json', 'verify.webm', '-o', 'clip-probe.json']);
            if (probeCode !== 0) throw new Error('invalid_output');
            const probe = JSON.parse(new TextDecoder().decode(await engine.readFile('clip-probe.json')));
            const duration = Number(probe?.format?.duration);
            const types = Array.isArray(probe?.streams) ? probe.streams.map((stream: {codec_type?: string}) => stream.codec_type) : [];
            if (!Number.isFinite(duration) || Math.abs(duration - (end - start)) > 0.15
                || !types.includes('video') || !types.includes('audio')) throw new Error('invalid_output');
        } finally {
            await engine.unlinkreadaheadfile('verify.webm').catch(() => undefined);
            await engine.unlink('clip-probe.json').catch(() => undefined);
        }
        success = true;
        self.postMessage({ stage: 'done', file: new File([result], filename, { type: 'video/webm' }), storageName, sourceBytes: reader.transferred });
    } catch (error) {
        self.postMessage({ stage: 'error', error: error instanceof Error ? error.message : 'processing_failed' });
    } finally {
        access?.close();
        av?.terminate();
        if (!success && dir && storageName) await dir.removeEntry(storageName).catch(() => undefined);
    }
};
