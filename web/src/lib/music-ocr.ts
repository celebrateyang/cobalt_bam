export const models: Record<string,string> = {
    en: 'eng', zh: 'chi_sim', ja: 'jpn', ko: 'kor', th: 'tha', ru: 'rus',
    fr: 'fra', de: 'deu', es: 'spa', vi: 'vie', id: 'ind'
};
export type Rect = {x:number, y:number, w:number, h:number};

function waitFor<T>(job: Promise<T>, signal: AbortSignal, timeout = 30000) {
    return new Promise<T>((resolve, reject) => {
        const stop = () => reject(new Error('Stopped'));
        const timer = setTimeout(stop, timeout);
        signal.addEventListener('abort', stop, {once:true});
        if (signal.aborted) stop();
        job.then(resolve, reject).finally(() => {
            clearTimeout(timer);
            signal.removeEventListener('abort', stop);
        });
    });
}

export async function scanTitles(src:string, rect:Rect, lang:string, signal:AbortSignal, report:(seconds:number)=>void) {
    const video = document.createElement('video');
    video.muted = video.playsInline = true;
    video.preload = 'auto';
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {willReadFrequently:true})!;
    const titles: {time:number,title:string}[] = [];
    let worker: import('tesseract.js').Worker | undefined;
    let closed = false;
    try {
        const ready = new Promise<void>((resolve,reject) => {
            video.onloadeddata = () => resolve();
            video.onerror = reject;
            video.src = src;
        });
        await waitFor(ready, signal);
        const width = video.videoWidth * rect.w, height = video.videoHeight * rect.h;
        const scale = Math.min(1100/width, 100/height);
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const {createWorker, OEM, PSM} = await import('tesseract.js');
        signal.throwIfAborted();
        const base = location.origin + '/_music-ocr';
        const model = models[lang] || 'eng';
        const loading = createWorker(model === 'eng' ? model : model + '+eng', OEM.LSTM_ONLY, {
            langPath:base, corePath:base, workerPath:base+'/worker.min.js',
            workerBlobURL:false, cacheMethod:'none', errorHandler: () => {}
        });
        loading.then(w => { if (closed) void w.terminate(); }, () => {});
        worker = await waitFor(loading, signal, 90000);
        await waitFor(worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_LINE}), signal);
        let last = '';
        const step = Math.max(5, Math.ceil(video.duration / 1200));
        for (let time = 0; time < video.duration; time += step) {
            signal.throwIfAborted();
            if (time) await waitFor(new Promise<void>((resolve,reject) => {
                video.onseeked = () => resolve();
                video.onerror = reject;
                video.currentTime = time;
            }), signal);
            ctx.drawImage(video, video.videoWidth*rect.x, video.videoHeight*rect.y, width, height,
                0,0,canvas.width,canvas.height);
            const {data} = await waitFor(worker.recognize(canvas), signal);
            const title = data.text.replace(/\s+/g,' ').trim()
                .replace(/(\p{Script=Han}) (?=\p{Script=Han})/gu, '$1');
            const key = title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
            if (data.confidence >= 50 && key && /\p{L}/u.test(title) && title.length <= 160 && key !== last) {
                titles.push({time,title});
                last = key;
            }
            report(time);
        }
        return titles;
    } finally {
        closed = true;
        video.removeAttribute('src');
        video.load();
        await worker?.terminate();
    }
}
