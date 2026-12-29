import assert from "node:assert/strict";
import test from "node:test";

import { isBrowserQueuedDownload } from "./browser-queue.js";

test("only opt-in single Direct Bridge previews reserve points for confirmation", () => {
    const request = { queueId: "single", confirmDirectPoints: true };
    const response = { status: "redirect", service: "bilibili", directUrl: "https://example.com/file" };
    for (const service of ["bilibili", "bilibili_cdn", "tiktok", "deeplearningai", "wechat_channels"]) {
        assert.equal(isBrowserQueuedDownload({ request, response: { ...response, service } }), true);
    }
    for (const change of [{ batch: true }, { queueId: undefined }, { confirmDirectPoints: undefined }]) {
        assert.equal(isBrowserQueuedDownload({ request: { ...request, ...change }, response }), false);
    }
    for (const change of [{ directUrl: "" }, { status: "picker" }, { service: "soundcloud" }]) {
        assert.equal(isBrowserQueuedDownload({ request, response: { ...response, ...change } }), false);
    }
});

test("treats WeChat batch redirects as browser queued downloads", () => {
    assert.equal(isBrowserQueuedDownload({
        request: { batch: true, localProcessing: "forced" },
        response: { status: "redirect", service: "wechat_channels" },
    }), true);
});

test("keeps single WeChat redirects as immediate direct downloads", () => {
    assert.equal(isBrowserQueuedDownload({
        request: { batch: false },
        response: { status: "redirect", service: "wechat_channels" },
    }), false);
});

test("preserves existing local-processing and forced tunnel behavior", () => {
    assert.equal(isBrowserQueuedDownload({
        request: {},
        response: { status: "local-processing", service: "youtube" },
    }), true);
    assert.equal(isBrowserQueuedDownload({
        request: { localProcessing: "forced" },
        response: { status: "tunnel", service: "youtube" },
    }), true);
});

test("defers server processing tunnels with local processing disabled", () => {
    for (const type of ["merge", "remux", "mute", "audio", "gif"]) {
        assert.equal(isBrowserQueuedDownload({
            request: { localProcessing: "disabled" },
            response: { status: "tunnel", service: "youtube", type },
        }), true);
    }
    for (const type of [undefined, "proxy"]) {
        assert.equal(isBrowserQueuedDownload({
            request: { localProcessing: "disabled" },
            response: { status: "tunnel", type },
        }), false);
    }
});

test("defers points for an automatic YouTube 360p redirect only", () => {
    const auto = { fromHeight: 1080, toHeight: 360, fromEstimatedSizeBytes: 1 };
    assert.equal(isBrowserQueuedDownload({
        request: {}, response: { status: "redirect", service: "youtube", youtubeAutoQuality: auto },
    }), true);
    assert.equal(isBrowserQueuedDownload({
        request: {}, response: { status: "redirect", service: "youtube" },
    }), false);
});
