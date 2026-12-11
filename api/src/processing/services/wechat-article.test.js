import assert from "node:assert/strict";
import test from "node:test";

import {
    buildWechatArticleResult,
    decodeWechatValue,
    parseWechatArticle,
    resolveWechatArticle,
    resolveTencentVideo,
} from "./wechat-article.js";

const fixture = `
<meta property="og:title" content="Safety videos">
<iframe class="video_iframe" data-mpvid="wxv_1234567890123456789"></iframe>
<mp-common-videosnap data-type="video" data-id="export/example"
 data-desc="Finder item" data-nickname="Creator"
 data-url="https://findermp.video.qq.com/cover?wxampicformat=503"></mp-common-videosnap>
<iframe class="wx_video_iframe"
 data-src="https://v.qq.com/txp/iframe/player.html?vid=p1234567890"></iframe>
<script>
window.data = {
  video_page_infos: [
    {
      video_id: 'wxv_1234567890123456789',
      mp_video_trans_info: [
        {
          format_id: '10004', width: '854', height: '480', duration: '20',
          filesize: '1000',
          url: 'http://mpvideo.qpic.cn/low.mp4?x=1\\x26amp;y=2',
          video_quality_wording: '\\u6d41\\u7545'
        },
        {
          format_id: '10002', width: '1280', height: '720', duration: '20',
          filesize: '2000',
          url: 'http://mpvideo.qpic.cn/high.mp4?x=1\\x26amp;y=2',
          video_quality_wording: '\\u8d85\\u6e05'
        }
      ],
      content_noencode: 'Native item',
      cover_url_16_9: 'http://mmbiz.qpic.cn/cover.jpg'
    },
    {
      video_id: 'p1234567890',
      mp_video_trans_info: [],
      cover_url_16_9: 'http://mmbiz.qpic.cn/tencent.jpg'
    }
  ]
};
</script>`;

test("resolves a standalone MP video from cgiData without an article iframe", async () => {
    const html = `<meta property="og:title" content="Standalone video">
    <script>window.cgiData = {
        article_link: "https://mp.weixin.qq.com/mp/video?vid=wxv_123",
        vid : "wxv_123",
        mp_video_trans_info: [
            { duration_ms: '277929' * 1 || 0, width: '854', height: '480',
              url: 'http://mpvideo.qpic.cn/low.mp4?x=1\\x26amp;y=2' },
            { duration_ms: '277929' * 1 || 0, width: '1920', height: '1080',
              url: 'http://mpvideo.qpic.cn/high.mp4?x=1\\x26amp;y=2' }
        ]
    };</script>`;
    const article = await resolveWechatArticle(
        "https://mp.weixin.qq.com/mp/video?vid=wxv_123",
        { fetchImpl: async () => new Response(html) },
    );
    assert.equal(article.items.length, 1);
    assert.equal(article.items[0].id, "wxv_123");
    assert.equal(article.items[0].width, 1920);
    assert.equal(article.items[0].duration, 277.929);
    const result = buildWechatArticleResult(article, "wxv_123");
    assert.equal(result.directClientDownload, true);
    assert.equal(result.urls, "https://mpvideo.qpic.cn/high.mp4?x=1&y=2");
    assert.equal(result.urlCandidates.length, 1);
    assert.equal(result.filename, "Standalone video.mp4");
});

test("falls back to video_page_info on a video-type article without embeds", () => {
    const html = `<script>
        var msg_title = 'Video article'.html(false);
        window.cgiDataNew = {
            video_page_info: {
                video_id: 't3224c1e8t6',
                is_mp_video: '0' * 1,
                mp_video_trans_info: [
                ],
                cover_url: 'http://puui.qpic.cn/vpic/0/t3224c1e8t6.png/0',
            },
            video_page_infos: [
            ],
        };
    </script><div id="js_mpvedio" class="mpvideo_wrp"></div>`;
    const article = parseWechatArticle(html);
    assert.deepEqual(article.items, [{
        id: "t3224c1e8t6",
        kind: "tencent_video",
        cover: "https://puui.qpic.cn/vpic/0/t3224c1e8t6.png/0",
    }]);
});

