/** @param {string} value */
export function parseDuration(value) {
    const text = value.trim().replaceAll('\uFF1A', ':');
    if (!/^(?:\d{1,6}|\d{1,4}:[0-5]\d|\d{1,3}:[0-5]\d:[0-5]\d)$/.test(text)) return 0;
    return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/** @param {number} seconds */
export function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const tail = String(seconds % 60).padStart(2, '0');
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}` : `${minutes}:${tail}`;
}

/** @param {string} duration @param {number} step @param {boolean} lines */
export function generate(duration, step, lines) {
    const seconds = parseDuration(duration);
    if (!seconds || !Number.isSafeInteger(step) || step < 1) return { error: 'invalid', text: '' };
    const count = Math.ceil(seconds / step);
    if (count > 1000) return { error: 'limit', text: '' };
    const marks = Array.from({ length: count }, (_, i) => formatTime(i * step));
    return { error: '', text: marks.join(lines ? '\n' : ' ') };
}

/** @param {string} text */
export function shareUrl(text) {
    return text.match(/https?:\/\/[^\s<>"\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]+/i)?.[0]
        .replace(/[.,;!?)\]]+$/, '');
}
