import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { createServer } from "node:http";
import { PassThrough } from "node:stream";
import test from "node:test";
import express from "express";

import proxy, { discardProxyResponseBody, getProxyCandidateUrls } from "./proxy.js";

test("YouTube proxy propagates upstream interruption after partial output", async t => {
    const source = createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'video/mp4' });
        res.write('partial');
        setTimeout(() => res.destroy(), 50);
    });
    source.listen(0, '127.0.0.1');
    await once(source, 'listening');
    const app = express();
    app.get('/', (req, res) => proxy({
        service: 'youtube', filename: 'video.mp4', urls: `http://127.0.0.1:${source.address().port}/video`,
    }, res));
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { source.close(); server.close(); source.closeAllConnections(); server.closeAllConnections(); });
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
    assert.equal(response.status, 200);
    await assert.rejects(response.text());
});

test("uses all Bilibili media candidates in priority order", () => {
    assert.deepEqual(getProxyCandidateUrls({
        service: "bilibili",
        urls: "https://cos.example/video.m4s",
        urlCandidates: [
            "https://cos.example/video.m4s",
            "https://ali.example/video.m4s",
            "https://origin.example/video.m4s",
        ],
    }), [
        "https://cos.example/video.m4s",
        "https://ali.example/video.m4s",
        "https://origin.example/video.m4s",
    ]);
});

test("does not change proxy behavior for other services", () => {
    assert.deepEqual(getProxyCandidateUrls({
        service: "youtube",
        urls: "https://primary.example/video.mp4",
        urlCandidates: ["https://backup.example/video.mp4"],
    }), ["https://primary.example/video.mp4"]);
});

test("discarding a failed CDN response consumes the asynchronous stream error", async () => {
    const body = new PassThrough();
    discardProxyResponseBody(body);

    await new Promise((resolve) => body.once("close", resolve));
    assert.equal(body.destroyed, true);
});

test("discarding a rejected playlist consumes a later Undici abort error", async () => {
    const body = new EventEmitter();
    body.destroyed = false;
    body.destroy = () => {
        body.destroyed = true;
        queueMicrotask(() => {
            const error = new Error("Request aborted");
            error.code = "UND_ERR_ABORTED";
            body.emit("error", error);
        });
    };

    discardProxyResponseBody(body);
    await new Promise((resolve) => setImmediate(resolve));

    assert.equal(body.destroyed, true);
});

const captureSummaries = (t) => {
    const lines = [];
    const original = console.log;
    console.log = (...args) => {
        if (typeof args[0] === "string" && args[0].includes("[TUNNEL END]")) lines.push(args[0]);
        else original(...args);
    };
    t.after(() => { console.log = original; });
    return lines;
};

const startProxy = async (t, handler, service = "youtube") => {
    const source = createServer(handler);
    source.listen(0, "127.0.0.1");
    await once(source, "listening");
    const app = express();
    app.get("/", (req, res) => proxy({
        service, filename: "video.mp4", tunnelId: "t1", range: req.headers.range,
        urls: `http://127.0.0.1:${source.address().port}/video`,
    }, res));
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => { source.close(); server.close(); source.closeAllConnections(); server.closeAllConnections(); });
    return `http://127.0.0.1:${server.address().port}/`;
};

const waitFor = async (predicate) => {
    for (let i = 0; i < 100 && !predicate(); i++) await new Promise(resolve => setTimeout(resolve, 10));
};

test("tunnel summary reports a finished range with bytes sent to the client", async t => {
    const lines = captureSummaries(t);
    const url = await startProxy(t, (req, res) => {
        res.writeHead(206, { "Content-Type": "video/mp4", "Content-Length": "5", "Content-Range": "bytes 0-4/10" });
        res.end("12345");
    });
    const response = await fetch(url, { headers: { Range: "bytes=0-4" } });
    assert.equal(await response.text(), "12345");
    await waitFor(() => lines.length);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /id=t1 service=youtube outcome=finish status=206 range=bytes=0-4 expected_bytes=5 bytes_from_upstream=5 /);
    const toClient = Number(/bytes_to_client=(\d+)/.exec(lines[0])[1]);
    assert.ok(toClient >= 5, "includes the body (and headers)");
    assert.match(lines[0], /first_byte_ms=\d+ last_byte_ms=\d+ upstream_idle_ms=\d+ elapsed_ms=\d+/);
});

test("tunnel summary tells a client disconnect from an upstream stall", async t => {
    const lines = captureSummaries(t);
    const url = await startProxy(t, (req, res) => {
        res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": "100" });
        res.write("partial"); // then the upstream goes silent
    });
    const controller = new AbortController();
    const response = await fetch(url, { signal: controller.signal });
    const reader = response.body.getReader();
    await reader.read();
    await new Promise(resolve => setTimeout(resolve, 150));
    controller.abort();
    await waitFor(() => lines.length);
    assert.match(lines[0], /outcome=client_closed /);
    assert.match(lines[0], /bytes_from_upstream=7 /);
    assert.ok(Number(/upstream_idle_ms=(\d+)/.exec(lines[0])[1]) >= 100, "idle time shows the upstream stopped sending");
});

test("tunnel summary marks an upstream interruption", async t => {
    const lines = captureSummaries(t);
    const url = await startProxy(t, (req, res) => {
        res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": "100" });
        res.write("partial");
        setTimeout(() => res.destroy(), 30);
    });
    const response = await fetch(url);
    await assert.rejects(response.text());
    await waitFor(() => lines.length);
    assert.match(lines[0], /outcome=upstream_error /);
    assert.match(lines[0], /message="/);
});