test("decodes WeChat JavaScript and nested HTML escapes", () => {
    assert.equal(decodeWechatValue("a\\x26amp;amp;b"), "a&b");
    assert.equal(decodeWechatValue("\\u8d85\\u6e05"), "\u8d85\u6e05");
});

test("parses native, Finder, and Tencent embeds in article order", () => {
    const article = parseWechatArticle(fixture);

    assert.equal(article.title, "Safety videos");
    assert.deepEqual(article.items.map((item) => item.kind), [
        "mpvideo",
        "finder",
        "tencent_video",
    ]);
    assert.equal(article.items[0].formats[0].width, 1280);
    assert.equal(article.items[0].formats[0].url, "https://mpvideo.qpic.cn/high.mp4?x=1&y=2");
    assert.equal(article.items[2].cover, "https://mmbiz.qpic.cn/tencent.jpg");
});

test("resolves Tencent Video to browser-downloadable HTTPS CDN candidates", async () => {
    const fetchImpl = async () => new Response(
        `QZOutputJson=${JSON.stringify({
            vl: {
                vi: [{
                    fn: "video.mp4",
                    fvkey: "key",
                    vw: 1280,
                    vh: 720,
                    td: "30.5",
                    ul: { ui: [{ url: "http://203.0.113.10/path/" }] },
                }],
            },
        })};`,
        { status: 200 },
    );

    const result = await resolveTencentVideo({
        id: "p1234567890",
        kind: "tencent_video",
    }, fetchImpl);

    assert.equal(result.urls[0], "https://ugcws.video.gtimg.com/path/video.mp4?vkey=key");
    assert.equal(result.urls[1], "https://apd-vlive.apdcdn.tc.qq.com/path/video.mp4?vkey=key");
    assert.equal(result.width, 1280);
    assert.equal(result.duration, 30.5);
});

test("builds a direct video picker without proxy markers", () => {
    const result = buildWechatArticleResult({
        title: "Article",
        unavailableCount: 1,
        items: [
            {
                kind: "mpvideo",
                urls: ["https://mpvideo.qpic.cn/one.mp4"],
                duration: 20,
            },
            {
                kind: "tencent_video",
                urls: ["https://ugcws.video.gtimg.com/two.mp4"],
                duration: 30,
            },
        ],
    }, "article-id");

    assert.equal(result.picker.length, 2);
    assert.equal(result.picker[0].requiresProxy, undefined);
    assert.equal(result.picker[1].requiresProxy, undefined);
    assert.equal(result.unavailableCount, 1);
    assert.equal(result.duration, 50);
});

test("article listing without fsv_item never returns a downloadable URL", () => {
    const single = {
        title: "Single",
        unavailableCount: 0,
        items: [{ kind: "mpvideo", urls: ["https://mpvideo.qpic.cn/one.mp4"], duration: 20 }],
    };
    const preview = buildWechatArticleResult(single, "article-id", null, { previewOnly: true });
    assert.equal(preview.urls, undefined);
    assert.equal(preview.directClientDownload, undefined);
    assert.equal(preview.picker.length, 1);
    assert.equal(preview.picker[0].url, undefined);
    assert.equal(preview.picker[0].urlCandidates, undefined);
    assert.equal(preview.picker[0].filename, "Single_01.mp4");

    const multi = buildWechatArticleResult({
        ...single,
        items: [...single.items, { kind: "mpvideo", urls: ["https://mpvideo.qpic.cn/two.mp4"] }],
    }, "article-id", null, { previewOnly: true });
    assert.equal(multi.picker.length, 2);
    assert.ok(multi.picker.every((item) => item.url === undefined));

    const selected = buildWechatArticleResult(single, "article-id", 0);
    assert.equal(selected.directClientDownload, true);
    assert.equal(selected.urls, "https://mpvideo.qpic.cn/one.mp4");
    assert.equal(selected.filename, "Single_01.mp4");
});
