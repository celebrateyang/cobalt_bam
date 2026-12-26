import { Writable } from "node:stream";

// Bytes kept after they were handed to the connection. Proxies on the way
// buffer data that a dropped browser never received; it is sent again.
export const CLIP_RESUME_WINDOW_BYTES = 64 * 1024 * 1024;
// How long a clip waits for a disconnected browser.
export const CLIP_RESUME_GRACE_MS = 5 * 60_000;
// A completed clip may still be missing its end in the browser.
const COMPLETED_RETENTION_MS = 2 * 60_000;

// The FFmpeg output of one clip. It looks like an HTTP response to render() but
// outlives a single connection: while no browser is attached, writes stay
// pending, so FFmpeg pauses. attach() continues at any offset in the window.
export class ClipOutput extends Writable {
    #client = null;
    #headers = new Map();
    #chunks = [];
    #windowStart = 0;
    #sent = 0;
    #total = 0;
    #pendingWrite = null;
    #timer;
    #windowBytes;
    #graceMs;
    #retentionMs;

    statusCode = 200;
    completed = false;
    expired = false;
    pausedAt = null;

    constructor({ windowBytes = CLIP_RESUME_WINDOW_BYTES, graceMs = CLIP_RESUME_GRACE_MS, retentionMs = COMPLETED_RETENTION_MS } = {}) {
        super({ highWaterMark: 1024 * 1024 });
        this.#windowBytes = windowBytes;
        this.#graceMs = graceMs;
        this.#retentionMs = retentionMs;
    }

    get headersSent() { return this.#total > 0; }
    get totalBytes() { return this.#total; }
    get connected() { return this.#client !== null; }
    setHeader(name, value) { this.#headers.set(name, value); }
    sendStatus(code) { this.statusCode = code; }

    // Returns false when the bytes from this offset are not available.
    attach(client, offset = 0) {
        if (this.expired || (this.destroyed && !this.completed)) return false;
        if (offset < this.#windowStart || offset > this.#total) return false;
        // The server can notice a dropped connection later than the browser.
        const previous = this.#client;
        this.#client = client;
        this.pausedAt = null;
        previous?.destroy();
        if (!this.completed) clearTimeout(this.#timer);
        this.#sent = offset;
        client.on("drain", () => { if (this.#client === client) this.#pump(); });
        client.on("error", () => undefined);
        client.on("close", () => this.#detach(client));
        if (offset > 0) this.#sendHeaders(offset);
        this.#pump();
        return true;
    }

    // Drops the retained bytes and refuses further connections.
    expire() {
        if (this.expired) return;
        this.expired = true;
        clearTimeout(this.#timer);
        this.#chunks = [];
        this.destroy();
        this.emit("expired");
    }

    #detach(client) {
        if (this.#client !== client) return;
        this.#client = null;
        if (this.completed || this.destroyed) return;
        this.pausedAt = Date.now();
        this.#startTimer(this.#graceMs);
    }

    #startTimer(ms) {
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => this.expire(), ms);
        this.#timer.unref?.();
    }

    #sendHeaders(offset = 0) {
        const client = this.#client;
        if (client.headersSent) return;
        client.statusCode = this.statusCode;
        for (const [name, value] of this.#headers) client.setHeader(name, value);
        if (offset > 0) client.setHeader("X-Clip-Offset", String(offset));
        client.flushHeaders?.();
    }

    #pump() {
        const client = this.#client;
        if (!client) return;
        while (this.#sent < this.#total) {
            this.#sendHeaders();
            let start = this.#windowStart;
            const chunk = this.#chunks.find(item => {
                if (this.#sent < start + item.length) return true;
                start += item.length;
                return false;
            });
            const data = chunk.subarray(this.#sent - start);
            this.#sent += data.length;
            // Continue on "drain".
            if (!client.write(data)) break;
        }
        while (this.#chunks.length && this.#windowStart + this.#chunks[0].length <= this.#sent - this.#windowBytes) {
            this.#windowStart += this.#chunks.shift().length;
        }
        if (this.#sent < this.#total || client.writableNeedDrain) return;
        const done = this.#pendingWrite;
        this.#pendingWrite = null;
        if (done) done();
        else if (this.completed) client.end();
    }

    _write(chunk, _encoding, callback) {
        this.#chunks.push(chunk);
        this.#total += chunk.length;
        this.#pendingWrite = callback;
        this.#pump();
    }

    _final(callback) {
        if (this.#total === 0) {
            // Nothing was produced: pass the error status on.
            const client = this.#client;
            if (client) {
                this.#sendHeaders();
                // Detach first, so that destroying this stream lets it finish.
                this.#client = null;
                client.end();
            }
        } else {
            this.completed = true;
            this.#startTimer(this.#retentionMs);
            this.#client?.end();
        }
        callback();
    }

    _destroy(error, callback) {
        if (!this.completed) {
            this.#client?.destroy();
            // Without retained bytes there is nothing left to resume.
            if (!this.expired) queueMicrotask(() => this.expire());
        }
        callback(error);
    }
}
