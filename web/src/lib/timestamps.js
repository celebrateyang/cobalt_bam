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

// Editable working budgets, not guaranteed platform limits.
export const platforms = [
    { id: 'douyin', name: 'Douyin', budget: 500, hosts: ['douyin.com', 'iesdouyin.com'] },
    { id: 'kuaishou', name: 'Kuaishou', budget: 150, hosts: ['kuaishou.com', 'gifshow.com'] },
    { id: 'youtube', name: 'YouTube', budget: 3000, hosts: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] },
    { id: 'bilibili', name: 'Bilibili', budget: 950, hosts: ['bilibili.com', 'b23.tv', 'bili2233.cn', 'bilibili.tv'] },
    { id: 'tiktok', name: 'TikTok', budget: 140, hosts: ['tiktok.com'] },
    { id: 'instagram', name: 'Instagram', budget: 2000, hosts: ['instagram.com', 'instagr.am'] },
    { id: 'vimeo', name: 'Vimeo', budget: 500, hosts: ['vimeo.com'] },
    { id: 'dailymotion', name: 'Dailymotion', budget: 500, hosts: ['dailymotion.com', 'dai.ly'] },
];

/** @param {string} text */
export function detectPlatform(text) {
    const url = shareUrl(text);
    if (!url) return;
    try {
        const host = new URL(url).hostname;
        return platforms.find(p => p.hosts.some(h => host === h || host.endsWith('.' + h)));
    } catch {
        return;
    }
}

/** @param {string} body @param {string} intro @param {boolean} credit */
export function compose(body, intro, credit) {
    return body.trim() ? [intro.trim(), body.trim(), credit ? 'FreeSaveVideo' : ''].filter(Boolean).join('\n') : '';
}

// Leave room for last-minute edits. Try familiar intervals before splitting.
/** @param {string} duration @param {number} budget @param {string} intro @param {boolean} credit */
export function smartStep(duration, budget, intro, credit) {
    const seconds = parseDuration(duration);
    const target = budget - Math.min(20, Math.floor(budget * 0.08));
    const steps = [5, 10, 15, 20, 30, 40, 45, 60, 90, 120, 180, 240, 300, 450, 600, 900, 1200, 1800, 3600];
    for (let step = 7200; step < seconds; step *= 2) steps.push(step);
    for (const step of steps) {
        const count = Math.ceil(seconds / step);
        if (count > 100) continue;
        if (count <= 3 || compose(generate(duration, step, false).text, intro, credit).length <= target) return step;
    }
    return steps[steps.length - 1];
}

/** @param {number} budget */
export const validBudget = budget => Number.isInteger(budget) && budget >= 30 && budget <= 10000;

// Keep each timestamp with its label. Reserve the credit on the final entry,
// and recalculate pagination when the denominator gains a digit.
/** @param {string} body @param {string} intro @param {boolean} credit @param {number} budget @param {boolean} [byLine] */
export function paginate(body, intro, credit, budget, byLine = false) {
    const text = compose(body, intro, credit);
    if (!validBudget(budget)) return { error: 'invalidBudget', parts: [] };
    if (!text) return { error: '', parts: [] };
    if (text.length <= budget) return { error: '', parts: [text] };
    const content = body.trim();
    const entries = [];
    let start = 0;
    const boundary = byLine ? /\n/g : /\s(?=\d{1,4}:[0-5]\d(?::[0-5]\d)?(?!\d))/g;
    for (const match of content.matchAll(boundary)) {
        const next = (match.index ?? 0) + 1;
        entries.push(content.slice(start, next));
        start = next;
    }
    entries.push(content.slice(start));
    if (intro.trim()) entries[0] = intro.trim() + '\n' + entries[0];
    if (credit) entries[entries.length - 1] += '\nFreeSaveVideo';
    let total = 2;
    while (true) {
        const parts = [];
        let current = '1/' + total + '\n';
        for (const entry of entries) {
            if ((current + entry).trimEnd().length > budget) {
                parts.push(current.trimEnd());
                current = (parts.length + 1) + '/' + total + '\n';
                if ((current + entry).trimEnd().length > budget) return { error: 'tooLong', parts: [] };
            }
            current += entry;
        }
        parts.push(current.trimEnd());
        if (parts.length === total) return { error: '', parts };
        total = parts.length;
    }
}
