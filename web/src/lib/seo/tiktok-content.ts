import type { SeoLandingLocaleContent } from './landing-pages';

export const tiktokContentLanguages = ['en', 'zh'] as const;
export const tiktokLandingSlugs = ['tiktok-no-watermark', 'tiktok-collection-download', 'tiktok-mp3-download'] as const;
export const isTiktokLanding = (slug: string): boolean => tiktokLandingSlugs.some(value => value === slug);

type Content = Partial<SeoLandingLocaleContent> & {
    metaTitle: string;
    metaDescription: string;
    lede: string;
    stepsTitle: string;
    steps: string[];
    featuresTitle: string;
    features: string[];
    faqTitle: string;
    faqs: Array<{ q: string; a: string }>;
};
type GuideContent = Content & { sections: Array<{ title: string; paragraphs: string[] }> };
type Lang = (typeof tiktokContentLanguages)[number];

const isContentLanguage = (lang: string): lang is Lang => tiktokContentLanguages.some(value => value === lang);

const landings: Record<string, Record<Lang, Content>> = {
    'tiktok-no-watermark': {
        en: {
            metaTitle: 'TikTok Video Downloader Without Watermark | FreeSaveVideo',
            metaDescription: 'Save a TikTok as MP4 without the moving logo when TikTok has a clean copy, or keep the pictures from a photo post. Paste the share link to start.',
            h1: 'TikTok Video Downloader Without Watermark',
            lede: 'Paste a TikTok link and save the video without the logo that jumps around the screen, or the pictures if it is a photo post.',
            heroTags: ['Videos', 'Photo posts', 'Short share links'],
            facts: ['The logo TikTok adds is gone whenever TikTok keeps a clean copy of the video. That is the case for most public videos, but not for all of them.'],
            stepsTitle: 'How to save a TikTok',
            steps: [
                'In TikTok, tap Share, then Copy link.',
                'Paste the link above and start the download.',
                'Save the video. For a photo post, tick the pictures you want.',
            ],
            featuresTitle: 'If the video plays but does not save',
            features: [
                'Some browsers block saving straight from TikTok. On a computer, the FreeSaveVideo extension usually gets around that.',
                'On a phone, open the video from the dialog and use your browser’s own save or share menu.',
            ],
            faqTitle: 'Questions about saving TikToks',
            faqs: [
                { q: 'Which TikTok links can I paste?', a: 'Links to one post: tiktok.com/@name/video/…, photo posts, and the short vm.tiktok.com and vt.tiktok.com links. A profile or a search page does not say which video you mean.' },
                { q: 'Is the watermark always gone?', a: 'No. It depends on whether TikTok has a clean copy. A logo the creator edited into the video stays in any case.' },
                { q: 'Do photo posts become a video?', a: 'No, you get the pictures as separate files, without the music.' },
                { q: 'Can I save a private TikTok?', a: 'No. The post has to open for people who are not logged in.' },
            ],
        },
        zh: {
            metaTitle: 'TikTok 无水印视频下载 | FreeSaveVideo',
            metaDescription: '粘贴 TikTok 分享链接，保存没有跳动水印的 MP4；图集帖子可以挑图片保存。支持单条视频、图集和 vm.tiktok.com、vt.tiktok.com 短链接。能否去水印要看 TikTok 有没有干净的版本。',
            h1: 'TikTok 无水印视频下载',
            lede: '粘贴 TikTok 链接，保存没有跳动标志的视频。如果是图集，就直接保存图片。',
            heroTags: ['视频', '图集', '分享短链接'],
            facts: ['只要 TikTok 有干净的版本，保存下来就没有它加的标志。大部分公开视频都有，但不是每一条。'],
            stepsTitle: '怎么保存 TikTok 视频',
            steps: ['在 TikTok 里点“分享”，再点“复制链接”。', '把链接粘贴到上面，开始下载。', '保存视频。图集可以勾选要哪几张。'],
            featuresTitle: '能播放却保存不了？',
            features: ['有些浏览器不让直接从 TikTok 保存。电脑上装 FreeSaveVideo 扩展，通常就能存下来。', '手机上可以从弹窗打开视频，再用浏览器自带的下载或分享菜单保存。'],
            faqTitle: '保存 TikTok 的常见问题',
            faqs: [
                { q: '哪些 TikTok 链接能用？', a: '单条视频（tiktok.com/@用户名/video/…）、图集，以及 vm.tiktok.com、vt.tiktok.com 短链接。个人主页和搜索页不行，因为看不出你要的是哪一条。' },
                { q: '水印一定能去掉吗？', a: '不一定，要看 TikTok 有没有干净的版本。作者自己剪进画面的标志去不掉。' },
                { q: '图集会变成视频吗？', a: '不会，保存的是一张张图片，不带音乐。' },
                { q: '私密视频能下载吗？', a: '不能。视频要在没有登录的情况下也能打开。' },
            ],
        },
    },
    'tiktok-collection-download': {
        en: {
            metaTitle: 'TikTok Playlist Downloader | FreeSaveVideo',
            metaDescription: 'Open a public TikTok playlist, tick the videos you want and download them in one go. You can also paste a list of TikTok links, one per line.',
            h1: 'TikTok Playlist Downloader',
            lede: 'Paste the link of a public TikTok playlist and choose the videos you want. There is no need to copy each link.',
            heroTags: ['Public playlists', 'Several links', 'Pick what you need'],
            facts: ['No playlist? Paste several TikTok links instead, one per line. They are downloaded one after another.'],
            stepsTitle: 'How to download a TikTok playlist',
            steps: [
                'Open the playlist in TikTok and copy its link.',
                'Paste it above to see the videos inside.',
                'Untick the ones you do not need and start.',
            ],
            featuresTitle: 'What to expect',
            features: [
                'Each video is saved as its own file, named after its title. If one fails, repeat just that one.',
                'If your browser refuses to save files straight from TikTok, the FreeSaveVideo extension for computers can help.',
            ],
            faqTitle: 'Questions about TikTok playlists',
            faqs: [
                { q: 'Can I download every video from a profile?', a: 'Not from the profile link. Use a playlist the creator made, or paste the links of the videos you want.' },
                { q: 'Why are there fewer videos than TikTok shows?', a: 'Deleted, private and region-blocked videos still count in TikTok’s total, but they cannot be opened.' },
                { q: 'No list appears. What can I do?', a: 'Check that you copied the playlist link and not one of its videos. If it still does not open, paste the video links one per line.' },
            ],
        },
        zh: {
            metaTitle: 'TikTok 播放列表批量下载 | FreeSaveVideo',
            metaDescription: '打开公开的 TikTok 播放列表，勾选想要的视频一次下完，每个视频一个文件、用原标题命名，哪个失败了只重下那一个。没有播放列表时，也可以每行粘贴一个视频链接批量下载。',
            h1: 'TikTok 播放列表批量下载',
            lede: '粘贴公开的 TikTok 播放列表链接，勾选要保存的视频，不用一条条复制。',
            heroTags: ['公开播放列表', '多个链接', '想下哪个勾哪个'],
            facts: ['没有播放列表也没关系，把多个 TikTok 链接逐行粘贴进来，会一个接一个地下载。'],
            stepsTitle: '怎么下载 TikTok 播放列表',
            steps: ['在 TikTok 打开播放列表，复制链接。', '粘贴到上面，查看里面的视频。', '取消不需要的，开始下载。'],
            featuresTitle: '下载后会得到什么',
            features: ['每个视频是一个单独的文件，用原标题命名。哪个失败了，只重下那一个就行。', '如果浏览器不让直接从 TikTok 保存，电脑上可以装 FreeSaveVideo 扩展。'],
            faqTitle: 'TikTok 播放列表常见问题',
            faqs: [
                { q: '能下载一个账号的全部视频吗？', a: '用主页链接不行。可以用作者建好的播放列表，或者粘贴需要的视频链接。' },
                { q: '为什么比 TikTok 上显示的数量少？', a: '已删除、设为私密或有地区限制的视频，TikTok 仍会算进总数，但打不开。' },
                { q: '没有出现列表怎么办？', a: '看看复制的是不是播放列表的链接，而不是其中某个视频。还是不行，就把视频链接逐行粘贴进来。' },
            ],
        },
    },
    'tiktok-mp3-download': {
        en: {
            metaTitle: 'TikTok Audio Downloader: Save the Sound | FreeSaveVideo',
            metaDescription: 'Keep only the music or the voice from a TikTok. Paste the video link, choose audio and save the sound file, usually M4A or MP3.',
            h1: 'TikTok Audio Downloader',
            lede: 'Paste the link of a TikTok, switch to audio and keep only the sound.',
            heroTags: ['Music', 'Voice', 'M4A or MP3'],
            facts: ['The file stays in the format TikTok delivers, usually M4A or MP3. Converting it later does not make it sound better.'],
            stepsTitle: 'How to save the sound of a TikTok',
            steps: [
                'Copy the link of the video in TikTok.',
                'Paste it above, then choose audio in the downloader before you start.',
                'Save the sound file and play it once to check.',
            ],
            featuresTitle: 'Good to know',
            features: [
                'Use the link of a video. The page of a sound (tiktok.com/music/…) does not work, so open one of the videos that use it.',
                'If your browser refuses to save the file, the FreeSaveVideo extension for computers can help.',
            ],
            faqTitle: 'Questions about TikTok sounds',
            faqs: [
                { q: 'Do I get the full song?', a: 'No, only the part you hear in that video.' },
                { q: 'Is the file always an MP3?', a: 'No. TikTok often delivers M4A, which phones and computers play as well. Renaming the file does not turn it into an MP3.' },
                { q: 'Why is there no sound in my file?', a: 'TikTok mutes some videos for copyright reasons. If the video is silent in the app, the file is silent too.' },
            ],
        },
        zh: {
            metaTitle: 'TikTok 音频下载：保存音乐和原声 | FreeSaveVideo',
            metaDescription: 'TikTok 音频下载：只保存 TikTok 视频里的音乐或人声。粘贴视频链接，开始前选择音频，就能得到声音文件，一般是 M4A 或 MP3。要用视频的链接，音乐页面的链接不行。',
            h1: 'TikTok 音频下载',
            lede: '粘贴 TikTok 视频链接，切换到音频，只留下声音。',
            heroTags: ['音乐', '人声', 'M4A 或 MP3'],
            facts: ['文件保持 TikTok 提供的格式，一般是 M4A 或 MP3。之后再转换格式，音质也不会变好。'],
            stepsTitle: '怎么保存 TikTok 的声音',
            steps: ['在 TikTok 复制视频链接。', '粘贴到上面，开始前在下载器里选“音频”。', '保存声音文件，播放一遍确认。'],
            featuresTitle: '需要注意',
            features: ['要用视频的链接。音乐页面（tiktok.com/music/…）不行，请打开用了这首歌的任意一条视频。', '如果浏览器不让保存，电脑上可以装 FreeSaveVideo 扩展。'],
            faqTitle: 'TikTok 音频常见问题',
            faqs: [
                { q: '能得到完整的歌吗？', a: '不能，只有这条视频里播放的那一段。' },
                { q: '一定是 MP3 吗？', a: '不一定。TikTok 常常给的是 M4A，手机和电脑都能播放。改文件后缀并不会变成 MP3。' },
                { q: '为什么文件没有声音？', a: 'TikTok 会因为版权把部分视频静音。在 App 里听不到，下载下来也听不到。' },
            ],
        },
    },
};

