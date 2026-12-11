import assert from "node:assert/strict";
import test from "node:test";

import {
    fetchBilibiliApi,
    resetBilibiliVisitorCookie,
} from "./bilibili-visitor.js";

const SPI = "https://api.bilibili.com/x/frontend/finger/spi";
const VIEW = "https://api.bilibili.com/x/web-interface/view?bvid=BV1xx";

const json = (body, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });

const withFetch = async (handler, run) => {
    const original = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (input, init = {}) => {
        const call = { url: String(input), cookie: init.headers?.cookie, referer: init.headers?.referer };
        calls.push(call);
        return handler(call, calls);
    };
    resetBilibiliVisitorCookie();
    try {
        await run(calls);
    } finally {
        globalThis.fetch = original;
        resetBilibiliVisitorCookie();
    }
};

test("sends the visitor cookie and reuses it across requests", async () => {
    await withFetch(
        ({ url }) => url === SPI
            ? json({ code: 0, data: { b_3: "B3infoc", b_4: "B4==" } })
            : json({ code: 0, data: { ok: true } }),
        async (calls) => {
            assert.deepEqual(await fetchBilibiliApi(VIEW), { code: 0, data: { ok: true } });
            await fetchBilibiliApi(VIEW, { referer: "https://www.bilibili.com/video/BV1xx/" });

            assert.equal(calls.filter((c) => c.url === SPI).length, 1);
            const apiCalls = calls.filter((c) => c.url === VIEW);
            assert.equal(apiCalls[0].cookie, "buvid3=B3infoc; buvid4=B4%3D%3D");
            assert.equal(apiCalls[1].referer, "https://www.bilibili.com/video/BV1xx/");
        },
    );
});

test("refreshes the cookie once when Bilibili answers 412", async () => {
    let spiCount = 0;
    await withFetch(
        ({ url, cookie }) => {
            if (url === SPI) {
                spiCount += 1;
                return json({ code: 0, data: { b_3: `id${spiCount}` } });
            }
            return cookie === "buvid3=id2"
                ? json({ code: 0, data: { ok: true } })
                : new Response("<html>412</html>", { status: 412 });
        },
        async () => {
            assert.deepEqual(await fetchBilibiliApi(VIEW), { code: 0, data: { ok: true } });
            assert.equal(spiCount, 2);
        },
    );
});

test("returns null when risk control persists, and still tries without a cookie once", async () => {
    await withFetch(
        ({ url }) => url === SPI
            ? json({ code: -400 })
            : json({ code: -352, message: "risk" }),
        async (calls) => {
            assert.equal(await fetchBilibiliApi(VIEW), null);
            const apiCalls = calls.filter((c) => c.url === VIEW);
            assert.equal(apiCalls.length, 1);
            assert.equal(apiCalls[0].cookie, undefined);
            // the failed lookup is cached briefly instead of retried per request
            assert.equal(calls.filter((c) => c.url === SPI).length, 1);
        },
    );
});

test("returns null after a refreshed cookie is also rejected", async () => {
    let spiCount = 0;
    await withFetch(
        ({ url }) => {
            if (url === SPI) {
                spiCount += 1;
                return json({ code: 0, data: { b_3: `id${spiCount}` } });
            }
            return new Response("<html>412</html>", { status: 412 });
        },
        async (calls) => {
            assert.equal(await fetchBilibiliApi(VIEW), null);
            assert.equal(spiCount, 2);
            assert.equal(calls.filter((c) => c.url === VIEW).length, 2);
        },
    );
});
