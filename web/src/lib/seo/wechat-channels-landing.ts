import type { SeoLandingLocaleContent, SeoLandingPage } from './landing-pages';

// Dedicated WeChat Channels (视频号) landing page. Visible copy, FAQ JSON-LD and
// HowTo JSON-LD all come from this file so the page and its structured data
// always describe the same product. Facts below mirror the API implementation
// in api/src/processing/services/wechat-channels.js: public sph share links,
// original quality preferred, then H.264, then H.265, and a direct browser
// download from the Tencent CDN (Direct Bridge, no server tunnel).

export const WECHAT_CHANNELS_SLUG = 'wechat-channels-video-downloader';
export const WECHAT_CHANNELS_REVIEWED_AT = '2026-12-02';

export type WechatChannelsUi = {
    breadcrumbHome: string;
    breadcrumbDownload: string;
    breadcrumbCurrent: string;
    eyebrow: string;
    h1Lead: string;
    h1Accent: string;
    heroChips: string[];
    formLabel: string;
    formPlaceholder: string;
    formButton: string;
    formBusy: string;
    formHint: string;
    formInvalid: string;
    formFailed: string;
    formReady: string;
    formNoscript: string;
    openDownloader: string;
    phoneAuthor: string;
    phoneCaption: string;
    fileQuality: string;
    quickAnswerLabel: string;
    reviewedLabel: string;
    linkKicker: string;
    linkTitle: string;
    linkIntro: string;
    linkSources: Array<{ title: string; body: string }>;
    anatomyLabel: string;
    anatomyParts: Array<{ part: string; note: string }>;
    stepsKicker: string;
    qualityKicker: string;
    qualityTitle: string;
    qualityIntro: string;
    qualityTiers: Array<{ name: string; body: string }>;
    routeKicker: string;
    routeTitle: string;
    routeIntro: string;
    routeNodes: Array<{ name: string; body: string }>;
    tableKicker: string;
    tableTitle: string;
    tableHead: [string, string, string];
    tableRows: Array<[string, string, string]>;
    yes: string;
    no: string;
    faqKicker: string;
    relatedTitle: string;
    articleLinkTitle: string;
    articleLinkBody: string;
    moreLinks: Array<{ href: string; label: string }>;
    finalTitle: string;
    finalBody: string;
    finalButton: string;
};