const guideLandings: Record<string, string> = {
    'tiktok-download-guide': 'tiktok-no-watermark',
    'tiktok-collection-download-guide': 'tiktok-collection-download',
    'tiktok-mp3-download-guide': 'tiktok-mp3-download',
};

const guides: Record<string, Record<Lang, GuideContent>> = {
    'tiktok-no-watermark': {
        en: {
            metaTitle: 'How to Save TikTok Videos on iPhone, Android and Computer',
            metaDescription: 'Where a downloaded TikTok ends up on iPhone, Android and computers, how to move it to your photos, and what to do when saving fails.',
            lede: 'You downloaded a TikTok and cannot find it, or the video plays but nothing is saved. Here is where to look and what to try.',
            stepsTitle: 'If the download does not finish',
            steps: [
                'Open the TikTok in a private browser window. If it does not play there, it is not public.',
                'Copy a fresh link from the Share button. Old links to the video file stop working after a while.',
                'If the video shows up but does not save, follow the hint in the dialog.',
                'Look in your browser’s download list before you try again. The file may already be there.',
            ],
            featuresTitle: '',
            features: [],
            faqTitle: 'More about saving TikToks',
            faqs: [
                { q: 'Why did a link that worked yesterday stop working?', a: 'TikTok changes the address of the video file regularly. The link of the post itself stays the same, so paste that one again.' },
                { q: 'The extension says the download started. Is the file saved?', a: 'Not yet. It is saved once your browser’s download list shows it as finished.' },
            ],
            sections: [
                { title: 'iPhone and iPad', paragraphs: ['Safari puts the file in the Files app, under Downloads. To see it in Photos, open the video in Files, tap Share and choose Save Video.'] },
                { title: 'Android', paragraphs: ['Most browsers use the Downloads folder. The gallery often shows it as an album called Download. If not, open the Files app and look there.'] },
                { title: 'Windows and Mac', paragraphs: ['Press Ctrl+J in Chrome or Edge, or Option+Command+L in Safari, to see the latest downloads. If saving is blocked, install the FreeSaveVideo extension, reload the page and try again.'] },
            ],
        },
        zh: {
            metaTitle: '手机和电脑怎么保存 TikTok 视频',
            metaDescription: '下载的 TikTok 视频在 iPhone、安卓和电脑上存在哪里，怎么放进相册，保存失败时该怎么办。也说明昨天能用的链接今天为什么打不开，以及扩展提示开始下载后怎么确认文件已经存好。',
            lede: '下载完找不到 TikTok 视频，或者能播放却存不下来？看看文件在哪里，再试试下面的办法。',
            stepsTitle: '下载没完成时',
            steps: ['用浏览器无痕窗口打开这条 TikTok。如果放不出来，说明它不是公开的。', '从分享按钮重新复制链接，旧的视频文件地址过一段时间会失效。', '视频出来了却保存不了，就照弹窗里的提示做。', '重试之前先看浏览器的下载记录，文件可能已经在里面了。'],
            featuresTitle: '',
            features: [],
            faqTitle: '保存 TikTok 的更多问题',
            faqs: [
                { q: '昨天还能用的链接，今天为什么打不开？', a: 'TikTok 会定期更换视频文件的地址，但帖子本身的链接不变，重新粘贴帖子链接就行。' },
                { q: '扩展提示已开始下载，是不是就存好了？', a: '还没有。浏览器下载记录里显示完成，才算保存好。' },
            ],
            sections: [
                { title: 'iPhone 和 iPad', paragraphs: ['Safari 会把文件放在“文件”App 的“下载”里。想放进相册，就在“文件”里打开视频，点分享，再选“存储视频”。'] },
                { title: '安卓手机', paragraphs: ['大多数浏览器会存到“下载”文件夹，相册里通常也有一个 Download 相簿。没有的话，打开文件管理找一找。'] },
                { title: '电脑', paragraphs: ['Chrome 和 Edge 按 Ctrl+J，Safari 按 Option+Command+L，就能看到最近的下载。如果浏览器不让保存，装上 FreeSaveVideo 扩展，刷新页面再试。'] },
            ],
        },
    },
    'tiktok-collection-download': {
        en: {
            metaTitle: 'How to Download Several TikToks at Once',
            metaDescription: 'Find the playlists on a TikTok profile, download the videos together and sort out the ones that fail or are missing. No playlist? Paste links one per line.',
            lede: 'A creator’s series is easier to save as a playlist than video by video. This is how to find it, and what to do if there is none.',
            stepsTitle: 'When some videos are missing',
            steps: [
                'Compare the list here with the playlist in TikTok and note what is missing.',
                'Open a missing video in a private window. If it does not play, it is private, deleted or blocked in your country.',
                'If it does play, paste its link on its own.',
                'Repeat only the videos that failed. The finished ones do not need to be downloaded again.',
            ],
            featuresTitle: '',
            features: [],
            faqTitle: 'More about several TikToks',
            faqs: [
                { q: 'Are the videos saved in the right order?', a: 'They are downloaded in the order of the list. Your file manager may sort by name, so sort by date to see them in the same order.' },
                { q: 'Can I close the page while it is downloading?', a: 'No, keep it open until the last video is saved. Phones may also pause the page when the screen turns off.' },
            ],
            sections: [
                { title: 'Where to find a playlist', paragraphs: ['Open the creator’s profile. Playlists appear above the videos, each with a name and a number of videos. Not every account has them.'] },
                { title: 'No playlist on the profile?', paragraphs: ['Copy the links of the videos you want and paste them one per line. A note on your phone is a handy place to collect them first.'] },
            ],
        },
        zh: {
            metaTitle: '怎么一次下载多个 TikTok 视频',
            metaDescription: '在 TikTok 主页找到播放列表，把视频一起下载，并处理失败和缺少的条目。主页没有播放列表时，可以把视频链接逐行粘贴进来；视频会按列表的顺序下载。',
            lede: '作者的系列视频，用播放列表保存比一条条下载省事。下面说明在哪里能找到，没有播放列表又该怎么办。',
            stepsTitle: '少了几个视频怎么办',
            steps: ['对照 TikTok 里的播放列表，看看少了哪些。', '用无痕窗口打开缺少的视频。放不出来，就是私密、已删除或有地区限制。', '能播放的话，单独粘贴它的链接。', '只重试失败的那几个，已经下好的不用再下。'],
            featuresTitle: '',
            features: [],
            faqTitle: '批量保存的更多问题',
            faqs: [
                { q: '下载的视频是按顺序排的吗？', a: '会按列表的顺序下载。文件管理器可能按名称排列，改成按日期排序就能看到原来的顺序。' },
                { q: '下载时可以关掉页面吗？', a: '不行，等最后一个存好再关。手机锁屏后，页面也可能会暂停。' },
            ],
            sections: [
                { title: '播放列表在哪里', paragraphs: ['打开作者主页，播放列表显示在视频上方，有名称和视频数量。不是每个账号都有。'] },
                { title: '主页没有播放列表？', paragraphs: ['复制想要的视频链接，每行一个粘贴进来。可以先在手机备忘录里攒好。'] },
            ],
        },
    },
    'tiktok-mp3-download': {
        en: {
            metaTitle: 'How to Save the Sound of a TikTok and Use It as a Ringtone',
            metaDescription: 'Save the sound from a TikTok, understand why it is shorter than the song, and use the file as a ringtone or in a video editor.',
            lede: 'You want the sound of a TikTok for a ringtone, a video or just to listen to. Here is how to pick the right video and what to do with the file.',
            stepsTitle: 'If the sound is not what you expected',
            steps: [
                'You got a video instead? Switch to audio, then paste the link again.',
                'It is shorter than you thought? Look for a longer TikTok with the same sound.',
                'Someone talks over the music? Open the sound’s page in TikTok and pick a video without a voice.',
                'It does not play on an old device? Convert the M4A file to MP3 first.',
            ],
            featuresTitle: '',
            features: [],
            faqTitle: 'More about TikTok sounds',
            faqs: [
                { q: 'May I use the sound in my own video?', a: 'Most songs are protected by copyright. Listening for yourself is one thing; for publishing you usually need permission or a licence.' },
                { q: 'Does it get better if I choose MP3 at a high bitrate?', a: 'No. The sound is as good as TikTok’s copy, and a larger file does not add anything.' },
            ],
            sections: [
                { title: 'Original sound or music?', paragraphs: ['The line with the note at the bottom of a TikTok shows the sound. “Original sound” is what the creator recorded. A song title means TikTok plays a clip of that song.'] },
                { title: 'Use it as a ringtone', paragraphs: ['On Android, open the sound settings, choose the ringtone and add the file. On an iPhone you need the GarageBand app, which can export a short sound as a ringtone.'] },
            ],
        },
        zh: {
            metaTitle: '怎么保存 TikTok 里的声音并设成铃声',
            metaDescription: '把 TikTok 里的音乐或原声存下来，了解为什么比整首歌短、有人在说话时怎么挑视频，以及怎么设成安卓或 iPhone 的手机铃声、放进剪辑软件。',
            lede: '想把 TikTok 里的声音做成铃声、放进视频，或者只是想听？下面说明怎么挑视频，存下来之后又怎么用。',
            stepsTitle: '声音和想的不一样',
            steps: ['下载下来是视频？先切换到“音频”，再粘贴一次链接。', '比想象的短？找一条用了同一个声音、时间更长的 TikTok。', '有人在说话？在 TikTok 点开声音页面，挑一条没有人声的视频。', '旧设备放不出来？先把 M4A 转成 MP3。'],
            featuresTitle: '',
            features: [],
            faqTitle: 'TikTok 声音的更多问题',
            faqs: [
                { q: '能把这段声音用在自己的视频里吗？', a: '大多数歌曲有版权。自己听没问题，公开发布通常需要授权。' },
                { q: '选高码率的 MP3 会更好听吗？', a: '不会。音质取决于 TikTok 上的那一份，文件变大也不会多出细节。' },
            ],
            sections: [
                { title: '原声和音乐有什么区别', paragraphs: ['视频底部带音符的那一行写着声音来源。“原声”是作者自己录的；如果是歌名，播放的就是那首歌的片段。'] },
                { title: '设成手机铃声', paragraphs: ['安卓手机在声音设置里选铃声，再添加这个文件。iPhone 需要用“库乐队”，把一小段声音导出成铃声。'] },
            ],
        },
    },
};

// Other languages keep their copy in platform-copy; never show English there.
export function getTiktokLandingContent(slug: string, lang: string): Content | null {
    return isContentLanguage(lang) ? landings[slug]?.[lang] ?? null : null;
}

export function getTiktokGuideContent(slug: string, lang: string): GuideContent | null {
    const landingSlug = guideLandings[slug];
    return landingSlug && isContentLanguage(lang) ? guides[landingSlug][lang] : null;
}
