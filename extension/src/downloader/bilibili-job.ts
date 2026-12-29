import type { DetectedMedia } from '../adapters/types';
import { sanitizeDownloadPath } from './filename';

const mediaHosts = ['bilivideo.com', 'akamaized.net'];

export const isBilibiliMediaUrl = (value: string) => {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.port && /\.m4s$/i.test(url.pathname) &&
            mediaHosts.some((host) => url.hostname.endsWith(`.${host}`)) &&
            (url.hostname.endsWith('.bilivideo.com') || url.hostname.startsWith('upos-'));
    } catch {
        return false;
    }
};

// Each entry of `tracks` lists equivalent URLs for one file, best host first.
export type BilibiliJob = { tracks: string[][]; filename: string; referer: string; createdAt: number };

const refererFor = (sourcePageUrl?: string) => {
    try {
        if (/(^|\.)bilibili\.tv$/i.test(new URL(sourcePageUrl || '').hostname)) return 'https://www.bilibili.tv/';
    } catch {
        // Use the main site below.
    }
    return 'https://www.bilibili.com/';
};

export async function openBilibiliDownload(url: string, filename?: string, media?: DetectedMedia) {
    const audioOnly = media?.kind === 'audio';
    const tracks = [[url, ...(media?.backupUrls ?? [])], ...(!audioOnly && media?.audioUrls?.length ? [media.audioUrls] : [])]
        .map((urls) => [...new Set(urls)].filter(isBilibiliMediaUrl));
    if (tracks.some((urls) => !urls.length)) throw new Error('Unsupported Bilibili resource.');
    const path = sanitizeDownloadPath(filename || `FreeSaveVideo/bilibili.${audioOnly ? 'm4a' : 'mp4'}`);
    if (!(audioOnly ? /\.m4a$/i : /\.mp4$/i).test(path)) throw new Error('Unexpected Bilibili filename.');
    const key = `bilibili-job-${crypto.randomUUID()}`;
    const job: BilibiliJob = { tracks, filename: path, referer: refererFor(media?.sourcePageUrl), createdAt: Date.now() };
    await chrome.storage.session.set({ [key]: job });
    try {
        await chrome.tabs.create({ url: chrome.runtime.getURL(`download/index.html#${key}`) });
    } catch (error) {
        await chrome.storage.session.remove(key);
        throw error;
    }
}
