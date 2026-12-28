import type { SeoLandingLocaleContent, SeoLandingPage } from '$lib/seo/landing-pages';

// Pages for searches that no platform page answers on its own, such as
// "下载视频的网站" or "download video from link". They use the general
// downloader box, so every claim here must hold for any supported link.

type Copy = Omit<SeoLandingLocaleContent, 'disclaimer'>;

const zh = (page: Copy): SeoLandingLocaleContent => ({
    ...page,
    disclaimer:
        '仅支持下载公开可访问内容；请尊重版权与平台规则，二次创作请注明来源并获得授权。',
});

const en = (page: Copy): SeoLandingLocaleContent => ({
    ...page,
    disclaimer:
        'Only download publicly accessible content. Respect copyrights and give credit to creators.',
});

export const keywordLandingPages: SeoLandingPage[] = [
    {
        slug: 'video-download-sites',
        locales: {
            zh: zh({
                metaTitle: '下载视频的网站：粘贴链接在线解析抖音、B站、小红书 | FreeSaveVideo',
                metaDescription:
                    '找下载视频的网站？FreeSaveVideo 是一个网页版视频下载工具：粘贴抖音、B站、小红书、视频号、快手、YouTube 等网站的链接，在线解析后保存视频或音频，手机电脑浏览器都能用，不用装软件。',
                metaKeywords: [
                    '下载视频的网站',
                    '视频下载网站',
                    '在线下载视频的网站',
                    '免安装视频下载网站',
                    '视频解析网站',
                ],
                h1: '下载视频的网站：一个网页保存抖音、B站、小红书等平台的视频',
                lede: '把视频的分享链接粘贴到下面的输入框，FreeSaveVideo 会在线解析，再把视频或声音存到你的手机或电脑。抖音、B站、小红书、视频号、快手、微博、YouTube、TikTok 这些常用网站都能用，下载目录里一共列了 1100 多个网站。',
                heroTags: ['网页版，不用装软件', '抖音、小红书优先无水印', '支持合集和多个链接'],
                stepsTitle: '用这个网站下载视频的步骤',
                steps: [
                    '在 App 或网页里点“分享”，复制视频链接。整段分享文字一起复制也可以。',
                    '粘贴到上面的输入框，网站会自动识别是哪个平台的链接。',
                    '选择要视频、只要声音，还是不带声音的视频；有多个清晰度时可以先挑。',
                    '点下载，文件由浏览器保存。电脑上按 Ctrl+J 可以看到下载记录。',
                ],
                featuresTitle: 'FreeSaveVideo 能做什么',
                features: [
                    '抖音、小红书有无水印版本时，优先保存无水印的那一份。',
                    'B站合集和分P、抖音合集、YouTube 播放列表可以列出来勾选下载。',
                    '多个链接每行一个粘贴进来，按顺序排队下载。',
                    '可以只保存音频，或者保存去掉声音的视频。',
                    '手机、平板、电脑的浏览器都能直接打开使用。',
                ],
                sections: [
                    {
                        title: '挑下载视频的网站，先看这几点',
                        paragraphs: [
                            '能不能解析你要的平台：先拿一条你常看的平台链接试一下，比看介绍更准。',
                            '保存下来有没有水印：要看平台是否提供无水印版本。作者自己加在画面里的文字和标志，哪个网站都去不掉。',
                            '要不要装软件：网页版的打开就能用，适合偶尔下载；经常批量下载的话，再看它能不能处理合集和多个链接。',
                            '会不会要你的账号密码：正常的下载网站只需要视频链接。要你输入抖音、B站等平台密码的网站，不要用。',
                            '收费方式写没写清楚：FreeSaveVideo 下载前需要登录，下载会按视频时长扣积分，开始前会先检查余额并提示。',
                        ],
                    },
                    {
                        title: '哪些视频任何网站都下不了',
                        paragraphs: [
                            '私密视频、付费或会员专享内容、需要登录才能看的视频，以及加密保护的影视剧，都不能用网页工具保存。判断方法很简单：用浏览器的无痕窗口打开链接，打不开或看不了，就说明它不是公开的。',
                        ],
                    },
                ],
                faqTitle: '下载视频的网站常见问题',
                faqs: [
                    {
                        q: '需要下载安装软件吗？',
                        a: '不需要。FreeSaveVideo 是网页工具，用浏览器打开就能下载。部分网站在电脑上装了 FreeSaveVideo 浏览器插件后会更稳定，但不装也能用。',
                    },
                    {
                        q: '支持哪些网站？',
                        a: '抖音、B站、小红书、视频号、快手、微博、YouTube、TikTok、Instagram 等常用网站都有专门支持，下载目录里列出了全部 1100 多个网站。能不能下载还要看具体链接是否公开。',
                    },
                    {
                        q: '需要登录吗？要花钱吗？',
                        a: '下载前需要登录。下载会用掉积分，大约每分钟视频 2 积分，可以在账号页面查看和购买积分，也可以在“领积分”页面通过活动获得。',
                    },
                    {
                        q: '手机上能用吗？',
                        a: '可以，手机浏览器打开就能用。苹果手机如果只能预览、存不进相册，按页面提示用快捷指令保存到“照片”或“文件”。',
                    },
                    {
                        q: '为什么有的视频下载失败？',
                        a: '常见原因是视频不公开、链接过期或平台改版。从分享按钮重新复制链接，过几分钟再试；还不行可以在首页点“问题反馈”把链接发给我们。',
                    },
                ],
            }),
        },
    },
    {
        slug: 'xiaohongshu-image-download',
        locales: {
            zh: zh({
                metaTitle: '小红书图片下载 - 图文笔记整组图片、实况图在线保存 | FreeSaveVideo',
                metaDescription:
                    '小红书图片下载：粘贴小红书笔记的分享链接，在线解析图文笔记里的全部图片，可以一张张挑，也可以整组保存；实况图能存成会动的短视频。小红书提供无水印版本时优先保存，手机电脑都能用。',
                metaKeywords: [
                    '小红书图片下载',
                    '小红书图片保存',
                    '小红书图片去水印',
                    '小红书实况图下载',
                    '小红书图文下载',
                ],
                h1: '小红书图片下载：图文笔记的整组图片和实况图',
                lede: '复制小红书笔记的分享链接，粘贴到下面，网站会把笔记里的图片全部列出来。你可以只勾选想要的几张，也可以一次全部保存；实况图可以存成会动的短视频。小红书提供无水印版本时，优先保存无水印的。',
                heroTags: ['整组图片一次列出', '可挑选也可全选', '实况图存成短视频'],
                stepsTitle: '小红书图片怎么保存',
                steps: [
                    '打开那条图文笔记，点右上角的分享，选“复制链接”。',
                    '把链接粘贴到上面的输入框，整段分享文字一起粘贴也没关系。',
                    '笔记里的图片会排成一列，勾选要保存的，或者直接全选。',
                    '点下载，图片由浏览器保存；手机上可以再存到相册。',
                ],
                featuresTitle: '小红书图片下载能做什么',
                features: [
                    '一条笔记里有多张图片时，全部列出来让你挑。',
                    '只有一张图片的笔记，解析后直接保存。',
                    '实况图可以保存成会动的短视频。',
                    '小红书提供无水印版本时，优先保存无水印的。',
                    '笔记是视频的话，同一个输入框也能保存成 MP4。',
                ],
                supportedLinksTitle: '能用的小红书链接',
                supportedLinks: [
                    {
                        title: 'App 分享链接',
                        description: '在笔记里点分享、复制链接得到的短链接，或者整段分享文字。',
                    },
                    {
                        title: '电脑网页版网址',
                        description: '浏览器地址栏里 xiaohongshu.com/explore/… 的网址，要完整复制，后面的参数不能删。',
                    },
                ],
                sections: [
                    {
                        title: '为什么有的笔记只能存图片',
                        paragraphs: [
                            '有些笔记看着像视频，其实是配了音乐的图片轮播。作者上传的就是图片，所以保存下来是一组图片，没有 MP4。',
                        ],
                    },
                    {
                        title: '图片上的水印能去掉吗',
                        paragraphs: [
                            '小红书提供无水印版本时，会保存无水印的那一份。作者自己加在图片上的文字、贴纸和标志是图片的一部分，去不掉。',
                        ],
                    },
                ],
                faqTitle: '小红书图片下载常见问题',
                faqs: [
                    {
                        q: '可以一次保存一条笔记的全部图片吗？',
                        a: '可以。解析后图片会全部列出来，全选后一起下载；也可以只勾选其中几张。',
                    },
                    {
                        q: '实况图能保存吗？',
                        a: '可以。笔记里的实况图会保存成会动的短视频。',
                    },
                    {
                        q: '为什么旧链接解析不了？',
                        a: '小红书的分享链接会过期。回到那条笔记，重新点分享复制一次就好。',
                    },
                    {
                        q: '需要登录小红书吗？',
                        a: '不需要登录小红书，也不会要你的小红书密码，只要笔记是公开的。在 FreeSaveVideo 下载前需要登录 FreeSaveVideo 账号。',
                    },
                    {
                        q: '保存下来的图片能拿去商用吗？',
                        a: '图片的版权属于作者。请只保存公开笔记，自己收藏使用；要转发或商用，先征得作者同意。',
                    },
                ],
            }),
        },
    },
    {
        slug: 'download-video-from-link',
        supportedLinkFormats: [
            'A public video page URL from a supported site, such as a YouTube, TikTok, Instagram, Facebook or X post.',
            'A short share link copied from an app, such as youtu.be/… or vm.tiktok.com/….',
            'A whole share message that contains a link; the link is picked out of the text.',
            'Several links, one per line, to download them as a batch.',
        ],
        locales: {
            en: en({
                metaTitle: 'Download Video from Link: Paste a URL, Save MP4 or MP3 | FreeSaveVideo',
                metaDescription:
                    'Download a video from a link in your browser: paste a public video URL from YouTube, TikTok, Instagram, Facebook, X and other supported sites, pick video or audio, and save the file. No app to install.',
                metaKeywords: [
                    'download video from link',
                    'download video from url',
                    'video link downloader',
                    'paste link to download video',
                    'url video downloader',
                ],
                h1: 'Download Video from Link',
                lede: 'Paste the link of a public video into the box below. FreeSaveVideo reads the page behind the link and lets you save the video, only its audio, or a muted copy. It works in any modern browser on a phone or computer.',
                heroTags: ['Paste any supported link', 'Video, audio or muted', 'One link or many'],
                stepsTitle: 'How to download a video from a link',
                steps: [
                    'Open the video in its app or website and use Share > Copy link, or copy the address from the browser bar.',
                    'Paste the link into the box above. A whole share message works too; the link is picked out of the text.',
                    'Choose video, audio only, or muted video, and pick a quality when the site offers more than one.',
                    'Start the download. Your browser saves the file; press Ctrl+J on a computer to see it.',
                ],
                featuresTitle: 'What happens after you paste the link',
                features: [
                    'The link is matched to its site automatically, so you do not need to pick a platform first.',
                    'Short share links from apps are followed to the original video.',
                    'Playlist and collection links open a list so you can choose which videos to save.',
                    'Several links pasted on separate lines go into one download queue.',
                    'Audio-only downloads are available when the site provides a separate audio stream.',
                ],
                sections: [
                    {
                        title: 'Which links work',
                        paragraphs: [
                            'The link has to open a video that anyone can watch without signing in. Copy it from the video itself, not from a search result or a home feed.',
                            'Links to private, paid, members-only or DRM-protected videos cannot be downloaded by any web tool. To check, open the link in a private browser window: if the video does not play there, it is not public.',
                        ],
                    },
                    {
                        title: 'Where to find the link',
                        paragraphs: [
                            'On a phone, tap Share under the video and choose Copy link. On a computer, open the video page and copy the full address from the address bar, including everything after the question mark when the site needs it.',
                        ],
                    },
                ],
                faqTitle: 'Download video from link FAQ',
                faqs: [
                    {
                        q: 'Which sites can I paste links from?',
                        a: 'YouTube, TikTok, Instagram, Facebook, X, Reddit, Vimeo, Bilibili, Douyin and many more. The download directory lists every supported site.',
                    },
                    {
                        q: 'Can I paste more than one link?',
                        a: 'Yes. Put one link on each line. The videos are queued and downloaded one after another, and a failed item can be retried on its own.',
                    },
                    {
                        q: 'Do I need to install anything?',
                        a: 'No. Everything runs in your browser. An optional FreeSaveVideo extension for Chrome and Edge can make some sites more reliable on a computer.',
                    },
                    {
                        q: 'Do I need an account?',
                        a: 'Yes. You sign in to FreeSaveVideo before downloading, and downloads use points based on video length. Your balance is checked before a download starts.',
                    },
                    {
                        q: 'Why does my link not work?',
                        a: 'The video may be private, deleted or region-locked, or the share link may have expired. Copy a fresh link from the Share button and try again after a few minutes.',
                    },
                ],
            }),
        },
    },
    {
        slug: 'video-downloader-for-pc',
        locales: {
            en: en({
                metaTitle: 'Video Downloader for PC: No Install, Works in Chrome and Edge | FreeSaveVideo',
                metaDescription:
                    'A video downloader for PC that runs in your browser on Windows 10, Windows 11 and Mac. Paste links from YouTube, TikTok, Instagram and more, queue many at once, and save straight to a folder in Chrome or Edge.',
                metaKeywords: [
                    'video downloader for pc',
                    'video downloader for windows',
                    'video downloader for windows 10',
                    'video downloader for windows 11',
                    'pc video downloader no install',
                ],
                h1: 'Video Downloader for PC, Right in Your Browser',
                lede: 'Use FreeSaveVideo on a Windows or Mac computer without installing a program. Paste one link or a whole list, choose video or audio, and let the queue save each file, straight into a folder you pick when you use Chrome or Edge.',
                heroTags: ['Windows and Mac', 'No program to install', 'Batch queue and folder saving'],
                stepsTitle: 'How to download videos on a PC',
                steps: [
                    'Open freesavevideo.online in Chrome, Edge, Firefox or another desktop browser.',
                    'Copy video links from the sites you use and paste them into the box above, one per line.',
                    'Choose video or audio and a quality, then start the queue.',
                    'In Chrome or Edge you can pick a folder once and have every finished file saved there. In other browsers, save each finished file from the queue.',
                ],
                featuresTitle: 'Built for downloading on a computer',
                features: [
                    'Paste many links at once and follow their progress in one queue.',
                    'Save a whole batch into one folder in Chrome or Edge on the desktop.',
                    'Files with the same name are numbered instead of overwriting each other.',
                    'Playlists and collections open as a list you can tick through.',
                    'An optional browser extension for Chrome and Edge helps on sites that block normal page downloads.',
                ],
                sections: [
                    {
                        title: 'Why a browser tool instead of a desktop program',
                        paragraphs: [
                            'There is nothing to install or update, so it works the same on a work laptop, a shared PC or a Mac. It also runs on phones and tablets when you are away from your computer.',
                        ],
                    },
                    {
                        title: 'Finding your downloads on Windows',
                        paragraphs: [
                            'Press Ctrl+J in Chrome, Edge or Firefox to open the download list. Files usually land in the Downloads folder unless you chose a folder for the batch.',
                        ],
                    },
                ],
                faqTitle: 'Video downloader for PC FAQ',
                faqs: [
                    {
                        q: 'Does it work on Windows 10 and Windows 11?',
                        a: 'Yes. Any up-to-date desktop browser works. Folder saving for batches needs Chrome or Edge.',
                    },
                    {
                        q: 'Is there a program to download?',
                        a: 'No. FreeSaveVideo is a website. There is an optional browser extension for Chrome and Edge, but you can download without it.',
                    },
                    {
                        q: 'Can I download many videos at once on my PC?',
                        a: 'Yes. Paste one link per line. The queue downloads them in order, shows failures separately, and lets you retry only those.',
                    },
                    {
                        q: 'Do I need an account?',
                        a: 'Yes. You sign in before downloading, and downloads use points based on video length. Your balance is checked before a download starts.',
                    },
                    {
                        q: 'Can it save private or paid videos?',
                        a: 'No. Only videos that anyone can watch without signing in can be downloaded.',
                    },
                ],
            }),
        },
    },
];
