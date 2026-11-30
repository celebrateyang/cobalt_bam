import * as Storage from "$lib/storage";

// Downloads one server-cut YouTube clip into private storage. The server ends
// the response cleanly only after FFmpeg succeeded; any failure arrives as a
// network error, so a clean end with data is the success signal.
type ClipDownloadTask = { url: string; filename: string };

const STALL_TIMEOUT_MS = 90_000;

self.onmessage = async (event: MessageEvent<ClipDownloadTask>) => {
    const { url, filename } = event.data;
    const controller = new AbortController();
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    const armStallTimer = () => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => controller.abort(), STALL_TIMEOUT_MS);
    };
    let storage: Awaited<ReturnType<typeof Storage.init>> | undefined;
    try {
        armStallTimer();
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok || !res.body) throw new Error(`http_${res.status}`);
        const estimated = Number(res.headers.get("Estimated-Content-Length"));
        const clipStart = Number(res.headers.get("X-Clip-Start"));
        self.postMessage({ stage: "start", estimated: estimated > 0 ? estimated : undefined,
            clipStart: Number.isFinite(clipStart) && clipStart >= 0 ? clipStart : undefined });

        storage = await Storage.init(estimated > 0 ? estimated : undefined);
        const reader = res.body.getReader();
        let received = 0;
        let lastReport = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            armStallTimer();
            const written = await storage.write(value, received);
            if (written !== value.length) throw new Error("storage_write");
            received += value.length;
            if (Date.now() - lastReport > 250) {
                lastReport = Date.now();
                self.postMessage({ stage: "progress", received });
            }
        }
        clearTimeout(stallTimer);
        if (received === 0) throw new Error("empty_response");
        const file = await storage.res();
        if (file.size !== received) throw new Error("short_write");
        self.postMessage({ stage: "done", received,
            file: new File([file], filename, { type: /\.mp4$/i.test(filename) ? "video/mp4" : "video/webm" }) });
    } catch (error) {
        clearTimeout(stallTimer);
        await storage?.destroy().catch(() => undefined);
        self.postMessage({ stage: "error", error: error instanceof Error ? error.message : "download_failed" });
    }
};
