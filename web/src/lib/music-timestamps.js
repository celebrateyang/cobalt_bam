import { formatTime, parseDuration } from './timestamps.js';

/** @typedef {{ stamp: string, title: string }} Track */

const clock = /^\d{1,4}:[0-5]\d(?::[0-5]\d)?$/;

/** @param {string} raw */
export function trackSeconds(raw) {
    const value = raw.trim().replaceAll('\uff1a', ':');
    if (!clock.test(value) || (value.split(':').length === 3 && !/^\d{1,3}:[0-5]\d:/.test(value))) return null;
    return parseDuration(value);
}

/** @param {string} text @param {boolean} [timedOnly] @returns {Track[]} */
export function parseTrackList(text, timedOnly = false) {
    const tracks = [];
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim().replace(/^(?:[-*•]|\d{1,3}[.)、])\s+/, '');
        if (!line || /^https?:\/\//i.test(line)) continue;
        // Mobile share descriptions often flatten a whole chapter list onto one line.
        const markers = [...line.matchAll(/(?:^|\s)(\d{1,4}[:：]\d\d(?:[:：]\d\d)?)(?=\s+\S)/g)];
        if (markers.length > 1 && (timedOnly || markers[0].index === 0)) {
            for (const [i, marker] of markers.entries()) {
                const stamp = marker[1];
                const title = line.slice((marker.index ?? 0) + marker[0].length, markers[i+1]?.index)
                    .trim().replace(/^[-–—|]\s*/, '');
                if (title && trackSeconds(stamp) !== null) tracks.push({ stamp, title });
            }
            continue;
        }
        const prefix = line.match(/^[[(【]?(\d{1,4}[:：]\d\d(?:[:：]\d\d)?)(?![:：\d])[\])】]?\s*(?:[-–—|]\s*)?(.*)$/);
        const suffix = !prefix && line.match(/^(.+?)\s+[-–—|]?\s*[[(【]?(\d{1,4}[:：]\d\d(?:[:：]\d\d)?)[\])】]?$/);
        const stamp = prefix ? prefix[1] : suffix ? suffix[2] : '';
        const title = (prefix ? prefix[2] : suffix ? suffix[1] : line).trim();
        if (timedOnly && (!title || trackSeconds(stamp) === null)) continue;
        tracks.push({ stamp, title });
    }
    return tracks;
}

/** @param {{ chapters: { time: number, title: string }[], description: string }} metadata */
export function metadataTracks(metadata) {
    const chapters = metadata.chapters.map(c => ({ stamp: formatTime(c.time), title: c.title }));
    const description = parseTrackList(metadata.description, true);
    return chapters.length > 1 || chapters.length >= description.length ? chapters : description;
}

/** @param {Track[]} rows @param {string} duration */
export function trackTimeline(rows, duration) {
    const end = parseDuration(duration);
    const seen = new Set();
    const tracks = [];
    if (duration.trim() && !end) return { text: '', error: 'badDuration' };
    if (rows.length > 1000) return { text: '', error: 'limit' };
    for (const row of rows) {
        const seconds = trackSeconds(row.stamp);
        if (seconds === null || !row.title.trim()) return { text: '', error: 'incomplete' };
        if (end && seconds >= end) return { text: '', error: 'outside' };
        if (seen.has(seconds)) return { text: '', error: 'duplicate' };
        seen.add(seconds);
        tracks.push({ seconds, title: row.title.trim() });
    }
    tracks.sort((a, b) => a.seconds - b.seconds);
    return {
        text: tracks.map(t => formatTime(t.seconds) + ' ' + t.title).join('\n'),
        error: '',
    };
}
