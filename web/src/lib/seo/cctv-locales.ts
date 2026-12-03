import type { SeoLandingLocaleContent } from './landing-pages';
import { getDownloadEvidence } from './download-evidence';

// CCTV (央视网) and 12371.cn (共产党员网) landing page. Facts mirror the API in
// api/src/processing/services/cctv.js: dated `.shtml` video and article pages
// on any cctv.com / cctv.cn subdomain and on 12371.cn, every embedded video
// on a page becomes a choice, and the public unencrypted HLS stream is
// remuxed into MP4 on the server. Encrypted CCTV renditions are not used, so
// the sample check on 2026-12-03 only reached 480x270 - do not promise HD.

const evidence = getDownloadEvidence('cctv')!;
const REVIEWED_AT = evidence.checkedAt;
const SAMPLE_12371 = 'https://www.12371.cn/2026/10/30/VIDE1793354041360895.shtml';

const zh: SeoLandingLocaleContent = {
    metaTitle: '央视网视频下载 - CCTV 与共产党员网视频保存为 MP4 | FreeSaveVideo',
    metaDescription:
        '在线下载央视网（tv.cctv.com、news.cctv.com）和共产党员网（12371.cn）的公开视频：粘贴视频页面链接，自动识别页面内的视频，处理后保存为 MP4，无需安装软件。',
    metaKeywords: [
        '央视网视频下载',
        'CCTV视频下载',
        '央视视频怎么下载',
        'tv.cctv.com 视频下载',
        '央视新闻视频下载',
        '共产党员网视频下载',
        '12371视频下载',
        '央视网视频保存 MP4',
    ],
    h1: '央视网与共产党员网视频下载',
    lede: '复制央视网或共产党员网的视频页面链接，粘贴到这里即可。页面里如果有多个视频，会让你先勾选；处理完成后保存为 MP4，用任意播放器都能打开。',
    heroTags: ['央视网 tv / news 频道', '共产党员网 12371.cn', '多视频页面可勾选', 'MP4 保存'],
    quickAnswer:
        '下载央视网视频的方法：在浏览器里打开央视网（如 tv.cctv.com、news.cctv.com）或共产党员网（www.12371.cn）的视频页面，复制地址栏中以 .shtml 结尾的完整链接，粘贴到 FreeSaveVideo 央视网视频下载页并点击「解析并下载」。页面内有多个视频时先勾选需要的，处理完成后保存为 MP4。清晰度取决于央视网公开提供的版本，部分视频只有标清。',
    reviewedAt: REVIEWED_AT,
    supportedLinksTitle: '复制视频所在的那一页',
    supportedLinks: [
        { title: '央视网点播页', description: '在 tv.cctv.com 打开节目或单集，复制以 VIDE 开头、.shtml 结尾的页面地址。地址后面带的 ?spm= 参数可以保留。' },
        { title: '央视新闻等文章页', description: 'news.cctv.com 等频道的文章里常嵌有一个或多个视频。粘贴文章地址后，会列出页面内识别到的每个视频供你勾选。' },
        { title: '共产党员网视频页', description: 'www.12371.cn 的视频页同样使用央视网播放器，复制 VIDE 开头的页面地址即可；没有内嵌视频的纯文字文章无法解析。' },
    ],
    stepsTitle: '如何下载央视网视频',
    steps: [
        '在电脑或手机浏览器中打开央视网或共产党员网的视频页面，复制地址栏中的完整链接。',
        '把链接粘贴到本页输入框，点击「解析并下载」；页面有多个视频时，在弹出窗口中勾选需要的视频。',
        '等待下载队列处理完成后保存 MP4，文件一般在浏览器的「下载」目录或手机的「文件」App 中。',
    ],
    featuresTitle: '你会得到什么',
    features: [
        '支持 tv.cctv.com、news.cctv.com 等央视网频道，以及 cctv.cn 和共产党员网 12371.cn 的视频页面。',
        '一个页面内嵌多个视频时，逐个列出并可勾选下载。',
        '服务器把央视网公开的分段流（HLS）合并为可直接播放的 MP4，保留原有画面和声音。',
        '清晰度取决于央视网公开提供的版本；加密的高清版本不在支持范围内。',
    ],
    sections: [
        {
            title: '为什么有的视频只有标清',
            paragraphs: [
                '央视网对外公开的免加密视频流，很多只提供 480×270 左右的标清版本；更高清晰度通常使用央视网自己的加密流，只能在官方播放器里观看。FreeSaveVideo 不破解加密，所以下载结果就是公开流里最好的那一档。',
                `我们的抽样核对（${REVIEWED_AT}）：一条 1 分 21 秒的 tv.cctv.com 公开视频完整合并为 MP4，大小 4,601,489 字节，H.264 480×270 画面加 AAC 立体声，音画均可正常解码；一条 12371.cn 视频页也能正常解析出视频流。这只是本地抽样，不代表每个页面都能成功，也不是通过线上网站完整下载的测试。`,
            ],
        },
        {
            title: '处理需要一点时间',
            paragraphs: [
                '央视网视频以很多小分段的形式传输，需要先合并成一个完整的 MP4 文件。视频越长等待越久，几十分钟的节目也可能需要几分钟。',
                '处理期间请保持页面打开。任务出现在下载队列里只表示已经开始，不代表文件已经保存到你的设备上。超过时长上限的超长视频会提示过长，无法处理。',
            ],
        },
    ],
    faqTitle: '央视网视频下载常见问题',
    faqs: [
        { q: '央视网的视频怎么下载到电脑或手机？', a: '在浏览器打开央视网视频页面，复制地址栏里的完整链接，粘贴到本页并点击「解析并下载」，处理完成后保存 MP4。电脑上一般在「下载」文件夹，iPhone 在「文件」App，安卓在「下载」目录。' },
        { q: '共产党员网（12371.cn）的视频可以下载吗？', a: '可以。共产党员网的视频页使用央视网播放器，复制 www.12371.cn 上 VIDE 开头、.shtml 结尾的视频页地址即可。没有内嵌视频的纯文字文章会提示无法解析。' },
        { q: '一篇新闻里有好几个视频怎么办？', a: '粘贴文章页地址后，会列出页面内识别到的每个视频（带标题和封面），勾选需要的即可，不必逐个找视频地址。' },
        { q: '下载的视频是高清的吗？', a: '不一定。下载结果来自央视网公开的免加密视频流，很多视频只有 480×270 左右的标清版本。央视网的加密高清流不在支持范围内，选择更高画质也无法生成源站没有提供的清晰度。' },
        { q: '央视直播、CCTV 频道直播可以录制吗？', a: '不支持。本页只处理已发布的点播视频页面，频道直播、栏目首页和节目列表都无法下载。' },
        { q: '为什么提示解析失败或找不到视频？', a: '常见原因有：链接不是具体视频页（例如栏目首页）、页面里没有视频、视频已下线、视频超过时长上限，或者网络暂时受限。请确认该页面在浏览器中能正常播放，再复制完整链接重试。' },
        { q: '下载后可以重新发布或商用吗？', a: '下载不会改变视频的版权归属。央视网内容受版权保护，请仅用于个人学习、存档等合理用途，转载或商用前请取得权利方授权。' },
    ],
    sources: [
        { title: 'tv.cctv.com 抽样视频页', href: evidence.sourceUrl, note: `${REVIEWED_AT} 完整合并为 MP4 并解码核对，结果见上文；这不是成功率统计。` },
        { title: 'www.12371.cn 抽样视频页', href: SAMPLE_12371, note: `${REVIEWED_AT} 本地解析核对，确认能取得公开视频流；公开流同样为 480×270。` },
    ],
    disclaimer:
        'FreeSaveVideo 与央视网、中央电视台、共产党员网均无关联。请仅保存公开内容并用于合理用途，遵守相关版权规定与当地法律。加密、已下线或需要登录的视频无法下载。',
};