const zhContent: SeoLandingLocaleContent = {
    metaTitle: '微信视频号视频下载 - 在线保存视频号原画 MP4，无需安装 | FreeSaveVideo',
    metaDescription:
        '在线下载微信视频号视频：复制视频号分享链接（weixin.qq.com/sph/...），粘贴到 FreeSaveVideo 即可保存为 MP4，优先原画画质，浏览器直接从腾讯 CDN 下载，手机电脑都能用。',
    metaKeywords: [
        '视频号视频下载',
        '微信视频号下载',
        '视频号下载器',
        '视频号视频怎么保存到手机',
        '视频号链接下载',
        '视频号原画下载',
        '视频号 MP4 下载',
        'weixin.qq.com/sph 下载',
        'WeChat Channels video downloader',
    ],
    h1: '微信视频号视频下载',
    lede: '复制视频号的分享链接，粘贴到下方输入框，几秒内解析出可保存的 MP4。默认优先原画，视频由你的浏览器直接从腾讯 CDN 下载，不经过我们的服务器中转。',
    quickAnswer:
        '下载微信视频号视频的方法：在微信中打开视频号视频，点右上角「…」选择「复制链接」，得到形如 https://weixin.qq.com/sph/xxxx 的分享链接；把链接粘贴到 FreeSaveVideo 视频号下载页并点击解析，即可保存为 MP4 文件。仅支持公开可访问的视频，优先提供原画，其次 H.264，最后 H.265 编码版本。',
    reviewedAt: WECHAT_CHANNELS_REVIEWED_AT,
    stepsTitle: '如何下载微信视频号视频',
    steps: [
        '在手机或电脑微信中打开要保存的视频号视频，点右上角「…」，选择「复制链接」。',
        '把 weixin.qq.com/sph/... 分享链接粘贴到本页输入框，点击「解析并下载」。',
        '解析完成后会弹出下载窗口，浏览器直接从腾讯 CDN 保存 MP4；文件名包含视频标题和作者。',
    ],
    featuresTitle: '视频号下载功能',
    features: [
        '支持视频号分享链接 weixin.qq.com/sph/... 与 channels.weixin.qq.com/finder-preview/pages/sph?id=... 预览链接。',
        '自动选择最佳可用版本：原画优先，其次 H.264，最后 H.265，统一保存为 MP4。',
        '浏览器直连腾讯 CDN 下载，视频流不经过 FreeSaveVideo 服务器。',
        '直连受限时可改用 FreeSaveVideo 浏览器扩展，或在新标签页打开源地址另存。',
        '无需安装微信 PC 客户端或抓包工具，手机和电脑浏览器均可使用。',
    ],
    faqTitle: '视频号下载常见问题',
    faqs: [
        {
            q: '视频号视频怎么下载到手机？',
            a: '在微信里打开视频号视频，点右上角「…」选择「复制链接」，然后用手机浏览器打开 FreeSaveVideo 视频号下载页，粘贴链接并点击解析。下载窗口出现后保存 MP4，iPhone 会存到「文件」App，安卓一般在「下载」目录。',
        },
        {
            q: '视频号的分享链接在哪里复制？',
            a: '打开视频后点右上角「…」，在分享菜单里选择「复制链接」，得到 https://weixin.qq.com/sph/ 开头的地址。如果菜单里没有「复制链接」，通常是作者或微信没有开放外链分享，这类视频暂时无法解析。',
        },
        {
            q: '下载的视频号视频是什么画质？',
            a: 'FreeSaveVideo 会优先选择原画版本；没有原画时选择 H.264 编码版本（兼容性最好）；再没有才使用 H.265 版本。实际分辨率取决于作者上传的源文件。',
        },
        {
            q: '下载视频号视频需要登录微信或安装软件吗？',
            a: '不需要登录微信，也不需要安装微信 PC 客户端、抓包工具或 App，浏览器打开网页即可使用。下载时可能需要按提示登录 FreeSaveVideo 账号并消耗积分或会员额度。',
        },
        {
            q: '视频会经过 FreeSaveVideo 的服务器吗？',
            a: '不会。服务器只负责解析出视频号的源视频地址，实际的视频文件由你的浏览器直接从腾讯 CDN 下载。',
        },
        {
            q: '为什么提示解析失败？',
            a: '常见原因有：链接不是视频号分享链接、视频已删除或设为私密、仅好友可见、链接已过期，或网络暂时受限。请确认在未登录的浏览器中也能打开该链接后再试。',
        },
        {
            q: '视频号直播和公众号文章里的视频可以下载吗？',
            a: '视频号直播不支持。公众号文章（mp.weixin.qq.com/s/...）中的视频请使用「微信公众号文章视频下载」页面，它能识别文章里的多个视频并让你勾选下载。',
        },
        {
            q: '下载后可以重新发布或商用吗？',
            a: '下载不会改变视频的版权归属。请只保存你拥有或获得授权的内容，转载、二次剪辑或商用前请先取得作者许可。',
        },
    ],
    disclaimer:
        'FreeSaveVideo 与微信、腾讯无关联。请仅下载你拥有或已获授权的公开内容，并遵守视频号的使用规则与当地法律。',
};

