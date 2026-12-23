// The browser prototype can decode VP9 and Opus. Restrict clip inputs to
// separate progressive WebM tracks with known exact lengths; a manifest or an
// estimated length cannot safely back the browser's random-access device.
import { isYoutubeMediaUrl } from './youtube-full360.js';

export function selectYoutubeClipFormats(formats, maxHeight, { maxFileSize = 0x7fffffff } = {}) {
    if (!Array.isArray(formats) || !Number.isFinite(maxHeight) || maxHeight <= 0) return null;
    const usable = formats.filter(format => {
        if (!format || format.ext !== 'webm' || format.protocol !== 'https'
            || !Number.isSafeInteger(format.filesize) || format.filesize <= 0
            // The current browser build failed on an input above 2 GiB; keep
            // seeking within the tested signed 32-bit range until verified.
            || format.filesize > maxFileSize
            || typeof format.url !== 'string') return false;
        return isYoutubeMediaUrl(format.url);
    });
    const video = usable.filter(format => /^(?:vp9|vp09)/i.test(format.vcodec || '')
        && (!format.acodec || format.acodec === 'none')
        && Number.isFinite(format.height) && format.height > 0 && format.height <= maxHeight)
        .sort((a, b) => b.height - a.height || (b.tbr || 0) - (a.tbr || 0))[0];
    const isDrc = format => /(?:^|[-_])drc(?:$|[-_])/i.test(String(format.format_id || ''))
        || /\bdrc\b/i.test(String(format.format_note || ''));
    const audio = usable.filter(format => format.vcodec === 'none'
        && /^opus(?:\b|$)/i.test(format.acodec || ''))
        .sort((a, b) => Number(isDrc(a)) - Number(isDrc(b))
            || (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0))[0];
    return video && audio ? { video, audio } : null;
}

// Server clips only: some videos (for example ones only the Android client can
// extract) expose a single progressive H.264/AAC MP4 and no separate tracks.
// Native FFmpeg reads it through the loopback adapter, which probes the exact
// length itself, so yt-dlp's filesize may be missing or approximate.
export function selectYoutubeClipProgressive(formats, maxHeight) {
    if (!Array.isArray(formats) || !Number.isFinite(maxHeight) || maxHeight <= 0) return null;
    return formats.filter(format => format && format.ext === 'mp4' && format.protocol === 'https'
        && /^avc1/i.test(format.vcodec || '') && /^mp4a/i.test(format.acodec || '')
        && Number.isFinite(format.height) && format.height > 0 && format.height <= maxHeight
        && typeof format.url === 'string' && isYoutubeMediaUrl(format.url))
        .sort((a, b) => b.height - a.height || (b.tbr || 0) - (a.tbr || 0))[0] || null;
}

// Server audio clips: prefer the original language, then a normal (non-DRC)
// Opus/AAC track. When only progressive MP4 exists, read the audio from the
// smallest one, because the server has to fetch its video bytes too.
export function selectYoutubeClipAudio(formats) {
    if (!Array.isArray(formats)) return null;
    const usable = formats.filter(format => format && format.protocol === 'https'
        && typeof format.url === 'string' && isYoutubeMediaUrl(format.url)
        && /^(?:opus|mp4a)/i.test(format.acodec || ''));
    const note = format => String(format.format_note || '');
    const language = format => /\bdescriptive\b/i.test(note(format)) ? -10
        : /\boriginal\b/i.test(note(format)) ? 10 : Number(format.language_preference) || 0;
    const isDrc = format => /(?:^|[-_])drc(?:$|[-_])/i.test(String(format.format_id || '')) || /\bdrc\b/i.test(note(format));
    const isOpus = format => /^opus/i.test(format.acodec);
    const track = usable.filter(format => format.vcodec === 'none')
        .sort((a, b) => language(b) - language(a) || Number(isDrc(a)) - Number(isDrc(b))
            || Number(isOpus(b)) - Number(isOpus(a))
            || (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0))[0];
    const format = track || usable.filter(item => item.ext === 'mp4' && /^avc1/i.test(item.vcodec || ''))
        .sort((a, b) => language(b) - language(a) || (a.height || 0) - (b.height || 0))[0];
    return format ? { url: format.url, bestAudio: isOpus(format) ? 'opus' : 'm4a' } : null;
}
