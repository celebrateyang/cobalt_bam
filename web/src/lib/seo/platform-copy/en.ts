import type { PlatformCopySet } from './types';

const copy: PlatformCopySet = {
    wx: {
        h: 'WeChat Article Video Downloader',
        d: 'Save the videos embedded in a WeChat Official Account article. Paste the mp.weixin.qq.com link, tick the videos you want and download them as MP4.',
        l: 'WeChat articles often contain several videos and no save button. Paste the article link and pick the ones you want to keep.',
        s: ['Open the article in WeChat, tap “…” in the top corner and choose Copy Link.', 'Paste the link here. Every video found in the article is listed with its title.', 'Tick the videos you need and save them.'],
        u: 'Article links starting with mp.weixin.qq.com/s work, and so do WeChat Channels share links such as weixin.qq.com/sph/…. The article has to open in a normal browser without signing in to WeChat.',
        r: 'One MP4 per video. Your browser fetches the file straight from WeChat’s own servers, so the speed depends on your connection to them.',
        q: [
            ['Do I need WeChat on my computer?', 'No. You only need the article link. If someone sent it to you on your phone, copy it there and paste it here.'],
            ['Why is one of the videos missing from the list?', 'Only videos placed directly in the article can be found. A card that opens another app, or a video the author has since deleted, will not show up.'],
            ['Can I save a single Channels video?', 'Yes, paste its share link. There is also a separate WeChat Channels page with more detail on picture quality.'],
        ],
        g: {
            t: 'How to save videos from a WeChat article',
            d: 'One WeChat Official Account article can hold several videos. Here is how to copy the article link, pick the clips you want and save them as MP4.',
            p: [
                ['Copy the article link, not a screenshot or forward', 'Open the article in WeChat, tap the ⋯ menu at the top right and choose Copy Link. The address should start with mp.weixin.qq.com/s. A single WeChat Channels post works too, but use its own share link.'],
                ['When a video is missing from the list', 'Only videos embedded in the article itself are detected. A clip that opens another app, or one the author has deleted, will not show up. If the article opens in a normal browser without asking you to log in, the link is usable.'],
            ],
        },
    },
    wb: {
        h: 'Weibo Video Downloader',
        d: 'Save public Weibo videos as MP4. Paste a weibo.com, m.weibo.cn or t.cn link; the best quality Weibo offers for that video is used.',
        l: 'Paste the link to a Weibo post with a video and save it as an MP4.',
        s: ['On a computer, hover over the video and choose 复制视频地址 (Copy video address). In the app, use Share, then Copy link.', 'Paste the link here. A short t.cn link is fine.', 'Save the MP4.'],
        u: 'Posts and video pages on weibo.com, mobile links on m.weibo.cn and shortened t.cn links. A profile or a comment thread does not point to one video, so it will not work.',
        r: 'An MP4 with sound, named after the post. When Weibo has several versions, the one with the highest resolution or bitrate is chosen.',
        q: [
            ['The link worked yesterday. Why not today?', 'Weibo’s video addresses expire. Open the post again and copy a fresh link.'],
            ['Do I need a Weibo account?', 'Not for public posts. Followers-only and deleted posts cannot be read.'],
        ],
        g: {
            t: 'How to download a Weibo video',
            d: 'Get a working Weibo video address, including t.cn short links and mobile m.weibo.cn posts, and save the best MP4 Weibo returns.',
            p: [
                ['Where Weibo hides the video address', 'Play the video and look for “复制视频地址” (Copy video address) on the player. The app’s share menu also gives you a link. A t.cn short link is fine; it is followed to the original post.'],
                ['Why a copied link can stop working', 'Links to a profile, a comment thread or a deleted post do not point to a video. If a link worked yesterday and fails today, open the post again and copy a fresh one.'],
            ],
        },
    },
    tt: {
        h: 'Toutiao Video Downloader',
        d: 'Save videos from Toutiao (今日头条) as MP4. Works with toutiao.com and m.toutiao.com links and with links shared from the app.',
        l: 'Found a video on Toutiao you want to keep? Paste its link and save the MP4.',
        s: ['Open the video itself, not the feed, and copy the address or use Share in the app.', 'Paste the link here.', 'Save the MP4 to your phone or computer.'],
        u: 'Links to a single video or article page, on the web or mobile site, plus the short links the app shares.',
        r: 'An MP4 with sound. If Toutiao holds several versions, you get the sharper one.',
        q: [
            ['Why is the picture not HD?', 'Many Toutiao clips were uploaded in low resolution. The download cannot be sharper than the version on the site.'],
            ['The page opens but nothing is found. Why?', 'Check that a video really plays there. Text articles, and videos that were taken down, have nothing to save.'],
        ],
        g: {
            t: 'How to download a Toutiao video',
            d: 'Copy a Toutiao video or article-page link, let the short link resolve, and save the highest-bitrate MP4 the page offers.',
            p: [
                ['Use the page of one video', 'Open the video itself and copy its address, or use the share button in the Toutiao app. Channel pages and search results list many videos, so there is nothing specific to download.'],
                ['Only one quality is offered', 'That is normal for Toutiao. Some uploads exist in a single resolution. When there are several, the version with the higher resolution and bitrate is chosen.'],
            ],
        },
    },
    dy: {
        h: 'Douyin Video Downloader',
        d: 'Save Douyin videos from a share link, without the watermark when Douyin provides a clean copy. Works in the browser on phone and computer.',
        l: 'Copy the share text from Douyin, paste it here and save the video. The version without a watermark is used whenever Douyin provides one.',
        s: ['In Douyin, tap Share, then 复制链接 (Copy link).', 'Paste the whole text here. The link inside it is picked out for you.', 'Save the MP4.'],
        u: 'v.douyin.com share links and douyin.com/video/… pages. Addresses containing “search” or “jingxuan” are feeds, so open the video first.',
        r: 'An MP4 with the original sound. Posts made of photos come back as pictures.',
        q: [
            ['Will there be a watermark?', 'Usually not, but it depends on the post. A logo the creator edited into the picture always stays.'],
            ['Can I use this outside China?', 'Often yes. Some videos are only shown in mainland China and may fail elsewhere.'],
            ['It failed. What should I try?', 'Copy the link again and retry after a few minutes. Douyin blocks automated requests from time to time.'],
        ],
        g: {
            t: 'How to download a Douyin video',
            d: 'Copy the right Douyin link in the app or on desktop, avoid search and “jingxuan” feed pages, and save the video as MP4. Also why friends-only videos fail.',
            p: [
                ['The link that works', 'In the app, tap Share, then Copy link. You get a block of text with a v.douyin.com address inside; you can paste the whole block. On desktop, open the video so the address contains /video/ followed by a number.'],
                ['The link that does not', 'If the address contains “search” or “jingxuan”, you copied a feed page. Click through to the video first, then copy again. Friends-only and deleted videos cannot be read.'],
            ],
        },
    },
    dya: {
        h: 'Douyin to MP3: Save the Sound of a Video',
        d: 'Get the music or voice from a Douyin video as an audio file. Switch to audio mode, paste the video’s share link and save the full sound of the clip.',
        l: 'Heard a song or a line on Douyin you want to keep? Paste the video link and save only the sound.',
        s: ['Set the download mode to audio first.', 'Paste the share link of the video that has the sound you want.', 'Save the audio file.'],
        u: 'Links to a video: v.douyin.com or douyin.com/video/…. A link to a Douyin music page does not work, so open a video that uses the track.',
        r: 'An audio file with everything you hear in the video, for as long as the video lasts.',
        q: [
            ['Can I get the full song?', 'Only the part used in the video. A 20-second clip gives you 20 seconds of music.'],
            ['Can the voice be separated from the music?', 'No. They are already mixed together in the video.'],
        ],
        g: {
            t: 'How to save the audio from a Douyin video',
            d: 'Keep only the sound of a Douyin video: choose audio mode first, paste the video link rather than the song page, and see why music and voice stay mixed.',
            p: [
                ['Set audio mode before you paste', 'The audio is taken from the video you link to, so you need the video’s share link, not the page of the song. Switch to audio in the settings, then start the download.'],
                ['What the file will sound like', 'The result can never be better than the upload. If music and speech were mixed together in the video, they stay mixed in the audio file. A video muted for copyright reasons gives you silence.'],
            ],
        },
    },
    dyl: {
        h: 'Douyin Collection Downloader',
        d: 'Download a Douyin collection (合集) without copying every link. Paste the collection or any episode, tick what you need and save.',
        l: 'Short dramas and tutorials on Douyin often come as a collection. Paste one link and choose the episodes from a list.',
        s: ['Copy the link to the collection, or to any video in it.', 'Paste it here and wait for the list of episodes.', 'Tick the ones you want and start the download.'],
        u: 'Collection links, any single video that belongs to a collection, or several video links pasted one per line.',
        r: 'A separate file for each episode. If one fails, retry only that one.',
        q: [
            ['Why are some episodes missing?', 'The list shows what Douyin makes public right now. Deleted, private and paid episodes are left out.'],
            ['Can I download everything a creator posted?', 'Not from the profile link. Use a collection, or paste the videos you want one per line.'],
        ],
        g: {
            t: 'How to download a Douyin collection',
            d: 'Turn a Douyin mix (合集) into a checklist from any episode, pick the ones you need, test one for quality and download the rest as separate tasks.',
            p: [
                ['Start from any episode', 'You can paste the collection link, or the link of one video that belongs to it. If Douyin publishes the collection details with that video, the rest of the list is loaded for you.'],
                ['Before you download fifty episodes', 'Untick what you do not need and try one episode first to check the quality. Each video is its own task, so a failed episode can be retried without starting over.'],
            ],
        },
    },
    bl: {
        h: 'Bilibili Video Downloader',
        d: 'Save a public Bilibili video from its BV or b23.tv link. For uploads with several parts or a whole collection, tick the videos you want.',
        l: 'Paste a Bilibili link to save one video, a few parts of a long upload, or a whole public collection.',
        s: ['Open the video on Bilibili and copy the address, or use Share in the app.', 'Paste the link here. If there are several parts, a list appears.', 'Tick the parts you want, choose the quality and save.'],
        u: 'Videos (bilibili.com/video/BV…), short b23.tv links, collections and series from a creator’s page. The link of any video in a collection also brings up the rest when Bilibili lists them.',
        r: 'An MP4 with sound. Bilibili stores picture and sound separately, so they are joined first, which takes a moment for long videos.',
        q: [
            ['Why do I only see one video of the collection?', 'Check that the video really belongs to a collection. If it does, open the collection from the creator’s page and paste that address. Collections with parts of three hours or more may show only the video you pasted.'],
            ['Why does the list start in the middle?', 'A link ending in ?p=3 starts at part 3. Remove that ending, or copy the address of part 1.'],
            ['Can I get 4K or member-only videos?', 'No. Qualities and shows that Bilibili keeps for logged-in or paying members are not available here.'],
        ],
        g: {
            t: 'How to download a Bilibili video',
            d: 'Save a public Bilibili video from its BV link, choose parts of a multi-part upload and understand why some qualities are missing.',
            p: [
                ['BV links, b23.tv links and parts', 'Copy the address of the video page or the b23.tv link from the app. If the upload has several parts, you can choose which ones to save.'],
                ['Why the top quality may be missing', 'Bilibili reserves some resolutions for logged-in or paying members. Those are not available here, and neither are paid courses or member-only episodes.'],
            ],
        },
    },
    iq: {
        h: 'iQIYI Video Downloader',
        d: 'Save free iQIYI videos as MP4, without the ads the player inserts. Paste an iqiyi.com/v_….html link. VIP titles are not supported.',
        l: 'For iQIYI videos that anyone can watch for free. Paste the page link and save the episode as one MP4.',
        s: ['Open the episode and copy the address. It looks like iqiyi.com/v_….html.', 'Paste it here and start the download.', 'Wait while the pieces are joined, then save the MP4.'],
        u: 'The page of one episode or clip, with v_ in the address. The home page, search results and channel pages do not work.',
        r: 'An MP4 with the programme only. iQIYI plays its ads as separate clips, and those are left out. The picture is not re-compressed.',
        q: [
            ['Can I download VIP episodes?', 'No. If iQIYI only lets you watch a preview without paying, the full episode cannot be saved here.'],
            ['Why does it take a while?', 'iQIYI delivers a video in many small pieces. They have to be fetched and joined first, so a long episode takes longer.'],
            ['It says the video is unavailable. Why?', 'Open the page in a private window. If it does not play there, it may be region-locked, removed or for members only.'],
        ],
        g: {
            t: 'How to download a free iQIYI video',
            d: 'Which iQIYI pages can be saved, how to check in a private window that a video is free, why the file has no player ads and why VIP titles do not work.',
            p: [
                ['Check that the video is free', 'Open the page in a private browser window. If the whole video plays without logging in, copy the iqiyi.com/v_….html address. If you only get a preview, it is a VIP title and cannot be downloaded.'],
                ['Why saving takes a moment', 'iQIYI delivers the programme in small pieces. They are joined into one MP4 on our server, and the ads shown by the player are left out. Longer programmes take longer.'],
            ],
        },
    },
    hk: {
        h: 'Haokan Video Downloader',
        d: 'Save videos from Haokan (好看视频), Baidu’s video site, as MP4 with sound in the best quality available. Paste a haokan.baidu.com link that contains a vid number.',
        l: 'Paste the link to a Haokan video and save it to your phone or computer as an MP4.',
        s: ['Open the video on Haokan and copy the address.', 'Check that it contains vid= followed by numbers, then paste it here.', 'Save the MP4.'],
        u: 'haokan.baidu.com/v?vid=… pages, including ones you reach from Baidu search. The search results page itself does not work.',
        r: 'An MP4 with sound, in the best quality Haokan has for that video.',
        q: [
            ['Is this the Haokan app?', 'No. This page saves single videos from public links and has nothing to do with installing the app.'],
            ['Can I use a link shared from the app?', 'Yes, if it opens as a haokan.baidu.com page in a browser.'],
        ],
        g: {
            t: 'How to download a Haokan video',
            d: 'Find the vid number in a Baidu Haokan link, save the video as MP4, and see why the home page, search results and removed videos return nothing.',
            p: [
                ['Look for “vid=” in the address', 'A Haokan video page looks like haokan.baidu.com/v?vid=123…. Without that number there is no single video to fetch, which is why the home page, Baidu search results and app download pages fail.'],
                ['The video opens but nothing is returned', 'The uploader may have taken it down, or the page may be cached. Reload it, make sure it still plays, and copy the address again.'],
            ],
        },
    },
    ks: {
        h: 'Kuaishou Video Downloader',
        d: 'Save public Kuaishou videos from a v.kuaishou.com share link or a short-video page. Get the MP4 without a watermark when Kuaishou provides one.',
        l: 'Paste a Kuaishou share link and save the clip as an MP4. The share text from the app can be pasted as it is.',
        s: ['In Kuaishou, tap Share on the video and copy the link.', 'Paste it here. Short links are followed to the original video automatically.', 'Save the MP4, or switch to audio if you only need the sound.'],
        u: 'v.kuaishou.com share links and kuaishou.com/short-video/… pages work. A creator’s profile does not, because it is not one video.',
        r: 'You get one MP4 named after the video title. The clean version is used when Kuaishou offers it; some videos carry a mark that was added before upload and cannot be removed.',
        q: [
            ['Can I download several Kuaishou videos at once?', 'Yes. Paste several links, one per line, and each becomes its own task.'],
            ['Why does my link say the video is unavailable?', 'The post may be private, deleted or limited to followers. Open it in a browser where you are not logged in; if it does not play there, it cannot be downloaded here.'],
        ],
        g: {
            t: 'How to download a Kuaishou video',
            d: 'Copy a Kuaishou share link on your phone, paste the whole share text, save the video as MP4 and find the file afterwards in Downloads or the Files app.',
            p: [
                ['Copying from the app', 'Tap the share arrow and choose Copy link. Kuaishou adds a sentence around the link. You do not have to clean it up; paste everything.'],
                ['Finding the video on your phone', 'Android browsers put it in Downloads. On iPhone, open the Files app, then use Share and Save Video to move it to Photos.'],
            ],
        },
    },
    nv: {
        h: 'NAVER Video Downloader',
        d: 'Save NAVER Shorts and NAVER Clip (네이버) videos as MP4 with sound. Paste a naver.me short link, a Shorts link with a mediaId or a clip.naver.com page.',
        l: 'Paste a link from NAVER Shorts or NAVER Clip and save the video as an MP4.',
        s: ['Open the clip and use its share button to copy the link.', 'Paste the naver.me or clip.naver.com link here.', 'Save the MP4.'],
        u: 'naver.me short links, m.naver.com/shorts links that contain a mediaId, and clip.naver.com pages. The Shorts start page alone does not name a video.',
        r: 'An MP4 with sound, in the best version NAVER has for that clip.',
        q: [
            ['Does it work with NAVER TV or live streams?', 'This page is for Shorts and Clip. Live broadcasts and paid content are not supported.'],
            ['I found the clip in a NAVER blog. What do I copy?', 'Tap the clip so it opens on its own, then copy that link instead of the blog post’s address.'],
        ],
        g: {
            t: 'How to download a NAVER video',
            d: 'Copy a naver.me, NAVER Shorts or NAVER Clip link and save the video as MP4. Learn why a Shorts link needs a mediaId and what to copy from a NAVER blog.',
            p: [
                ['A Shorts link needs a mediaId', 'The address m.naver.com/shorts on its own is just the feed. Open one video, tap Share and copy that link. It will either be a naver.me address or contain mediaId=.'],
                ['Clips inside a blog', 'Clips published on NAVER Blog can be saved from the clip’s own link. A link to the blog post is not always enough, so open the clip first.'],
            ],
        },
    },
    xhs: {
        h: 'Xiaohongshu (RedNote) Video and Photo Downloader',
        d: 'Save videos, photo sets and live photos from public Xiaohongshu / RedNote posts as MP4 and JPG. Paste an xhslink.com share link and pick the photos you want.',
        l: 'Paste a link to a Xiaohongshu (RedNote) post. A video post gives you an MP4; a photo post lets you choose the pictures you want.',
        s: ['Open the post in Xiaohongshu or RedNote, tap Share and copy the link.', 'Paste the whole share text here. The xhslink.com link inside it is recognised.', 'Save the video, or tick the photos you want from the set.'],
        u: 'Works with xhslink.com, xiaohongshu.com/explore/… and rednote.com links. If the address contains xsec_token, keep it: Xiaohongshu often refuses the page without it.',
        r: 'Videos are saved as MP4 and photos as JPG. For live photos you get the moving clip when the post includes one.',
        q: [
            ['Why did a link from my browser fail when the app link works?', 'The browser address often loses its xsec_token when it is shortened by hand. Copy a fresh link with the Share button.'],
            ['Can I save all the pictures in a post?', 'Yes. Every photo found in the post is listed and you can select all of them or only a few.'],
        ],
        g: {
            t: 'How to save Xiaohongshu (RedNote) videos and photos',
            d: 'Get a fresh share link that works outside the app, save the video or the full photo set from a Xiaohongshu post, and see why some posts give only photos.',
            p: [
                ['Use the Share button every time', 'Links from Xiaohongshu carry a token that expires. An old link in a chat may open the app but fail here. Open the post again and copy a new link.'],
                ['Video post or photo post?', 'Some posts look like a video but are a slideshow with music. In that case you will see pictures instead of an MP4. That is what the author uploaded.'],
            ],
        },
    },
    ig: {
        h: 'Instagram Video and Photo Downloader',
        d: 'Save videos, photos and carousels from public Instagram posts. Paste the post link and pick the items you want. No Instagram login needed.',
        l: 'Paste the link of a public Instagram post to save its video or photos. Carousels open as a list, so you can take one slide or all of them.',
        s: ['Tap the paper-plane or ⋯ icon on the post and choose Copy link.', 'Paste the link here and start the download.', 'For a carousel, tick the slides you want, then save.'],
        u: 'Links to posts (/p/), Reels (/reel/) and older IGTV videos (/tv/) work. A profile address does not, because it does not say which post you mean.',
        r: 'Videos are saved as MP4 with their sound, photos as JPG. In a mixed carousel every slide keeps its own type.',
        q: [
            ['Can I download from a private account I follow?', 'No. The page is opened without your account, so only posts that anyone can see are available.'],
            ['It worked before and now it fails. Why?', 'Instagram limits how often its pages can be opened. Wait a few minutes and try the same link again. If it keeps failing, check that the post opens in a private browser window.'],
        ],
        g: {
            t: 'How to download Instagram videos and photos',
            d: 'Copy the link of an Instagram post on iPhone, Android or desktop, save single slides from a carousel, and find the file afterwards.',
            p: [
                ['Copying the link', 'In the app, use the share icon under the post. On a computer, click the time stamp of the post first; the address bar then shows a link with /p/ or /reel/ in it.'],
                ['Where the file goes', 'On iPhone, Safari saves to the Files app, usually in Downloads. Open the video there and choose Save Video to get it into Photos. On Android it lands in Downloads and usually shows up in the gallery too.'],
            ],
        },
    },
    igr: {
        h: 'Instagram Reels Downloader',
        d: 'Save a public Instagram Reel as a vertical MP4 with its original sound, or keep only the audio. Paste the Reel link, no Instagram account needed.',
        l: 'Paste a Reel link and save the clip with its sound as an MP4 file.',
        s: ['Open the Reel, tap the paper-plane icon and choose Copy link.', 'Paste the link here.', 'Save the MP4. To keep only the music or voice, switch to audio before you start.'],
        u: 'Both instagram.com/reel/… and the /share/reel/… links from the app work.',
        r: 'One vertical MP4 per Reel. Stickers and captions that were added in Instagram’s editor are part of the picture and stay in the file.',
        q: [
            ['Does the downloaded Reel keep its music?', 'Yes, if the Reel plays with sound for everyone. Some songs are muted in certain countries, and then the file is silent too.'],
            ['Can I save someone’s whole Reels tab?', 'No. Paste individual Reel links. You can add several at once, one per line.'],
        ],
    },
    yts: {
        h: 'YouTube Shorts Downloader',
        d: 'Save a YouTube Short as a vertical MP4 with sound, or keep only its audio. Works with /shorts/, youtu.be and watch links, and you can choose the quality.',
        l: 'Paste a Shorts link, choose video or audio, and save the file.',
        s: ['On the Short, tap Share and then Copy link.', 'Paste it here and choose the quality, or audio only.', 'Save the file when it is ready.'],
        u: 'youtube.com/shorts/… links work, and so do youtu.be and watch links to the same video.',
        r: 'You get a vertical MP4 with sound. YouTube stores HD picture and sound separately; they are joined for you before you save.',
        q: [
            ['Can I save only the sound of a Short?', 'Yes. Choose audio before you start. You get the full soundtrack of the video, including any speech over the music.'],
            ['Why is there no 1080p option?', 'The list shows what YouTube has for that upload. Many Shorts were uploaded in a lower resolution, and very new ones are still being processed.'],
        ],
    },
    fb: {
        h: 'Facebook Video Downloader',
        d: 'Save public Facebook videos, Reels and fb.watch links as MP4, in HD when Facebook has it. Paste the share link on your phone or computer. No Facebook login needed.',
        l: 'Paste the link of a public Facebook video or Reel and save it as an MP4.',
        s: ['Open the video on Facebook, tap Share and choose Copy link.', 'Paste the link here. fb.watch short links work too.', 'Save the MP4.'],
        u: 'Videos on pages and profiles, Reels, and fb.watch or facebook.com/share/… links work as long as the video is set to Public (the globe icon).',
        r: 'If Facebook has both an HD and an SD file, the HD one is used. Otherwise you get the only version there is.',
        q: [
            ['Can I download a video from a private group?', 'No. Videos in private groups and posts for “Friends” need your account to open, and the downloader does not log in as you.'],
            ['How can I tell whether a video is public?', 'Open the link in a private browser window. If it plays without asking you to log in, it can be downloaded.'],
        ],
        g: {
            t: 'How to download a Facebook video',
            d: 'Check whether a Facebook video is public by its globe icon, copy a /videos/, /reel/ or /share/ link from the app or a computer, and save it as MP4.',
            p: [
                ['Look for the globe icon', 'It sits next to the date of the post and means “Public”. A small group of people or a padlock means the video is limited, and the link will not work here even if you can watch it yourself.'],
                ['Getting the link on a computer', 'Click the date of the post or open the video full screen. The address should contain /videos/, /reel/ or /share/. A link that just says facebook.com is your news feed.'],
            ],
        },
    },
    x: {
        h: 'X (Twitter) Video and GIF Downloader',
        d: 'Save videos, GIFs and images from public X (Twitter) posts. Posts with several clips let you choose. Works with x.com and twitter.com links.',
        l: 'Paste the link of a post on X to save its video, GIF or images.',
        s: ['Under the post, tap the share icon and choose Copy link.', 'Paste the x.com or twitter.com link here.', 'If the post has several items, choose the ones you want and save.'],
        u: 'You need the link of a single post, with /status/ and a number in it. Links to a profile, a list or a search do not work.',
        r: 'For video you get the highest-bitrate MP4 that X provides. What X calls a GIF is stored there as a short silent video.',
        q: [
            ['Why does a post marked as sensitive fail?', 'X hides some of these posts from people who are not logged in. If the post is not visible in a private browser window, it may not be available here either.'],
            ['Can I download from a protected account?', 'No. Posts with the padlock can only be read by approved followers.'],
        ],
        g: {
            t: 'How to download a video from X (Twitter)',
            d: 'Copy the link of the original post on X, choose between several clips in one post, and save videos or GIFs. Also why GIFs from X have no sound.',
            p: [
                ['Copy the post, not the video’s web page', 'Use the share icon under the post. If someone quoted the video, open the original post first. The link of the quote post can lead to the wrong media.'],
                ['GIFs have no sound', 'X turns uploaded GIFs into short looping videos without an audio track. A silent file is therefore normal. If a real video has lost its sound, download it again.'],
            ],
        },
    },
    pin: { g: {
        t: 'How to download a Pinterest video',
        d: 'Tell a video Pin from an image Pin by its play button, copy the Pin or pin.it link and save the MP4, picture or GIF. Board links cannot be saved in one go.',
        p: [
            ['Does the Pin really contain a video?', 'Look for a play button or a running time in the corner. Many Pins that link to a video site are only a still image. In that case, open the original site and copy the link from there.'],
            ['Pin links and board links', 'Open the Pin and use Share, then Copy link. pin.it short links are fine. A board holds many Pins, so its link cannot be downloaded in one go.'],
        ],
    } },
    rd: { g: {
        t: 'How to download a Reddit video with sound',
        d: 'Why Reddit videos so often end up silent, how to save one with picture and sound joined by pasting the post link, and what to do if the clip has no sound.',
        p: [
            ['Why the sound goes missing', 'Reddit stores the picture and the sound as two separate files. If you save the v.redd.it video directly, you get only the picture. Paste the link of the post instead, and both files are joined.'],
            ['Still silent?', 'Check whether the post itself has a speaker icon. Many clips on Reddit were uploaded without sound. Videos embedded from YouTube or other sites need the link from that site.'],
        ],
    } },
    sn: {
        h: 'Snapchat Spotlight and Story Downloader',
        d: 'Save Snapchat Spotlight videos and public Stories as MP4 or JPG. Paste a Spotlight, public profile or t.snapchat.com link. No Snapchat account needed.',
        l: 'Paste a Spotlight link or a public Story link from Snapchat and save the clips you want.',
        s: ['In Snapchat, tap Share on the Spotlight or public Story and copy the link.', 'Paste it here.', 'A Spotlight gives you one video. For a Story, choose the Snaps you want.'],
        u: 'Spotlight links, public profiles with a Story (snapchat.com/add/…) and t.snapchat.com short links work.',
        r: 'Video Snaps are saved as MP4 and photo Snaps as JPG.',
        q: [
            ['Can I save Snaps a friend sent me?', 'No. Private Snaps, chats and friends-only Stories are not on the public web, so there is no link to paste.'],
            ['The Story was there yesterday. Why is it empty now?', 'Public Stories disappear after a while. Only the Snaps that are online right now can be saved.'],
        ],
        g: {
            t: 'How to download Snapchat Spotlight videos and public Stories',
            d: 'What can and cannot be saved from Snapchat, how to copy a Spotlight or public Story link, and why it is best to save a Story on the day you see it.',
            p: [
                ['Public or private?', 'Spotlight videos and Stories on a public profile can be opened by anyone in a browser. Everything else on Snapchat stays between friends and cannot be downloaded here.'],
                ['Be quick with Stories', 'A Story link points to whatever is live at that moment. If you want a certain Snap, save it the same day. Spotlight videos usually stay online longer.'],
            ],
        },
    },
    vm: { g: {
        t: 'How to download a Vimeo video',
        d: 'Copy a Vimeo or player.vimeo.com link, keep the code of unlisted videos, and see why embedded, password-protected or paid videos cannot be saved.',
        p: [
            ['Unlisted videos have a longer link', 'The link of an unlisted Vimeo video has a second code after the number, such as vimeo.com/123456789/abcdef. Copy all of it. Without the code Vimeo acts as if the video did not exist.'],
            ['Videos embedded on another site', 'Some owners allow playback only on their own website. Such a video plays there but fails here. Videos that need a password, a purchase or a login cannot be saved either.'],
        ],
    } },
    sc: {
        h: 'SoundCloud Track Downloader',
        d: 'Save a public SoundCloud track as an audio file. Works with track links, private share links and on.soundcloud.com short links.',
        l: 'Paste the link of a SoundCloud track and save it as an audio file.',
        s: ['Open the track, tap Share and choose Copy link.', 'Paste the link here.', 'Save the audio file.'],
        u: 'Track links (soundcloud.com/artist/track), on.soundcloud.com short links and secret links with an s- code work. Playlists and albums do not; paste the tracks one by one.',
        r: 'If SoundCloud offers an MP3 of the track, you get that file. Otherwise the audio stream is put together for you.',
        q: [
            ['Why do I get only 30 seconds, or nothing at all?', 'Tracks reserved for SoundCloud Go+ play only a preview without a subscription. The full track is not available here.'],
            ['Can I download a whole playlist?', 'Not from the playlist link. You can paste several track links at once, one per line.'],
        ],
        g: {
            t: 'How to download a SoundCloud track',
            d: 'Copy the link of a single SoundCloud track, paste a secret link with its full s- code and save the audio. First check for the artist’s own download button.',
            p: [
                ['Check for the artist’s own download button', 'Some artists offer the original file under More, Download file. If you see that option, use it: the original usually sounds better than any stream.'],
                ['Secret links', 'An artist can share an unpublished track with a link that ends in s- and a code. Paste the complete link. If the code is cut off, SoundCloud reports that the track does not exist.'],
            ],
        },
    },
    bll: {
        h: 'Bilibili Playlist and Multi-Part Downloader',
        d: 'Download several parts of a Bilibili video, or a public collection, in one go. Paste the link, tick the parts and save them from a queue.',
        l: 'Courses and series on Bilibili are often split into dozens of parts. Paste one link, tick the parts you need and let the queue work through them.',
        s: ['Copy the link to a multi-part video, a collection or a list in a creator’s space.', 'Paste it here and check the parts that appear.', 'Tick what you need and start. Try one part first to check the quality.'],
        u: 'Multi-part BV videos, public collections and series, and space.bilibili.com list pages. A link to one video in a collection often brings up the rest.',
        r: 'One file per part, saved one after another. Finished parts are kept if a later one fails.',
        q: [
            ['Why does the list start in the middle?', 'The link probably ends in ?p=5 or similar. Copy the link from part 1, or remove that ending.'],
            ['Are paid courses supported?', 'No. Paid, members-only and private videos cannot be downloaded.'],
            ['Can I back up my own uploads?', 'Yes, as long as the videos are public.'],
        ],
    },
    yt: {
        h: 'YouTube Downloader',
        d: 'Search YouTube or paste a link, then save the video as MP4 or just the sound as MP3. Works with videos, Shorts and public playlists.',
        l: 'Search by title or paste a link, pick the quality and save the video or only its sound.',
        s: ['Type a title in the search box, or paste a YouTube link.', 'Choose video or audio, then the quality.', 'Start the download and keep the page open until the file is saved.'],
        u: 'Links to one video work: youtube.com/watch, youtu.be, Shorts and finished live streams. A public playlist link opens a list so you can tick the videos you want. A channel page does not say which video you mean.',
        r: 'Video comes as an MP4 with sound. For audio you can choose MP3, M4A, Opus or WAV. YouTube stores high-quality picture and sound separately, so they are joined before saving, which takes a moment on long videos.',
        q: [
            ['Why is 1080p or 4K missing for my video?', 'Only the qualities YouTube has for that video can be saved. New uploads often start in low quality and get sharper versions a few hours later.'],
            ['Can I download videos that are several hours long?', 'Yes. A video longer than one hour, up to 10 hours, can be saved in parts of about one hour each. If the connection drops, the part continues from where it stopped.'],
            ['Can I save only the music?', 'Yes, switch to audio before you start. MP3 plays almost everywhere.'],
            ['Where does the file go on my phone?', 'On Android it is usually in the Downloads folder. On iPhone, look in the Files app and use Share, then Save Video, to move it to Photos.'],
            ['Do I need an account?', 'You do not need a YouTube account for public videos. FreeSaveVideo may ask you to sign in before a download.'],
        ],
    },
    mg: {
        h: 'Magnific Downloader for Free Images and Video Previews',
        d: 'Save photos, AI images and video previews that Magnific (formerly Freepik) offers for free. Paste the asset page link. Premium files are not included.',
        l: 'Found a free photo or clip on Magnific? Paste its page link and save the picture or the video preview.',
        s: ['Open an asset marked as free. Its address contains “free-”.', 'Paste the page link here.', 'If Magnific blocks the request, open the page in Chrome or Edge and use the FreeSaveVideo extension. For a clip, press play first.', 'Save the image or preview, and note whether the author must be credited.'],
        u: 'Pages for free photos, AI images, vectors, PSDs and stock clips on magnific.com. Direct image or video links from Magnific and older magnific.ai links work too.',
        r: 'You get what the page shows: a JPG or PNG picture, or a preview clip. For vectors and PSDs that means the preview picture, not the editable file.',
        q: [
            ['Is Magnific the same as Freepik?', 'Yes, Freepik was renamed Magnific. The older image upscaler at magnific.ai still runs separately for existing users.'],
            ['Can I get Premium files?', 'No. Anything that needs a subscription, credits or a login is out of reach.'],
            ['Do I have to credit the author?', 'Often you do. The licence is shown on the asset page, and saving the file here does not change it.'],
        ],
    },
    ytl: {
        h: 'YouTube Playlist Downloader',
        d: 'Paste a public or unlisted YouTube playlist, tick the videos you want and save them as MP4 or audio in one go, without copying every link.',
        l: 'Paste the link of a public playlist and choose which videos to save.',
        s: ['Open the playlist on YouTube and copy the address. It has list= in it.', 'Paste it here and look through the videos.', 'Tick the ones you want, choose video or audio, and start.'],
        u: 'youtube.com/playlist?list=… and videos opened from a playlist (watch?v=…&list=…). A channel page is not a playlist, and automatic mixes change for every viewer, so neither works.',
        r: 'One file per video. In Chrome or Edge on a computer you can pick a folder and all files go there. If a video is not available, the others continue.',
        q: [
            ['Does it work with Watch Later or my private playlists?', 'No, only you can open those. Set the playlist to Public or Unlisted and copy the link again.'],
            ['Can I download just a few videos from a long playlist?', 'Yes. Untick everything and select only those you need.'],
            ['Can I get the playlist as MP3?', 'Yes, choose audio before you start. Every video becomes its own sound file.'],
        ],
    },
    sp: {
        h: 'SOOP (AfreecaTV) Video Downloader',
        d: 'Save public SOOP replays and Catch clips as MP4, with long broadcasts split into parts you can pick. Links from the time when SOOP was called AfreecaTV work too.',
        l: 'Paste the link of a SOOP replay or Catch clip and save it as MP4. SOOP is the new name of AfreecaTV, and most old links still work.',
        s: ['Open the replay or the Catch clip and copy the address from the browser.', 'Paste it here. Long broadcasts come in several parts, so tick the ones you want.', 'Wait until the file is ready and save the MP4.'],
        u: 'vod.sooplive.com/player/… for replays and /player/…/catch for clips. Older links on vod.afreecatv.com and vod.sooplive.co.kr are recognised as well.',
        r: 'An MP4 in the quality you set, or the closest one SOOP has. A broadcast of several hours is split into parts, just as on SOOP.',
        q: [
            ['Can I record a live stream?', 'No. Wait until the streamer has published the replay.'],
            ['Does it work with subscriber-only or 19+ videos?', 'No. The video has to play without logging in.'],
        ],
    },
    bat: {
        h: 'Batch Video Downloader',
        d: 'Paste a list of video links, one per line, and download them one after another. Links from different sites can go in the same list.',
        l: 'Have ten tabs open with videos you want to keep? Paste all the links at once and let them download one after another.',
        s: ['Copy the links and put each one on its own line.', 'Paste the list here and check the videos that appear.', 'Choose video or audio, pick a folder if your browser offers it, and start.'],
        u: 'Links to single public videos. You can mix sites, for example three TikToks and a YouTube video. For a playlist, one link is enough.',
        r: 'One file per video. In Chrome or Edge on a computer they can all go to a folder you choose. In other browsers you press Save for each video. Files with the same name get a number, so nothing is overwritten.',
        q: [
            ['What if one of the links fails?', 'The others continue. The failed one stays in the list, and you can retry it on its own.'],
            ['How many links can I paste?', 'The page tells you if a list is too long. Splitting a big list into smaller ones also makes mistakes easier to spot.'],
            ['Can I close the browser while it runs?', 'No. Keep the page open and the computer awake until the last file is saved.'],
        ],
    },
    pll: {
        h: 'Playlist Downloader',
        d: 'Download a public playlist or series from YouTube, TikTok, Douyin or Bilibili. Paste one link and tick the videos you want.',
        l: 'Paste the link of a playlist, look through its videos and save the ones you want.',
        s: ['Open the playlist itself and copy its link, not the link of the channel.', 'Paste it here and wait for the list of videos.', 'Tick the videos, choose video or audio, and start.'],
        u: 'Public YouTube playlists (the link has list= in it), TikTok playlists, Douyin collections, and Bilibili collections or uploads with several parts. A channel or profile page is not a playlist.',
        r: 'Every video becomes its own file. If one video fails, the rest continue and you can retry the failed one.',
        q: [
            ['Can I choose only some of the videos?', 'Yes. Untick everything you do not need before you start.'],
            ['Why does my playlist not open?', 'It may be private. Open the link in a private browser window. If you do not see the list there, change it to Public or Unlisted.'],
            ['Can I save the whole playlist as music?', 'Yes, choose audio and each video is saved as a sound file.'],
        ],
    },
    ytm: {
        h: 'YouTube Playlist to MP3',
        d: 'Save the songs or talks of a public YouTube playlist as MP3 files. Paste the playlist link, tick what you want and choose audio.',
        l: 'Turn a public YouTube playlist into sound files you can play in the car or on a run.',
        s: ['Open the playlist on YouTube and copy the address with list= in it.', 'Paste it here and tick the videos you want to hear.', 'Choose audio and MP3, then start.'],
        u: 'Public and unlisted playlists. Watch Later, private playlists and the mixes YouTube creates for you do not work, because only you can see them.',
        r: 'One sound file per video, named after its title. MP3 plays almost everywhere. M4A, Opus and WAV are available too.',
        q: [
            ['Which bitrate should I choose?', '128 kbps is enough for speech, 192 or higher for music. Going higher makes the file larger but cannot add detail that YouTube does not have.'],
            ['Are the songs split if a video is a full album?', 'No, one video becomes one file.'],
            ['Why is a song missing?', 'The video was probably deleted, made private or blocked in some countries. The other songs still download.'],
        ],
    },
};

export default copy;