const enContent: SeoLandingLocaleContent = {
    metaTitle: 'WeChat Channels Video Downloader - Save Original-Quality MP4 Online | FreeSaveVideo',
    metaDescription:
        'Download public WeChat Channels (视频号) videos as MP4 in your browser. Paste a weixin.qq.com/sph/ share link; original quality is preferred and the file downloads directly from the Tencent CDN.',
    metaKeywords: [
        'WeChat Channels video downloader',
        'download WeChat Channels video',
        'WeChat Channels to MP4',
        'save WeChat video',
        'weixin.qq.com/sph downloader',
        'Weixin Channels download',
        '视频号视频下载',
    ],
    h1: 'WeChat Channels Video Downloader',
    lede: 'Copy a WeChat Channels share link, paste it below and get a saveable MP4 in seconds. Original quality is preferred, and your browser downloads the file straight from the Tencent CDN instead of through our servers.',
    quickAnswer:
        'To download a WeChat Channels video, open it in WeChat, tap the "…" menu, choose "Copy Link" to get a https://weixin.qq.com/sph/… share link, then paste that link into the FreeSaveVideo WeChat Channels downloader. Public videos are saved as MP4; the original-quality version is preferred, then H.264, then H.265.',
    reviewedAt: WECHAT_CHANNELS_REVIEWED_AT,
    stepsTitle: 'How to download a WeChat Channels video',
    steps: [
        'Open the WeChat Channels video in the WeChat app or desktop client, tap the "…" menu and choose "Copy Link".',
        'Paste the weixin.qq.com/sph/… share link into the box on this page and select "Parse & download".',
        'A download window opens and your browser saves the MP4 directly from the Tencent CDN, named after the video title and creator.',
    ],
    featuresTitle: 'WeChat Channels downloader features',
    features: [
        'Accepts weixin.qq.com/sph/… share links and channels.weixin.qq.com/finder-preview/pages/sph?id=… preview links.',
        'Picks the best available rendition automatically: original first, then H.264, then H.265, saved as MP4.',
        'Your browser downloads from the Tencent CDN directly; the video stream never passes through FreeSaveVideo.',
        'If a direct save is blocked, use the FreeSaveVideo browser extension or open the source link in a new tab.',
        'No WeChat desktop client, packet sniffer or app install required, on mobile or desktop.',
    ],
    faqTitle: 'WeChat Channels download FAQ',
    faqs: [
        {
            q: 'How do I download a WeChat Channels video to my phone?',
            a: 'Open the video in WeChat, tap "…" and choose "Copy Link". Then open the FreeSaveVideo WeChat Channels downloader in your phone browser, paste the link and parse it. Save the MP4 from the download window: iPhone stores it in the Files app, Android usually in Downloads.',
        },
        {
            q: 'Where do I find the WeChat Channels share link?',
            a: 'Tap the "…" menu on the video and pick "Copy Link" to get an address starting with https://weixin.qq.com/sph/. If "Copy Link" is missing, the creator or WeChat has not enabled external sharing and the video cannot be parsed.',
        },
        {
            q: 'What quality do downloaded WeChat Channels videos have?',
            a: 'FreeSaveVideo prefers the original-quality rendition, falls back to H.264 (the most compatible codec) and then to H.265. The final resolution depends on what the creator uploaded.',
        },
        {
            q: 'Do I need to sign in to WeChat or install software?',
            a: 'No WeChat sign-in, desktop client, packet sniffer or app is needed; the downloader runs in your browser. You may be asked to sign in to FreeSaveVideo, and points or membership usage may apply.',
        },
        {
            q: 'Does the video pass through FreeSaveVideo servers?',
            a: 'No. The server only resolves the source video address. Your browser downloads the actual file directly from the Tencent CDN.',
        },
        {
            q: 'Why does parsing fail?',
            a: 'Common causes are a link that is not a Channels share link, a deleted, private or friends-only video, an expired link, or a temporary network restriction. Check that the link opens in a signed-out browser, then try again.',
        },
        {
            q: 'Can I download WeChat Channels livestreams or Official Account article videos?',
            a: 'Livestreams are not supported. For videos embedded in Official Account articles (mp.weixin.qq.com/s/…), use the WeChat article video downloader, which detects every video in the article and lets you pick which ones to save.',
        },
        {
            q: 'Can I repost or use the downloaded video commercially?',
            a: 'Downloading does not change who owns the video. Save only content you own or have permission to use, and get the creator’s consent before reposting, remixing or commercial use.',
        },
    ],
    disclaimer:
        'FreeSaveVideo is not affiliated with WeChat or Tencent. Download only public content you own or have permission to save, and follow WeChat’s terms and local law.',
};

export const wechatChannelsLanding: SeoLandingPage = {
    slug: WECHAT_CHANNELS_SLUG,
    locales: { zh: zhContent, en: enContent },
    supportedLinkFormats: [
        'https://weixin.qq.com/sph/SHARE_ID',
        'https://channels.weixin.qq.com/finder-preview/pages/sph?id=SHARE_ID',
    ],
};

