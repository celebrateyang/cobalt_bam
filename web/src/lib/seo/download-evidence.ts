export type DownloadEvidence = {
    checkedAt: string;
    sourceUrl: string;
    bytes: number;
    duration: string;
    summary: string;
    scope: string;
};

const evidence: Record<string, DownloadEvidence> = {
    loom: {
        checkedAt: '2026-11-11',
        sourceUrl: 'https://www.loom.com/share/aa3d8b08bee74d05af5b42989e9f33e9',
        bytes: 17952151,
        duration: '00:02:56.59',
        summary: 'On November 11, 2026, we retrieved one complete public Loom sample: a 2 minute 56 second MP4, 17,952,151 bytes. Its video and audio decoded successfully.',
        scope: 'This was a local extraction and complete source-file check, not a test of every Loom link or a completed save through the production website. Browser saving was not tested in this check. Source restrictions can still prevent a result.',
    },
    tumblr: {
        checkedAt: '2026-11-11',
        sourceUrl: 'https://garfield-69.tumblr.com/post/696499862852780032',
        bytes: 3137316,
        duration: '00:00:21.78',
        summary: 'On November 11, 2026, we retrieved one complete public Tumblr sample: a 21 second MP4, 3,137,316 bytes. Its video and audio decoded successfully.',
        scope: 'This was a local extraction and complete source-file check, not a test of every Tumblr post or a completed save through the production website. Browser saving was not tested in this check. Source restrictions can still prevent a result.',
    },
    cctv: {
        checkedAt: '2026-12-03',
        sourceUrl: 'https://tv.cctv.com/2026/04/16/VIDEnJtM9YImth9DiCjlUzBC260416.shtml',
        bytes: 4601489,
        duration: '00:01:21.02',
        summary: 'On December 3, 2026, we remuxed one complete public tv.cctv.com sample into an MP4: 1 minute 21 seconds, 4,601,489 bytes, H.264 480x270 video with AAC stereo audio. Its video and audio decoded successfully.',
        scope: 'This was a local extraction and complete stream remux, not a test of every CCTV or 12371.cn page or a completed save through the production website. The public stream for this sample offered only 480x270; higher CCTV renditions are encrypted and not downloaded.',
    },
    ok: {
        checkedAt: '2026-12-08',
        sourceUrl: 'https://ok.ru/video/322721286769',
        bytes: 580361469,
        duration: '01:30:47.20',
        summary: 'On December 8, 2026, we retrieved one complete public OK.ru video uploaded to OK itself: a 1 hour 30 minute 480p MP4, 580,361,469 bytes. Its H.264 video and AAC audio decoded successfully.',
        scope: 'This was an extraction and complete file check inside our production server environment, not a completed save through the website or a test of every OK.ru link. Videos that OK only embeds from another site, live streams and restricted videos are outside this workflow.',
    },
    niconico: {
        checkedAt: '2026-12-08',
        sourceUrl: 'https://www.nicovideo.jp/watch/sm9',
        bytes: 16411095,
        duration: '00:05:20.13',
        summary: 'On December 8, 2026, we retrieved one complete public Niconico video (sm9): a 5 minute 20 second 360p MP4, 16,411,095 bytes, merged from its video and audio streams. Both decoded successfully.',
        scope: 'This was an extraction and complete file check inside our production server environment without a Niconico account, not a completed save through the website or a test of every video. Without premium access, Niconico usually offers lower renditions; members-only, paid and live content is outside this workflow.',
    },
    kugou: {
        checkedAt: '2026-12-08',
        sourceUrl: 'https://www.kugou.com/mixsong/g3s2gbf1.html',
        bytes: 3950756,
        duration: '00:04:06.88',
        summary: 'On December 8, 2026, we retrieved one complete free-to-play Kugou Music track: a 4 minute 6 second MP3, 3,950,756 bytes, which decoded successfully. In the same check, 2 of 6 tracks taken from the Kugou homepage returned no playable file because they required VIP access.',
        scope: 'This was an extraction and complete file check inside our production server environment, not a completed save through the website or a success-rate measurement. VIP-only and paid tracks are not unlocked; they fail instead of returning a short preview.',
    },
    podcast: {
        checkedAt: '2026-12-08',
        sourceUrl: 'https://podcasts.apple.com/us/podcast/the-daily/id1200361736',
        bytes: 55199313,
        duration: '00:45:39.12',
        summary: 'On December 8, 2026, an Apple Podcasts show page expanded into an episode list through its public RSS feed (capped at the 500 newest episodes). We retrieved the newest episode in full: a 45 minute 39 second MP3, 55,199,313 bytes, which decoded successfully.',
        scope: 'This was an extraction and complete file check inside our production server environment, not a completed save through the website. It covers podcasts that publish a public RSS feed; subscriber-only, Apple Podcasts subscription and Spotify-exclusive episodes are outside this workflow.',
    },
};

export const getDownloadEvidence = (platform: string): DownloadEvidence | undefined => evidence[platform];