const en: SeoLandingLocaleContent = {
    metaTitle: 'CCTV Video Downloader - Save CCTV and 12371.cn Videos as MP4 | FreeSaveVideo',
    metaDescription:
        'Download public videos from CCTV (tv.cctv.com, news.cctv.com) and 12371.cn as MP4. Paste the video page link, pick from the videos on the page and save the processed file.',
    metaKeywords: ['cctv video downloader', 'download cctv video', 'tv.cctv.com download', 'cctv news video download', '12371.cn video download', '央视网视频下载'],
    h1: 'Save a CCTV video as an MP4',
    lede: 'Paste the link to a video page on CCTV or 12371.cn. When the page holds several videos you choose which ones to keep; each is processed into an MP4 you can open in any player.',
    heroTags: ['tv.cctv.com and news.cctv.com', '12371.cn video pages', 'Pick from multi-video pages', 'MP4 output'],
    quickAnswer:
        'To download a CCTV video, open the video page on tv.cctv.com, news.cctv.com or www.12371.cn, copy the full address ending in .shtml, paste it into the FreeSaveVideo CCTV downloader and start the download. If the page has several videos, select the ones you need; each is saved as MP4. Quality depends on the public CCTV stream, and some videos are only available in standard definition.',
    reviewedAt: REVIEWED_AT,
    supportedLinksTitle: 'Copy the page the video plays on',
    supportedLinks: [
        { title: 'A CCTV on-demand page', description: 'Open a programme or episode on tv.cctv.com and copy the page address that starts with VIDE and ends in .shtml. A trailing ?spm= parameter can stay.' },
        { title: 'A news article page', description: 'Articles on news.cctv.com and other CCTV channels often embed one or more videos. Paste the article address to list every video found on it.' },
        { title: 'A 12371.cn video page', description: 'Video pages on www.12371.cn use the CCTV player. Copy the VIDE page address; text-only articles without an embedded video cannot be parsed.' },
    ],
    stepsTitle: 'From a CCTV page to a local file',
    steps: [
        'Open the CCTV or 12371.cn video page in your browser and copy the full address from the address bar.',
        'Paste the link above and start the download. On a page with several videos, select the ones you need.',
        'Wait for the queue to finish processing, then save the MP4. Your browser decides the folder, usually Downloads.',
    ],
    featuresTitle: 'What you get',
    features: [
        'Video pages on tv.cctv.com, news.cctv.com and other CCTV channels, cctv.cn and 12371.cn.',
        'Every video embedded on one page, listed separately so you can choose.',
        'The public segmented (HLS) stream joined into a playable MP4 with its original picture and sound.',
        'Quality limited to the public CCTV stream; encrypted HD renditions are not supported.',
    ],
    sections: [
        {
            title: 'Why some videos are standard definition',
            paragraphs: [
                'Many public, unencrypted CCTV streams only offer about 480x270. Higher renditions usually use CCTV’s own encrypted streams, which play in the official player only. FreeSaveVideo does not break that encryption, so the result is the best public rendition.',
            ],
        },
        { title: 'What we checked', paragraphs: [evidence.summary, evidence.scope] },
        {
            title: 'Processing takes a little while',
            paragraphs: [
                'CCTV delivers video as many small segments that must be joined into one MP4. Longer programmes take longer; a programme of several tens of minutes can need a few minutes. Keep the page open until the file is ready to save. Very long videos above the duration limit are rejected.',
            ],
        },
    ],
    faqTitle: 'Questions before you save',
    faqs: [
        { q: 'How do I download a video from CCTV?', a: 'Open the video page, copy the full address from the address bar, paste it above and start the download. When processing finishes, save the MP4 from the queue; on a phone check the browser downloads or Files app.' },
        { q: 'Does it work with 12371.cn?', a: 'Yes. 12371.cn video pages use the CCTV player. Copy a www.12371.cn page address that starts with VIDE and ends in .shtml. Text-only articles without a video cannot be parsed.' },
        { q: 'What if a news article has several videos?', a: 'Paste the article address. Each video found on the page is listed with its title and thumbnail so you can pick the ones you need.' },
        { q: 'Will the download be in HD?', a: 'Not necessarily. Results come from the public unencrypted CCTV stream, and many videos only offer about 480x270. Encrypted HD streams are not supported, and a higher quality setting cannot create a resolution the source does not expose.' },
        { q: 'Can I record CCTV live channels?', a: 'No. This page handles published on-demand video pages. Live channels, programme home pages and episode lists are not supported.' },
        { q: 'Why does a CCTV link fail?', a: 'The link may be a programme home page rather than a video page, the page may have no video, the video may have been removed or exceed the duration limit, or the network may be temporarily restricted. Check that the page plays in your browser and retry with its full address.' },
    ],
    sources: [
        { title: 'Public tv.cctv.com sample used for our check', href: evidence.sourceUrl, note: 'One complete stream remux; see What we checked. This is not a success-rate measurement.' },
        { title: 'Public 12371.cn sample', href: SAMPLE_12371, note: `Parsed locally on ${REVIEWED_AT} to confirm a public stream was returned; its public stream was also 480x270.` },
    ],
    disclaimer:
        'FreeSaveVideo is not affiliated with CCTV, China Media Group or 12371.cn. Save only public content for permitted uses and follow copyright rules and local law. Encrypted, removed or account-only videos cannot be downloaded.',
};

export const cctvSeoLocales: Record<string, SeoLandingLocaleContent> = { zh, en };
