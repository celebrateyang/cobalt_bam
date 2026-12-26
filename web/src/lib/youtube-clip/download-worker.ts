import * as Storage from "$lib/storage";

// Downloads one server-cut YouTube clip into private storage. The server ends
// the response cleanly only after FFmpeg succeeded; any failure arrives as a
// network error, so a clean end with data is the success signal.
// The server keeps an interrupted clip for a while: the transfer then continues
// after the last stored byte instead of starting over.
type ClipDownloadTask = { url: string; filename: string };

const STALL_TIMEOUT_MS = 90_000;
// A dropped mobile connection often stays silent instead of failing.
const TRANSFER_STALL_MS = 45_000;
// How long to keep reconnecting without receiving anything. The server waits
// five minutes for a disconnected browser.
const RESUME_LIMIT_MS = 5 * 60_000;
const RESUME_DELAYS_MS = [1_000, 2_000, 5_000];
const BUSY_RETRY_MS = 5_000;
const BUSY_LIMIT_MS = 10 * 60_000;

const MIME_TYPES: Record<string, string> = {
    webm: "video/webm", mp4: "video/mp4", mp3: "audio/mpeg", m4a: "audio/mp4",
    ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav",
};

// The connection cannot continue; only a new request can help.
class FinalError extends Error {}

// Ends early when the device comes back online.
const pause = (ms: number) => new Promise<void>(resolve => {
    const done = () => { clearTimeout(timer); self.removeEventListener("online", done); resolve(); };
    const timer = setTimeout(done, ms);
    self.addEventListener("online", done);
});

self.onmessage = async (event: MessageEvent<ClipDownloadTask>) => {
    const { url, filename } = event.data;
    let controller = new AbortController();
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    const armStallTimer = (ms = STALL_TIMEOUT_MS) => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => controller.abort(), ms);
    };
    // Opens the same clip again, right after the stored bytes.
    const resume = async (offset: number) => {
        controller = new AbortController();
        armStallTimer(TRANSFER_STALL_MS);
        const target = new URL(url);
        target.searchParams.set("clip_offset", String(offset));
        const res = await fetch(target.href, { signal: controller.signal });
        if (res.ok && res.body && res.headers.get("X-Clip-Offset") === String(offset)) return res;
        await res.body?.cancel().catch(() => undefined);
        const message = res.ok ? "resume_unsupported" : `resume_http_${res.status}`;
        if (res.ok || (res.status < 500 && res.status !== 429)) throw new FinalError(message);
        throw new Error(message);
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
        let received = 0;
        let lastReport = 0;
        let lastDataAt = Date.now();
        let failures = 0;
        const store = async (value: Uint8Array) => {
            try {
                if (await storage!.write(value, received) !== value.length) throw new Error("storage_write");
            } catch (error) {
                // A full disk does not recover by reconnecting.
                throw new FinalError(error instanceof Error ? error.message : "storage_write");
            }
            received += value.length;
            lastDataAt = Date.now();
            failures = 0;
        };
        for (let current: Response | undefined = res; ;) {
            try {
                current ??= await resume(received);
                const reader = current.body!.getReader();
                armStallTimer(received ? TRANSFER_STALL_MS : STALL_TIMEOUT_MS);
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    armStallTimer(TRANSFER_STALL_MS);
                    await store(value);
                    if (Date.now() - lastReport > 250) {
                        lastReport = Date.now();
                        self.postMessage({ stage: "progress", received });
                    }
                }
                break;
            } catch (error) {
                clearTimeout(stallTimer);
                controller.abort();
                // A phone that slept for longer still gets one attempt.
                const expired = failures > 0 && Date.now() - lastDataAt > RESUME_LIMIT_MS;
                if (error instanceof FinalError || !received || expired) throw error;
                current = undefined;
                self.postMessage({ stage: "reconnecting", received });
                await pause(RESUME_DELAYS_MS[Math.min(failures++, RESUME_DELAYS_MS.length - 1)]);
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
