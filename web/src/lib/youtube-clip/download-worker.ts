import * as Storage from "$lib/storage";

// Downloads one server-cut YouTube clip into private storage. The server ends
// the response cleanly only after FFmpeg succeeded; any failure arrives as a
// network error, so a clean end with data is the success signal.
type ClipDownloadTask = { url: string; filename: string };

const STALL_TIMEOUT_MS = 90_000;
const BUSY_RETRY_MS = 5_000;
const BUSY_LIMIT_MS = 10 * 60_000;

const MIME_TYPES: Record<string, string> = {
    webm: "video/webm", mp4: "video/mp4", mp3: "audio/mpeg", m4a: "audio/mp4",
    ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav",
};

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
        const waitUntil = Date.now() + BUSY_LIMIT_MS;
        let res: Response;
        for (;;) {
            armStallTimer();
            res = await fetch(url, { signal: controller.signal });
            // 503 with Retry-After: this server already cuts its maximum number of clips.
            if (res.status !== 503) break;
            await res.body?.cancel();
            clearTimeout(stallTimer);
            if (Date.now() > waitUntil) throw new Error("busy");
            self.postMessage({ stage: "waiting" });
            await new Promise(resolve => setTimeout(resolve, BUSY_RETRY_MS));
        }
        if (!res.ok || !res.body) throw new Error(`http_${res.status}`);
        const estimated = Number(res.headers.get("Estimated-Content-Length"));
        const clipStart = Number(res.headers.get("X-Clip-Start"));
        self.postMessage({ stage: "start", estimated: estimated > 0 ? estimated : undefined,
            clipStart: Number.isFinite(clipStart) && clipStart >= 0 ? clipStart : undefined });

        storage = await Storage.init(estimated > 0 ? estimated : undefined);
        // Lets the page remove the partial file if it terminates this worker.
        self.postMessage({ stage: "storage", storageName: storage.getName() });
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
        self.postMessage({ stage: "done", received, storageName: storage.getName(),
            file: new File([file], filename, { type: MIME_TYPES[filename.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream" }) });
    } catch (error) {
        clearTimeout(stallTimer);
        await storage?.destroy().catch(() => undefined);
        self.postMessage({ stage: "error", error: error instanceof Error ? error.message : "download_failed" });
    }
};
