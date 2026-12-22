import LibAV from '@imput/libav.js-encode-cli';
import { createAnalyzer, sampleRate } from './music-analysis.js';

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
    let engine: Awaited<ReturnType<typeof LibAV.LibAV>> | undefined;
    try {
        engine = await LibAV.LibAV({ base: '/_libav', nothreads: true, noworker: true });
        await engine.mkreadaheadfile('source', file);
        const analyzer = createAnalyzer();
        let processed = 0, last = 0;
        engine.onwrite = (_, position, data) => {
            if (position !== processed || data.byteLength % 2) throw new Error('Unexpected PCM offset');
            const bytes = data.byteOffset % 2 ? data.slice() : data;
            analyzer.push(new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2));
            processed += data.byteLength;
            if (analyzer.seconds - last >= 3) {
                last = analyzer.seconds;
                self.postMessage({ seconds: last });
            }
        };
        await engine.mkwriterdev('mono');
        const code = await engine.ffmpeg(['-nostdin', '-loglevel', 'error', '-y',
            '-i', 'source', '-map', '0:a:0', '-ac', '1', '-ar', String(sampleRate),
            '-c:a', 'pcm_s16le', '-f', 's16le', 'mono']);
        if (code || !processed) throw new Error('Audio unavailable');
        self.postMessage({ changes: analyzer.finish() });
    } catch {
        self.postMessage({ error: true });
    } finally {
        engine?.terminate();
    }
};
