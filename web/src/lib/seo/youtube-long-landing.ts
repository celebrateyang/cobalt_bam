import type { SeoLandingLocaleContent } from './landing-pages';

export const YOUTUBE_LONG_VIDEO_SLUG = 'youtube-long-video-downloader';

// Measured on 2026-12-26 against the public servers. Keep the numbers in step
// with a real check; do not turn them into a promise for every connection.
export const youtubeLongVideoCheck = {
    summary: 'On December 26, 2026, we downloaded the same 10-minute section of a three-hour public video from each of our three YouTube servers and interrupted every transfer three times: two dropped connections and one silent freeze. All nine interruptions continued from the exact byte where they stopped. The three finished files were the same size, and each one decoded from start to finish without an error.',
    phone: 'The same day, a phone downloading a part of about 1.5 GB moved to another network and back again. The transfer continued at about 256 MB and again at about 266 MB instead of returning to zero, and then ran to the end.',
    scope: 'These were our own checks, not an independent review. The section test ran the website\'s download code in a controlled setup. Results on other connections and devices can differ.',
};

export const youtubeLongVideoContent: SeoLandingLocaleContent = {
    quickAnswer: 'To download a long YouTube video, paste its link into FreeSaveVideo. A video longer than one hour, up to 10 hours, is offered in parts of about one hour each, and you choose one part, several parts or all of them. If the connection drops during a part, the download reconnects and continues from where it stopped instead of starting again. It runs in the browser on a computer or phone, with no software to install.',
    reviewedAt: '2026-12-26',
    metaTitle: 'YouTube Long Video Downloader - 1 to 10 Hours, Resumable | FreeSaveVideo',
    metaDescription: 'Download long YouTube videos of 1 to 10 hours in your browser. Save them in one-hour parts, and continue from where you stopped if the connection drops.',
    metaKeywords: ['youtube long video downloader', 'download long youtube videos', 'download 3 hour youtube video', 'download youtube video in parts', 'resume youtube download', 'split long youtube video'],
    h1: 'YouTube Long Video Downloader',
    lede: 'Save podcasts, lectures, concerts and finished live streams of up to 10 hours. FreeSaveVideo splits them into one-hour parts and picks up an interrupted download where it stopped.',
    heroTags: ['Videos up to 10 hours', 'One-hour parts', 'Continues after a dropped connection', 'Video up to 1080p, or audio'],
    supportedLinksTitle: 'Paste the link to one long video',
    supportedLinks: [
        { title: 'A YouTube video page', description: 'Copy the address of the video from your browser. A playlist parameter in the link is ignored here.' },
        { title: 'A short share link', description: 'The link from the YouTube Share button works the same way.' },
        { title: 'A finished live stream', description: 'Use the recording once the stream has ended and YouTube has published it as a normal video.' },
    ],
    stepsTitle: 'How to download a long YouTube video in parts',
    steps: [
        'Copy the link of the YouTube video and paste it above. A video longer than one hour opens the list of parts.',
        'For video, choose the quality, then select one part, several parts or all of them. You can also set your own start and end time. Audio of up to three hours is saved as one complete file.',
        'Start the download and keep the page open. The parts are saved one after another as separate numbered files.',
    ],
    featuresTitle: 'Built for hours, not minutes',
    features: [
        'Splits videos longer than one hour, up to 10 hours, into parts of about one hour.',
        'Continues an interrupted part from the last received byte.',
        'Downloads one part, several parts or the whole list in order.',
        'Cuts a custom time range when you only need one section.',
        'Saves video at up to 1080p, or audio only: up to three hours of audio in one file.',
        'Runs in the browser on computers and phones without installing software.',
    ],
    sections: [
        {
            title: 'Why download a long video in parts?',
            paragraphs: [
                'A three-hour video as a single file can be several gigabytes. One problem near the end can cost you the entire download, and a very large file is awkward to move to a phone.',
                'With one-hour parts, every finished part is already a file you can play. If you only need the second hour of a lecture, download that part and skip the rest. A short remainder is added to the last part, so you do not end up with a tiny extra file.',
            ],
        },
        {
            title: 'What happens when the connection drops?',
            paragraphs: [
                'The page keeps what it has already received. It reconnects by itself, tells the server how many bytes it has, and the server sends the rest. You do not need to press anything or find the video again.',
                'This also covers moving from Wi-Fi to mobile data and connections that go silent without an error. The server holds your place for about five minutes after a disconnect.',
            ],
        },
        { title: 'What we tested', paragraphs: [youtubeLongVideoCheck.summary, youtubeLongVideoCheck.phone, youtubeLongVideoCheck.scope] },
        {
            title: 'Tips for very long videos',
            paragraphs: [
                'On a phone, choose 480p or 720p, keep the screen on and stay on the page. Locking the phone or closing the tab can stop a download. For many parts at 1080p, a computer is the better choice.',
                'Each part may repeat a few seconds from the end of the previous one, because a video can only be cut cleanly at certain frames. Nothing between two parts is missing.',
            ],
        },
    ],
    sources: [],
    faqTitle: 'Long YouTube video questions',
    faqs: [
        { q: 'How do I download a YouTube video longer than 2 hours?', a: 'Paste the video link on this page. FreeSaveVideo lists the video in parts of about one hour each. Select all parts to save the complete video, or only the parts you need.' },
        { q: 'What is the longest YouTube video I can download?', a: 'Videos of up to 10 hours can be downloaded in parts. For a longer video, no parts are offered.' },
        { q: 'Can I resume an interrupted YouTube download?', a: 'Yes. While the page stays open, an interrupted part reconnects automatically and continues from the last received byte. The server keeps your place for about five minutes. After a longer break or a closed tab, start that part again; the parts you already saved are not affected.' },
        { q: 'Can I switch from Wi-Fi to mobile data during a download?', a: 'Yes. The old connection ends, the page opens a new one and the part continues where it stopped. It can take up to a minute until the browser notices that the old connection is gone.' },
        { q: 'Can I download only one section of a long video?', a: 'Yes. Choose a single part, or switch to a custom range and enter the start and end time.' },
        { q: 'Can I save a long YouTube video as MP3?', a: 'Yes. Choose audio before you start. Audio of up to three hours is saved as one complete file, and longer recordings are offered in parts of about one hour. The original audio format is kept by default; choose MP3 in the audio settings if you need it. This is useful for podcasts, lectures and mixes.' },
        { q: 'Which video format and quality do I get?', a: 'You can choose 360p, 480p, 720p or 1080p when YouTube offers it. Parts are usually WebM files with the original picture, and MP4 in some cases. Desktop browsers and VLC play both. If a WebM file does not open on an iPhone, use VLC.' },
        { q: 'Does it work on iPhone and Android?', a: 'It runs in the mobile browser without an app. On iPhone, tap the save button when a part is finished. Choose 480p or 720p for long videos to keep the files manageable.' },
    ],
    disclaimer: 'Save only public content you own or have permission to download. FreeSaveVideo is independent of YouTube. Private, members-only and DRM-protected videos are not supported.',
};