const zhUi: WechatChannelsUi = {
    breadcrumbHome: '首页',
    breadcrumbDownload: '下载',
    breadcrumbCurrent: '视频号下载',
    eyebrow: '视频号 · 竖屏好内容，留一份在本地',
    h1Lead: '微信视频号',
    h1Accent: '视频下载',
    heroChips: ['原画优先', 'MP4 保存', '无需安装', '手机电脑通用'],
    formLabel: '粘贴视频号分享链接',
    formPlaceholder: 'https://weixin.qq.com/sph/...',
    formButton: '解析并下载',
    formBusy: '解析中…',
    formHint: '支持 weixin.qq.com/sph/ 与 channels.weixin.qq.com 预览链接。按提示登录后可能消耗积分或会员额度。',
    formInvalid: '请输入视频号分享链接，例如 https://weixin.qq.com/sph/xxxx',
    formFailed: '暂时无法解析这个视频，请确认它是公开视频后重试。',
    formReady: '已就绪，请在弹出的下载窗口中保存 MP4。',
    formNoscript: '请启用 JavaScript 后解析，或前往',
    openDownloader: '打开下载器',
    phoneAuthor: '@视频号作者',
    phoneCaption: '把喜欢的竖屏瞬间存下来',
    fileQuality: '原画 · MP4',
    quickAnswerLabel: '一句话回答',
    reviewedLabel: '最后核对',
    linkKicker: '第一步最关键',
    linkTitle: '先拿到正确的分享链接',
    linkIntro: '视频号视频只能通过分享链接解析。下面三种入口任选其一，拿到的都是同一种链接。',
    linkSources: [
        { title: '手机微信', body: '打开视频 → 点右上角「…」→「复制链接」。' },
        { title: '电脑微信', body: '在视频号窗口里点「…」或右键 →「复制链接」。' },
        { title: '朋友发来的', body: '聊天里长按视频号卡片，转发到浏览器或复制其中的链接。' },
    ],
    anatomyLabel: '一条有效链接长这样',
    anatomyParts: [
        { part: 'https://weixin.qq.com', note: '微信官方域名' },
        { part: '/sph/', note: '视频号分享路径' },
        { part: 'A1b2C3d4', note: '视频的分享 ID' },
    ],
    stepsKicker: '三步完成',
    qualityKicker: '画质说明',
    qualityTitle: '自动挑最好的那一版',
    qualityIntro: '同一条视频号视频，腾讯往往会准备多个版本。FreeSaveVideo 按下面的顺序挑选，你不需要手动选择。',
    qualityTiers: [
        { name: '原画', body: '作者上传的最高画质版本，有就优先用它。' },
        { name: 'H.264', body: '兼容性最好的编码，几乎所有手机、电脑和剪辑软件都能直接播放。' },
        { name: 'H.265', body: '体积更小的编码，作为最后的备选；少数老设备可能需要转码。' },
    ],
    routeKicker: '下载路径',
    routeTitle: '视频不绕路，也不经过我们',
    routeIntro: '解析和下载是分开的两步：服务器只返回源地址，文件从腾讯 CDN 直接到你的设备。',
    routeNodes: [
        { name: '解析', body: 'FreeSaveVideo 读取分享链接，找到源视频地址。' },
        { name: '腾讯 CDN', body: '视频文件始终存放在源站，由浏览器直接请求。' },
        { name: '你的设备', body: '浏览器保存 MP4；直连受限时可用扩展或新标签页另存。' },
    ],
    tableKicker: '能做什么',
    tableTitle: '支持范围一览',
    tableHead: ['场景', '是否支持', '说明'],
    tableRows: [
        ['公开视频号短视频', 'yes', '分享链接可直接解析为 MP4。'],
        ['channels.weixin.qq.com 预览链接', 'yes', '带 id 参数的预览页同样支持。'],
        ['公众号文章内的视频', 'yes', '请使用公众号文章视频下载页，支持多视频勾选。'],
        ['仅好友可见 / 私密视频', 'no', '需要登录才能看的内容无法解析。'],
        ['视频号直播、回放', 'no', '直播流暂不支持。'],
        ['已删除或过期链接', 'no', '源站已无文件，无法下载。'],
    ],
    yes: '支持',
    no: '不支持',
    faqKicker: '常见问题',
    relatedTitle: '相关下载工具',
    articleLinkTitle: '微信公众号文章视频下载',
    articleLinkBody: '粘贴 mp.weixin.qq.com 文章链接，自动识别文章里的多个视频，勾选后批量保存。',
    moreLinks: [
        { href: '/zh/download/douyin-no-watermark', label: '抖音无水印下载' },
        { href: '/zh/download/xiaohongshu-video-download', label: '小红书视频下载' },
        { href: '/zh/download/bilibili-video-download', label: '哔哩哔哩视频下载' },
        { href: '/zh/download', label: '全部平台' },
    ],
    finalTitle: '链接已经复制好了？',
    finalBody: '回到顶部粘贴，几秒后就能保存。',
    finalButton: '去粘贴链接',
};

