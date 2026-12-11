import assert from "node:assert/strict";
import test from "node:test";

import {
    isBilibiliDirectRedirect,
    shouldTryBilibiliUpstreamFallback,
} from "./bilibili-upstream-fallback.js";

const directBridge = { bilibiliDirectBridge: true };

test("tries the upstream only after a local fetch failure on a direct-bridge request", () => {
    assert.equal(shouldTryBilibiliUpstreamFallback({ result: { error: "fetch.fail" }, params: directBridge, isUpstreamServer: false }), true);
    assert.equal(shouldTryBilibiliUpstreamFallback({ result: { error: "fetch.empty" }, params: directBridge, isUpstreamServer: false }), true);

    // success, other errors, non-direct-bridge requests and upstream servers do not
    assert.equal(shouldTryBilibiliUpstreamFallback({ result: { urls: "https://cdn/x.mp4" }, params: directBridge, isUpstreamServer: false }), false);
    assert.equal(shouldTryBilibiliUpstreamFallback({ result: { error: "content.platform_restricted" }, params: directBridge, isUpstreamServer: false }), false);
    assert.equal(shouldTryBilibiliUpstreamFallback({ result: { error: "fetch.fail" }, params: {}, isUpstreamServer: false }), false);
    assert.equal(shouldTryBilibiliUpstreamFallback({ result: { error: "fetch.fail" }, params: directBridge, isUpstreamServer: true }), false);
});

test("accepts only a Bilibili CDN redirect from the upstream", () => {
    const redirect = {
        status: "redirect",
        service: "bilibili",
        url: "https://upos-sz-mirrorcos.bilivideo.com/a.mp4",
        directUrl: "https://upos-sz-mirrorcos.bilivideo.com/a.mp4",
    };
    assert.equal(isBilibiliDirectRedirect(redirect), true);

    assert.equal(isBilibiliDirectRedirect({ ...redirect, status: "tunnel" }), false);
    assert.equal(isBilibiliDirectRedirect({ status: "local-processing", service: "bilibili", tunnel: ["https://api2/tunnel?id=1"] }), false);
    assert.equal(isBilibiliDirectRedirect({ ...redirect, service: "youtube" }), false);
    assert.equal(isBilibiliDirectRedirect({ ...redirect, directUrl: "" }), false);
    assert.equal(isBilibiliDirectRedirect({ ...redirect, tunnelUrl: "https://api2/tunnel?id=1" }), false);
    assert.equal(isBilibiliDirectRedirect({ status: "error", error: { code: "error.api.fetch.fail" } }), false);
    assert.equal(isBilibiliDirectRedirect(null), false);
});
