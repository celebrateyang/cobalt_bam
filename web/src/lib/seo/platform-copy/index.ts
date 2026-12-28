import type { PlatformCopy, PlatformCopyKey, PlatformCopySet } from './types';

// One language is loaded per visit, so translated copy does not add to every page's bundle.
const loaders: Record<string, () => Promise<{ default: PlatformCopySet }>> = {
    de: () => import('./de'),
    en: () => import('./en'),
    es: () => import('./es'),
    fr: () => import('./fr'),
    id: () => import('./id'),
    ja: () => import('./ja'),
    ko: () => import('./ko'),
    ru: () => import('./ru'),
    th: () => import('./th'),
    vi: () => import('./vi'),
    zh: () => import('./zh'),
};

const loaded: Record<string, PlatformCopySet> = {};

/** Call from a route's load function before reading landing or guide copy. */
export const loadPlatformCopy = async (lang: string): Promise<void> => {
    if (loaded[lang] || !loaders[lang]) return;
    loaded[lang] = (await loaders[lang]()).default;
};

const landingKeys: Record<string, PlatformCopyKey> = {
    'wechat-video-download': 'wx',
    'weibo-video-download': 'wb',
    'toutiao-video-download': 'tt',
    'tiktok-no-watermark': 'tk',
    'tiktok-collection-download': 'tkl',
    'tiktok-mp3-download': 'tka',
    'douyin-no-watermark': 'dy',
    'douyin-mp3-download': 'dya',
    'douyin-collection-download': 'dyl',
    'bilibili-video-download': 'bl',
    'bilibili-playlist-download': 'bll',
    'iqiyi-video-download': 'iq',
    'haokan-video-download': 'hk',
    'kuaishou-no-watermark': 'ks',
    'magnific-download': 'mg',
    'naver-video-download': 'nv',
    'xiaohongshu-video-download': 'xhs',
    'instagram-video-download': 'ig',
    'instagram-reels-download': 'igr',
    'youtube-download': 'yt',
    'youtube-shorts-download': 'yts',
    'youtube-playlist-downloader': 'ytl',
    'facebook-video-download': 'fb',
    'twitter-x-video-download': 'x',
    'pinterest-video-download': 'pin',
    'reddit-video-download': 'rd',
    'snapchat-video-download': 'sn',
    'vimeo-video-download': 'vm',
    'soundcloud-audio-download': 'sc',
    'sooplive-video-download': 'sp',
    'batch-video-downloader': 'bat',
    'playlist-downloader': 'pll',
    'youtube-playlist-to-mp3': 'ytm',
};

/** Section headings shared by pages that have no headings of their own. */
export const platformHeadings: Record<string, { steps: string; links: string; result: string; faq: string }> = {
    de: { steps: 'So geht’s', links: 'Welche Links funktionieren?', result: 'Was du bekommst', faq: 'Häufige Fragen' },
    en: { steps: 'How it works', links: 'Which links work?', result: 'What file do you get?', faq: 'Common questions' },
    es: { steps: 'Cómo se hace', links: '¿Qué enlaces funcionan?', result: '¿Qué archivo obtienes?', faq: 'Preguntas frecuentes' },
    fr: { steps: 'Comment faire', links: 'Quels liens fonctionnent ?', result: 'Quel fichier obtenez-vous ?', faq: 'Questions fréquentes' },
    id: { steps: 'Caranya', links: 'Link apa saja yang bisa dipakai?', result: 'File apa yang didapat?', faq: 'Pertanyaan yang sering muncul' },
    ja: { steps: '保存の手順', links: '使えるリンク', result: '保存されるファイル', faq: 'よくある質問' },
    ko: { steps: '저장 방법', links: '어떤 링크를 쓸 수 있나요?', result: '어떤 파일을 받나요?', faq: '자주 묻는 질문' },
    ru: { steps: 'Как это сделать', links: 'Какие ссылки подходят?', result: 'Какой файл вы получите?', faq: 'Частые вопросы' },
    th: { steps: 'ขั้นตอน', links: 'ใช้ลิงก์แบบไหนได้บ้าง', result: 'จะได้ไฟล์แบบไหน', faq: 'คำถามที่พบบ่อย' },
    vi: { steps: 'Cách làm', links: 'Dùng được những link nào?', result: 'Bạn nhận được file gì?', faq: 'Câu hỏi thường gặp' },
    zh: { steps: '操作步骤', links: '支持哪些链接？', result: '会得到什么文件？', faq: '常见问题' },
};

const getCopy = (landingSlug: string, lang: string): PlatformCopy | undefined => {
    const key = landingKeys[landingSlug];
    return key ? loaded[lang]?.[key] : undefined;
};

export const getPlatformLandingCopy = (landingSlug: string, lang: string) => {
    const copy = getCopy(landingSlug, lang);
    if (!copy?.h || !copy.d || !copy.l || !copy.s || !copy.u || !copy.r) return null;
    const ui = platformHeadings[lang];
    return {
        metaTitle: `${copy.t ?? copy.h} | FreeSaveVideo`,
        metaDescription: copy.d,
        metaKeywords: [copy.h],
        h1: copy.h,
        lede: copy.l,
        stepsTitle: ui.steps,
        steps: copy.s,
        featuresTitle: '',
        features: [],
        sections: [
            { title: ui.links, paragraphs: [copy.u] },
            { title: ui.result, paragraphs: [copy.r] },
        ],
        faqTitle: ui.faq,
        faqs: (copy.q ?? []).map(([q, a]) => ({ q, a })),
    };
};

export const getPlatformGuideCopy = (landingSlug: string, lang: string) => {
    const guide = getCopy(landingSlug, lang)?.g;
    if (!guide) return null;
    return {
        title: guide.t,
        description: guide.d,
        sections: guide.p.map(([title, text]) => ({ title, paragraphs: [text] })),
    };
};