const enUi: WechatChannelsUi = {
    breadcrumbHome: 'Home',
    breadcrumbDownload: 'Download',
    breadcrumbCurrent: 'WeChat Channels',
    eyebrow: 'WeChat Channels · keep the vertical videos you love',
    h1Lead: 'WeChat Channels',
    h1Accent: 'video downloader',
    heroChips: ['Original quality first', 'Saved as MP4', 'No install', 'Mobile & desktop'],
    formLabel: 'Paste a WeChat Channels share link',
    formPlaceholder: 'https://weixin.qq.com/sph/...',
    formButton: 'Parse & download',
    formBusy: 'Parsing…',
    formHint: 'Accepts weixin.qq.com/sph/ and channels.weixin.qq.com preview links. Sign in when prompted; points or membership usage may apply.',
    formInvalid: 'Enter a WeChat Channels share link such as https://weixin.qq.com/sph/xxxx',
    formFailed: 'Could not parse this video. Check that it is public and try again.',
    formReady: 'Ready. Save the MP4 from the download window.',
    formNoscript: 'Enable JavaScript to parse links, or go to the',
    openDownloader: 'Open downloader',
    phoneAuthor: '@channels_creator',
    phoneCaption: 'Keep the moments worth rewatching',
    fileQuality: 'Original · MP4',
    quickAnswerLabel: 'Quick answer',
    reviewedLabel: 'Last reviewed',
    linkKicker: 'The step that matters most',
    linkTitle: 'Get the right share link first',
    linkIntro: 'WeChat Channels videos are parsed from their share link. Any of these entry points gives you the same kind of link.',
    linkSources: [
        { title: 'WeChat on mobile', body: 'Open the video → tap "…" in the top-right → "Copy Link".' },
        { title: 'WeChat on desktop', body: 'In the Channels window click "…" or right-click → "Copy Link".' },
        { title: 'Sent by a friend', body: 'Long-press the Channels card in chat and open or copy its link.' },
    ],
    anatomyLabel: 'A valid link looks like this',
    anatomyParts: [
        { part: 'https://weixin.qq.com', note: 'Official WeChat domain' },
        { part: '/sph/', note: 'Channels share path' },
        { part: 'A1b2C3d4', note: 'The video share ID' },
    ],
    stepsKicker: 'Three steps',
    qualityKicker: 'About quality',
    qualityTitle: 'The best rendition, picked for you',
    qualityIntro: 'Tencent often prepares several renditions of the same Channels video. FreeSaveVideo picks them in this order, so you never have to choose.',
    qualityTiers: [
        { name: 'Original', body: 'The highest-quality version the creator uploaded. Used whenever it exists.' },
        { name: 'H.264', body: 'The most compatible codec; plays on virtually every phone, computer and editor.' },
        { name: 'H.265', body: 'A smaller file, used as the last fallback. A few older devices may need to convert it.' },
    ],
    routeKicker: 'Download path',
    routeTitle: 'No detours, and not through us',
    routeIntro: 'Parsing and downloading are separate: the server only returns the source address, and the file travels from the Tencent CDN to your device.',
    routeNodes: [
        { name: 'Parse', body: 'FreeSaveVideo reads the share link and finds the source video address.' },
        { name: 'Tencent CDN', body: 'The file stays on the source CDN and is requested by your browser.' },
        { name: 'Your device', body: 'The browser saves the MP4; if blocked, use the extension or a new tab.' },
    ],
    tableKicker: 'What works',
    tableTitle: 'Support at a glance',
    tableHead: ['Case', 'Supported', 'Notes'],
    tableRows: [
        ['Public Channels short videos', 'yes', 'Share links parse straight to MP4.'],
        ['channels.weixin.qq.com preview links', 'yes', 'Preview pages with an id parameter also work.'],
        ['Videos in Official Account articles', 'yes', 'Use the article video downloader, with multi-video selection.'],
        ['Friends-only or private videos', 'no', 'Content that requires signing in cannot be parsed.'],
        ['Channels livestreams and replays', 'no', 'Live streams are not supported.'],
        ['Deleted or expired links', 'no', 'The source file no longer exists.'],
    ],
    yes: 'Yes',
    no: 'No',
    faqKicker: 'FAQ',
    relatedTitle: 'Related downloaders',
    articleLinkTitle: 'WeChat Official Account article video downloader',
    articleLinkBody: 'Paste an mp.weixin.qq.com article link to detect every embedded video and save the ones you pick.',
    moreLinks: [
        { href: '/en/download/tiktok-no-watermark', label: 'TikTok without watermark' },
        { href: '/en/download/instagram-video-download', label: 'Instagram downloader' },
        { href: '/en/download/youtube-download', label: 'YouTube downloader' },
        { href: '/en/download', label: 'All platforms' },
    ],
    finalTitle: 'Got the link copied?',
    finalBody: 'Paste it at the top and save the video in seconds.',
    finalButton: 'Paste your link',
};

export const getWechatChannelsUi = (lang: string): WechatChannelsUi => (lang === 'zh' ? zhUi : enUi);
