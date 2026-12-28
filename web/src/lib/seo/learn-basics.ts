import type { LearnPage } from './learn-pages';

const updatedAt = '2026-12-27';

/** Short how-to articles for visitors who are new to saving online videos. English only. */
export const basicLearnPages: LearnPage[] = [
    {
        slug: 'save-online-videos-offline-study',
        title: 'How to save online videos for offline study',
        description:
            'Save lectures and tutorials before a trip or a class without Wi-Fi: how much space you need, how to name files, and what to do with long playlists.',
        updatedAt,
        readingTime: '4 min read',
        category: 'Offline study',
        summary:
            'Copy the link of each lecture, save it at 720p, and put the files for one course in one folder. Do it the day before you need them, on Wi-Fi.',
        keyTakeaways: [
            '720p is enough to read slides on a laptop and takes far less space than 1080p.',
            'For lectures you only listen to, save the audio instead of the video.',
            'Play a few seconds of each file before you leave. A broken file is easy to replace at home and impossible to replace on a plane.',
        ],
        sections: [
            {
                heading: 'Work out how much space you need',
                body: [
                    'An hour of 720p video is very roughly 500 MB to 1 GB. Slides and talking heads end up at the low end, fast screen recordings higher. Ten one-hour lectures can fill 10 GB, which matters on a phone.',
                    'If space is tight, save the lectures with diagrams as video and the rest as audio. An hour of speech in MP3 is usually well under 100 MB.',
                ],
            },
            {
                heading: 'Save the lectures',
                body: [
                    'Open the lecture itself and copy its link. The link to a channel or a search page does not say which video you want. If the course is a public YouTube playlist, copy the playlist link and tick the lessons you need.',
                    'Several downloads run one after another. Leave the page open while they do, and check that every finished item has actually been saved. In Chrome or Edge on a computer you can pick a folder once and have files saved there automatically.',
                ],
            },
            {
                heading: 'Name the files so you can find them',
                body: [
                    'Put a number first: “03 Photosynthesis.mp4” sorts correctly, “Lecture on photosynthesis (final).mp4” does not. One folder per course is enough.',
                ],
            },
            {
                heading: 'What you cannot save this way',
                body: [
                    'Courses behind a login or a payment, such as most paid learning platforms, will not work. Look for a download button in that platform’s own app, since many of them offer offline viewing to enrolled students.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Can I watch the files on a tablet?',
                a: 'Yes. MP4 plays on iPad and Android tablets. Copy the files over with a cable, a cloud drive or a transfer between browsers.',
            },
            {
                q: 'Am I allowed to keep copies for studying?',
                a: 'It depends on the creator, the platform and the law where you live. Lectures published under an open licence are the safest choice. Do not share copies of material that is not yours.',
            },
        ],
        relatedDownloads: ['youtube-download', 'youtube-playlist-downloader', 'vimeo-video-download'],
        relatedGuides: ['youtube-download-guide', 'vimeo-download-guide'],
        keywords: ['save videos for offline study', 'download lectures', 'watch lectures offline'],
    },
    {
        slug: 'convert-video-to-audio-language-learning',
        title: 'Turn videos into audio for language learning',
        description:
            'Listen to interviews, vlogs and lessons in a foreign language on the go. How to get the audio from an online video or from a file on your computer.',
        updatedAt,
        readingTime: '4 min read',
        category: 'Audio learning',
        summary:
            'If the video is online, paste its link and choose audio. If you already have the file, open the audio extractor and pick the file. MP3 at 128 kbps is fine for speech.',
        keyTakeaways: [
            'Short clips you replay many times teach more than one long recording.',
            'Speech does not need a high bitrate. 128 kbps MP3 sounds the same to most ears and stays small.',
            'The audio extractor works inside your browser, so a private class recording stays on your computer.',
        ],
        sections: [
            {
                heading: 'Pick something you half understand',
                body: [
                    'Audio without pictures is harder than video. Start with a video you have already watched, ideally with subtitles, and then listen to the sound alone. News channels made for learners, slow interviews and recipe videos work well because the words repeat.',
                ],
            },
            {
                heading: 'Get the audio from an online video',
                body: [
                    'Copy the link of the video, paste it into the downloader and switch to audio before you start. YouTube, TikTok and SoundCloud links are the most common sources.',
                    'MP3 plays on everything, including old players and car stereos. M4A is slightly smaller at the same quality and works on all current phones.',
                ],
            },
            {
                heading: 'Get the audio from a file you already have',
                body: [
                    'Recorded your own class or got a video from your teacher? Open the audio extractor, choose the file and save the sound as MP3, M4A or WAV. Nothing is uploaded. Very long recordings can run out of memory on a phone, so use a computer for those.',
                ],
            },
            {
                heading: 'Use it so that it sticks',
                body: [
                    'Try three passes: listen once without stopping, listen again with the transcript, then repeat each sentence aloud right after the speaker. Most podcast apps and music players let you slow playback to 0.75×.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Does a higher bitrate make speech clearer?',
                a: 'Only if the original is clear. A noisy recording stays noisy at 320 kbps and just takes more space.',
            },
            {
                q: 'How do I get the files onto my phone?',
                a: 'Save them on the phone directly, or move them from the computer by cable or with a browser-to-browser transfer. Android music apps find new files by themselves. On iPhone, play them from the Files app.',
            },
        ],
        relatedDownloads: ['youtube-download', 'soundcloud-audio-download', 'tiktok-mp3-download'],
        relatedGuides: ['youtube-download-guide', 'soundcloud-download-guide'],
        relatedTools: [
            { title: 'Audio extractor', description: 'Save the sound of a video file on your device as MP3, M4A or WAV.', href: '/en/remux' },
        ],
        keywords: ['video to audio language learning', 'listening practice mp3', 'extract audio from video'],
    },
    {
        slug: 'download-youtube-videos-playlists-online',
        title: 'How to download YouTube videos and playlists',
        description:
            'Save one YouTube video, several at once or a whole public playlist. Which link to copy, which quality to choose and why some videos are missing.',
        updatedAt,
        readingTime: '5 min read',
        category: 'YouTube',
        summary:
            'For one video, copy the link from the Share button. For a playlist, open the playlist page and copy its address, then tick the videos you want. Choose 720p for a phone and 1080p for a TV or monitor.',
        keyTakeaways: [
            'A playlist link contains “list=”. If that part is missing, you will only get one video.',
            'Private, deleted and members-only videos in a playlist are skipped. The others still download.',
            'Watch Later and automatic mixes belong to your account and cannot be opened by a downloader.',
        ],
        sections: [
            {
                heading: 'One video or Short',
                body: [
                    'Press Share under the video and copy the link. Links that start with youtu.be, youtube.com/watch or youtube.com/shorts all work. You can also type the title into the search box on the YouTube downloader page.',
                ],
            },
            {
                heading: 'A whole playlist',
                body: [
                    'Open the playlist itself rather than one of its videos, and copy the address from the browser. After you paste it, the videos appear as a list. Untick what you do not need, because fifty videos at 1080p can take many gigabytes and hours of waiting.',
                    'Each video is saved as its own file. If one fails, retry only that one.',
                ],
            },
            {
                heading: 'Which quality to choose',
                body: [
                    'On a phone screen, 720p and 1080p look nearly the same. For a TV, take 1080p or higher. You cannot get more than what was uploaded: a video from 2009 may only exist in 360p.',
                    'YouTube keeps high-quality picture and sound in separate files. They have to be joined before you can save the video, so 1080p takes longer to prepare than 360p.',
                ],
            },
            {
                heading: 'If you only want the sound',
                body: [
                    'Choose audio before you start. This is the quickest way to save talks, podcasts and practice tracks, and the files are about a tenth of the size.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Can I download every video from a channel?',
                a: 'Not with the channel link. Many channels have a playlist with all their uploads or one per topic. Copy that playlist link instead.',
            },
            {
                q: 'Why does a new video only offer 360p?',
                a: 'YouTube needs time to prepare the sharper versions. Try again after a few hours.',
            },
            {
                q: 'Is there an official way?',
                a: 'Yes. YouTube Premium lets you watch videos offline inside the YouTube app. The videos stay in the app and are not separate files.',
            },
        ],
        relatedDownloads: ['youtube-download', 'youtube-playlist-downloader', 'youtube-shorts-download'],
        relatedGuides: ['youtube-download-guide', 'youtube-shorts-download-guide'],
        relatedArticles: ['youtube-playlist-only-one-video-fix'],
        keywords: ['download youtube videos', 'download youtube playlist', 'youtube playlist downloader'],
    },
    {
        slug: 'download-subtitles-learning-materials',
        title: 'How to get subtitles and transcripts from online videos',
        description:
            'Where to find the transcript of a YouTube video or lecture, how to copy it into your notes, and what to do when a video has no subtitles.',
        updatedAt,
        readingTime: '4 min read',
        category: 'Learning materials',
        summary:
            'On YouTube, open the description and press “Show transcript”, then copy the text. For lectures, look on the course page first, because many teachers upload slides and a transcript there.',
        keyTakeaways: [
            'Saving a video does not automatically save its subtitles. They are a separate file.',
            'Automatic captions get names, numbers and technical terms wrong. Check them before you quote them.',
            'If the words are part of the picture, they will be in the saved video but cannot be copied as text.',
        ],
        sections: [
            {
                heading: 'Copy a transcript from YouTube',
                body: [
                    'On a computer, open the video, expand the description and press “Show transcript”. A panel opens next to the video. You can hide the timestamps from the menu in that panel, then select the text and copy it.',
                    'No button? The video has no captions, or the owner has switched them off.',
                ],
            },
            {
                heading: 'Look on the original page',
                body: [
                    'TED, most universities and many public broadcasters publish full transcripts written by people, which are far better than automatic ones. Slides, exercises and reading lists are usually linked in the description or on the course page.',
                ],
            },
            {
                heading: 'When there are no subtitles at all',
                body: [
                    'Save the audio and run it through a speech-to-text tool. Phones and computers now include one, and several free programs work offline. Expect to correct the result, especially with accents or background music.',
                ],
            },
        ],
        faqs: [
            {
                q: 'What is an SRT file?',
                a: 'A plain text file with subtitles and the time each line appears. Put it next to the video with the same name and players such as VLC load it automatically.',
            },
            {
                q: 'Can I translate a transcript?',
                a: 'Yes, once you have the text, any translation tool can handle it. Translate paragraph by paragraph, since single subtitle lines often break in the middle of a sentence.',
            },
        ],
        relatedDownloads: ['youtube-download', 'vimeo-video-download'],
        relatedGuides: ['youtube-download-guide', 'vimeo-download-guide'],
        keywords: ['youtube transcript', 'download subtitles', 'lecture transcript'],
    },
    {
        slug: 'video-download-errors-explained',
        title: 'Why a video download fails and how to fix it',
        description:
            'No result, no sound, low quality or a file you cannot find: the usual causes of a failed video download and what to try first before you paste the link again.',
        updatedAt,
        readingTime: '5 min read',
        category: 'Troubleshooting',
        summary:
            'Open the link in a private browser window. If the video does not play there, it needs a login or no longer exists, and no downloader can fetch it. If it does play, copy the link again from the Share button and retry.',
        keyTakeaways: [
            'A link that works in your app may still be private. Apps are signed in, private windows are not.',
            'Links to profiles, channels and search results do not point to a single video.',
            'If many videos from the same site fail at once, the site has probably changed something. Try again later.',
        ],
        sections: [
            {
                heading: 'Nothing is found',
                body: [
                    'Most often the link is the problem. Copy it from the Share button of the video itself, not from the address of a feed or a profile. Remove any text that was copied along with it.',
                    'Then test it in a private window. A login page means the video is not public. “Not available in your country” means it is blocked by region.',
                ],
            },
            {
                heading: 'The video has no sound',
                body: [
                    'Play the original first, because some posts really are silent, and music is sometimes muted for copyright reasons. If the original has sound, check that you did not choose a muted download. A few players also cannot play certain sound formats, so try the file in VLC.',
                ],
            },
            {
                heading: 'The picture is blurry',
                body: [
                    'You get at most what the site has. New uploads often start in low quality. Videos that were reposted from another app have usually been compressed twice, so look for the original post.',
                ],
            },
            {
                heading: 'It stops halfway',
                body: [
                    'Long videos take a while and the page has to stay open. On a phone, switching to another app can pause the download. Keep the screen on, use Wi-Fi, or choose a lower quality.',
                ],
            },
            {
                heading: 'It says finished, but where is the file?',
                body: [
                    'Look in the Downloads folder. On iPhone that is inside the Files app, not in Photos. If the item is still in the download list on the page, press Save next to it.',
                ],
            },
        ],
        table: {
            headers: ['What you see', 'Likely reason', 'Try this'],
            rows: [
                ['Nothing found', 'Wrong link, private or deleted video', 'Open the link in a private window, then copy it again'],
                ['No sound', 'Silent original or muted download', 'Play the original, then download with sound'],
                ['Low quality', 'The site has no better version', 'Wait a few hours or find the original upload'],
                ['Stops halfway', 'Phone went to sleep or weak connection', 'Keep the page open and use Wi-Fi'],
                ['File missing', 'Saved to Downloads or not saved yet', 'Check Downloads or Files, then press Save'],
            ],
        },
        faqs: [
            {
                q: 'Why does the video play in my app but not here?',
                a: 'Your app is signed in to your account. A downloader only sees what someone without an account sees.',
            },
            {
                q: 'What should I send when I report a problem?',
                a: 'The link, the message on the screen, and whether you used a phone or a computer. That is usually enough to reproduce it.',
            },
        ],
        relatedDownloads: ['youtube-download', 'instagram-reels-download', 'tiktok-no-watermark'],
        relatedGuides: ['youtube-download-guide', 'instagram-download-guide', 'tiktok-download-guide'],
        keywords: ['video download failed', 'downloaded video no sound', 'where is my downloaded video'],
    },
    {
        slug: 'best-link-types-for-video-downloaders',
        title: 'Which video link should you copy?',
        description:
            'How to copy the right link on YouTube, TikTok, Instagram, Facebook, X and Reddit, and which links never lead to a video.',
        updatedAt,
        readingTime: '3 min read',
        category: 'Link preparation',
        summary:
            'Open the one video you want and use its Share button to copy the link. Links to a profile, a channel, a hashtag or a search page do not say which video you mean.',
        keyTakeaways: [
            'Short links such as youtu.be, vm.tiktok.com and fb.watch are fine.',
            'Extra text after a question mark, such as “?igsh=…” or “?si=…”, is only tracking. It does no harm.',
            'To check a link, open it in a private window. You should see exactly one video.',
        ],
        sections: [
            {
                heading: 'Where the link is in each app',
                body: ['The button is not always called the same.'],
                bullets: [
                    'YouTube: Share, then Copy link.',
                    'TikTok: the arrow on the right, then Copy link.',
                    'Instagram: the paper plane, then Copy link. In some versions it is under the three dots.',
                    'Facebook: Share, then Copy link.',
                    'X: the share icon under the post, then Copy link.',
                    'Reddit: Share, then Copy link. Use the post, not the subreddit.',
                ],
            },
            {
                heading: 'Links that do not work',
                body: [
                    'A profile or channel contains hundreds of videos. A search page looks different for everyone. A story disappears after a day. And a link from a private group opens only for its members.',
                ],
            },
            {
                heading: 'Links to several videos',
                body: [
                    'Public YouTube playlists and a few similar collections can be opened as a list. For anything else, paste the links one below the other. Doubles are removed.',
                ],
            },
        ],
        table: {
            headers: ['Link to', 'Works?', 'Why'],
            rows: [
                ['A video, Reel or Short', 'Yes', 'It points to one video'],
                ['A post with several clips', 'Yes', 'You choose the clips'],
                ['A public YouTube playlist', 'Yes', 'It opens as a list'],
                ['A profile or channel', 'No', 'No single video is named'],
                ['A search or hashtag page', 'No', 'The results keep changing'],
            ],
        },
        faqs: [
            {
                q: 'Should I remove the part after the question mark?',
                a: 'You can, but be careful with YouTube: “?v=” and “list=” are needed. If in doubt, leave the link as it is.',
            },
            {
                q: 'The link opens the app instead of the browser. Is that a problem?',
                a: 'No. Just copy and paste it, you do not have to open it.',
            },
        ],
        relatedDownloads: ['youtube-download', 'tiktok-no-watermark', 'facebook-video-download'],
        relatedGuides: ['tiktok-download-guide', 'instagram-download-guide', 'facebook-download-guide'],
        keywords: ['copy video link', 'video share link', 'which link for video downloader'],
    },
    {
        slug: 'instagram-reels-download-guide-online',
        title: 'How to save Instagram Reels to your phone or computer',
        description:
            'Save a public Reel as a video file, find it on iPhone or Android, and fix the common problems: login pages, missing music and private accounts.',
        updatedAt,
        readingTime: '4 min read',
        category: 'Instagram Reels',
        summary:
            'Open the Reel, tap the paper plane, copy the link and paste it into the Reels downloader. The Reel has to come from a public account.',
        keyTakeaways: [
            'Bookmarking a Reel in Instagram does not store it on your phone. If the author deletes it, it is gone.',
            'Reels from private accounts cannot be saved, even if you follow the account.',
            'On iPhone the video first lands in Files. Move it to Photos with Share, then Save Video.',
        ],
        sections: [
            {
                heading: 'On a phone',
                body: [
                    'Open the Reel in the Instagram app, tap the paper plane and choose Copy link. Open the Reels downloader in Safari or Chrome, paste the link and save the video.',
                    'Android puts the file in Downloads, and it normally shows up in the gallery too. On iPhone, open the Files app, tap the video, then Share and Save Video.',
                ],
            },
            {
                heading: 'On a computer',
                body: [
                    'Open the Reel on instagram.com and copy the address. It looks like instagram.com/reel/ followed by a short code. The file goes to your Downloads folder.',
                ],
            },
            {
                heading: 'If it does not work',
                body: [
                    'Open the link in a private window. If Instagram asks you to log in, wait a few minutes and try again: it sometimes shows the login page for public Reels as well. If it keeps asking, the account is private or the Reel has an age limit.',
                    'Some Reels are published without their music in certain countries. In that case the saved file is silent as well.',
                ],
            },
            {
                heading: 'Your own Reels',
                body: [
                    'You can save your own Reel from the three-dot menu in the app, but licensed music is often removed. To keep the version with your voice and edits, save it before you publish.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Does the author find out?',
                a: 'Instagram does not notify anyone when a public Reel is saved with a link.',
            },
            {
                q: 'May I repost a Reel I saved?',
                a: 'Ask the author first. Giving credit is polite, but it does not replace permission.',
            },
        ],
        relatedDownloads: ['instagram-reels-download', 'instagram-video-download', 'facebook-video-download'],
        relatedGuides: ['instagram-download-guide', 'facebook-download-guide'],
        keywords: ['save instagram reels', 'download reels to phone', 'instagram reels downloader'],
    },
    {
        slug: 'download-tiktok-without-watermark-online',
        title: 'How to save a TikTok without the watermark',
        description:
            'Why TikTok adds a watermark, how to save a public video without it, and what to do when the clean version is not available.',
        updatedAt,
        readingTime: '4 min read',
        category: 'TikTok',
        summary:
            'TikTok adds its logo and the username only when you use Save video in the app. Copy the link and paste it into the downloader to look for the version without them. It is not available for every video.',
        keyTakeaways: [
            'The moving logo is added by TikTok’s Save button. It is not part of the video you watch.',
            'Text and stickers added by the creator are part of the picture and stay.',
            'Leave the creator’s name in your caption if you share the clip.',
        ],
        sections: [
            {
                heading: 'Save the video',
                body: [
                    'In TikTok, tap the arrow on the right and choose Copy link. Paste the link and download the result.',
                ],
            },
            {
                heading: 'If the logo is still there',
                body: [
                    'Then the clip was probably downloaded with the logo and uploaded again by someone else. The logo is now part of the picture. Search for the original by the username shown in the watermark and use that link.',
                ],
            },
            {
                heading: 'Photo posts and sounds',
                body: [
                    'Posts with pictures are saved as images, one by one. If you only need the music or the voice, use the TikTok MP3 page.',
                ],
            },
            {
                heading: 'Posting to another app',
                body: [
                    'Instagram has said that it recommends fewer Reels with a visible logo from another app. For your own videos, the cleanest way is to export them from your editing app before you post them anywhere.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Can I use someone else’s TikTok in my video?',
                a: 'Only with permission. Removing a watermark does not change who owns the video.',
            },
            {
                q: 'Why does TikTok say the video is unavailable?',
                a: 'It was deleted, set to private or blocked in your country. In all three cases it cannot be downloaded.',
            },
        ],
        relatedDownloads: ['tiktok-no-watermark', 'tiktok-mp3-download', 'tiktok-collection-download'],
        relatedGuides: ['tiktok-download-guide', 'tiktok-mp3-download-guide'],
        keywords: ['tiktok without watermark', 'save tiktok no logo', 'remove tiktok watermark'],
    },
    {
        slug: 'youtube-shorts-download-online',
        title: 'How to download YouTube Shorts',
        description:
            'Save a Short as a vertical MP4 on your phone or computer, keep only its music, and find out why some Shorts have no download button in YouTube.',
        updatedAt,
        readingTime: '3 min read',
        category: 'YouTube Shorts',
        summary:
            'Tap Share on the Short, copy the link and paste it into the Shorts downloader. You get a vertical MP4 with sound.',
        keyTakeaways: [
            'A Short is an ordinary YouTube video. Its link works with /shorts/ and with /watch?v=.',
            'The file stays vertical. On a computer it plays with black bars left and right.',
            'Shorts are small, usually a few megabytes to a few dozen, so you can take the best quality.',
        ],
        sections: [
            {
                heading: 'Copy the link while the Short is playing',
                body: [
                    'Shorts change as soon as you swipe, so it is easy to copy the wrong one. Pause the video first, then tap Share and Copy link.',
                    'On a computer the address in the browser changes with every Short. Copy it while the right one is on screen.',
                ],
            },
            {
                heading: 'Save several Shorts',
                body: [
                    'Paste one link per line. If the creator has put the Shorts into a public playlist, you can use the playlist link instead.',
                ],
            },
            {
                heading: 'Only the sound',
                body: [
                    'Choose audio before you start. Many Shorts use just a few seconds of a song, so if you want the whole track, look for the original. Its name is at the bottom of the Short.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Why is there no download button in the YouTube app?',
                a: 'The button depends on the creator, the country and whether you have Premium. Creators can switch it off for their Shorts.',
            },
            {
                q: 'Can I turn a Short into a horizontal video?',
                a: 'Not without cropping most of it. Editors usually place it in the middle and blur the background.',
            },
        ],
        relatedDownloads: ['youtube-shorts-download', 'youtube-download', 'tiktok-no-watermark'],
        relatedGuides: ['youtube-shorts-download-guide', 'youtube-download-guide'],
        keywords: ['download youtube shorts', 'save youtube shorts', 'youtube shorts mp4'],
    },
    {
        slug: 'extract-audio-from-short-videos',
        title: 'How to get the sound from a TikTok, Reel or Short',
        description:
            'Save the music or voice from a TikTok, Reel or YouTube Short as MP3, find the full song it comes from, and turn the clip into a ringtone on Android or iPhone.',
        updatedAt,
        readingTime: '4 min read',
        category: 'Audio extraction',
        summary:
            'For TikTok and YouTube, paste the link and choose audio. For an Instagram Reel, save the video first and pull the sound out with the audio extractor.',
        keyTakeaways: [
            'The name of the song is usually shown at the bottom of the video. Tap it to see where it comes from.',
            'A clip often contains only 15 to 30 seconds of a song, sometimes sped up.',
            'Music in short videos is nearly always protected by copyright. Keep it for yourself unless you have a licence.',
        ],
        sections: [
            {
                heading: 'From a link',
                body: [
                    'The TikTok MP3 page saves the sound of a post directly. On the YouTube page, switch to audio before you start. MP3 is the safe choice for any player.',
                ],
            },
            {
                heading: 'From a video on your device',
                body: [
                    'Open the audio extractor, choose the video and save the sound as MP3, M4A or WAV. This also works for Reels, WhatsApp videos and your own recordings. The file is processed in your browser and not uploaded.',
                ],
            },
            {
                heading: 'Make it a ringtone',
                body: [
                    'On Android, move the MP3 to the Ringtones folder and choose it in the sound settings. On iPhone, open the file in the free GarageBand app and share it as a ringtone. Keep it under 30 seconds.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Can I separate the voice from the music?',
                a: 'Not with a downloader. There are special programs that split vocals and music, with mixed results on short clips.',
            },
            {
                q: 'Why is the sound so quiet or dull?',
                a: 'Short-video apps compress sound heavily. If it is a song, the original on a music service will sound much better.',
            },
        ],
        relatedDownloads: ['tiktok-mp3-download', 'youtube-shorts-download', 'instagram-reels-download'],
        relatedGuides: ['tiktok-mp3-download-guide', 'youtube-shorts-download-guide'],
        relatedTools: [
            { title: 'Audio extractor', description: 'Save the sound of a video file on your device as MP3, M4A or WAV.', href: '/en/remux' },
        ],
        keywords: ['tiktok sound to mp3', 'extract audio from reels', 'video sound to ringtone'],
    },
    {
        slug: 'public-video-download-safety',
        title: 'Is it safe and legal to download online videos?',
        description:
            'How to recognise a dangerous download site, what copyright means for videos you save, and when you should not download at all.',
        updatedAt,
        readingTime: '5 min read',
        category: 'Safety',
        summary:
            'A video you download should be a video file such as MP4, never a program. Whether you may save it depends on who owns it, what the platform allows and the law in your country.',
        keyTakeaways: [
            'Never open an .exe, .dmg or .apk file that a site offers you instead of a video.',
            'Do not enter the password of your social media account on a download site.',
            'Being able to watch a video for free does not make it free to copy or repost.',
        ],
        sections: [
            {
                heading: 'Warning signs on a download site',
                body: ['Close the page if you see any of these.'],
                bullets: [
                    'The download is a program, or a ZIP file with a program inside.',
                    'You have to allow notifications before you can continue.',
                    'It claims that your computer is infected or your player is out of date.',
                    'It asks for your Instagram, Facebook or Google password.',
                    'It promises to open private accounts.',
                ],
            },
            {
                heading: 'What the law says, in short',
                body: [
                    'Videos belong to the people who made them. Many countries allow some private copies, others are stricter, and most platforms restrict downloading in their terms of use. This is general information, not legal advice.',
                    'You are on safe ground with your own videos, with videos under a Creative Commons licence if you follow its terms, with works in the public domain, and when the owner has agreed.',
                ],
            },
            {
                heading: 'Reposting is a different matter',
                body: [
                    'Keeping a clip to watch on the train is one thing. Uploading it again, using it in an advert or selling it needs permission, and naming the creator is not enough. If people can be recognised in the video, their privacy matters too.',
                ],
            },
            {
                heading: 'Private files',
                body: [
                    'For converting your own recordings, choose a tool that works on your device. The audio extractor and converter on this site run in your browser, so the file is not sent anywhere.',
                ],
            },
        ],
        faqs: [
            {
                q: 'Can an MP4 file contain a virus?',
                a: 'It is very rare. The usual trick is a program with a name like “video.mp4.exe”. Turn on file extensions in Windows so you can see the real ending.',
            },
            {
                q: 'Can I download a video with my own child in it from a school page?',
                a: 'Ask the school for the original. You will get better quality, and other children in the video have a right to privacy.',
            },
        ],
        relatedDownloads: ['youtube-download', 'facebook-video-download', 'vimeo-video-download'],
        relatedGuides: ['youtube-download-guide', 'facebook-download-guide'],
        keywords: ['is it legal to download videos', 'safe video downloader', 'video download copyright'],
    },
];
