import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";

import { setupTunnelHandler } from "../core/itunnel.js";
import { createStream, verifyStream } from "./manage.js";
import proxy from "./proxy.js";
import { getSourcePin, resetSourcePins, setSourcePin } from "./tunnel-source-pin.js";

const CHUNK = 1000;
const makeFile = (size, seed) => Buffer.from(Array.from({ length: size }, (_, i) => (i * seed + 7) % 256));
// "a" and "mirror" are the same file; the others are other encodings of it.
const big = makeFile(10_500, 17);
const files = { a: big, mirror: big, small: makeFile(4_300, 31), other: makeFile(7_100, 13) };

const setup = async (t) => {
    resetSourcePins();
    const hits = [];
    const failing = new Map();
    const source = createServer((req, res) => {
        const name = new URL(req.url, "http://x").pathname.slice(1);
        hits.push(name);
        if (failing.has(name)) {
            if (failing.get(name) === "drop") return req.socket.destroy();
            res.writeHead(failing.get(name));
            return res.end("denied");
        }
        const file = files[name];
        const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "bytes=0-");
        const start = Number(from);
        if (start >= file.length) {
            res.writeHead(416, { "Content-Range": `bytes */${file.length}` });
            return res.end();
        }
        const end = Math.min(to ? Number(to) : file.length - 1, file.length - 1);
        res.writeHead(206, {
            "Content-Type": "video/mp4",
            "Content-Length": end - start + 1,
            "Content-Range": `bytes ${start}-${end}/${file.length}`,
        });
        res.end(file.subarray(start, end + 1));
    });
    source.listen(0, "127.0.0.1");
    await once(source, "listening");
    const internal = setupTunnelHandler();
    await once(internal, "listening");
    const app = express();
    app.get("/tunnel", async (req, res) => {
        const { id, sig, exp, sec, iv } = req.query;
        const info = await verifyStream(id, sig, exp, sec, iv);
        await proxy({ ...info, range: req.headers.range }, res);
    });
    const publicServer = app.listen(0, "127.0.0.1");
    await once(publicServer, "listening");
    t.after(() => Promise.all([source, internal, publicServer].map((server) => new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
    }))));

    const base = `http://127.0.0.1:${source.address().port}`;
    const tunnel = (service, names) => {
        const urls = names.map((name) => `${base}/${name}`);
        const link = createStream({ type: "proxy", service, url: urls[0], urlCandidates: urls, filename: "v.mp4" });
        return `http://127.0.0.1:${publicServer.address().port}/tunnel${new URL(link).search}`;
    };
    const get = async (url, start) => {
        const response = await fetch(url, { headers: { Range: `bytes=${start}-${start + CHUNK - 1}` } });
        return { status: response.status, range: response.headers.get("content-range"), bytes: Buffer.from(await response.arrayBuffer()) };
    };
    const download = async (url, size, { from = 0, onChunk } = {}) => {
        const parts = [];
        for (let start = from; start < size; start += CHUNK) {
            const part = await get(url, start);
            assert.equal(part.status, 206, `offset ${start}`);
            assert.ok(part.range.endsWith(`/${size}`), `offset ${start}: ${part.range}`);
            parts.push(part.bytes);
            onChunk?.(start);
        }
        return Buffer.concat(parts);
    };
    return { hits, failing, tunnel, get, download };
};

test("every range of a Douyin tunnel comes from the selected file", async (t) => {
    const { hits, tunnel, download } = await setup(t);
    const url = tunnel("douyin", ["a", "small", "other"]);
    assert.deepEqual(await download(url, big.length), big);
    assert.deepEqual([...new Set(hits)], ["a"]);
});

test("a dead selected URL falls back once and later ranges keep that file", async (t) => {
    const { failing, tunnel, get, download } = await setup(t);
    failing.set("small", 403);
    const url = tunnel("douyin", ["small", "other", "a"]);
    const first = await get(url, 0);
    assert.ok(first.range.endsWith("/7100"));
    // The original choice recovering must not change the file halfway.
    failing.delete("small");
    assert.deepEqual(Buffer.concat([first.bytes, await download(url, files.other.length, { from: CHUNK })]), files.other);
});

test("a URL that dies halfway is replaced only by the same file", async (t) => {
    for (const failure of [403, "drop"]) {
        const { failing, tunnel, download } = await setup(t);
        const url = tunnel("douyin", ["a", "small", "other", "mirror"]);
        const bytes = await download(url, big.length, {
            onChunk: (start) => { if (start === 5 * CHUNK) failing.set("a", failure); },
        });
        assert.deepEqual(bytes, big);
    }
});

test("without another copy of the file the range fails instead of switching", async (t) => {
    const { failing, tunnel, get } = await setup(t);
    const url = tunnel("douyin", ["a", "other", "small"]);
    assert.equal((await get(url, 0)).status, 206);
    failing.set("a", 403);
    assert.equal((await get(url, 5 * CHUNK)).status, 502);
    // A restart from byte 0 may choose another file.
    assert.ok((await get(url, 0)).range.endsWith("/7100"));
});

test("a range past the end of the selected file still answers 416", async (t) => {
    const { hits, tunnel, get } = await setup(t);
    const url = tunnel("douyin", ["small", "a"]);
    await get(url, 0);
    assert.equal((await get(url, 5 * CHUNK)).status, 416);
    assert.deepEqual([...new Set(hits)], ["small"]);
});

test("Bilibili mirrors are still spread at random", async (t) => {
    const { hits, tunnel, download } = await setup(t);
    let calls = 0;
    t.mock.method(Math, "random", () => (calls++ % 2 ? 0.9 : 0.1));
    assert.deepEqual(await download(tunnel("bilibili", ["a", "mirror"]), big.length), big);
    assert.deepEqual(new Set(hits), new Set(["a", "mirror"]));
});

test("pins expire", () => {
    resetSourcePins();
    setSourcePin("u", { url: "v", total: 5n }, 0);
    assert.equal(getSourcePin("u", 1000).url, "v");
    assert.equal(getSourcePin("u", 5 * 60 * 60 * 1000), null);
});
