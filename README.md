<div align="center">
    <br/>
    <p>
        <img src="web/static/favicon.png" title="FreeSaveVideo" alt="FreeSaveVideo logo" width="100" />
    </p>
    <p>
        <b>FreeSaveVideo</b> — free online video downloader for public videos
        <br/>
        <a href="https://freesavevideo.online/en">
            freesavevideo.online
        </a>
    </p>
    <p>
        <a href="https://freesavevideo.online/en/download">
            all platforms
        </a>
        ·
        <a href="https://chromewebstore.google.com/detail/freesavevideo-downloader/pcpbaaiagdihbnbpbcdkeofheepadcid">
            chrome extension
        </a>
        ·
        <a href="https://freesavevideo.online/en/support">
            support
        </a>
    </p>
    <br/>
</div>

## FreeSaveVideo

This repository powers [FreeSaveVideo](https://freesavevideo.online/en), a web app and browser extension for saving publicly accessible videos. It is a fork of [imputnet/cobalt](https://github.com/imputnet/cobalt) and keeps cobalt's AGPL-3.0 license.

Try it online:

- [TikTok video downloader (no watermark)](https://freesavevideo.online/en/download/tiktok-no-watermark)
- [Instagram video and Reels downloader](https://freesavevideo.online/en/download/instagram-video-download)
- [Dailymotion video downloader](https://freesavevideo.online/en/download/dailymotion-video-downloader)
- [Vimeo video downloader](https://freesavevideo.online/en/download/vimeo-video-download)
- [Reddit video downloader](https://freesavevideo.online/en/download/reddit-video-download)
- [Bilibili video downloader (Chinese)](https://freesavevideo.online/zh/download/bilibili-video-download)
- [All supported platforms](https://freesavevideo.online/en/download)

Repository layout: `api/` (Node.js API), `web/` (SvelteKit frontend), `extension/` (browser extension). The upstream cobalt documentation below still applies to the shared core.

## about cobalt (upstream)

cobalt is a media downloader that doesn't piss you off. it's fast, friendly, and doesn't have any bullshit that modern web is filled with: ***no ads, trackers, or paywalls***.

paste the link, get the file, move on. it's that simple. just how it should be.

### supported services
Aparat supports public `/v/` videos, `/shorts/` videos and playlists of up to 500 entries. Video files use Direct Bridge to the Aparat CDN; the API only fetches metadata, small manifests and a bounded MP4 signature probe. Audio extraction and mute mode run in the browser. Failed direct downloads offer extension/browser handoff without a server tunnel fallback. Direct video downloads preserve source metadata rather than rewriting it.

this list is not final and keeps expanding over time. if support for a service you want is missing, create an issue (or a pull request 👀).

| service           | video + audio | only audio | only video | metadata | rich file names |
| :--------         | :-----------: | :--------: | :--------: | :------: | :-------------: |
| aparat            | yes           | browser    | browser    | source   | yes             |
| amazon live       | ✅            | ✅         | ✅         | ✅         | ✅              |
| bilibili          | ✅            | ✅         | ✅         | ➖         | ➖              |
| bluesky           | ✅            | ✅         | ✅         | ➖         | ➖              |
| dailymotion       | ✅            | ✅         | ✅         | ✅         | ✅              |
| suno              | ✅            | browser    | ❌         | ❌         | ❌              |
| instagram         | ✅            | ✅         | ✅         | ➖         | ➖              |
| iqiyi            | ✅            | ✅         | ✅         | ✅         | ✅              |
| haokan            | ✅            | ✅         | ✅         | ✅         | ✅              |
| facebook          | ✅            | ❌         | ✅         | ➖         | ➖              |
| loom              | ✅            | ❌         | ✅         | ✅         | ➖              |
| magnific          | ✅            | ✅         | ❌         | ➖         | ✅              |
| naver             | ✅            | ✅         | ✅         | ✅         | ✅              |
| niconico          | ✅            | ✅         | ✅         | ✅         | ✅              |
| ok.ru             | ✅            | ❌         | ✅         | ✅         | ✅              |
| pinterest         | ✅            | ✅         | ✅         | ➖         | ➖              |
| reddit            | ✅            | ✅         | ✅         | ❌         | ❌              |
| rutube            | ✅            | ✅         | ✅         | ✅         | ✅              |
| snapchat          | ✅            | ✅         | ✅         | ➖         | ➖              |
| soop (afreecatv)  | ✅            | ❌         | ✅         | ✅         | ✅              |
| sohu video        | ✅            | ✅         | ✅         | ✅         | ✅              |
| soundcloud        | ➖            | ✅         | ➖         | ✅         | ✅              |
| streamable        | ✅            | ✅         | ✅         | ➖         | ➖              |
| tiktok            | ✅            | ✅         | ✅         | ❌         | ❌              |
| threads           | ✅            | ✅         | ✅         | ❌         | ❌              |
| tencent video     | ✅            | ✅         | ✅         | ✅         | ✅              |
| toutiao           | ✅            | ✅         | ✅         | ✅         | ✅              |
| tumblr            | ✅            | ✅         | ✅         | ➖         | ➖              |
| twitch clips      | ✅            | ✅         | ✅         | ✅         | ✅              |
| twitter/x         | ✅            | ✅         | ✅         | ➖         | ➖              |
| vimeo             | ✅            | ✅         | ✅         | ✅         | ✅              |
| vine              | ✅            | ✅         | ✅         | ➖         | ➖              |
| vk videos & clips | ✅            | ❌         | ✅         | ✅         | ✅              |
| youtube           | ✅            | ✅         | ✅         | ✅         | ✅              |

| emoji   | meaning                 |
| :-----: | :---------------------- |
| ✅      | supported               |
| ➖      | impossible/unreasonable |
| ❌      | not supported           |

### additional notes or features (per service)
| service    | notes or features                                                                                                    |
| :--------  | :-----                                                                                                               |
| amazon live | supports public `amazon.com/live/video/:id` and `amazon.com/vdp/:id` replays. Normal video downloads use Direct Bridge: fetch Amazon HLS segments in the preview dialog and save MP4 without an API tunnel or queue. Browser/extension processing supports finite unencrypted H.264/AAC TS replays up to 256 MiB. Audio-only and muted conversions retain their processing flow. |
| instagram  | supports reels, photos, and videos. lets you pick what to save from multi-media posts.                               |
| magnific   | supports media exposed by public pages explicitly marked free and direct Magnific CDN links. Premium, private, login-only, and credit-based exports are excluded. Free assets may require attribution. |
| iqiyi      | supports public, free iQIYI `v_*.html` and international `iq.com/play/...` videos as server-remuxed MP4 files without player ads; international pages currently expose 360p. |
| facebook   | supports public accessible videos content only.                                                                      |
| haokan     | supports public Haokan/Baidu videos and quality selection from available mp4 variants.                              |
| naver      | supports public Naver Shorts share links and media-id links.                                                        |
| niconico   | supports public NicoNico watch and shorts video links.                                                              |
| pinterest  | supports photos, gifs, videos and stories.                                                                           |
| reddit     | supports gifs and videos.                                                                                            |
| snapchat   | supports spotlights and stories. lets you pick what to save from stories.                                            |
| soop       | supports public SOOP (formerly AfreecaTV) VOD and Catch player links, available HLS qualities, and selectable multi-part replays. |
| rutube     | supports yappy & private links.                                                                                      |
| soundcloud | supports private links.                                                                                              |
| tiktok     | supports videos with or without watermark, images from slideshow without watermark, and full (original) audios.      |
| threads    | supports public Threads post videos and photos.                                                                      |
| tencent video | supports public, free, non-DRM `v.qq.com/x/cover/...` and `v.qq.com/x/page/...` videos.                           |
| toutiao    | supports public Toutiao video links and quality selection from available mp4 variants.                               |
| twitter/x  | lets you pick what to save from multi-media posts. may not be 100% reliable due to current management.               |
| vimeo      | audio downloads are only available for dash.                                                                         |
| youtube    | supports videos, music, and shorts. 8K, 4K, HDR, VR, and high FPS videos. rich metadata & dubs. h264/av1/vp9 codecs. |

### partners
cobalt is sponsored by [royalehosting.net](https://royalehosting.net/?partner=cobalt), all main instances are currently hosted on their network :)

### ethics and disclaimer
cobalt is a tool for easing content downloads from internet and takes ***zero liability***. you are responsible for what you download, how you use and distribute that content. please be mindful when using content of others and always credit original creators. fair use and credits benefit everyone.

cobalt is ***NOT*** a piracy tool and cannot be used as such. it can only download free, publicly accessible content. such content can be easily downloaded through any browser's dev tools. pressing one button is easier, so i made a convenient, ad-less tool for such repeated actions.

### cobalt license
for relevant licensing information, see the [api](api/README.md) and [web](web/README.md) READMEs.
unless specified otherwise, the remainder of this repository is licensed under [AGPL-3.0](LICENSE).

## acknowledgements
### ffmpeg
cobalt heavily relies on ffmpeg for converting and merging media files. it's an absolutely amazing piece of software offered for anyone for free, yet doesn't receive as much credit as it should.

you can [support ffmpeg here](https://ffmpeg.org/donations.html)!

#### ffmpeg-static
we use [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) to get binaries for ffmpeg depending on the platform.

you can support the developer via various methods listed on their github page! (linked above)

### youtube.js
cobalt relies on [youtube.js](https://github.com/LuanRT/YouTube.js) for interacting with the innertube api, it wouldn't have been possible without it.

you can support the developer via various methods listed on their github page! (linked above)

### many others
cobalt also depends on:

- [content-disposition-header](https://www.npmjs.com/package/content-disposition-header) to simplify the provision of `content-disposition` headers.
- [cors](https://www.npmjs.com/package/cors) to manage cross-origin resource sharing within expressjs.
- [dotenv](https://www.npmjs.com/package/dotenv) to load environment variables from the `.env` file.
- [esbuild](https://www.npmjs.com/package/esbuild) to minify the frontend files.
- [express](https://www.npmjs.com/package/express) as the backbone of cobalt servers.
- [express-rate-limit](https://www.npmjs.com/package/express-rate-limit) to rate limit api endpoints.
- [hls-parser](https://www.npmjs.com/package/hls-parser) to parse `m3u8` playlists for certain services.
- [ipaddr.js](https://www.npmjs.com/package/ipaddr.js) to parse ip addresses (for rate limiting).
- [nanoid](https://www.npmjs.com/package/nanoid) to generate unique (temporary) identifiers for each requested stream.
- [node-cache](https://www.npmjs.com/package/node-cache) to cache stream info in server ram for a limited amount of time.
- [psl](https://www.npmjs.com/package/psl) as the domain name parser.
- [set-cookie-parser](https://www.npmjs.com/package/set-cookie-parser) to parse cookies that cobalt receives from certain services.
- [undici](https://www.npmjs.com/package/undici) for making http requests.
- [url-pattern](https://www.npmjs.com/package/url-pattern) to match provided links with supported patterns.

...and many other packages that these packages rely on.
