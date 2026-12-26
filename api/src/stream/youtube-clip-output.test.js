import test from "node:test";
import assert from "node:assert/strict";
import { createServer, get } from "node:http";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { Readable } from "node:stream";

import { ClipOutput } from "./youtube-clip-output.js";
import { acquireClipSlot, hasFreeClipSlot } from "./youtube-clip-slots.js";
import youtubeClipStream from "./youtube-clip.js";

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Serves one output; ?o=N continues at N.
const serve = async (output) => {
    const server = createServer((req, res) => {
        const offset = Number(new URL(req.url, "http://x").searchParams.get("o") || 0);
        if (!output.attach(res, offset)) { res.statusCode = 410; res.end(); }
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    // Reads until the end, or drops the connection after a number of bytes.
    const read = (offset = 0, dropAfter = Infinity) => new Promise((resolve, reject) => {
        get(`http://127.0.0.1:${server.address().port}/?o=${offset}`, { agent: false }, res => {
            const parts = [];
            let size = 0;
            const finish = complete => resolve({ status: res.statusCode, headers: res.headers, complete, data: Buffer.concat(parts) });
            res.on("data", part => {
                parts.push(part); size += part.length;
                if (size >= dropAfter) { res.destroy(); finish(false); }
            });
            res.on("end", () => finish(res.complete));
            res.on("error", () => finish(false));
        }).on("error", reject);
    });
    return { read, close: () => { server.closeAllConnections(); server.close(); } };
};

test("a clip continues byte for byte after several dropped connections", async () => {
    const data = randomBytes(12_000_000);
    const output = new ClipOutput();
    output.setHeader("X-Clip-Start", "1.000");
    const { read, close } = await serve(output);
    try {
        Readable.from((function* () { for (let i = 0; i < data.length; i += 65_536) yield data.subarray(i, i + 65_536); })()).pipe(output);
        const parts = [];
        let received = 0;
        for (let i = 0; i < 4; i++) {
            const part = await read(received, 2_000_000);
            assert.equal(part.headers["x-clip-start"], "1.000");
            assert.equal(part.headers["x-clip-offset"], received ? String(received) : undefined);
            parts.push(part.data); received += part.data.length;
            await wait(10);
        }
        const rest = await read(received);
        assert.equal(rest.complete, true);
        assert.ok(Buffer.concat([...parts, rest.data]).equals(data));
        // The end can be fetched again after completion.
        assert.ok((await read(data.length - 500)).data.equals(data.subarray(-500)));
        assert.equal((await read(data.length)).data.length, 0);
    } finally { output.expire(); close(); }
});

test("output pauses without a browser and only keeps the window", async () => {
    const output = new ClipOutput({ windowBytes: 1_000_000 });
    const { read, close } = await serve(output);
    try {
        let written = 0;
        const producer = (async () => {
            for (let i = 0; i < 400; i++) {
                const ready = output.write(Buffer.alloc(65_536, i));
                written += 65_536;
                if (!ready) await once(output, "drain");
            }
            output.end();
        })();
        const first = await read(0, 5_000_000);
        await wait(100);
        const paused = written;
        assert.ok(output.pausedAt);
        await wait(100);
        assert.equal(written, paused);
        assert.ok(paused < 400 * 65_536);
        assert.equal((await read(0)).status, 410, "bytes before the window are gone");
        assert.ok((await read(first.data.length + 1e9)).status === 410);
        output.expire();
        producer.catch(() => undefined);
        assert.equal((await read(first.data.length)).status, 410);
    } finally { close(); }
});

test("a disconnected clip ends after the grace period", async () => {
    const output = new ClipOutput({ graceMs: 50 });
    const { read, close } = await serve(output);
    try {
        output.write(Buffer.alloc(1000));
        await read(0, 1000);
        await once(output, "expired");
        assert.equal(output.destroyed, true);
    } finally { close(); }
});

test("an error status reaches the browser, and a late failure breaks the connection", async () => {
    const early = new ClipOutput();
    const one = await serve(early);
    const pending = one.read();
    await wait(30);
    early.statusCode = 502; early.end();
    assert.deepEqual([(await pending).status, (await pending).complete], [502, true]);
    one.close();

    const late = new ClipOutput();
    const two = await serve(late);
    const broken = two.read();
    await wait(30);
    late.write(Buffer.alloc(1000));
    await wait(30);
    late.destroy();
    assert.equal((await broken).complete, false);
    assert.equal((await two.read(1000)).status, 410);
    two.close();
});

test("an idle clip gives its slot to a new one", () => {
    let evicted = 0, idle = false;
    const first = acquireClipSlot(1, { isIdle: () => idle, evict: () => evicted++ });
    assert.equal(acquireClipSlot(1), null);
    idle = true;
    assert.equal(hasFreeClipSlot(1), true);
    const second = acquireClipSlot(1);
    assert.ok(second);
    assert.equal(evicted, 1);
    first();
    assert.equal(hasFreeClipSlot(1), false, "a late release must not free the new slot");
    second();
    assert.equal(hasFreeClipSlot(1), true);
});

test("an unknown clip is refused instead of restarted from the beginning", async () => {
    const res = { end() { this.ended = true; } };
    await youtubeClipStream({ tunnelId: "gone", clipOffset: "1000" }, res);
    assert.equal(res.statusCode, 410);
    assert.equal(res.ended, true);
});
