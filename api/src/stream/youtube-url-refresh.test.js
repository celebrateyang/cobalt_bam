import assert from "node:assert/strict";
import test from "node:test";

import { createProxyTunnels, destroyInternalStream, getInternalTunnelFromURL, verifyStream } from "./manage.js";
import {
    getRefreshedYoutubeUrl,
    recordRefreshedYoutubeUrl,
    resetYoutubeUrlRefreshCache,
} from "./youtube-url-refresh.js";

const now = 1_800_000_000_000;
const signed = (path, expireSeconds) => `https://rr1.googlevideo.test/${path}?expire=${expireSeconds}&itag=299`;
const openTunnel = async (tunnelUrl) => {
    const p = new URL(tunnelUrl).searchParams;
    const info = await verifyStream(p.get("id"), p.get("sig"), p.get("exp"), p.get("sec"), p.get("iv"));
    return { info, itunnel: getInternalTunnelFromURL(info.urls) };
};

test.beforeEach(() => resetYoutubeUrlRefreshCache());

test("a refreshed URL is kept until shortly before it expires", () => {
    const stale = signed("stale", now / 1000 + 3600);
    const fresh = signed("fresh", now / 1000 + 6 * 3600);
    recordRefreshedYoutubeUrl(stale, fresh, undefined, now);
    assert.equal(getRefreshedYoutubeUrl(stale, now + 1000).url, fresh);
    assert.equal(getRefreshedYoutubeUrl(stale, now + 1000).refreshCount, 1);
    recordRefreshedYoutubeUrl(stale, signed("fresher", now / 1000 + 6 * 3600), undefined, now + 2000);
    assert.equal(getRefreshedYoutubeUrl(stale, now + 3000).refreshCount, 2);
    assert.equal(getRefreshedYoutubeUrl(stale, now + 6 * 3600_000), null);
});

test("expired refreshed URLs are not stored and refreshing back to the stored URL clears the entry", () => {
    const stale = signed("stale", now / 1000 + 3600);
    recordRefreshedYoutubeUrl(stale, signed("expired", now / 1000 + 30), undefined, now);
    assert.equal(getRefreshedYoutubeUrl(stale, now), null);
    recordRefreshedYoutubeUrl(stale, signed("fresh", now / 1000 + 3600), undefined, now);
    recordRefreshedYoutubeUrl(stale, stale, undefined, now);
    assert.equal(getRefreshedYoutubeUrl(stale, now), null);
});

test("later range requests of a YouTube track start from the refreshed URL", async () => {
    const expire = Math.floor(Date.now() / 1000) + 6 * 3600;
    const stale = signed("video", expire);
    const fresh = signed("video-fresh", expire);
    const [tunnelUrl] = createProxyTunnels({
        service: "youtube",
        url: stale,
        originalRequest: { id: "abc", traceId: "trace-1" },
    });

    const first = await openTunnel(tunnelUrl);
    assert.equal(first.itunnel.url, stale);
    assert.equal(first.itunnel.originUrl, stale);

    // What transplantInternalTunnels records after yt-dlp returns new URLs.
    recordRefreshedYoutubeUrl(stale, fresh);

    const second = await openTunnel(tunnelUrl);
    assert.equal(second.itunnel.url, fresh);
    assert.equal(second.itunnel.originUrl, stale);

    // A request still on the stale URL switches to the recent refresh
    // without running the service handler again.
    await first.itunnel.transplant();
    assert.equal(first.itunnel.url, fresh);

    destroyInternalStream(first.info.urls);
    destroyInternalStream(second.info.urls);
});

test("other services keep the stored URL", async () => {
    const stored = "https://cdn.example/video.mp4";
    recordRefreshedYoutubeUrl(stored, signed("other", Math.floor(Date.now() / 1000) + 3600));
    const [tunnelUrl] = createProxyTunnels({ service: "vimeo", url: stored });
    const { info, itunnel } = await openTunnel(tunnelUrl);
    assert.equal(itunnel.url, stored);
    destroyInternalStream(info.urls);
});
