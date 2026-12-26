import { getLandingCapabilityContent } from '$lib/seo/landing-capabilities';
import { dePriorityLandingLocales } from '$lib/seo/de-priority-landings';
import { thPriorityLandingLocales } from '$lib/seo/th-priority-landings';
import { xinpianchangLanding } from '$lib/seo/xinpianchang-landing';
import { soopliveLanding } from '$lib/seo/sooplive-landing';
import { magnificLanding } from '$lib/seo/magnific-landing';
import { dailymotionLanding } from '$lib/seo/dailymotion-landing';
import { sunoLanding } from '$lib/seo/suno-landing';
import { googleDriveLanding } from '$lib/seo/google-drive-landing';
import { aparatLanding } from '$lib/seo/aparat-landing';
import { wechatChannelsLanding } from '$lib/seo/wechat-channels-landing';
import { getSocialDownloadContent, socialPlatformForSlug } from '$lib/seo/social-download-content';
import { getTiktokLandingContent, isTiktokLanding } from '$lib/seo/tiktok-content';
import { platformDownloadLandings } from '$lib/seo/platform-download-landings';

export type SeoLandingFaqItem = {
    q: string;
    a: string;
};

export type SeoLandingLocaleContent = {
    metaTitle: string;
    metaDescription: string;
    metaKeywords: string[];
    h1: string;
    lede: string;
    stepsTitle: string;
    steps: string[];
    featuresTitle: string;
    features: string[];
    faqTitle: string;
    faqs: SeoLandingFaqItem[];
    disclaimer: string;
    heroTags?: string[];
    facts?: string[];
    supportedLinksTitle?: string;
    supportedLinks?: Array<{
        title: string;
        description: string;
    }>;
    exampleTitle?: string;
    exampleUrl?: string;
    exampleInput?: string;
    exampleResult?: string;
    exampleActions?: string[];
    sections?: Array<{ title: string; paragraphs: string[] }>;
    quickAnswer?: string;
    reviewedAt?: string;
    sources?: Array<{ title: string; href: string; note: string }>;
};

export type SeoLandingPage = {
    slug: string;
    locales: Record<string, SeoLandingLocaleContent>;
    examples?: Array<{
        title: string;
        description: string;
        urls: string[];
    }>;
    supportedLinkFormats?: string[];
};

export const EN_BRAND = 'FreeSaveVideo';
export const ZH_BRAND = 'FreeSaveVideo';

const fallbackFaqs: Record<string, SeoLandingFaqItem[]> = {
    en: [
        {
            q: 'Do I need to install an app?',
            a: 'No. It works directly in your browser.',
        },
        {
            q: 'Can I download private content?',
            a: 'No. Only publicly accessible content can be downloaded.',
        },
        {
            q: 'Why is the download slow?',
            a: 'Network conditions and source limits can affect speed. Try again later or switch networks.',
        },
        {
            q: 'Is audio-only supported?',
            a: 'If the source provides audio-only options, they will appear in the results.',
        },
        {
            q: 'Is there a batch limit?',
            a: 'Batch limits may apply depending on the server settings.',
        },
    ],
    zh: [
        {
            q: '需要安装 App 吗？',
            a: '不需要，直接在浏览器内解析与下载。',
        },
        {
            q: '私密内容可以下载吗？',
            a: '不可以，仅支持公开可访问内容。',
        },
        {
            q: '下载速度慢怎么办？',
            a: '可能是网络或源站限制导致，可换网络或稍后再试。',
        },
        {
            q: '支持仅音频下载吗？',
            a: '如源站提供音频资源，解析结果中会显示音频选项。',
        },
        {
            q: '有批量下载限制吗？',
            a: '批量限制以页面提示/服务器配置为准。',
        },
    ],
    es: [
        {
            q: '¿Necesito instalar una app?',
            a: 'No. Funciona directamente en el navegador.',
        },
        {
            q: '¿Puedo descargar contenido privado?',
            a: 'No. Solo se puede descargar contenido público.',
        },
        {
            q: '¿Por qué va lento?',
            a: 'La red o el origen pueden limitar la velocidad. Prueba más tarde o cambia de red.',
        },
        {
            q: '¿Hay opción solo audio?',
            a: 'Si el origen la ofrece, aparecerá en los resultados.',
        },
        {
            q: '¿Hay límite de descarga?',
            a: 'Puede haber límites según la configuración del servidor.',
        },
    ],
    fr: [
        {
            q: 'Dois-je installer une appli ?',
            a: 'Non. Cela fonctionne directement dans le navigateur.',
        },
        {
            q: 'Puis-je télécharger du contenu privé ?',
            a: 'Non. Seul le contenu public est pris en charge.',
        },
        {
            q: 'Pourquoi c’est lent ?',
            a: 'Le réseau ou la source peut limiter la vitesse. Réessayez plus tard.',
        },
        {
            q: 'Audio seul disponible ?',
            a: 'Si la source le propose, l’option apparaît.',
        },
        {
            q: 'Y a-t-il une limite ?',
            a: 'Des limites peuvent s’appliquer selon le serveur.',
        },
    ],
    de: [
        {
            q: 'Muss ich eine App installieren?',
            a: 'Nein. Es funktioniert direkt im Browser.',
        },
        {
            q: 'Kann ich private Inhalte herunterladen?',
            a: 'Nein. Nur öffentliche Inhalte werden unterstützt.',
        },
        {
            q: 'Warum ist es langsam?',
            a: 'Netzwerk oder Quelle können die Geschwindigkeit begrenzen. Versuche es später erneut.',
        },
        {
            q: 'Gibt es nur Audio?',
            a: 'Wenn die Quelle Audio anbietet, erscheint die Option.',
        },
        {
            q: 'Gibt es ein Limit?',
            a: 'Je nach Servereinstellungen kann es Limits geben.',
        },
    ],
    ja: [
        {
            q: 'アプリのインストールは必要？',
            a: '不要です。ブラウザで利用できます。',
        },
        {
            q: '非公開コンテンツはダウンロードできますか？',
            a: 'いいえ。公開コンテンツのみ対応です。',
        },
        {
            q: '遅い場合は？',
            a: '回線や提供元の制限が原因のことがあります。時間をおいてください。',
        },
        {
            q: '音声のみは対応？',
            a: '提供元に音声があれば、選択肢に表示されます。',
        },
        {
            q: '制限はありますか？',
            a: 'サーバー設定により制限がある場合があります。',
        },
    ],
    ko: [
        {
            q: '앱 설치가 필요한가요?',
            a: '아니요. 브라우저에서 바로 사용할 수 있습니다.',
        },
        {
            q: '비공개 콘텐츠도 가능한가요?',
            a: '아니요. 공개된 콘텐츠만 지원합니다.',
        },
        {
            q: '속도가 느린 이유는?',
            a: '네트워크 또는 원본 제한일 수 있습니다. 나중에 다시 시도하세요.',
        },
        {
            q: '오디오 전용도 지원하나요?',
            a: '원본에 오디오가 있으면 옵션으로 표시됩니다.',
        },
        {
            q: '다운로드 제한이 있나요?',
            a: '서버 설정에 따라 제한이 있을 수 있습니다.',
        },
    ],
    ru: [
        {
            q: 'Нужно ли устанавливать приложение?',
            a: 'Нет. Работает прямо в браузере.',
        },
        {
            q: 'Можно скачать приватный контент?',
            a: 'Нет. Поддерживается только публичный контент.',
        },
        {
            q: 'Почему загрузка медленная?',
            a: 'Сеть или источник могут ограничивать скорость. Попробуйте позже.',
        },
        {
            q: 'Есть только аудио?',
            a: 'Если источник предоставляет аудио, опция появится.',
        },
        {
            q: 'Есть ли лимиты?',
            a: 'Возможны ограничения в зависимости от настроек сервера.',
        },
    ],
    th: [
        {
            q: 'ต้องติดตั้งแอปไหม?',
            a: 'ไม่ต้อง ใช้ผ่านเบราว์เซอร์ได้เลย',
        },
        {
            q: 'ดาวน์โหลดเนื้อหาส่วนตัวได้ไหม?',
            a: 'ไม่ได้ รองรับเฉพาะเนื้อหาสาธารณะ',
        },
        {
            q: 'ทำไมถึงช้า?',
            a: 'อาจมีข้อจำกัดจากเครือข่ายหรือแหล่งที่มา ลองใหม่ภายหลัง',
        },
        {
            q: 'มีโหมดเฉพาะเสียงไหม?',
            a: 'ถ้าแหล่งที่มามีเสียง จะมีตัวเลือกให้',
        },
        {
            q: 'มีข้อจำกัดการดาวน์โหลดไหม?',
            a: 'อาจมีข้อจำกัดตามการตั้งค่าเซิร์ฟเวอร์',
        },
    ],
    vi: [
        {
            q: 'Có cần cài ứng dụng không?',
            a: 'Không. Dùng trực tiếp trên trình duyệt.',
        },
        {
            q: 'Có tải được nội dung riêng tư không?',
            a: 'Không. Chỉ hỗ trợ nội dung công khai.',
        },
        {
            q: 'Vì sao tải chậm?',
            a: 'Mạng hoặc nguồn có thể giới hạn tốc độ. Hãy thử lại sau.',
        },
        {
            q: 'Có chế độ chỉ âm thanh không?',
            a: 'Nếu nguồn có âm thanh, tùy chọn sẽ xuất hiện.',
        },
        {
            q: 'Có giới hạn tải xuống không?',
            a: 'Có thể có giới hạn tùy cấu hình máy chủ.',
        },
    ],
};

const ensureFaqs = (faqs: SeoLandingFaqItem[], lang: string): SeoLandingFaqItem[] => {
    if (faqs.length >= 5) return faqs;
    const pool = fallbackFaqs[lang] ?? fallbackFaqs.en;
    const next = [...faqs];
    for (const item of pool) {
        if (next.length >= 5) break;
        if (!next.some((faq) => faq.q === item.q)) {
            next.push(item);
        }
    }
    return next;
};

const withFaqs = (
    page: Omit<SeoLandingLocaleContent, 'disclaimer'>,
    lang: string,
): Omit<SeoLandingLocaleContent, 'disclaimer'> => ({
    ...page,
    faqs: ensureFaqs(page.faqs, lang),
});

const en = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'en'),
    disclaimer:
        'Only download publicly accessible content. Respect copyrights and give credit to creators.',
});

const zh = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'zh'),
    disclaimer:
        '仅支持下载公开可访问内容；请尊重版权与平台规则，二次创作请注明来源并获得授权。',
});

const es = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'es'),
    disclaimer:
        'Descarga solo contenido público. Respeta los derechos de autor y da crédito a los creadores.',
});

const fr = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'fr'),
    disclaimer:
        'Ne télécharge que du contenu public. Respecte les droits d’auteur et crédite les créateurs.',
});

const de = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'de'),
    disclaimer:
        'Lade nur öffentlich zugängliche Inhalte herunter. Respektiere Urheberrechte und nenne die Quelle.',
});

const ja = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'ja'),
    disclaimer:
        '公開されているコンテンツのみダウンロードしてください。著作権を尊重し、作成者をクレジットしてください。',
});

const ko = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'ko'),
    disclaimer:
        '공개된 콘텐츠만 다운로드하세요. 저작권을 존중하고 제작자에게 크레딧을 남기세요.',
});

const ru = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'ru'),
    disclaimer:
        'Скачивайте только общедоступный контент. Соблюдайте авторские права и указывайте автора.',
});

const th = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'th'),
    disclaimer:
        'ดาวน์โหลดเฉพาะเนื้อหาที่เป็นสาธารณะ เคารพลิขสิทธิ์และให้เครดิตผู้สร้าง',
});

const vi = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'vi'),
    disclaimer:
        'Chỉ tải nội dung công khai. Tôn trọng bản quyền và ghi nguồn cho tác giả.',
});

const id = (page: Omit<SeoLandingLocaleContent, 'disclaimer'>): SeoLandingLocaleContent => ({
    ...withFaqs(page, 'id'),
    disclaimer:
        'Unduh hanya konten yang tersedia untuk umum. Hormati hak cipta dan cantumkan kredit kepada kreator.',
});

type GenericLocaleLang = 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'ru' | 'th' | 'vi' | 'id';
type ContentLabelKey =
    | 'video'
    | 'video_gif'
    | 'video_image_gif'
    | 'reels_video_photo'
    | 'spotlight_story'
    | 'audio';

type GenericLocaleParams = {
    platform: string;
    kind: 'video' | 'audio';
    contentKey: ContentLabelKey;
    keywords: string[];
    publicOnly?: boolean;
};

type LocaleTemplate = {
    title: (platform: string, kind: GenericLocaleParams['kind']) => string;
    description: (platform: string, contentLabel: string) => string;
    h1: (platform: string, kind: GenericLocaleParams['kind']) => string;
    lede: (platform: string, contentLabel: string) => string;
    stepsTitle: (platform: string, kind: GenericLocaleParams['kind']) => string;
    step1: (platform: string) => string;
    step2: string;
    step3: (kind: GenericLocaleParams['kind']) => string;
    featuresTitle: string;
    featurePublicOnly: string;
    featureQualityVideo: string;
    featureQualityAudio: string;
    featureDevice: string;
    faqTitle: string;
    faqQ1: string;
    faqA1: string;
    faqQ2: string;
    faqA2: string;
};

const contentLabels: Record<GenericLocaleLang, Record<ContentLabelKey, string>> = {
    es: {
        video: 'videos',
        video_gif: 'videos o GIFs',
        video_image_gif: 'videos, imágenes o GIFs',
        reels_video_photo: 'reels, videos o fotos',
        spotlight_story: 'videos de Spotlight o Historias',
        audio: 'audio',
    },
    fr: {
        video: 'vidéos',
        video_gif: 'vidéos ou GIF',
        video_image_gif: 'vidéos, images ou GIF',
        reels_video_photo: 'reels, vidéos ou photos',
        spotlight_story: 'vidéos Spotlight ou Stories',
        audio: 'audio',
    },
    de: {
        video: 'Videos',
        video_gif: 'Videos oder GIFs',
        video_image_gif: 'Videos, Bilder oder GIFs',
        reels_video_photo: 'Reels, Videos oder Fotos',
        spotlight_story: 'Spotlight- oder Story-Videos',
        audio: 'Audio',
    },
    ja: {
        video: '動画',
        video_gif: '動画またはGIF',
        video_image_gif: '動画、画像、またはGIF',
        reels_video_photo: 'リール、動画、または写真',
        spotlight_story: 'Spotlightまたはストーリーの動画',
        audio: '音声',
    },
    ko: {
        video: '동영상',
        video_gif: '동영상 또는 GIF',
        video_image_gif: '동영상, 이미지 또는 GIF',
        reels_video_photo: '릴스, 동영상 또는 사진',
        spotlight_story: 'Spotlight 또는 스토리 동영상',
        audio: '오디오',
    },
    ru: {
        video: 'видео',
        video_gif: 'видео или GIF',
        video_image_gif: 'видео, изображения или GIF',
        reels_video_photo: 'Reels, видео или фото',
        spotlight_story: 'видео Spotlight или Stories',
        audio: 'аудио',
    },
    th: {
        video: 'วิดีโอ',
        video_gif: 'วิดีโอหรือ GIF',
        video_image_gif: 'วิดีโอ รูปภาพ หรือ GIF',
        reels_video_photo: 'รีล วิดีโอ หรือรูปภาพ',
        spotlight_story: 'วิดีโอ Spotlight หรือสตอรี่',
        audio: 'เสียง',
    },
    vi: {
        video: 'video',
        video_gif: 'video hoặc GIF',
        video_image_gif: 'video, ảnh hoặc GIF',
        reels_video_photo: 'reels, video hoặc ảnh',
        spotlight_story: 'video Spotlight hoặc Story',
        audio: 'âm thanh',
    },
    id: {
        video: 'video',
        video_gif: 'video atau GIF',
        video_image_gif: 'video, gambar, atau GIF',
        reels_video_photo: 'reels, video, atau foto',
        spotlight_story: 'video Spotlight atau Story',
        audio: 'audio',
    },
};

const localeTemplates: Record<GenericLocaleLang, LocaleTemplate> = {
    es: {
        title: (platform, kind) =>
            kind === 'audio'
                ? `Descargador de audio de ${platform}`
                : `Descargador de videos de ${platform}`,
        description: (platform, contentLabel) =>
            `Descarga ${contentLabel} de ${platform}: copia el enlace → pégalo → guarda. Funciona en el navegador, sin app.`,
        h1: (platform, kind) =>
            kind === 'audio'
                ? `Descargador de audio de ${platform}`
                : `Descargador de videos de ${platform}`,
        lede: (platform, contentLabel) =>
            `Pega un enlace de ${platform} para descargar ${contentLabel}.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `Cómo descargar audio de ${platform}`
                : `Cómo descargar videos de ${platform}`,
        step1: (platform) => `Abre ${platform} y copia el enlace para compartir.`,
        step2: 'Pega el enlace abajo y haz clic en descargar.',
        step3: (kind) =>
            kind === 'audio'
                ? 'Elige un audio disponible y guarda.'
                : 'Elige una calidad disponible y guarda.',
        featuresTitle: 'Destacados',
        featurePublicOnly: 'Solo contenido público.',
        featureQualityVideo: 'Opciones HD cuando estén disponibles.',
        featureQualityAudio: 'Opciones de calidad cuando estén disponibles.',
        featureDevice: 'Funciona en móvil y escritorio.',
        faqTitle: 'Preguntas frecuentes',
        faqQ1: '¿Puedo descargar contenido privado?',
        faqA1: 'No. Solo se puede descargar contenido público.',
        faqQ2: '¿Por qué falla a veces?',
        faqA2:
            'El contenido puede estar restringido o el enlace caducó. Prueba otro enlace o inténtalo más tarde.',
    },
    fr: {
        title: (platform, kind) =>
            kind === 'audio'
                ? `Téléchargeur audio ${platform}`
                : `Téléchargeur de vidéos ${platform}`,
        description: (platform, contentLabel) =>
            `Téléchargez ${contentLabel} depuis ${platform} : copiez le lien → collez → enregistrez. Fonctionne dans le navigateur, sans appli.`,
        h1: (platform, kind) =>
            kind === 'audio'
                ? `Téléchargeur audio ${platform}`
                : `Téléchargeur de vidéos ${platform}`,
        lede: (platform, contentLabel) =>
            `Collez un lien ${platform} pour télécharger ${contentLabel}.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `Comment télécharger de l’audio ${platform}`
                : `Comment télécharger des vidéos ${platform}`,
        step1: (platform) => `Ouvrez ${platform} et copiez le lien de partage.`,
        step2: 'Collez le lien ci-dessous et cliquez sur Télécharger.',
        step3: (kind) =>
            kind === 'audio'
                ? 'Choisissez un audio disponible et enregistrez.'
                : 'Choisissez une qualité disponible et enregistrez.',
        featuresTitle: 'Points forts',
        featurePublicOnly: 'Contenu public uniquement.',
        featureQualityVideo: 'Options HD lorsqu’elles sont disponibles.',
        featureQualityAudio: 'Options de qualité lorsqu’elles sont disponibles.',
        featureDevice: 'Fonctionne sur mobile et ordinateur.',
        faqTitle: 'FAQ',
        faqQ1: 'Puis-je télécharger du contenu privé ?',
        faqA1: 'Non. Seul le contenu public peut être téléchargé.',
        faqQ2: 'Pourquoi ça échoue parfois ?',
        faqA2:
            'Le contenu peut être restreint ou le lien expiré. Essayez un autre lien ou réessayez plus tard.',
    },
    de: {
        title: (platform, kind) =>
            kind === 'audio'
                ? `Audio-Downloader für ${platform}`
                : `Video-Downloader für ${platform}`,
        description: (platform, contentLabel) =>
            `Lade ${contentLabel} von ${platform} herunter: Link kopieren → einfügen → speichern. Funktioniert im Browser, ohne App.`,
        h1: (platform, kind) =>
            kind === 'audio'
                ? `Audio-Downloader für ${platform}`
                : `Video-Downloader für ${platform}`,
        lede: (platform, contentLabel) =>
            `Füge einen ${platform}-Link ein, um ${contentLabel} herunterzuladen.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `So lädst du ${platform}-Audio herunter`
                : `So lädst du ${platform}-Videos herunter`,
        step1: (platform) => `Öffne ${platform} und kopiere den Teilen-Link.`,
        step2: 'Füge den Link unten ein und klicke auf Download.',
        step3: (kind) =>
            kind === 'audio'
                ? 'Wähle eine verfügbare Audio-Option und speichere.'
                : 'Wähle eine verfügbare Qualität und speichere.',
        featuresTitle: 'Highlights',
        featurePublicOnly: 'Nur öffentliche Inhalte.',
        featureQualityVideo: 'HD-Optionen, wenn verfügbar.',
        featureQualityAudio: 'Qualitätsoptionen, wenn verfügbar.',
        featureDevice: 'Funktioniert auf Handy und Desktop.',
        faqTitle: 'FAQ',
        faqQ1: 'Kann ich private Inhalte herunterladen?',
        faqA1: 'Nein. Nur öffentlich zugängliche Inhalte können heruntergeladen werden.',
        faqQ2: 'Warum schlägt es manchmal fehl?',
        faqA2:
            'Der Inhalt kann eingeschränkt sein oder der Link ist abgelaufen. Probiere einen anderen Link oder später erneut.',
    },
    ja: {
        title: (platform, kind) =>
            kind === 'audio' ? `${platform}音声ダウンローダー` : `${platform}動画ダウンローダー`,
        description: (platform, contentLabel) =>
            `${platform}の${contentLabel}をダウンロード：リンクをコピー → 貼り付け → 保存。ブラウザで使え、アプリ不要。`,
        h1: (platform, kind) =>
            kind === 'audio' ? `${platform}音声ダウンローダー` : `${platform}動画ダウンローダー`,
        lede: (platform, contentLabel) =>
            `${platform}のリンクを貼り付けて${contentLabel}をダウンロード。`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `${platform}の音声をダウンロードする方法`
                : `${platform}の動画をダウンロードする方法`,
        step1: (platform) => `${platform}を開いて共有リンクをコピーします。`,
        step2: '下のボックスに貼り付けてダウンロードをクリックします。',
        step3: (kind) =>
            kind === 'audio'
                ? '利用可能な音声を選んで保存します。'
                : '利用可能な画質を選んで保存します。',
        featuresTitle: '特徴',
        featurePublicOnly: '公開コンテンツのみ対応。',
        featureQualityVideo: '可能な場合はHDに対応。',
        featureQualityAudio: '可能な場合は音質オプションに対応。',
        featureDevice: 'スマホとPCの両方で利用可能。',
        faqTitle: 'FAQ',
        faqQ1: '非公開コンテンツはダウンロードできますか？',
        faqA1: 'いいえ。公開されているコンテンツのみダウンロードできます。',
        faqQ2: '失敗することがあるのはなぜ？',
        faqA2:
            'コンテンツが制限されているか、リンクが期限切れの可能性があります。別のリンクを試すか、時間をおいてください。',
    },
    ko: {
        title: (platform, kind) =>
            kind === 'audio' ? `${platform} 오디오 다운로드` : `${platform} 동영상 다운로드`,
        description: (platform, contentLabel) =>
            `${platform}의 ${contentLabel} 다운로드: 링크 복사 → 붙여넣기 → 저장. 브라우저에서 사용, 앱 필요 없음.`,
        h1: (platform, kind) =>
            kind === 'audio' ? `${platform} 오디오 다운로드` : `${platform} 동영상 다운로드`,
        lede: (platform, contentLabel) =>
            `${platform} 링크를 붙여넣어 ${contentLabel}를 다운로드하세요.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `${platform} 오디오 다운로드 방법`
                : `${platform} 동영상 다운로드 방법`,
        step1: (platform) => `${platform}에서 공유 링크를 복사합니다.`,
        step2: '아래에 링크를 붙여넣고 다운로드를 클릭합니다.',
        step3: (kind) =>
            kind === 'audio'
                ? '가능한 오디오 옵션을 선택하고 저장합니다.'
                : '가능한 화질을 선택하고 저장합니다.',
        featuresTitle: '특징',
        featurePublicOnly: '공개 콘텐츠만 지원.',
        featureQualityVideo: '가능한 경우 HD 옵션 제공.',
        featureQualityAudio: '가능한 경우 품질 옵션 제공.',
        featureDevice: '모바일과 데스크톱에서 사용 가능.',
        faqTitle: '자주 묻는 질문',
        faqQ1: '비공개 콘텐츠도 다운로드할 수 있나요?',
        faqA1: '아니요. 공개된 콘텐츠만 다운로드할 수 있습니다.',
        faqQ2: '가끔 실패하는 이유는?',
        faqA2:
            '콘텐츠가 제한되었거나 링크가 만료되었을 수 있습니다. 다른 링크를 시도하거나 나중에 다시 시도하세요.',
    },
    ru: {
        title: (platform, kind) =>
            kind === 'audio' ? `Загрузчик аудио ${platform}` : `Загрузчик видео ${platform}`,
        description: (platform, contentLabel) =>
            `Скачайте ${contentLabel} с ${platform}: скопируйте ссылку → вставьте → сохраните. Работает в браузере, без приложения.`,
        h1: (platform, kind) =>
            kind === 'audio' ? `Загрузчик аудио ${platform}` : `Загрузчик видео ${platform}`,
        lede: (platform, contentLabel) =>
            `Вставьте ссылку ${platform}, чтобы скачать ${contentLabel}.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `Как скачать аудио с ${platform}`
                : `Как скачать видео с ${platform}`,
        step1: (platform) => `Откройте ${platform} и скопируйте ссылку на публикацию.`,
        step2: 'Вставьте ссылку ниже и нажмите Скачать.',
        step3: (kind) =>
            kind === 'audio'
                ? 'Выберите доступный вариант аудио и сохраните.'
                : 'Выберите доступное качество и сохраните.',
        featuresTitle: 'Преимущества',
        featurePublicOnly: 'Только публичный контент.',
        featureQualityVideo: 'HD-опции при наличии.',
        featureQualityAudio: 'Опции качества при наличии.',
        featureDevice: 'Работает на мобильных и ПК.',
        faqTitle: 'FAQ',
        faqQ1: 'Можно скачать приватный контент?',
        faqA1: 'Нет. Можно скачать только публичный контент.',
        faqQ2: 'Почему иногда не работает?',
        faqA2:
            'Контент может быть ограничен или ссылка устарела. Попробуйте другую ссылку или позже.',
    },
    th: {
        title: (platform, kind) =>
            kind === 'audio' ? `ดาวน์โหลดเสียง ${platform}` : `ดาวน์โหลดวิดีโอ ${platform}`,
        description: (platform, contentLabel) =>
            `ดาวน์โหลด${contentLabel}จาก ${platform}: คัดลอกลิงก์ → วาง → บันทึก ใช้งานในเบราว์เซอร์ ไม่ต้องติดตั้งแอป`,
        h1: (platform, kind) =>
            kind === 'audio' ? `ดาวน์โหลดเสียง ${platform}` : `ดาวน์โหลดวิดีโอ ${platform}`,
        lede: (platform, contentLabel) =>
            `วางลิงก์ ${platform} เพื่อดาวน์โหลด${contentLabel}`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `วิธีดาวน์โหลดเสียงจาก ${platform}`
                : `วิธีดาวน์โหลดวิดีโอจาก ${platform}`,
        step1: (platform) => `เปิด ${platform} แล้วคัดลอกลิงก์แชร์`,
        step2: 'วางลิงก์ด้านล่างแล้วคลิกดาวน์โหลด',
        step3: (kind) =>
            kind === 'audio'
                ? 'เลือกตัวเลือกเสียงที่มีแล้วบันทึก'
                : 'เลือกคุณภาพที่มีแล้วบันทึก',
        featuresTitle: 'จุดเด่น',
        featurePublicOnly: 'รองรับเฉพาะเนื้อหาสาธารณะ',
        featureQualityVideo: 'มีตัวเลือก HD เมื่อมีให้',
        featureQualityAudio: 'มีตัวเลือกคุณภาพเมื่อมีให้',
        featureDevice: 'ใช้ได้ทั้งมือถือและคอมพิวเตอร์',
        faqTitle: 'คำถามที่พบบ่อย',
        faqQ1: 'ดาวน์โหลดเนื้อหาส่วนตัวได้ไหม?',
        faqA1: 'ไม่ได้ รองรับเฉพาะเนื้อหาที่สาธารณะเท่านั้น',
        faqQ2: 'ทำไมบางครั้งถึงดาวน์โหลดไม่ได้?',
        faqA2:
            'เนื้อหาอาจถูกจำกัดหรือลิงก์หมดอายุ ลองลิงก์อื่นหรือใหม่อีกครั้งภายหลัง',
    },
    vi: {
        title: (platform, kind) =>
            kind === 'audio' ? `Trình tải âm thanh ${platform}` : `Trình tải video ${platform}`,
        description: (platform, contentLabel) =>
            `Tải ${contentLabel} từ ${platform}: sao chép liên kết → dán → lưu. Dùng ngay trên trình duyệt, không cần ứng dụng.`,
        h1: (platform, kind) =>
            kind === 'audio' ? `Trình tải âm thanh ${platform}` : `Trình tải video ${platform}`,
        lede: (platform, contentLabel) =>
            `Dán liên kết ${platform} để tải ${contentLabel}.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `Cách tải âm thanh từ ${platform}`
                : `Cách tải video từ ${platform}`,
        step1: (platform) => `Mở ${platform} và sao chép liên kết chia sẻ.`,
        step2: 'Dán liên kết bên dưới và bấm tải xuống.',
        step3: (kind) =>
            kind === 'audio'
                ? 'Chọn tùy chọn âm thanh khả dụng và lưu.'
                : 'Chọn chất lượng khả dụng và lưu.',
        featuresTitle: 'Điểm nổi bật',
        featurePublicOnly: 'Chỉ hỗ trợ nội dung công khai.',
        featureQualityVideo: 'Có tùy chọn HD khi có sẵn.',
        featureQualityAudio: 'Có tùy chọn chất lượng khi có sẵn.',
        featureDevice: 'Hoạt động trên di động và máy tính.',
        faqTitle: 'Câu hỏi thường gặp',
        faqQ1: 'Có thể tải nội dung riêng tư không?',
        faqA1: 'Không. Chỉ có thể tải nội dung công khai.',
        faqQ2: 'Vì sao đôi khi thất bại?',
        faqA2:
            'Nội dung có thể bị hạn chế hoặc liên kết hết hạn. Hãy thử liên kết khác hoặc thử lại sau.',
    },
    id: {
        title: (platform, kind) =>
            kind === 'audio'
                ? `Pengunduh audio ${platform}`
                : `Pengunduh video ${platform}`,
        description: (platform, contentLabel) =>
            `Unduh ${contentLabel} dari ${platform}: salin tautan → tempel → simpan. Berfungsi langsung di browser, tanpa aplikasi.`,
        h1: (platform, kind) =>
            kind === 'audio'
                ? `Pengunduh audio ${platform}`
                : `Pengunduh video ${platform}`,
        lede: (platform, contentLabel) =>
            `Tempel tautan ${platform} untuk mengunduh ${contentLabel}.`,
        stepsTitle: (platform, kind) =>
            kind === 'audio'
                ? `Cara mengunduh audio dari ${platform}`
                : `Cara mengunduh video dari ${platform}`,
        step1: (platform) => `Buka ${platform}, lalu salin tautan bagikan.`,
        step2: 'Tempel tautan di bawah ini, lalu klik unduh.',
        step3: (kind) =>
            kind === 'audio'
                ? 'Pilih opsi audio yang tersedia, lalu simpan.'
                : 'Pilih kualitas yang tersedia, lalu simpan.',
        featuresTitle: 'Fitur utama',
        featurePublicOnly: 'Hanya mendukung konten publik.',
        featureQualityVideo: 'Opsi HD tersedia jika sumber mendukungnya.',
        featureQualityAudio: 'Opsi kualitas tersedia jika sumber mendukungnya.',
        featureDevice: 'Berfungsi di perangkat seluler dan desktop.',
        faqTitle: 'Pertanyaan umum',
        faqQ1: 'Bisakah saya mengunduh konten privat?',
        faqA1: 'Tidak. Hanya konten publik yang dapat diunduh.',
        faqQ2: 'Mengapa unduhan terkadang gagal?',
        faqA2:
            'Konten mungkin dibatasi atau tautannya sudah kedaluwarsa. Coba tautan lain atau ulangi nanti.',
    },
};

const genericLocaleWrappers: Record<
    GenericLocaleLang,
    (page: Omit<SeoLandingLocaleContent, 'disclaimer'>) => SeoLandingLocaleContent
> = {
    es,
    fr,
    de,
    ja,
    ko,
    ru,
    th,
    vi,
    id,
};

const wrapGenericLocale = (
    lang: GenericLocaleLang,
    page: Omit<SeoLandingLocaleContent, 'disclaimer'>,
): SeoLandingLocaleContent => genericLocaleWrappers[lang](page);

const buildGenericLocale = (
    lang: GenericLocaleLang,
    params: GenericLocaleParams,
): SeoLandingLocaleContent => {
    const template = localeTemplates[lang];
    const contentLabel = contentLabels[lang][params.contentKey];
    const publicOnly = params.publicOnly ?? true;

    return wrapGenericLocale(lang, {
        metaTitle: `${template.title(params.platform, params.kind)} - ${EN_BRAND}`,
        metaDescription: template.description(params.platform, contentLabel),
        metaKeywords: params.keywords,
        h1: template.h1(params.platform, params.kind),
        lede: template.lede(params.platform, contentLabel),
        stepsTitle: template.stepsTitle(params.platform, params.kind),
        steps: [
            template.step1(params.platform),
            template.step2,
            template.step3(params.kind),
        ],
        featuresTitle: template.featuresTitle,
        features: [
            publicOnly ? template.featurePublicOnly : template.featureDevice,
            params.kind === 'audio'
                ? template.featureQualityAudio
                : template.featureQualityVideo,
            template.featureDevice,
        ],
        faqTitle: template.faqTitle,
        faqs: [
            { q: template.faqQ1, a: template.faqA1 },
            { q: template.faqQ2, a: template.faqA2 },
        ],
    });
};

const buildGenericLocales = (params: GenericLocaleParams) => ({
    es: buildGenericLocale('es', params),
    fr: buildGenericLocale('fr', params),
    de: buildGenericLocale('de', params),
    ja: buildGenericLocale('ja', params),
    ko: buildGenericLocale('ko', params),
    ru: buildGenericLocale('ru', params),
    th: buildGenericLocale('th', params),
    vi: buildGenericLocale('vi', params),
    id: buildGenericLocale('id', params),
});

const buildGenericWorkflowLocales = (
    labels: Record<GenericLocaleLang, string>,
    keywords: string[],
) => ({
    es: buildGenericLocale('es', { platform: labels.es, kind: 'video', contentKey: 'video', keywords }),
    fr: buildGenericLocale('fr', { platform: labels.fr, kind: 'video', contentKey: 'video', keywords }),
    de: buildGenericLocale('de', { platform: labels.de, kind: 'video', contentKey: 'video', keywords }),
    ja: buildGenericLocale('ja', { platform: labels.ja, kind: 'video', contentKey: 'video', keywords }),
    ko: buildGenericLocale('ko', { platform: labels.ko, kind: 'video', contentKey: 'video', keywords }),
    ru: buildGenericLocale('ru', { platform: labels.ru, kind: 'video', contentKey: 'video', keywords }),
    th: buildGenericLocale('th', { platform: labels.th, kind: 'video', contentKey: 'video', keywords }),
    vi: buildGenericLocale('vi', { platform: labels.vi, kind: 'video', contentKey: 'video', keywords }),
    id: buildGenericLocale('id', { platform: labels.id, kind: 'video', contentKey: 'video', keywords }),
});

const landingPages: SeoLandingPage[] = [
    ...platformDownloadLandings,
    googleDriveLanding,
    aparatLanding,
    dailymotionLanding,
    sunoLanding,
    magnificLanding,
    soopliveLanding,
    xinpianchangLanding,
    wechatChannelsLanding,

    {
        slug: 'wechat-video-download',
        locales: {
            zh: zh({
                metaTitle: `微信公众号文章视频下载 - 文章内多个视频批量保存 | ${ZH_BRAND}`,
                metaDescription:
                    '免费在线下载微信公众号文章里的视频。粘贴 mp.weixin.qq.com 文章链接，自动识别文章内嵌的多个视频，勾选需要的项目后加入下载队列；也兼容视频号分享链接。',
                metaKeywords: [
                    '微信公众号视频下载',
                    '公众号文章视频下载',
                    '微信公众号文章视频批量下载',
                    'mp.weixin.qq.com 视频下载',
                    '微信文章视频保存',
                ],
                h1: '微信公众号文章视频下载',
                lede: '粘贴微信公众号文章链接，可自动识别文章内嵌的多个视频，先按需勾选，再进入下载队列。只想保存单条视频号视频？请使用专门的视频号视频下载页。',
                stepsTitle: '如何下载视频号或微信公众号文章视频',
                steps: [
                    '复制公开的视频号分享链接，或复制 mp.weixin.qq.com 微信公众号文章链接。',
                    '将链接粘贴到 FreeSaveVideo 首页输入框并开始解析。',
                    '单个视频可直接下载；公众号文章包含多个视频时，先在多选对话框中选择需要的项目。',
                    '确认选择后，视频进入下载队列，由浏览器从源站视频地址直接保存。',
                ],
                featuresTitle: '视频号与公众号文章下载功能',
                features: [
                    '支持公开的视频号分享链接和微信公众号文章链接。',
                    '自动识别公众号文章内的多个视频，并显示可选择的批量列表。',
                    '仅对用户确认选择的视频计算任务和扣减积分。',
                    '解析服务只返回媒体地址，实际视频流由用户浏览器从源站 CDN 直接下载。',
                    '无需安装微信客户端，手机和电脑浏览器均可使用。',
                ],
                faqTitle: '视频号与微信公众号视频下载常见问题',
                faqs: [
                    {
                        q: '同时支持视频号和微信公众号文章吗？',
                        a: '支持公开可访问的视频号分享链接，以及公开的 mp.weixin.qq.com 微信公众号文章链接。',
                    },
                    {
                        q: '公众号文章里有多个视频怎么办？',
                        a: '解析后会弹出多选列表。你可以查看检测到的视频并只勾选需要的项目，确认后再加入下载队列。',
                    },
                    {
                        q: '支持哪些微信链接格式？',
                        a: '支持公开的视频号分享链接（例如 weixin.qq.com/sph/...）和微信公众号文章链接（例如 mp.weixin.qq.com/s/...）。',
                    },
                    {
                        q: '视频流会经过 FreeSaveVideo 服务器吗？',
                        a: '不会。解析服务负责返回可用的视频地址，实际下载由用户浏览器直接请求源站 CDN。',
                    },
                    {
                        q: '可以下载私密、已删除或必须登录的内容吗？',
                        a: '不可以。仅支持无需登录即可公开访问和播放的内容。',
                    },
                ],
            }),
            en: en({
                metaTitle: `WeChat Channels & Official Account Video Downloader | ${EN_BRAND}`,
                metaDescription:
                    'Download public WeChat Channels videos and videos embedded in WeChat Official Account articles. Paste a share or mp.weixin.qq.com link, select detected videos, and add them to the browser download queue.',
                metaKeywords: [
                    'WeChat Channels video downloader',
                    'download WeChat Channels video',
                    'WeChat Official Account video download',
                    'download mp.weixin.qq.com video',
                    'WeChat article video downloader',
                    '微信公众号视频下载',
                    '视频号视频下载',
                ],
                h1: 'WeChat Channels and Official Account Video Downloader',
                lede: 'Paste a public WeChat Channels share link to parse one video, or a public WeChat Official Account article link to detect multiple embedded videos and choose which items enter the download queue.',
                stepsTitle: 'How to download WeChat Channels or article videos',
                steps: [
                    'Copy a public WeChat Channels share link or an mp.weixin.qq.com Official Account article URL.',
                    'Paste the link into FreeSaveVideo and start parsing.',
                    'For an article with multiple videos, review the selection dialog and keep only the videos you need.',
                    'Confirm your selection and let the browser save each queued video directly from the source CDN.',
                ],
                featuresTitle: 'WeChat video downloader features',
                features: [
                    'Supports public WeChat Channels shares and public WeChat Official Account articles.',
                    'Detects multiple embedded article videos and presents a selectable batch list.',
                    'Creates tasks and charges points only for videos the user confirms.',
                    'The parsing service returns media URLs while the browser downloads the video stream directly from the source CDN.',
                    'Works in desktop and mobile browsers without the Windows WeChat client.',
                ],
                faqTitle: 'WeChat video download FAQ',
                faqs: [
                    {
                        q: 'Are both WeChat Channels and Official Account articles supported?',
                        a: 'Yes, for publicly accessible Channels share links and public mp.weixin.qq.com article links.',
                    },
                    {
                        q: 'What happens when an article contains several videos?',
                        a: 'FreeSaveVideo shows a multi-select dialog so you can choose the videos you want before they enter the download queue.',
                    },
                    {
                        q: 'Which WeChat URL formats are supported?',
                        a: 'Public Channels shares such as weixin.qq.com/sph/... and Official Account articles such as mp.weixin.qq.com/s/... are supported.',
                    },
                    {
                        q: 'Does the video stream pass through FreeSaveVideo?',
                        a: 'No. The parser returns a usable media URL and the user browser downloads the stream directly from the source CDN.',
                    },
                    {
                        q: 'Can private, deleted, or login-only WeChat videos be downloaded?',
                        a: 'No. The source must be publicly accessible and playable without signing in.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'WeChat Channels and WeChat Official Account articles',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'wechat channels video downloader',
                    'wechat official account video download',
                    'download mp.weixin.qq.com video',
                ],
            }),
        },
        supportedLinkFormats: [
            'Public WeChat Channels share links such as https://weixin.qq.com/sph/...',
            'Public WeChat Official Account article links such as https://mp.weixin.qq.com/s/...',
            'Articles with multiple embedded videos open a selectable batch list.',
        ],
    },

    {
        slug: 'weibo-video-download',
        locales: {
            zh: zh({
                metaTitle: `\u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D - \u590D\u5236\u5FAE\u535A\u89C6\u9891\u5730\u5740\u5728\u7EBF\u4FDD\u5B58 | ${ZH_BRAND}`,
                metaDescription:
                    '\u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D\u6559\u7A0B\uFF1A\u5728\u5FAE\u535A\u89C6\u9891\u64AD\u653E\u9875\u70B9\u51FB\u201C\u590D\u5236\u89C6\u9891\u5730\u5740\u201D\uFF0C\u5C06\u590D\u5236\u5230\u7684\u94FE\u63A5\u7C98\u8D34\u5230 FreeSaveVideo\uFF0C\u5373\u53EF\u5728\u7EBF\u89E3\u6790\u5E76\u4FDD\u5B58\u53EF\u7528 MP4\u3002',
                metaKeywords: [
                    '\u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D',
                    '\u5FAE\u535A\u89C6\u9891\u600E\u4E48\u4E0B\u8F7D',
                    '\u5FAE\u535A\u590D\u5236\u89C6\u9891\u5730\u5740',
                    '\u5FAE\u535A\u89C6\u9891\u94FE\u63A5\u63D0\u53D6',
                    '\u5FAE\u535A\u89C6\u9891\u4FDD\u5B58\u5230\u672C\u5730',
                    't.cn \u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D',
                    'Weibo video downloader',
                ],
                h1: '\u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D',
                lede: '\u5728\u5FAE\u535A\u6253\u5F00\u60F3\u4FDD\u5B58\u7684\u89C6\u9891\uFF0C\u70B9\u51FB\u89C6\u9891\u753B\u9762\u91CC\u7684\u201C\u590D\u5236\u89C6\u9891\u5730\u5740\u201D\uFF0C\u7136\u540E\u628A\u590D\u5236\u5230\u7684\u94FE\u63A5\u7C98\u8D34\u5230\u4E0B\u65B9\u8F93\u5165\u6846\uFF0C\u5728\u7EBF\u89E3\u6790\u5E76\u4FDD\u5B58\u53EF\u7528 MP4\u3002',
                stepsTitle: '\u5982\u4F55\u590D\u5236\u5FAE\u535A\u89C6\u9891 URL \u5E76\u4E0B\u8F7D',
                steps: [
                    '\u5728\u5FAE\u535A\u6253\u5F00\u76EE\u6807\u89C6\u9891\uFF0C\u786E\u8BA4\u89C6\u9891\u53EF\u4EE5\u6B63\u5E38\u64AD\u653E\u3002',
                    '\u70B9\u51FB\u89C6\u9891\u753B\u9762\u4E2D\u7684\u201C\u590D\u5236\u89C6\u9891\u5730\u5740\u201D\uFF0C\u6216\u4F7F\u7528\u5FAE\u535A\u5206\u4EAB\u83DC\u5355\u590D\u5236\u89C6\u9891\u94FE\u63A5\u3002',
                    '\u5C06\u590D\u5236\u5230\u7684 t.cn \u77ED\u94FE\u63A5\u6216\u5FAE\u535A\u89C6\u9891\u9875\u94FE\u63A5\u7C98\u8D34\u5230 FreeSaveVideo\uFF0C\u70B9\u51FB\u4E0B\u8F7D\u5E76\u4FDD\u5B58\u53EF\u7528\u7ED3\u679C\u3002',
                ],
                featuresTitle: '\u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D\u529F\u80FD',
                features: [
                    '\u652F\u6301\u5FAE\u535A\u89C6\u9891\u9875\u548C\u5FAE\u535A\u590D\u5236\u51FA\u7684 t.cn \u77ED\u94FE\u63A5\u3002',
                    '\u81EA\u52A8\u63D0\u53D6\u6E90\u7AD9\u8FD4\u56DE\u7684\u53EF\u7528 MP4 \u6E05\u6670\u5EA6\uFF0C\u5E38\u89C1\u7ED3\u679C\u5305\u62EC 480P\u3001720P \u6216 1080P\u3002',
                    '\u65E0\u9700\u5B89\u88C5\u5FAE\u535A App \u6216\u6D4F\u89C8\u5668\u63D2\u4EF6\uFF0C\u624B\u673A\u548C\u7535\u8111\u6D4F\u89C8\u5668\u90FD\u53EF\u4EE5\u4F7F\u7528\u3002',
                    '\u9002\u5408\u4FDD\u5B58\u516C\u5F00\u89C6\u9891\u7D20\u6750\u3001\u65B0\u95FB\u89C6\u9891\u548C\u516C\u5F00\u5206\u4EAB\u7684\u89C6\u9891\u94FE\u63A5\u3002',
                ],
                faqTitle: '\u5FAE\u535A\u89C6\u9891\u4E0B\u8F7D\u5E38\u89C1\u95EE\u9898',
                faqs: [
                    {
                        q: '\u5FAE\u535A\u89C6\u9891\u5730\u5740\u5728\u54EA\u91CC\u590D\u5236\uFF1F',
                        a: '\u5728\u5FAE\u535A\u89C6\u9891\u64AD\u653E\u9875\uFF0C\u628A\u9F20\u6807\u79FB\u5230\u89C6\u9891\u753B\u9762\u4E0A\uFF0C\u70B9\u51FB\u201C\u590D\u5236\u89C6\u9891\u5730\u5740\u201D\uFF1B\u4E5F\u53EF\u4EE5\u5728\u5206\u4EAB\u83DC\u5355\u4E2D\u590D\u5236\u89C6\u9891\u94FE\u63A5\u3002\u590D\u5236\u540E\u7C98\u8D34\u5230 FreeSaveVideo \u5373\u53EF\u3002',
                    },
                    {
                        q: '\u590D\u5236\u51FA\u6765\u662F t.cn \u77ED\u94FE\u63A5\u53EF\u4EE5\u7528\u5417\uFF1F',
                        a: '\u53EF\u4EE5\u3002\u5FAE\u535A\u5E38\u4F1A\u590D\u5236\u51FA t.cn \u77ED\u94FE\u63A5\uFF0C\u76F4\u63A5\u7C98\u8D34\u5373\u53EF\u89E3\u6790\u3002',
                    },
                    {
                        q: '\u4E3A\u4EC0\u4E48\u5FAE\u535A\u89C6\u9891\u89E3\u6790\u5931\u8D25\uFF1F',
                        a: '\u8BF7\u786E\u8BA4\u94FE\u63A5\u6307\u5411\u516C\u5F00\u53EF\u64AD\u653E\u7684\u89C6\u9891\uFF0C\u800C\u4E0D\u662F\u8BC4\u8BBA\u9875\u3001\u4E2A\u4EBA\u4E3B\u9875\u3001\u79C1\u5BC6\u6216\u5DF2\u5220\u9664\u5185\u5BB9\u3002\u82E5\u6E90\u7AD9\u8FD4\u56DE\u7684\u5730\u5740\u8FC7\u671F\uFF0C\u91CD\u65B0\u590D\u5236\u4E00\u6B21\u89C6\u9891\u5730\u5740\u518D\u8BD5\u3002',
                    },
                    {
                        q: '\u53EF\u4EE5\u4E0B\u8F7D\u79C1\u5BC6\u6216\u4ED8\u8D39\u5FAE\u535A\u89C6\u9891\u5417\uFF1F',
                        a: '\u4E0D\u53EF\u4EE5\u3002FreeSaveVideo \u53EA\u652F\u6301\u516C\u5F00\u53EF\u8BBF\u95EE\u7684\u89C6\u9891\u94FE\u63A5\uFF0C\u8BF7\u9075\u5B88\u7248\u6743\u3001\u521B\u4F5C\u8005\u6743\u76CA\u548C\u5E73\u53F0\u89C4\u5219\u3002',
                    },
                ],
            }),
            en: en({
                metaTitle: `Weibo Video Downloader - Save Weibo MP4 Online | ${EN_BRAND}`,
                metaDescription:
                    'Download public Weibo videos online. Copy the Weibo video address or t.cn short link, paste it into FreeSaveVideo, and save available MP4 results in your browser.',
                metaKeywords: [
                    'weibo video downloader',
                    'download weibo video',
                    'weibo mp4 download',
                    'copy weibo video address',
                    't.cn video download',
                    'save weibo video online',
                ],
                h1: 'Weibo Video Downloader',
                lede: 'Open the Weibo video you want to save, copy the video address from the player or share menu, then paste the link below to extract available MP4 results.',
                stepsTitle: 'How to copy a Weibo video URL and download it',
                steps: [
                    'Open the public Weibo video page and make sure the video plays normally.',
                    'Click Copy video address on the video player, or copy the video link from the Weibo share menu.',
                    'Paste the copied t.cn short link or Weibo video page URL into FreeSaveVideo, then download an available result.',
                ],
                featuresTitle: 'Weibo downloader features',
                features: [
                    'Supports public Weibo video pages and t.cn short links copied from Weibo.',
                    'Extracts available MP4 quality variants such as 480p, 720p, or 1080p when the source provides them.',
                    'Works in mobile and desktop browsers without installing the Weibo app or a browser extension.',
                    'Useful for saving public video references, news clips, and publicly shared Weibo videos.',
                ],
                faqTitle: 'Weibo download FAQ',
                faqs: [
                    {
                        q: 'Where do I copy the Weibo video address?',
                        a: 'Open the Weibo video page, hover over or tap the video player, and choose Copy video address. You can also use the share menu when it provides a video link.',
                    },
                    {
                        q: 'Can I paste a t.cn short link?',
                        a: 'Yes. Weibo often copies t.cn short links. Paste the copied link directly into FreeSaveVideo.',
                    },
                    {
                        q: 'Why does a Weibo link fail?',
                        a: 'Make sure the link points to a public playable video, not a profile, comment page, private post, or deleted item. If the source URL expired, copy the video address again.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Weibo',
                kind: 'video',
                contentKey: 'video',
                keywords: ['weibo video downloader', 'download weibo video', 'weibo mp4 download'],
            }),
        },
    },

    {
        slug: 'toutiao-video-download',
        locales: {
            zh: zh({
                metaTitle: `下载头条视频 - 今日头条视频解析提取工具 | ${ZH_BRAND}`,
                metaDescription:
                    '免费在线下载头条视频，支持今日头条视频解析提取、视频链接提取下载和 MP4 清晰度选择。复制头条里的视频链接，粘贴即可保存。',
                metaKeywords: [
                    '下载头条视频',
                    '头条视频下载',
                    '今日头条视频解析提取',
                    '头条里的视频怎么下载',
                    '视频链接提取下载',
                    '头条视频保存到本地',
                    'Toutiao video downloader',
                ],
                h1: '下载头条视频',
                lede: '将今日头条公开视频链接粘贴到下方，在线解析并提取可用的 MP4 下载结果。适合查找“头条里的视频怎么下载”、“今日头条视频解析提取”和“视频链接提取下载”的场景。',
                stepsTitle: '如何下载头条里的视频',
                steps: [
                    '打开今日头条或 www.toutiao.com 上的公开视频页，复制分享链接或页面地址。',
                    '把头条视频链接粘贴到下载框，点击下载开始解析提取。',
                    '在解析结果中选择可用清晰度，将 MP4 视频保存到手机或电脑。',
                ],
                featuresTitle: '头条视频解析下载功能',
                features: [
                    '支持今日头条公开视频页和移动端分享链接。',
                    '可提取源站返回的 MP4 视频资源，有多个清晰度时会显示可选项。',
                    '不需要安装头条 App 或电脑软件，手机和电脑浏览器都能使用。',
                    '适合单个视频保存、视频链接提取和本地素材备份。',
                ],
                faqTitle: '头条视频下载常见问题',
                faqs: [
                    {
                        q: '头条里的视频怎么下载？',
                        a: '打开公开的今日头条视频页，复制分享链接或页面 URL，粘贴到 FreeSaveVideo 即可尝试解析并下载可用的 MP4 结果。',
                    },
                    {
                        q: '今日头条视频解析提取失败怎么办？',
                        a: '请先确认链接是公开可访问的具体视频页。如果视频已下架、有地区或权限限制，或源站没有返回可下载的 MP4 资源，解析可能会失败。',
                    },
                    {
                        q: '可以下载私密或付费的头条视频吗？',
                        a: '不可以。FreeSaveVideo 只支持公开可访问的头条视频链接，请遵守版权、创作者权利和平台规则。',
                    },
                    {
                        q: '头条视频能选择高清吗？',
                        a: '如果源站提供多个 MP4 版本，页面会展示可用清晰度。最终能下载哪些清晰度以实际解析结果为准。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Toutiao Video Downloader - Save Toutiao MP4 Online | ${EN_BRAND}`,
                metaDescription:
                    'Download public Toutiao videos online. Paste a www.toutiao.com or m.toutiao.com video link to extract available MP4 quality options in your browser.',
                metaKeywords: [
                    'toutiao video downloader',
                    'download toutiao video',
                    'toutiao mp4 download',
                    'www.toutiao.com video download',
                    'm.toutiao.com video download',
                    'jinri toutiao video download',
                ],
                h1: 'Toutiao Video Downloader',
                lede: 'Paste a public Toutiao video link, including www.toutiao.com/video and m.toutiao.com/video URLs, then extract available MP4 results in your browser.',
                stepsTitle: 'How to download Toutiao videos',
                steps: [
                    'Open the public Toutiao video page and copy the share link or page URL.',
                    'Paste the www.toutiao.com or m.toutiao.com video URL into the downloader below.',
                    'Choose an available quality option and save the MP4 file to your device.',
                ],
                featuresTitle: 'Toutiao downloader features',
                features: [
                    'Supports public Toutiao video pages and mobile share pages.',
                    'Returns available MP4 quality variants such as 360p, 480p, or 720p when the source provides them.',
                    'Works in the browser without installing the Toutiao app.',
                    'Fits single-video saving, link extraction, and local media backup workflows.',
                ],
                faqTitle: 'Toutiao download FAQ',
                faqs: [
                    {
                        q: 'Can I download private Toutiao videos?',
                        a: 'No. Only publicly accessible Toutiao video pages can be parsed and downloaded.',
                    },
                    {
                        q: 'Why does a Toutiao link fail?',
                        a: 'The video may be unavailable, restricted, removed, or missing playable MP4 variants. Try another public link or retry later.',
                    },
                    {
                        q: 'Can I choose HD quality?',
                        a: 'Yes, when Toutiao provides multiple MP4 variants. The available quality list depends on the original video.',
                    },
                ],
            }),
            es: es({
                metaTitle: `Descargador de videos de Toutiao - Guardar MP4 online | ${EN_BRAND}`,
                metaDescription:
                    'Descarga videos públicos de Toutiao online. Pega un enlace de www.toutiao.com o m.toutiao.com y guarda las opciones MP4 disponibles.',
                metaKeywords: ['descargar video toutiao', 'descargador toutiao', 'toutiao mp4', 'guardar video toutiao'],
                h1: 'Descargador de videos de Toutiao',
                lede: 'Pega un enlace público de Toutiao y extrae las opciones MP4 disponibles directamente en el navegador.',
                stepsTitle: 'Cómo descargar videos de Toutiao',
                steps: ['Copia el enlace público del video de Toutiao.', 'Pégalo en el descargador de abajo.', 'Elige una calidad disponible y guarda el MP4.'],
                featuresTitle: 'Funciones para Toutiao',
                features: ['Compatible con páginas públicas y enlaces móviles de Toutiao.', 'Muestra calidades MP4 disponibles cuando la fuente las ofrece.', 'Funciona sin instalar la app de Toutiao.'],
                faqTitle: 'Preguntas frecuentes',
                faqs: [
                    { q: '¿Puedo descargar videos privados?', a: 'No. Solo se admiten videos públicos de Toutiao.' },
                    { q: '¿Por qué falla un enlace?', a: 'Puede estar eliminado, restringido o no ofrecer variantes MP4 descargables.' },
                ],
            }),
            fr: fr({
                metaTitle: `Téléchargeur de vidéos Toutiao - MP4 en ligne | ${EN_BRAND}`,
                metaDescription:
                    'Téléchargez des vidéos Toutiao publiques en ligne. Collez un lien www.toutiao.com ou m.toutiao.com et enregistrez les MP4 disponibles.',
                metaKeywords: ['télécharger vidéo toutiao', 'toutiao mp4', 'téléchargeur toutiao', 'extraire vidéo toutiao'],
                h1: 'Téléchargeur de vidéos Toutiao',
                lede: 'Collez un lien vidéo Toutiao public pour extraire les résultats MP4 disponibles dans le navigateur.',
                stepsTitle: 'Comment télécharger une vidéo Toutiao',
                steps: ['Copiez le lien public de la vidéo Toutiao.', 'Collez-le dans le champ de téléchargement ci-dessous.', 'Choisissez une qualité disponible et enregistrez le MP4.'],
                featuresTitle: 'Fonctions Toutiao',
                features: ['Prend en charge les pages publiques et liens mobiles Toutiao.', 'Affiche les qualités MP4 disponibles lorsque la source les fournit.', "Aucune installation de l'app Toutiao requise."],
                faqTitle: 'FAQ',
                faqs: [
                    { q: 'Les vidéos privées sont-elles prises en charge ?', a: 'Non. Seules les vidéos Toutiao publiques peuvent être analysées.' },
                    { q: 'Pourquoi un lien échoue ?', a: 'La vidéo peut être retirée, restreinte ou sans variante MP4 téléchargeable.' },
                ],
            }),
            de: de({
                metaTitle: `Toutiao Video Downloader - MP4 online speichern | ${EN_BRAND}`,
                metaDescription:
                    'Lade öffentliche Toutiao-Videos online herunter. Füge einen www.toutiao.com- oder m.toutiao.com-Link ein und speichere verfügbare MP4-Optionen.',
                metaKeywords: ['toutiao video herunterladen', 'toutiao downloader', 'toutiao mp4 download', 'toutiao video speichern'],
                h1: 'Toutiao Video Downloader',
                lede: 'Füge einen öffentlichen Toutiao-Videolink ein und extrahiere verfügbare MP4-Ergebnisse direkt im Browser.',
                stepsTitle: 'So lädst du Toutiao-Videos herunter',
                steps: ['Kopiere den öffentlichen Toutiao-Videolink.', 'Füge ihn unten in den Downloader ein.', 'Wähle eine verfügbare Qualität und speichere die MP4-Datei.'],
                featuresTitle: 'Toutiao-Funktionen',
                features: ['Unterstützt öffentliche Toutiao-Seiten und mobile Links.', 'Zeigt MP4-Qualitäten an, wenn die Quelle sie anbietet.', 'Funktioniert ohne Installation der Toutiao-App.'],
                faqTitle: 'FAQ',
                faqs: [
                    { q: 'Kann ich private Toutiao-Videos herunterladen?', a: 'Nein. Es werden nur öffentlich erreichbare Toutiao-Videos unterstützt.' },
                    { q: 'Warum schlägt ein Link fehl?', a: 'Das Video kann entfernt, eingeschränkt oder ohne herunterladbare MP4-Variante sein.' },
                ],
            }),
            ja: ja({
                metaTitle: `Toutiao 動画ダウンローダー - MP4 保存 | ${EN_BRAND}`,
                metaDescription:
                    '公開 Toutiao 動画をオンラインで保存。www.toutiao.com または m.toutiao.com のリンクを貼り付け、利用可能な MP4 を抽出します。',
                metaKeywords: ['Toutiao 動画ダウンロード', 'Toutiao MP4 保存', 'Toutiao ダウンローダー'],
                h1: 'Toutiao 動画ダウンローダー',
                lede: '公開 Toutiao 動画リンクを貼り付け、利用可能な MP4 結果をブラウザで抽出します。',
                stepsTitle: 'Toutiao 動画の保存方法',
                steps: ['公開 Toutiao 動画のリンクをコピーします。', '下のダウンローダーに貼り付けます。', '利用可能な画質を選んで MP4 を保存します。'],
                featuresTitle: 'Toutiao 対応機能',
                features: ['公開ページとモバイル共有リンクに対応。', 'ソースが提供する MP4 画質を表示。', 'Toutiao アプリのインストールは不要。'],
                faqTitle: 'FAQ',
                faqs: [
                    { q: '非公開動画は保存できますか？', a: 'いいえ。公開された Toutiao 動画のみ対応します。' },
                    { q: 'リンクの解析に失敗する理由は？', a: '動画が削除、制限、または MP4 リソース未提供の可能性があります。' },
                ],
            }),
            ko: ko({
                metaTitle: `Toutiao 비디오 다운로더 - MP4 저장 | ${EN_BRAND}`,
                metaDescription:
                    '공개 Toutiao 비디오를 온라인으로 저장하세요. www.toutiao.com 또는 m.toutiao.com 링크를 붙여넣고 사용 가능한 MP4 옵션을 추출합니다.',
                metaKeywords: ['Toutiao 비디오 다운로드', 'Toutiao MP4 저장', 'Toutiao downloader'],
                h1: 'Toutiao 비디오 다운로더',
                lede: '공개 Toutiao 비디오 링크를 붙여넣고 브라우저에서 사용 가능한 MP4 결과를 추출하세요.',
                stepsTitle: 'Toutiao 비디오 다운로드 방법',
                steps: ['공개 Toutiao 비디오 링크를 복사합니다.', '아래 다운로더에 링크를 붙여넣습니다.', '사용 가능한 화질을 선택하고 MP4를 저장합니다.'],
                featuresTitle: 'Toutiao 지원 기능',
                features: ['공개 Toutiao 페이지와 모바일 공유 링크를 지원합니다.', '원본이 제공하는 MP4 화질 옵션을 표시합니다.', 'Toutiao 앱 설치 없이 브라우저에서 작동합니다.'],
                faqTitle: 'FAQ',
                faqs: [
                    { q: '비공개 Toutiao 비디오도 다운로드할 수 있나요?', a: '아니요. 공개된 Toutiao 비디오만 지원합니다.' },
                    { q: '링크 분석이 실패하는 이유는?', a: '비디오가 삭제되었거나 제한되었거나 MP4 자원이 제공되지 않을 수 있습니다.' },
                ],
            }),
            ru: ru({
                metaTitle: `Загрузчик видео Toutiao - MP4 онлайн | ${EN_BRAND}`,
                metaDescription:
                    'Скачивайте публичные видео Toutiao онлайн. Вставьте ссылку www.toutiao.com или m.toutiao.com и сохраните доступные MP4.',
                metaKeywords: ['Toutiao видео скачать', 'Toutiao MP4', 'Toutiao downloader'],
                h1: 'Загрузчик видео Toutiao',
                lede: 'Вставьте публичную ссылку Toutiao, чтобы извлечь доступные MP4-результаты в браузере.',
                stepsTitle: 'Как скачать видео Toutiao',
                steps: ['Скопируйте публичную ссылку на видео Toutiao.', 'Вставьте ее в поле загрузчика ниже.', 'Выберите качество и сохраните MP4.'],
                featuresTitle: 'Возможности Toutiao',
                features: ['Поддерживает публичные страницы Toutiao и мобильные ссылки.', 'Показывает MP4-качества, если они есть у источника.', 'Работает без установки приложения Toutiao.'],
                faqTitle: 'FAQ',
                faqs: [
                    { q: 'Можно ли скачать приватные видео?', a: 'Нет. Поддерживаются только публичные видео Toutiao.' },
                    { q: 'Почему ссылка не разбирается?', a: 'Видео могло быть удалено, ограничено или не иметь MP4-вариантов.' },
                ],
            }),
            th: th({
                metaTitle: `ตัวดาวน์โหลดวิดีโอ Toutiao - MP4 ออนไลน์ | ${EN_BRAND}`,
                metaDescription:
                    'ดาวน์โหลดวิดีโอ Toutiao สาธารณะออนไลน์ วางลิงก์ www.toutiao.com หรือ m.toutiao.com และบันทึก MP4 ที่มีให้',
                metaKeywords: ['Toutiao video downloader', 'Toutiao MP4 download', 'ดาวน์โหลด Toutiao'],
                h1: 'ตัวดาวน์โหลดวิดีโอ Toutiao',
                lede: 'วางลิงก์วิดีโอ Toutiao สาธารณะเพื่อดึงผลลัพธ์ MP4 ในเบราว์เซอร์',
                stepsTitle: 'วิธีดาวน์โหลดวิดีโอ Toutiao',
                steps: ['คัดลอกลิงก์ Toutiao สาธารณะ', 'วางลิงก์ลงในกล่องดาวน์โหลด', 'เลือกคุณภาพที่มีและบันทึก MP4'],
                featuresTitle: 'คุณสมบัติ Toutiao',
                features: ['รองรับหน้าวิดีโอ Toutiao สาธารณะ', 'แสดงตัวเลือก MP4 เมื่อแหล่งต้นทางมีให้', 'ใช้ได้โดยไม่ต้องติดตั้งแอป Toutiao'],
                faqTitle: 'FAQ',
                faqs: [
                    { q: 'ดาวน์โหลดวิดีโอส่วนตัวได้ไหม?', a: 'ไม่ได้ รองรับเฉพาะวิดีโอ Toutiao สาธารณะ' },
                    { q: 'ทำไมลิงก์จึงล้มเหลว?', a: 'วิดีโออาจถูกลบ ถูกจำกัด หรือไม่มี MP4 ให้ดึง' },
                ],
            }),
            vi: vi({
                metaTitle: `Trình tải video Toutiao - Lưu MP4 trực tuyến | ${EN_BRAND}`,
                metaDescription:
                    'Tải video Toutiao công khai trực tuyến. Dán liên kết www.toutiao.com hoặc m.toutiao.com để trích xuất và lưu các tùy chọn MP4 có sẵn.',
                metaKeywords: ['tải video Toutiao', 'Toutiao MP4', 'trình tải Toutiao', 'lưu video Toutiao'],
                h1: 'Trình tải video Toutiao',
                lede: 'Dán liên kết video Toutiao công khai để trích xuất các kết quả MP4 có sẵn ngay trong trình duyệt.',
                stepsTitle: 'Cách tải video Toutiao',
                steps: ['Sao chép liên kết video Toutiao công khai.', 'Dán liên kết vào trình tải bên dưới.', 'Chọn chất lượng có sẵn và lưu tệp MP4.'],
                featuresTitle: 'Tính năng Toutiao',
                features: ['Hỗ trợ trang video công khai và liên kết chia sẻ di động Toutiao.', 'Hiển thị các tùy chọn MP4 khi nguồn cung cấp.', 'Không cần cài đặt ứng dụng Toutiao.'],
                faqTitle: 'Câu hỏi thường gặp',
                faqs: [
                    { q: 'Có thể tải video riêng tư không?', a: 'Không. Chỉ hỗ trợ video Toutiao công khai.' },
                    { q: 'Vì sao liên kết thất bại?', a: 'Video có thể đã bị xóa, bị giới hạn hoặc không có biến thể MP4 để tải.' },
                ],
            }),
            id: buildGenericLocale('id', {
                platform: 'Toutiao',
                kind: 'video',
                contentKey: 'video',
                keywords: ['pengunduh video Toutiao', 'unduh video Toutiao', 'simpan video Toutiao'],
            }),
        },
    },
    {
        slug: 'tiktok-no-watermark',
        locales: {
            zh: zh({
                metaTitle: `下载TikTok视频 - 免费无水印在线下载器 | ${ZH_BRAND}`,
                metaDescription:
                    'FreeSaveVideo 支持在线下载 TikTok 视频，无需安装软件。粘贴链接即可保存高清无水印视频，支持批次下载、合集解析、音频提取与静音模式。',
                metaKeywords: [
                    '下载tiktok视频',
                    'tiktok无水印下载',
                    'tiktok视频下载',
                    'tiktok下载器',
                    'tiktok保存视频',
                    'tiktok去水印',
                ],
                h1: 'TikTok视频无水印下载',
                lede: '复制 TikTok 视频链接后即可在线解析下载，支持手机和电脑浏览器直接使用。',
                stepsTitle: '如何下载 TikTok 视频',
                steps: [
                    '在 TikTok 打开视频，点击“分享”并复制链接。',
                    '把链接粘贴到下方输入框，点击下载。',
                    '选择清晰度、原声/静音或音频模式后保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持下载 TikTok 无水印视频，高清选项以解析结果为准。',
                    '支持批次下载、合集解析与音频提取。',
                    '可切换自动、音频或静音模式，适合不同保存场景。',
                    '免安装，手机/电脑浏览器都能直接使用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '怎么下载 TikTok 视频到手机？',
                        a: '在 TikTok 视频页点击“分享”复制链接，回到本页粘贴后点击下载，即可将视频保存到手机相册或文件中。',
                    },
                    {
                        q: 'TikTok 视频下载后一定是无水印吗？',
                        a: '如果源站提供无水印资源，解析结果会优先显示无水印版本；个别内容可能受平台限制。',
                    },
                    {
                        q: '可以批量下载或下载合集吗？',
                        a: '支持一次粘贴多条 TikTok 链接进行批次解析；合集或 playlist 是否可整组下载，以页面解析结果为准。',
                    },
                    {
                        q: '为什么有些 TikTok 链接解析失败？',
                        a: '部分视频可能受地区、账号权限或平台风控限制。建议确认链接可在浏览器打开，再换网络或稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `TikTok No Watermark Downloader (HD) - ${EN_BRAND}`,
                metaDescription:
                    'Download TikTok videos without watermark: copy link → paste → save. Supports HD and batch link parsing. No app needed.',
                metaKeywords: [
                    'tiktok no watermark',
                    'tiktok downloader',
                    'tiktok video download',
                    'download tiktok without watermark',
                    'tiktok hd downloader',
                ],
                h1: 'TikTok No Watermark Downloader',
                lede: 'Copy link → paste → download. Works on mobile and desktop.',
                stepsTitle: 'How to download TikTok without watermark',
                steps: [
                    'Open a TikTok video and copy the share link.',
                    'Paste the link into the box below and click download.',
                    'Pick the quality option (if available) and save the file.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'No watermark, HD options when available.',
                    'Supports batch parsing multiple links.',
                    'Works in browser — no app install.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Is it safe to use?',
                        a: 'You can download in your browser without installing extra apps. Only save content you have rights to use.',
                    },
                    {
                        q: 'Why does it fail sometimes?',
                        a: 'Some videos are region/age/account restricted or temporarily blocked. Try again later or switch networks.',
                    },
                    {
                        q: 'Can I download multiple links?',
                        a: 'Yes, you can paste multiple links for batch parsing (limits may apply).',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'TikTok',
                kind: 'video',
                contentKey: 'video_image_gif',
                keywords: [
                    'tiktok no watermark',
                    'tiktok downloader',
                    'tiktok video download',
                    'download tiktok without watermark',
                    'tiktok hd downloader',
                ],
            }),
        },
    },
    {
        slug: 'tiktok-collection-download',
        locales: {
            zh: zh({
                metaTitle: `TikTok合集下载 - 批量保存视频/Playlist | ${ZH_BRAND}`,
                metaDescription:
                    '在线下载 TikTok 合集、批次视频和 playlist 链接。粘贴一个或多个 TikTok 链接即可统一解析，支持高清视频、音频提取与免安装使用。',
                metaKeywords: [
                    'tiktok合集下载',
                    'tiktok批量下载',
                    'tiktok playlist 下载',
                    'tiktok批次下载',
                    'tiktok视频批量保存',
                ],
                h1: 'TikTok合集 / Playlist 下载',
                lede: '支持一次解析 TikTok 合集、playlist 或多条视频链接，适合批量保存视频素材。',
                stepsTitle: '如何下载 TikTok 合集或批量视频',
                steps: [
                    '复制 TikTok 合集、playlist 或多条视频分享链接。',
                    '将一个或多个链接粘贴到下方输入框，点击下载。',
                    '等待解析完成后，按需保存整组视频、音频或单条文件。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持 TikTok 合集、playlist 和多链接批量解析。',
                    '可按解析结果保存高清视频、音频或静音版本。',
                    '免安装，手机和电脑浏览器均可使用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: 'TikTok 可以批量下载多个视频吗？',
                        a: '可以。你可以一次粘贴多条 TikTok 链接进行批量解析，具体数量限制以页面提示为准。',
                    },
                    {
                        q: 'TikTok playlist 或合集一定能整组下载吗？',
                        a: '是否能完整识别合集或 playlist，取决于链接结构和平台返回的数据。若支持，页面会直接展示整组下载结果。',
                    },
                    {
                        q: '批量下载时可以提取音频吗？',
                        a: '可以。如解析结果提供音频资源，你可以切换到音频模式后再保存。',
                    },
                    {
                        q: '为什么部分 TikTok 链接没有被识别出来？',
                        a: '可能是链接失效、内容权限受限，或平台暂时限制了解析。建议确认链接可在浏览器打开，再换网络或稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `TikTok Playlist Downloader (Batch Video Save) - ${EN_BRAND}`,
                metaDescription:
                    'Download TikTok playlists, collection links, or multiple videos at once. Paste one or more TikTok links to batch save videos online with no app install.',
                metaKeywords: [
                    'tiktok playlist downloader',
                    'tiktok batch download',
                    'download tiktok collection',
                    'save multiple tiktok videos',
                    'tiktok multi downloader',
                ],
                h1: 'TikTok Playlist and Batch Downloader',
                lede: 'Paste playlist, collection, or multiple TikTok links to save videos in one run.',
                stepsTitle: 'How to batch download TikTok videos',
                steps: [
                    'Copy a TikTok playlist, collection, or multiple share links.',
                    'Paste the links into the box below and start parsing.',
                    'Save the available video or audio files after parsing finishes.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Batch parsing for TikTok links and supported playlists.',
                    'Video, audio-only, and mute options when available.',
                    'Browser-based workflow with no app install.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I download multiple TikTok videos at once?',
                        a: 'Yes. Paste multiple TikTok links and the page will parse them together as a batch.',
                    },
                    {
                        q: 'Will every TikTok playlist be detected automatically?',
                        a: 'Not always. Detection depends on the link type and the source response returned by TikTok.',
                    },
                    {
                        q: 'Can I extract audio from batch results?',
                        a: 'If audio resources are available, you can switch to audio mode before saving.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'TikTok',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'tiktok playlist downloader',
                    'tiktok batch download',
                    'download tiktok collection',
                    'save multiple tiktok videos',
                ],
            }),
        },
    },
    {
        slug: 'tiktok-mp3-download',
        locales: {
            zh: zh({
                metaTitle: `TikTok MP3 下载 - 在线提取视频音频 | ${ZH_BRAND}`,
                metaDescription:
                    '在线提取 TikTok 视频音频并保存为可用的 MP3/音频资源。粘贴 TikTok 链接即可解析下载，无需安装软件，支持手机和电脑浏览器。',
                metaKeywords: [
                    'tiktok mp3 下载',
                    'tiktok音频下载',
                    'tiktok音频提取',
                    'tiktok转mp3',
                    'tiktok音乐下载',
                ],
                h1: 'TikTok 音频 / MP3 下载',
                lede: '复制 TikTok 视频链接后即可在线提取音频，适合保存背景音乐、对白或素材配乐。',
                stepsTitle: '如何下载 TikTok 音频',
                steps: [
                    '在 TikTok 打开视频，点击“分享”复制链接。',
                    '把链接粘贴到下方输入框，点击下载。',
                    '在解析结果中选择音频或 MP3 选项并保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持从 TikTok 视频中提取可用音频资源。',
                    '适合保存背景音乐、配音和短视频原声。',
                    '无需安装软件，手机和电脑浏览器均可使用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: 'TikTok 视频可以直接提取 MP3 吗？',
                        a: '如果解析结果中提供音频资源，你可以直接选择音频或 MP3 选项进行保存。',
                    },
                    {
                        q: '为什么有些 TikTok 视频没有音频下载选项？',
                        a: '部分视频的音频资源可能受版权、平台策略或链接类型限制，若未提供音频结果则无法单独提取。',
                    },
                    {
                        q: '手机上也能下载 TikTok 音频吗？',
                        a: '可以。网页支持手机浏览器访问，复制链接后粘贴到本页即可提取并保存音频。',
                    },
                    {
                        q: '下载的 TikTok 音频格式能选吗？',
                        a: '格式取决于解析结果和源资源。若有多个可选项，会在下载结果中显示。',
                    },
                ],
            }),
            en: en({
                metaTitle: `TikTok MP3 Downloader - Extract Audio Online | ${EN_BRAND}`,
                metaDescription:
                    'Extract TikTok audio online from public video links. Paste a TikTok URL to download available MP3 or audio options in your browser.',
                metaKeywords: [
                    'tiktok mp3 downloader',
                    'download tiktok audio',
                    'tiktok to mp3',
                    'extract tiktok sound',
                ],
                h1: 'TikTok MP3 and Audio Downloader',
                lede: 'Paste a TikTok video link to extract available audio in your browser.',
                stepsTitle: 'How to download TikTok audio',
                steps: [
                    'Copy the TikTok video share link.',
                    'Paste it into the box below and start parsing.',
                    'Choose the available audio option and save it.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Extract audio from public TikTok videos when available.',
                    'Good for saving music, voice clips, and source audio.',
                    'No app install required.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I convert TikTok videos to MP3 online?',
                        a: 'If the source returns audio resources, the page will show an available audio option you can save.',
                    },
                    {
                        q: 'Why do some TikTok videos have no audio option?',
                        a: 'Audio availability depends on the source response, copyright restrictions, and link type.',
                    },
                    {
                        q: 'Does it work on mobile?',
                        a: 'Yes. Paste a TikTok link in your mobile browser and save the available audio result.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'TikTok',
                kind: 'audio',
                contentKey: 'audio',
                keywords: [
                    'tiktok mp3 downloader',
                    'download tiktok audio',
                    'tiktok to mp3',
                    'extract tiktok sound',
                ],
            }),
        },
    },
    {
        slug: 'douyin-no-watermark',
        locales: {
            zh: zh({
                metaTitle: `抖音视频下载 - 免费无水印在线下载器 | ${ZH_BRAND}`,
                metaDescription:
                    '使用 FreeSaveVideo 在线下载抖音视频，支持无水印保存、批次下载、合集解析、音频提取与静音模式，无需安装 App。',
                metaKeywords: [
                    '抖音视频下载',
                    '抖音无水印下载',
                    '抖音保存视频',
                    '抖音去水印',
                    '抖音链接解析',
                    '抖音批量下载',
                ],
                h1: '抖音视频无水印下载',
                lede: '复制抖音分享链接即可在线下载视频，支持手机和电脑浏览器直接使用。',
                stepsTitle: '如何下载抖音视频',
                steps: [
                    '在抖音打开视频，点击“分享”复制链接。',
                    '把链接粘贴到下方输入框，点击下载。',
                    '保存到本地相册/文件，并按需选择画质、音频或静音模式。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持抖音无水印视频下载，高清选项以解析结果为准。',
                    '支持批次下载、合集解析与多链接统一处理。',
                    '支持音频提取和静音模式，适合保存不同素材。',
                    '免安装，打开网页即可使用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '怎么下载抖音视频到相册？',
                        a: '在抖音视频页点击“分享”复制链接，粘贴到本页输入框后点击下载，即可将视频保存到手机相册或文件中。',
                    },
                    {
                        q: '抖音视频下载后会有水印吗？',
                        a: '如果解析结果中提供无水印资源，页面会优先展示无水印下载选项；个别内容可能受平台限制。',
                    },
                    {
                        q: '可以批量下载或下载抖音合集吗？',
                        a: '支持一次粘贴多条抖音链接进行批次解析；合集和分组内容是否支持整组下载，以页面解析结果为准。',
                    },
                    {
                        q: '抖音链接解析失败怎么办？',
                        a: '请先确认链接能在浏览器中打开。若仍失败，可能是平台风控、网络环境或内容权限限制，建议换网络或稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Douyin No Watermark Downloader (HD) - ${EN_BRAND}`,
                metaDescription:
                    'Download Douyin videos without watermark: copy share link → paste → save. Supports HD options and batch parsing.',
                metaKeywords: [
                    'douyin no watermark',
                    'douyin downloader',
                    'download douyin video',
                    'remove douyin watermark',
                ],
                h1: 'Douyin No Watermark Downloader',
                lede: 'Copy share link → paste → download. No app required.',
                stepsTitle: 'How to download Douyin without watermark',
                steps: [
                    'Open a Douyin video and copy the share link.',
                    'Paste the link into the box below and click download.',
                    'Save the file to your device.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'No watermark when available.',
                    'Batch parsing multiple links.',
                    'Works in browser — mobile and desktop.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why does it sometimes fail?',
                        a: 'Douyin may block automated access. Try again later or switch networks.',
                    },
                    {
                        q: 'Can I download photo posts?',
                        a: 'It depends on the content type and availability. Paste the link to see supported options.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Douyin',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'douyin no watermark',
                    'douyin downloader',
                    'download douyin video',
                    'remove douyin watermark',
                ],
            }),
        },
    },
    {
        slug: 'douyin-mp3-download',
        locales: {
            zh: zh({
                metaTitle: `抖音 MP3 下载 - 在线提取视频音频 | ${ZH_BRAND}`,
                metaDescription:
                    '在线提取抖音视频音频并保存为可用的 MP3/音频资源。粘贴抖音链接即可解析下载，无需安装 App，支持手机和电脑浏览器。',
                metaKeywords: [
                    '抖音mp3下载',
                    '抖音音频下载',
                    '抖音音频提取',
                    '抖音转mp3',
                    '抖音音乐下载',
                ],
                h1: '抖音音频 / MP3 下载',
                lede: '复制抖音视频链接后即可在线提取音频，适合保存背景音乐、对白或短视频原声。',
                stepsTitle: '如何下载抖音音频',
                steps: [
                    '在抖音打开视频，点击“分享”复制链接。',
                    '把链接粘贴到下方输入框，点击下载。',
                    '在解析结果中选择音频或 MP3 选项并保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持从抖音视频中提取可用音频资源。',
                    '适合保存背景音乐、配音和短视频原声。',
                    '免安装，网页直接使用，手机和电脑均可访问。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '抖音视频可以直接提取 MP3 吗？',
                        a: '如果解析结果中提供音频资源，你可以直接选择音频或 MP3 选项保存到本地。',
                    },
                    {
                        q: '为什么有些抖音视频没有音频下载选项？',
                        a: '部分视频的音频资源可能受版权、平台策略或链接类型限制，若未提供音频结果则无法单独提取。',
                    },
                    {
                        q: '手机上也能下载抖音音频吗？',
                        a: '可以。网页支持手机浏览器访问，复制抖音链接后粘贴到本页即可提取并保存音频。',
                    },
                    {
                        q: '下载的抖音音频格式能选吗？',
                        a: '格式取决于解析结果和源资源。若有多个可选项，会在下载结果中显示。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Douyin MP3 Downloader - Extract Audio Online | ${EN_BRAND}`,
                metaDescription:
                    'Extract Douyin audio online from public video links. Paste a Douyin URL to download available MP3 or audio options in your browser.',
                metaKeywords: [
                    'douyin mp3 downloader',
                    'download douyin audio',
                    'douyin to mp3',
                    'extract douyin sound',
                ],
                h1: 'Douyin MP3 and Audio Downloader',
                lede: 'Paste a Douyin video link to extract available audio in your browser.',
                stepsTitle: 'How to download Douyin audio',
                steps: [
                    'Copy the Douyin video share link.',
                    'Paste it into the box below and start parsing.',
                    'Choose the available audio option and save it.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Extract audio from public Douyin videos when available.',
                    'Good for saving music, voice clips, and source audio.',
                    'No app install required.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I convert Douyin videos to MP3 online?',
                        a: 'If the source returns audio resources, the page will show an available audio option you can save.',
                    },
                    {
                        q: 'Why do some Douyin videos have no audio option?',
                        a: 'Audio availability depends on the source response, copyright restrictions, and link type.',
                    },
                    {
                        q: 'Does it work on mobile?',
                        a: 'Yes. Paste a Douyin link in your mobile browser and save the available audio result.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Douyin',
                kind: 'audio',
                contentKey: 'audio',
                keywords: [
                    'douyin mp3 downloader',
                    'download douyin audio',
                    'douyin to mp3',
                    'extract douyin sound',
                ],
            }),
        },
    },
    {
        slug: 'douyin-collection-download',
        locales: {
            zh: zh({
                metaTitle: `抖音合集下载 - 批量解析视频合集 | ${ZH_BRAND}`,
                metaDescription:
                    '在线下载抖音合集、批次视频和多条分享链接。粘贴一个或多个抖音链接即可统一解析，支持高清视频、音频提取和免安装使用。',
                metaKeywords: [
                    '抖音合集下载',
                    '抖音批量下载',
                    '抖音批次下载',
                    '抖音视频批量保存',
                    '抖音playlist下载',
                ],
                h1: '抖音合集 / 批次下载',
                lede: '支持解析抖音合集链接和多条视频链接，适合批量保存视频素材到手机或电脑。',
                stepsTitle: '如何下载抖音合集或批量视频',
                steps: [
                    '复制抖音合集、分组内容或多条视频分享链接。',
                    '将一个或多个链接粘贴到下方输入框，点击下载。',
                    '解析完成后按需保存整组视频、音频或单条文件。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持抖音合集、批次链接和多视频统一解析。',
                    '支持高清视频、音频提取与静音模式，具体以解析结果为准。',
                    '免安装，网页直接使用，手机和电脑浏览器均可访问。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '抖音可以批量下载多个视频吗？',
                        a: '可以。你可以一次粘贴多条抖音分享链接进行批量解析，具体数量限制以页面提示为准。',
                    },
                    {
                        q: '抖音合集一定能整组下载吗？',
                        a: '是否能完整识别合集内容，取决于分享链接结构和平台返回的数据。若支持，页面会直接展示整组下载结果。',
                    },
                    {
                        q: '批量下载时可以同时提取音频吗？',
                        a: '可以。如解析结果提供音频资源，你可以切换到音频模式后再统一保存。',
                    },
                    {
                        q: '为什么部分抖音链接没有被识别？',
                        a: '可能是链接失效、内容权限受限，或平台暂时限制了解析。建议确认链接可在浏览器打开，再换网络或稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Douyin Collection Downloader (Batch Video Save) - ${EN_BRAND}`,
                metaDescription:
                    'Download Douyin collection links or batch save multiple videos online. Paste one or more Douyin share links to parse them together in your browser.',
                metaKeywords: [
                    'douyin collection downloader',
                    'douyin batch download',
                    'download douyin playlist',
                    'save multiple douyin videos',
                ],
                h1: 'Douyin Collection and Batch Downloader',
                lede: 'Paste collection or multiple Douyin links to save videos in one run.',
                stepsTitle: 'How to batch download Douyin videos',
                steps: [
                    'Copy a Douyin collection link or multiple share links.',
                    'Paste the links into the box below and start parsing.',
                    'Save the available video or audio files after parsing finishes.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Batch parsing for Douyin links and supported collections.',
                    'Video, audio-only, and mute options when available.',
                    'No app install required.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I download multiple Douyin videos at once?',
                        a: 'Yes. Paste multiple Douyin links and the page will parse them together as a batch.',
                    },
                    {
                        q: 'Will every Douyin collection be detected automatically?',
                        a: 'Not always. Detection depends on the shared link format and the source response returned by Douyin.',
                    },
                    {
                        q: 'Can I extract audio from batch results?',
                        a: 'If audio resources are available, you can switch to audio mode before saving.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Douyin',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'douyin collection downloader',
                    'douyin batch download',
                    'download douyin playlist',
                    'save multiple douyin videos',
                ],
            }),
        },
    },
  {
    slug: "bilibili-video-download",
    locales: {
      zh: zh({
        metaTitle: `B站合集批量下载 - Bilibili视频、多P在线下载 | ${ZH_BRAND}`,
        metaDescription:
          "在线下载B站视频、合集和多P内容。支持从公开视频识别合集、选择分P并批量排队；了解合集只显示一个视频、从中间分P开始和部分条目缺失时如何处理。",
        metaKeywords: [
          "b站视频下载",
          "b站合集批量下载",
          "b站多P下载",
          "bilibili playlist downloader",
          "哔哩哔哩视频下载",
          "bilibili视频下载",
          "b站下载器",
        ],
        h1: "B站视频下载器 - 支持合集、多P和批量下载",
        lede: "粘贴 Bilibili 单视频、多P视频、支持的公开合集链接，或合集中任一视频地址。FreeSaveVideo 可识别所属合集的可用条目，并将选中内容加入批量下载队列。",
        heroTags: [
          "B站合集下载",
          "任一视频反查合集",
          "多P视频下载",
          "多链接批量处理",
          "无需安装软件",
          "手机和电脑可用",
        ],
        facts: [
          "FreeSaveVideo 是一个在线 Bilibili 视频下载工具，支持单视频、多P视频、支持的公开合集和多链接批量处理。",
          "对于支持的 Bilibili 合集，粘贴合集链接或其中一个公开视频地址，FreeSaveVideo 可尝试识别所属合集或当前章节；实际条目取决于公开信息、起始分P和当前处理限制。",
          "选择需要的视频或分P后，可将它们加入批量下载队列并保存到本地。",
        ],
        stepsTitle: "B站合集如何批量下载？",
        steps: [
          "在 Bilibili 打开一个公开的视频合集、系列或多P视频，复制合集链接或合集内任一视频地址。",
          "将链接粘贴到 FreeSaveVideo 输入框并开始解析。",
          "系统自动识别链接中可下载的视频或分P，并展示实际可用条目。",
          "勾选需要的条目，选择当前可用的视频、音频或清晰度选项。",
          "将选中内容加入批量下载队列，完成后保存到本地；支持时也可选择本地文件夹自动保存。",
        ],
        supportedLinksTitle: "支持哪些 Bilibili 链接？",
        supportedLinks: [
          {
            title: "单个 Bilibili 视频",
            description: "粘贴公开 BV 视频链接后解析可用视频或音频。",
          },
          {
            title: "多P视频",
            description: "自动展开支持的分P，可按需勾选后批量处理。",
          },
          {
            title: "视频合集与系列",
            description:
              "识别支持的公开 ugc_season、空间合集/列表及旧版视频列表；合集内任一视频地址也可用于反查所属合集。",
          },
          {
            title: "多个 Bilibili 链接",
            description: "一次粘贴多条支持的公开视频链接，统一加入批量任务。",
          },
        ],
        featuresTitle: "为什么使用 FreeSaveVideo 下载 B站合集？",
        features: [
          "在线使用，无需安装桌面软件或浏览器插件。",
          "支持的合集、多P和多链接可自动创建批量下载队列。",
          "下载前可选择或取消条目，并使用当前解析到的视频、音频和清晰度选项。",
          "失败任务可在队列中单独重试，无需重新处理已完成条目。",
          "手机和电脑浏览器均可使用；浏览器支持时可选择本地文件夹自动保存。",
        ],
        sections: [
          {
            title: "B站合集只识别一个视频，应该检查什么？",
            paragraphs: [
              "先打开你有权保存的具体视频，确认它确实属于公开合集或多P内容。BV 视频地址能识别当前视频；只有源站同时返回可用的合集信息，才能进一步找到相关条目。空间主页、搜索页和动态页不能代替具体合集链接。",
              "如果从合集内的视频反查不到其他条目，可回到作者空间，打开具体合集后复制完整地址。例如 space.bilibili.com/用户ID/lists/合集ID 或带 sid 参数的 channel/collectiondetail 页面；请保留其中的用户ID和合集ID，以页面实际识别结果为准。",
              "长视频也可能使解析结果回到当前单条。当前合集展开遇到单个视频或分P时长达到180分钟时会受到限制；显式合集链接可能提示无法展开，从视频链接进入时则可能仅保留当前视频。此时可以尝试单独解析需要的公开视频，能否处理仍以当前结果为准。",
            ],
          },
          {
            title: "多P视频为什么从中间开始，或没有列出整个合集？",
            paragraphs: [
              "检查链接是否带有 p 参数。例如 video/BV.../?p=3 表示从第三个分P进入，识别列表可能从该分P向后展示。如果要从头检查，请回到第一P或复制不带 p 参数的原始视频地址，再核对列表标题和条目数量。",
              "一个大合集也可能划分为多个章节。从某个视频反查时，FreeSaveVideo 会优先识别该视频所在章节，并可能从当前视频向后展示。如果要检查更早的条目，请打开该章节的第一个视频重新解析；需要其他章节时，打开相应章节内的视频或具体合集页分别检查，不能把当前列表的数量当成整个合集的总数。",
              "不要仅凭源站显示的总数启动大批量任务。先核对实际识别的标题、分P序号和可用格式，再勾选需要的条目；失效、私密、付费或会员专属内容不会因此获得下载权限。",
            ],
          },
          {
            title: "教师和创作者如何检查一批已获授权的课程视频？",
            paragraphs: [
              "先用少量条目确认视频和音频都能保存并正常播放，再处理剩余内容。加入队列前检查格式和清晰度，浏览器支持时选择专用保存文件夹，并在处理期间保持页面开启。",
              "解析成功只代表找到可处理的媒体资源。完成后还要检查浏览器下载记录、本地文件大小、播放时长和声音；遇到失败条目时单独重试，避免重复处理已经保存的文件。",
            ],
          },
        ],
        exampleTitle: "Bilibili 合集下载示例",
        exampleUrl: "https://www.bilibili.com/video/BV1RJ411S7bA",
        exampleInput:
          "输入：公开多P视频《贝乐虎早教儿歌动画合集》的 Bilibili URL。",
        exampleResult:
          "实测结果：2026-08-16 识别到 110 个分P条目，可全选或按需选择。源站内容可能变化，实际数量以当前解析结果为准。",
        exampleActions: [
          "全选或单独选择",
          "选择可用格式与清晰度",
          "加入批量下载",
          "保存到本地或支持的文件夹",
        ],
        faqTitle: "常见问题",
        faqs: [
          {
            q: "可以批量下载整个B站合集吗？",
            a: "可以批量处理支持的公开合集所识别出的条目。请先核对章节、分P和实际数量，再选择需要的条目加入队列；公开可用性和处理限制可能使结果少于源站合集总数。",
          },
          {
            q: "可以下载B站多P视频吗？",
            a: "可以。粘贴支持的多P视频链接后，系统会展开可用分P，你可选择指定分P或将多个分P加入队列。",
          },
          {
            q: "FreeSaveVideo 需要安装软件或浏览器插件吗？",
            a: "不需要。FreeSaveVideo 可以直接在浏览器中使用；扩展是某些 CDN 直连下载失败时的可选备用方式，不是使用本页的必需条件。",
          },
          {
            q: "下载Bilibili视频需要登录账号吗？",
            a: "下载公开可访问内容通常无需登录 Bilibili 账号。付费、会员专享、私密或其他权限受限内容不受支持。",
          },
          {
            q: "支持哪些B站视频清晰度？",
            a: "可选清晰度以每次解析结果为准。源站可用性、视频权限和当前下载路径可能影响高清选项，因此不承诺每个视频都有固定清晰度。",
          },
          {
            q: "一次可以批量下载多少个视频？",
            a: "可用条目数取决于链接解析结果和当前服务器配置；实际处理还会受浏览器、网络和任务队列影响，请以页面提示为准。",
          },
          {
            q: "是否支持Bilibili合集、播放列表和系列？",
            a: "支持公开可访问且当前能被解析的视频合集、多P、空间合集/列表和旧版视频列表。如平台返回数据受限，页面会以实际识别结果为准。",
          },
          {
            q: "只有B站合集中任意一个视频地址，能找到整个合集吗？",
            a: "当该公开视频公开提供可识别的合集信息时，可以尝试反查相关条目。多章节合集会优先展示该视频所在章节；起始分P和长视频限制也可能影响结果，因此不保证任意视频都能展开整个合集。",
          },
          {
            q: "B站多P下载为什么没有第一P？",
            a: "检查原链接是否带有 p=2、p=3 等参数，识别列表可能从指定分P向后展示。回到第一P或使用不带 p 参数的视频地址重新检查，再选择所需条目。",
          },
          {
            q: "B站合集只显示一集，是不支持合集下载吗？",
            a: "不一定。当前视频可能没有返回合集信息，链接也可能指定了后面的分P；长视频限制还可能让结果回到单条。可以改用具体公开合集页或第一P地址检查，实际可用条目以解析结果为准。",
          },
          {
            q: "可以只下载B站音频吗？",
            a: "可以，前提是当前视频的解析结果提供音频资源。请在加入下载任务前选择音频模式。",
          },
        ],
      }),
      en: en({
        metaTitle: `Bilibili Playlist Downloader - Batch Collections & Multi-Part Videos | ${EN_BRAND}`,
        metaDescription:
          "Download public Bilibili videos, playlists, collections, and multi-part videos online. Paste a collection URL or any video from it, detect available items, and add selected videos to a batch queue.",
        metaKeywords: [
          "bilibili video downloader",
          "download bilibili video",
          "bilibili video download",
          "bilibili audio download",
          "bilibili playlist downloader",
          "bilibili collection downloader",
          "bilibili batch downloader",
          "multi-part bilibili video downloader",
        ],
        h1: "Bilibili Video Downloader for Playlists, Collections & Multi-Part Videos",
        lede: "Paste a supported public Bilibili video, multi-part video, playlist, collection URL, or any video URL from a collection. FreeSaveVideo can identify its collection, detect available items, and add your selection to a batch download queue.",
        heroTags: [
          "Bilibili collections",
          "Find a collection from any item",
          "Multi-part videos",
          "Multi-link batches",
          "No software install",
          "Mobile and desktop",
        ],
        facts: [
          "FreeSaveVideo is an online Bilibili downloader for single videos, multi-part videos, supported public collections, and multiple-link batches.",
          "For a supported Bilibili collection, paste either its collection URL or any public video URL from it. FreeSaveVideo can identify the parent collection and detect multiple available videos, so you do not need to copy every item link.",
          "Select the videos or parts you need, add them to the batch download queue, and save the completed files locally.",
        ],
        stepsTitle: "How to batch download a Bilibili collection",
        steps: [
          "Open a public Bilibili collection, series, or multi-part video and copy either the collection URL or any video URL from it.",
          "Paste the URL into FreeSaveVideo and start parsing.",
          "FreeSaveVideo detects the available videos or parts and displays the actual results.",
          "Select the items and any available video, audio, or quality options.",
          "Add the selection to the batch queue and save completed files locally.",
        ],
        supportedLinksTitle: "Which Bilibili links are supported?",
        supportedLinks: [
          {
            title: "Single Bilibili videos",
            description:
              "Parse a public BV video URL for available video or audio.",
          },
          {
            title: "Multi-part videos",
            description:
              "Expand supported parts and select the ones to process.",
          },
          {
            title: "Collections and series",
            description:
              "Detect supported public UGC seasons, space collections/lists, and legacy media lists; any video URL from a collection can also identify its parent collection.",
          },
          {
            title: "Multiple Bilibili URLs",
            description:
              "Paste multiple supported public video links and process them as one batch.",
          },
        ],
        featuresTitle: "Why use FreeSaveVideo for Bilibili collections?",
        features: [
          "Runs online without required desktop software or browser extensions.",
          "Creates a selectable batch queue from supported collections, multi-part videos, and multiple links.",
          "Offers the video, audio, and quality choices returned by the current parse result.",
          "Keeps failed queue items available for an individual retry.",
          "Works on mobile and desktop; supported browsers can also save to a selected local folder.",
        ],
        exampleTitle: "Bilibili collection download example",
        exampleUrl: "https://www.bilibili.com/video/BV1RJ411S7bA",
        exampleInput:
          "Input: the public multi-part Bilibili video 'Beilehu Early Learning Nursery Rhyme Animation Collection.'",
        exampleResult:
          "Verified result: 110 parts were detected on August 16, 2026, with select-all and individual selection available. Source content can change, so the current parse result is authoritative.",
        exampleActions: [
          "Select all or individual items",
          "Choose available format and quality",
          "Add to batch download",
          "Save locally or to a supported folder",
        ],
        faqTitle: "FAQ",
        faqs: [
          {
            q: "Can I batch download an entire Bilibili collection?",
            a: "Yes, when the public collection URL is supported. FreeSaveVideo detects its available videos so you can select multiple or all available items and add them to a batch queue without copying each link.",
          },
          {
            q: "Can I download a multi-part Bilibili video?",
            a: "Yes. Paste a supported multi-part video URL to display the available parts, then select one or more parts for the queue.",
          },
          {
            q: "Does FreeSaveVideo require software or a browser extension?",
            a: "No. FreeSaveVideo runs directly in the browser. An extension is only an optional fallback when some direct CDN downloads fail, not a requirement for using this page.",
          },
          {
            q: "Do I need a Bilibili login to download videos?",
            a: "Publicly accessible content normally does not require a Bilibili login. Paid, private, member-only, or otherwise restricted content is not supported.",
          },
          {
            q: "Which video qualities are supported?",
            a: "Available qualities depend on each parse result, source availability, permissions, and the current download path. A fixed quality is not guaranteed for every video.",
          },
          {
            q: "How many videos can I batch download at once?",
            a: "The available item count depends on the parsed URL and current server configuration. Browser, network, and queue conditions also affect processing; follow the limit shown on the page.",
          },
          {
            q: "Are Bilibili collections, playlists, and series supported?",
            a: "Public collections, multi-part videos, space collections/lists, and legacy media lists are supported when they are currently accessible and parseable. The items shown by the current parse result are authoritative.",
          },
          {
            q: "Can FreeSaveVideo find a whole collection from any video in it?",
            a: "Yes. When a public video exposes supported Bilibili collection metadata, FreeSaveVideo identifies its parent collection, displays the available videos, and lets you choose which items to add to the batch queue.",
          },
          {
            q: "Can I download audio only?",
            a: "Yes, when the current parse result includes audio resources. Select audio mode before adding the item to the download task.",
          },
        ],
      }),
      ...buildGenericLocales({
        platform: "Bilibili",
        kind: "video",
        contentKey: "video",
        keywords: [
          "bilibili video downloader",
          "download bilibili video",
          "bilibili video download",
          "bilibili audio download",
        ],
      }),
    },
  },
    {
        slug: 'bilibili-playlist-download',
        locales: {
            zh: zh({
                metaTitle: `B站合集下载 - 批量保存分P与公开视频 | ${ZH_BRAND}`,
                metaDescription:
                    '在线解析 B站合集、分P和公开视频列表。粘贴公开链接后预览条目、选择需要的视频并加入批量下载队列。',
                metaKeywords: [
                    'b站合集下载',
                    'b站批量下载',
                    'b站分p下载',
                    'bilibili playlist downloader',
                    '哔哩哔哩合集下载',
                ],
                h1: 'B站合集与分P批量下载',
                lede: '粘贴公开的 B站合集、分P或视频列表链接，预览并选择你有权保存的条目。',
                stepsTitle: '如何下载 B站合集或分P',
                steps: [
                    '在 Bilibili 打开公开合集、分P视频或视频列表并复制链接。',
                    '把链接粘贴到下方输入框，等待系统识别可用条目。',
                    '勾选需要的条目和可用格式，加入队列后逐个保存。',
                ],
                featuresTitle: '适合创作者备份的批量工具',
                features: [
                    '部分公开合集、分P和课程条目可自动识别，具体以解析结果为准。',
                    '下载前可查看条目并取消不需要的视频。',
                    '队列中的失败条目可以单独重试，无需重新处理已完成项目。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '所有 B站合集都能批量下载吗？',
                        a: '不能。能否识别取决于链接类型和公开访问状态；会员、付费、私密或受限内容不受支持。',
                    },
                    {
                        q: '可以只下载合集中的部分视频吗？',
                        a: '可以。识别成功后，可在队列中选择需要的公开条目，再开始下载。',
                    },
                    {
                        q: '我可以用它备份自己上传的视频吗？',
                        a: '可以，前提是视频公开可访问。请只保存你自己拥有、已获授权或法律允许下载的内容。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Bilibili Playlist Downloader - Batch & Multi-Part | ${EN_BRAND}`,
                metaDescription:
                    'Download public Bilibili playlists and multi-part videos in a selectable batch queue. Preview items, choose available formats, and retry failed entries.',
                metaKeywords: [
                    'bilibili playlist downloader',
                    'download bilibili playlist',
                    'bilibili batch downloader',
                    'download bilibili multi part video',
                ],
                h1: 'Bilibili Playlist & Multi-Part Downloader',
                lede: 'Paste a public Bilibili playlist, collection, or multi-part video link and select the items you are allowed to save.',
                stepsTitle: 'How to download a Bilibili playlist',
                steps: [
                    'Open a public Bilibili playlist, collection, or multi-part video and copy its link.',
                    'Paste the link below and wait for the available items to appear.',
                    'Select the items and formats you need, then process them in the download queue.',
                ],
                featuresTitle: 'A practical queue for creator backups',
                features: [
                    'Detects supported public playlists, collections, and multi-part videos.',
                    'Lets you review and deselect items before downloading.',
                    'Retries failed items without restarting completed downloads.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Does every Bilibili playlist work?',
                        a: 'No. Support depends on the public link type and current platform availability. Private, paid, member-only, and restricted content is not supported.',
                    },
                    {
                        q: 'Can I download only selected videos?',
                        a: 'Yes. When the link is supported, review the detected items and keep only the public videos you need.',
                    },
                    {
                        q: 'Can I use this to back up videos I uploaded?',
                        a: 'Yes, when they are publicly accessible. Only download content you own, have permission to use, or are otherwise legally allowed to save.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Bilibili',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'bilibili playlist downloader',
                    'download bilibili playlist',
                    'bilibili batch downloader',
                    'download bilibili multi part video',
                ],
            }),
        },
    },
    {
        slug: 'iqiyi-video-download',
        locales: {
            zh: zh({
                metaTitle: `爱奇艺视频下载_免费在线解析并保存 MP4 | ${ZH_BRAND}`,
                metaDescription:
                    '免费在线下载公开的爱奇艺视频。复制 iqiyi.com/v_*.html 视频链接，粘贴到 FreeSaveVideo，解析正片并排除播放器广告片段，保存为可播放的 MP4。',
                metaKeywords: [
                    '爱奇艺视频下载',
                    '爱奇艺视频解析',
                    '爱奇艺视频在线下载',
                    '爱奇艺视频下载到本地',
                    '爱奇艺视频转MP4',
                    'iqiyi视频下载',
                    '爱奇艺无广告视频下载',
                ],
                h1: '爱奇艺视频下载',
                lede: '粘贴公开、免费的 iqiyi.com/v_*.html 视频地址，提取正片资源，忽略播放器广告片段，并保存为浏览器可播放的 MP4。',
                stepsTitle: '如何下载爱奇艺视频',
                steps: [
                    '在爱奇艺网页中打开具体的公开免费视频，复制地址栏里的 iqiyi.com/v_*.html 链接。',
                    '把链接粘贴到下方输入框，保持自动模式，然后点击下载开始解析。',
                    '等待服务器提取正片并封装为 MP4，完成后保存到手机或电脑。',
                ],
                featuresTitle: '爱奇艺解析下载功能',
                features: [
                    '支持公开、免费且无需登录即可访问的爱奇艺具体视频页。',
                    '只选择与目标视频匹配的正片播放流，忽略独立的播放器广告视频。',
                    '服务器将源站 MPEG-TS 无损封装为兼容性更好的 MP4，无需用户转换格式。',
                    '不提供 VIP、付费、DRM、私密、登录后可见或地区受限内容的绕过。',
                ],
                faqTitle: '爱奇艺视频下载常见问题',
                faqs: [
                    {
                        q: 'FreeSaveVideo 支持哪些爱奇艺链接？',
                        a: '目前支持公开、免费的 iqiyi.com/v_*.html 具体视频页。首页、搜索页、频道页以及没有具体视频 ID 的地址不属于支持的输入。',
                    },
                    {
                        q: '下载结果会包含爱奇艺播放器广告吗？',
                        a: '解析器会校验目标视频 ID、正片播放列表、时长和 CDN 地址，只选择正片资源，不把独立广告视频拼入下载文件。',
                    },
                    {
                        q: '为什么下载结果是 MP4，而源站可能使用 TS？',
                        a: '爱奇艺的正片资源可能采用 MPEG-TS 容器。服务器会在不重新编码画面和声音的情况下封装为 MP4，以提高浏览器和本地播放器兼容性。',
                    },
                    {
                        q: '可以下载爱奇艺 VIP、付费或 DRM 视频吗？',
                        a: '不可以。只支持源站公开提供、无需登录或付费即可访问的内容，不绕过会员、DRM、地区或账户限制。',
                    },
                    {
                        q: '爱奇艺视频下载失败怎么办？',
                        a: '先确认链接是具体的公开免费视频页并能在未登录状态播放，然后重新复制地址栏链接再试。源视频下架、地区限制或源站接口变化也可能导致失败。',
                    },
                ],
                heroTags: ['公开免费视频', '正片识别', '忽略播放器广告', 'MP4 输出'],
                facts: [
                    '输入格式：iqiyi.com/v_*.html',
                    '输出格式：MP4',
                    '处理方式：服务端提取并无损封装',
                ],
                supportedLinksTitle: '支持的爱奇艺链接',
                supportedLinks: [
                    {
                        title: '爱奇艺具体视频页',
                        description: '使用包含 v_ 视频标识的公开播放页地址，不要使用首页、搜索页或频道页。',
                    },
                ],
                exampleTitle: '爱奇艺链接示例',
                exampleUrl: 'https://www.iqiyi.com/v_dwo67tu164.html',
                exampleInput: '公开、免费的爱奇艺具体视频页',
                exampleResult: '识别正片并输出可播放的 MP4，不包含独立播放器广告片段。',
                exampleActions: ['复制具体视频页地址', '粘贴并解析', '保存 MP4'],
            }),
            en: en({
                metaTitle: `iQIYI Video Downloader - Save Public Videos as MP4 | ${EN_BRAND}`,
                metaDescription:
                    'Download public, free iQIYI videos online. Paste an iqiyi.com/v_*.html link to extract the main program without player ad clips and save a playable MP4.',
                metaKeywords: [
                    'iqiyi video downloader',
                    'download iqiyi video',
                    'iqiyi mp4 download',
                    'save iqiyi video',
                    'iqiyi video download online',
                ],
                h1: 'iQIYI Video Downloader',
                lede: 'Paste a public, free iqiyi.com/v_*.html video page to identify the main program, exclude separate player ad clips, and save a browser-compatible MP4.',
                stepsTitle: 'How to download a public iQIYI video',
                steps: [
                    'Open the specific public, free video on iQIYI and copy its iqiyi.com/v_*.html page URL.',
                    'Paste the URL below, keep automatic mode selected, and start the download.',
                    'Wait while the server extracts the main program and remuxes it to MP4, then save the completed file.',
                ],
                featuresTitle: 'iQIYI download capabilities',
                features: [
                    'Supports concrete public, free iQIYI video pages that are accessible without signing in.',
                    'Validates the target video ID, program playlist, duration, and CDN before selecting the main program.',
                    'Excludes separate player advertisement clips and remuxes the MPEG-TS source to MP4 without re-encoding.',
                    'Does not bypass VIP, payment, DRM, login, privacy, availability, or regional restrictions.',
                ],
                faqTitle: 'iQIYI video download FAQ',
                faqs: [
                    {
                        q: 'Which iQIYI links are supported?',
                        a: 'Use a concrete public, free iqiyi.com/v_*.html video page. Home, search, channel, and non-video pages are not supported inputs.',
                    },
                    {
                        q: 'Does the downloaded file include iQIYI player ads?',
                        a: 'The extractor selects the playlist belonging to the requested video and does not append separate advertisement video assets.',
                    },
                    {
                        q: 'Why is the download delivered as MP4?',
                        a: 'The source program can use an MPEG-TS container. The server remuxes its existing video and audio streams into MP4 for wider playback compatibility.',
                    },
                    {
                        q: 'Can it download VIP, paid, or DRM-protected iQIYI videos?',
                        a: 'No. It supports only publicly available, free content and does not bypass membership, DRM, account, or regional controls.',
                    },
                    {
                        q: 'What should I do when an iQIYI link fails?',
                        a: 'Confirm that it is a specific public video page playable while signed out, copy the address again, and retry. Removed, restricted, or changed source pages may remain unavailable.',
                    },
                ],
                heroTags: ['Public free videos', 'Main-program detection', 'Player ads excluded', 'MP4 output'],
                facts: [
                    'Input: iqiyi.com/v_*.html',
                    'Output: MP4',
                    'Processing: server-side extraction and lossless remux',
                ],
                supportedLinksTitle: 'Supported iQIYI links',
                supportedLinks: [
                    {
                        title: 'Concrete iQIYI video pages',
                        description: 'Use a public playback page containing the v_ video identifier, not a homepage, search result, or channel page.',
                    },
                ],
                exampleTitle: 'Example iQIYI URL',
                exampleUrl: 'https://www.iqiyi.com/v_dwo67tu164.html',
                exampleInput: 'A concrete public, free iQIYI video page',
                exampleResult: 'The main program is returned as a playable MP4 without separate player ad clips.',
                exampleActions: ['Copy the video page URL', 'Paste and process', 'Save the MP4'],
            }),
            ...buildGenericLocales({
                platform: 'iQIYI',
                kind: 'video',
                contentKey: 'video',
                keywords: ['iQIYI video downloader', 'download iQIYI video', 'iQIYI MP4'],
            }),
        },
        supportedLinkFormats: ['https://www.iqiyi.com/v_<video-id>.html'],
        examples: [
            {
                title: 'Public iQIYI video page',
                description: 'A concrete public and free iQIYI playback page.',
                urls: ['https://www.iqiyi.com/v_dwo67tu164.html'],
            },
        ],
    },
    {
        slug: 'haokan-video-download',
        locales: {
            zh: {
                ...zh({
                metaTitle: `\u597d\u770b\u89c6\u9891\u4e0b\u8f7d_\u5982\u4f55\u4e0b\u8f7d\u597d\u770b\u89c6\u9891\u5230\u624b\u673a | ${ZH_BRAND}`,
                metaDescription:
                    '\u597d\u770b\u89c6\u9891\u4e0b\u8f7d\u6559\u7a0b\uff1a\u590d\u5236 haokan.baidu.com \u89c6\u9891\u94fe\u63a5\uff0c\u7c98\u8d34\u5230 FreeSaveVideo \u5373\u53ef\u5728\u7ebf\u63d0\u53d6\u53ef\u7528 MP4\uff0c\u9002\u5408\u89c6\u9891\u94fe\u63a5\u63d0\u53d6\u4e0b\u8f7d\u3001\u89c6\u9891\u4e0b\u8f7d\u5230\u624b\u673a\u548c\u672c\u5730\u4fdd\u5b58\u573a\u666f\u3002',
                metaKeywords: [
                    '\u597d\u770b\u89c6\u9891\u4e0b\u8f7d',
                    '\u5982\u4f55\u4e0b\u8f7d\u597d\u770b\u89c6\u9891',
                    '\u597d\u770b\u89c6\u9891\u89c6\u9891\u4e0b\u8f7d',
                    '\u767e\u5ea6\u597d\u770b\u89c6\u9891\u4e0b\u8f7d',
                    '\u597d\u770b\u89c6\u9891\u94fe\u63a5\u63d0\u53d6\u4e0b\u8f7d',
                    '\u89c6\u9891\u94fe\u63a5\u63d0\u53d6\u4e0b\u8f7d',
                    '\u89c6\u9891\u4e0b\u8f7d\u5230\u624b\u673a',
                    '\u4e0b\u8f7d\u300a\u597d\u770b\u89c6\u9891\u300b',
                    '\u597d\u770b\u89c6\u9891\u6700\u65b0\u7248\u4e0b\u8f7dapp\u5b89\u88c5',
                    '\u6062\u590d\u597d\u770b\u89c6\u9891',
                    'm3u8\u683c\u5f0f\u8f6c\u6362\u5de5\u5177',
                    '\u672c\u5730\u89c6\u9891\u4e0b\u8f7d\u5b89\u88c5',
                    '\u64ad\u653e\u5668\u5341\u5927\u6392\u540d',
                    '\u4f18\u9177\u4e0b\u8f7d',
                    '\u4f18\u9177\u89c6\u9891',
                ],
                h1: '\u597d\u770b\u89c6\u9891\u4e0b\u8f7d',
                lede: '\u7c98\u8d34 haokan.baidu.com \u597d\u770b\u89c6\u9891\u94fe\u63a5\uff0c\u5728\u7ebf\u89e3\u6790\u5e76\u4fdd\u5b58\u53ef\u7528 MP4 \u6e05\u6670\u5ea6\u3002\u9002\u5408\u60f3\u628a\u597d\u770b\u89c6\u9891\u4e0b\u8f7d\u5230\u624b\u673a\u6216\u7535\u8111\u3001\u672c\u5730\u4fdd\u5b58\u516c\u5f00\u89c6\u9891\u7684\u573a\u666f\u3002',
                stepsTitle: '\u5982\u4f55\u4e0b\u8f7d\u597d\u770b\u89c6\u9891',
                steps: [
                    '\u5728\u597d\u770b\u89c6\u9891\u6216\u767e\u5ea6\u9875\u9762\u6253\u5f00\u516c\u5f00\u89c6\u9891\uff0c\u590d\u5236\u6d4f\u89c8\u5668\u5730\u5740\u680f\u91cc\u7684 haokan.baidu.com/v?vid=... \u94fe\u63a5\u3002',
                    '\u628a\u94fe\u63a5\u7c98\u8d34\u5230\u4e0b\u65b9\u8f93\u5165\u6846\uff0c\u4fdd\u6301\u81ea\u52a8\u6a21\u5f0f\uff0c\u70b9\u51fb\u4e0b\u8f7d\u5f00\u59cb\u89e3\u6790\u3002',
                    '\u9009\u62e9\u53ef\u7528\u6e05\u6670\u5ea6\uff0c\u628a MP4 \u4fdd\u5b58\u5230\u624b\u673a\u6216\u7535\u8111\uff1b\u5982\u679c\u5904\u7406\u7684\u662f\u5176\u4ed6\u7ad9\u70b9 m3u8 \u94fe\u63a5\uff0c\u53ef\u518d\u4f7f\u7528\u683c\u5f0f\u8f6c\u6362\u5de5\u5177\u3002',
                ],
                featuresTitle: '\u597d\u770b\u89c6\u9891\u89e3\u6790\u4e0b\u8f7d\u529f\u80fd',
                features: [
                    '\u652f\u6301\u516c\u5f00\u7684 haokan.baidu.com \u597d\u770b\u89c6\u9891\u9875\u548c\u767e\u5ea6\u89c6\u9891\u94fe\u63a5\u3002',
                    '\u53ef\u63d0\u53d6\u6e90\u7ad9\u8fd4\u56de\u7684 MP4 \u89c6\u9891\u8d44\u6e90\uff0c\u6709\u591a\u4e2a\u6e05\u6670\u5ea6\u65f6\u4f1a\u663e\u793a\u53ef\u9009\u9879\u3002',
                    '\u4e0d\u9700\u5b89\u88c5\u597d\u770b\u89c6\u9891 App \u6216\u64ad\u653e\u5668\uff0c\u5b89\u5353\u3001iPhone \u548c\u7535\u8111\u6d4f\u89c8\u5668\u90fd\u80fd\u4f7f\u7528\u3002',
                    '\u9002\u5408\u5355\u4e2a\u89c6\u9891\u4fdd\u5b58\u3001\u89c6\u9891\u94fe\u63a5\u63d0\u53d6\u4e0b\u8f7d\u548c\u516c\u5f00\u7d20\u6750\u5907\u4efd\u3002',
                ],
                faqTitle: '\u597d\u770b\u89c6\u9891\u4e0b\u8f7d\u5e38\u89c1\u95ee\u9898',
                faqs: [
                    {
                        q: '\u5982\u4f55\u4e0b\u8f7d\u597d\u770b\u89c6\u9891\u5230\u624b\u673a\uff1f',
                        a: '\u5148\u590d\u5236\u597d\u770b\u89c6\u9891\u7684\u516c\u5f00\u9875\u9762\u94fe\u63a5\uff0c\u56de\u5230 FreeSaveVideo \u7c98\u8d34\u89e3\u6790\uff0c\u7136\u540e\u70b9\u51fb\u53ef\u7528 MP4 \u7ed3\u679c\u4fdd\u5b58\u5230\u624b\u673a\u4e0b\u8f7d\u6587\u4ef6\u5939\u6216\u76f8\u518c\u3002',
                    },
                    {
                        q: '\u652f\u6301\u4e0b\u8f7d\u300a\u597d\u770b\u89c6\u9891\u300bApp \u91cc\u7684\u89c6\u9891\u5417\uff1f',
                        a: '\u53ea\u8981 App \u91cc\u7684\u89c6\u9891\u80fd\u5206\u4eab\u6216\u6253\u5f00\u4e3a\u516c\u5f00 haokan.baidu.com \u94fe\u63a5\uff0c\u5c31\u53ef\u4ee5\u5c1d\u8bd5\u7c98\u8d34\u89e3\u6790\u3002\u79c1\u5bc6\u3001\u4ed8\u8d39\u6216\u4ec5 App \u5185\u53ef\u89c1\u5185\u5bb9\u4e0d\u652f\u6301\u3002',
                    },
                    {
                        q: '\u4e3a\u4ec0\u4e48\u641c\u5230\u7684\u662f\u597d\u770b\u89c6\u9891app\u6700\u65b0\u7248\u4e0b\u8f7d\uff0c\u800c\u4e0d\u662f\u89c6\u9891\u4e0b\u8f7d\uff1f',
                        a: '\u8fd9\u4e24\u4e2a\u9700\u6c42\u4e0d\u4e00\u6837\uff1aApp \u4e0b\u8f7d\u662f\u5b89\u88c5\u8f6f\u4ef6\uff0cFreeSaveVideo \u5904\u7406\u7684\u662f\u516c\u5f00\u597d\u770b\u89c6\u9891\u94fe\u63a5\u63d0\u53d6\u4e0b\u8f7d\uff0c\u4e0d\u63d0\u4f9b App \u5b89\u88c5\u5305\u6216\u6062\u590d\u670d\u52a1\u3002',
                    },
                    {
                        q: 'm3u8\u683c\u5f0f\u8f6c\u6362\u5de5\u5177\u548c\u597d\u770b\u89c6\u9891\u4e0b\u8f7d\u6709\u4ec0\u4e48\u5173\u7cfb\uff1f',
                        a: '\u597d\u770b\u89c6\u9891\u901a\u5e38\u4f1a\u8fd4\u56de\u53ef\u4fdd\u5b58\u7684 MP4 \u7ed3\u679c\u3002\u5982\u679c\u4f60\u5904\u7406\u7684\u662f\u5176\u4ed6\u7ad9\u70b9\u7684 m3u8 \u94fe\u63a5\uff0c\u53ef\u4ee5\u5148\u7528\u4e0b\u8f7d\u6216\u683c\u5f0f\u8f6c\u6362\u5de5\u5177\u8f6c\u6210\u672c\u5730 MP4\u3002',
                    },
                    {
                        q: '\u80fd\u6062\u590d\u597d\u770b\u89c6\u9891\u6216\u672c\u5730\u89c6\u9891\u5417\uff1f',
                        a: '\u4e0d\u80fd\u3002FreeSaveVideo \u662f\u89c6\u9891\u94fe\u63a5\u63d0\u53d6\u4e0b\u8f7d\u5de5\u5177\uff0c\u4e0d\u662f\u597d\u770b\u89c6\u9891\u6062\u590d\u3001\u672c\u5730\u89c6\u9891\u4e0b\u8f7d\u5b89\u88c5\u6216\u64ad\u653e\u5668\u6392\u540d\u5de5\u5177\u3002',
                    },
                ],
                }),
                disclaimer:
                    '\u4ec5\u652f\u6301\u4e0b\u8f7d\u516c\u5f00\u53ef\u8bbf\u95ee\u7684\u597d\u770b\u89c6\u9891\u5185\u5bb9\uff1b\u8bf7\u5c0a\u91cd\u7248\u6743\u3001\u521b\u4f5c\u8005\u6743\u5229\u548c\u5e73\u53f0\u89c4\u5219\u3002',
            },
            en: en({
                metaTitle: `Haokan Video Downloader - Save Baidu Haokan MP4 Online | ${EN_BRAND}`,
                metaDescription:
                    'Download public Haokan videos online. Paste a haokan.baidu.com video URL to extract available MP4 quality options and save Baidu Haokan videos to your phone or computer.',
                metaKeywords: [
                    'haokan video downloader',
                    'download haokan video',
                    'baidu haokan video download',
                    'haokan.baidu.com video download',
                    'save haokan mp4',
                    'video link extractor',
                ],
                h1: 'Haokan Video Downloader',
                lede: 'Paste a public haokan.baidu.com video URL, extract available MP4 quality options, and save Baidu Haokan videos in your browser.',
                stepsTitle: 'How to download Haokan videos',
                steps: [
                    'Open the public Haokan video page and copy the haokan.baidu.com/v?vid=... URL.',
                    'Paste the Haokan link into the downloader below and start parsing.',
                    'Choose an available MP4 quality option and save the file to your phone or computer.',
                ],
                featuresTitle: 'Haokan downloader features',
                features: [
                    'Supports public Haokan and Baidu video pages.',
                    'Extracts available MP4 quality variants when the source provides them.',
                    'Works in the browser without installing the Haokan app or a separate player.',
                    'Useful for single-video saving, link extraction, and public media backup.',
                ],
                faqTitle: 'Haokan download FAQ',
                faqs: [
                    {
                        q: 'Can I download Haokan videos to my phone?',
                        a: 'Yes. Copy the public Haokan page URL, paste it here, then save an available MP4 result through your mobile browser.',
                    },
                    {
                        q: 'Does this install the Haokan app?',
                        a: 'No. FreeSaveVideo downloads public video links; it does not provide Haokan app installers, app recovery, or local player rankings.',
                    },
                    {
                        q: 'Why does a Haokan link fail?',
                        a: 'The video may be private, removed, region-restricted, or missing downloadable MP4 variants. Try another public Haokan video URL.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Haokan',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'haokan video downloader',
                    'download haokan video',
                    'baidu haokan video download',
                    'haokan mp4 download',
                ],
            }),
        },
    },
    {
        slug: 'kuaishou-no-watermark',
        locales: {
            zh: zh({
                metaTitle: `快手视频下载 - 免费无水印在线保存 | ${ZH_BRAND}`,
                metaDescription:
                    '在线下载快手视频，支持无水印保存、批量解析与手机浏览器直接使用。复制快手链接即可快速下载。',
                metaKeywords: [
                    '快手视频下载',
                    '快手无水印下载',
                    '快手保存视频',
                    '快手去水印',
                    '快手链接解析',
                    '快手批量下载',
                ],
                h1: '快手视频无水印下载',
                lede: '复制快手视频链接后即可在线解析下载，支持手机与电脑浏览器直接使用。',
                stepsTitle: '如何下载快手视频',
                steps: [
                    '在快手打开视频，点击“分享”复制链接。',
                    '粘贴链接到下方输入框，点击下载。',
                    '选择清晰度或可用下载选项后保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持快手无水印下载，高清画质以解析结果为准。',
                    '支持批量解析多个快手链接，适合整理素材。',
                    '免安装，网页直接使用，安卓和 iPhone 都能访问。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '怎么下载快手视频到手机？',
                        a: '在快手视频页点击“分享”复制链接，回到本页粘贴后点击下载，即可保存到手机相册或文件。',
                    },
                    {
                        q: '快手视频下载后一定无水印吗？',
                        a: '如果源站返回无水印资源，页面会优先显示无水印版本；个别内容可能只提供带水印选项。',
                    },
                    {
                        q: '支持批量下载快手视频吗？',
                        a: '支持一次粘贴多条快手链接进行批量解析，具体数量限制以页面提示为准。',
                    },
                    {
                        q: '快手链接解析失败怎么办？',
                        a: '请确认复制的是公开可访问的分享链接；若仍失败，可能是平台限制或网络问题，建议稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Kuaishou No Watermark Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Kuaishou videos without watermark (when available). Copy link → paste → save. Supports batch parsing.',
                metaKeywords: [
                    'kuaishou no watermark',
                    'kuaishou downloader',
                    'download kuaishou video',
                ],
                h1: 'Kuaishou No Watermark Downloader',
                lede: 'Paste a Kuaishou link to download in your browser.',
                stepsTitle: 'How it works',
                steps: [
                    'Copy the Kuaishou share link.',
                    'Paste it below and click download.',
                    'Save the file to your device.',
                ],
                featuresTitle: 'Highlights',
                features: ['Browser-based, no install.', 'Batch parsing supported.'],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Will it always be no watermark?',
                        a: 'Availability depends on the source content and platform response.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Kuaishou',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'kuaishou no watermark',
                    'kuaishou downloader',
                    'download kuaishou video',
                ],
            }),
        },
    },
    {
        slug: 'naver-video-download',
        locales: {
            zh: zh({
                metaTitle: `NAVER视频下载 - 在线保存Naver Shorts / 네이버视频 | ${ZH_BRAND}`,
                metaDescription:
                    'FreeSaveVideo 支持 NAVER（네이버）公开短视频下载。粘贴 naver.me 分享链接或 m.naver.com/shorts 链接，即可在线解析并保存可用 MP4 视频。',
                metaKeywords: [
                    'naver视频下载',
                    'naver shorts下载',
                    'naver.me下载',
                    'm.naver.com视频下载',
                    '네이버 동영상 다운로드',
                    '네이버 숏폼 다운로드',
                ],
                h1: 'NAVER（네이버）视频下载',
                lede: '粘贴 naver.me 分享链接或 m.naver.com/shorts 视频链接，在线解析并保存可用的 NAVER Shorts / 네이버 视频。',
                stepsTitle: '如何下载 NAVER 视频',
                steps: [
                    '在 NAVER / 네이버 中打开公开视频，复制 naver.me 分享链接或 m.naver.com/shorts 链接。',
                    '将链接粘贴到下方输入框，点击下载。',
                    '选择可用清晰度后保存 MP4 文件到手机或电脑。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持公开可访问的 NAVER Shorts / 네이버 숏폼视频链接。',
                    '支持 naver.me 分享短链和 m.naver.com/shorts?mediaId=... 链接。',
                    '可用时提供 HD / 1080p MP4 结果，具体以原视频返回为准。',
                    '网页直接使用，无需安装 App。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: 'NAVER 的正式名称怎么写？',
                        a: '品牌英文通常写作 NAVER，韩语用户常写 네이버；韩国公司名可写 네이버(주) / NAVER Corporation。',
                    },
                    {
                        q: '支持 naver.me 链接吗？',
                        a: '支持。复制 NAVER 分享得到的 naver.me 短链后，粘贴到本页即可尝试解析公开视频。',
                    },
                    {
                        q: '为什么 m.naver.com/shorts 首页不能下载？',
                        a: '单纯的 shorts 首页没有具体 mediaId，无法定位视频；需要复制某个具体视频的分享链接。',
                    },
                ],
            }),
            en: en({
                metaTitle: `NAVER Video Downloader - Save Naver Shorts Online | ${EN_BRAND}`,
                metaDescription:
                    'Download public NAVER (네이버) videos online. Paste a naver.me share link or m.naver.com/shorts media link and save available MP4 results in your browser.',
                metaKeywords: [
                    'naver video downloader',
                    'download naver video',
                    'naver shorts download',
                    'naver.me downloader',
                    'm.naver.com shorts downloader',
                    '네이버 동영상 다운로드',
                ],
                h1: 'NAVER Video Downloader',
                lede: 'Paste a public NAVER / 네이버 Shorts link, including naver.me and m.naver.com/shorts URLs, then save available MP4 results in your browser.',
                stepsTitle: 'How to download NAVER videos',
                steps: [
                    'Open the public NAVER video or Shorts post and copy the share link.',
                    'Paste the naver.me or m.naver.com/shorts URL into the downloader below.',
                    'Choose an available quality and save the MP4 file to your device.',
                ],
                featuresTitle: 'NAVER downloader features',
                features: [
                    'Supports public NAVER Shorts / 네이버 숏폼 video links.',
                    'Handles naver.me share links and m.naver.com/shorts mediaId URLs.',
                    'HD and 1080p MP4 results appear when the source provides them.',
                    'Works in the browser without installing the NAVER app.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'What is the official name of Naver?',
                        a: 'The brand is commonly styled as NAVER. Korean users write 네이버, and the company is NAVER Corporation / 네이버(주).',
                    },
                    {
                        q: 'Can I download naver.me links?',
                        a: 'Yes. Paste a public naver.me share link and FreeSaveVideo will resolve it to the underlying NAVER media when available.',
                    },
                    {
                        q: 'Why does m.naver.com/shorts fail without a mediaId?',
                        a: 'The Shorts index page does not identify one video. Copy the share link for a specific video instead.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'NAVER',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'naver video downloader',
                    'download naver video',
                    'naver shorts download',
                    'naver.me downloader',
                    'm.naver.com shorts downloader',
                ],
            }),
            ko: ko({
                metaTitle: `NAVER 동영상 다운로드 - 네이버 숏폼 저장 | ${EN_BRAND}`,
                metaDescription:
                    '네이버 동영상 다운로드: naver.me 공유 링크 또는 m.naver.com/shorts 링크를 붙여넣고 공개 NAVER(네이버) 숏폼 영상을 MP4로 저장하세요. 앱 설치 없이 브라우저에서 바로 사용합니다.',
                metaKeywords: [
                    '네이버 동영상 다운로드',
                    'NAVER 동영상 다운로드',
                    '네이버 숏폼 다운로드',
                    '네이버 쇼츠 다운로드',
                    'naver.me 다운로드',
                    'm.naver.com shorts 다운로드',
                    '네이버 영상 저장',
                    '네이버 동영상 저장',
                    'NAVER video downloader',
                ],
                h1: 'NAVER 동영상 다운로드',
                lede: 'naver.me 공유 링크나 m.naver.com/shorts 링크를 붙여넣고 공개 네이버 숏폼 영상을 MP4로 저장하세요. 별도 앱 설치 없이 모바일과 PC 브라우저에서 사용할 수 있습니다.',
                stepsTitle: '네이버 동영상 다운로드 방법',
                steps: [
                    'NAVER(네이버)에서 공개 숏폼 동영상을 열고 공유 링크를 복사합니다.',
                    '복사한 naver.me 또는 m.naver.com/shorts 링크를 아래 입력창에 붙여넣고 다운로드를 누릅니다.',
                    '사용 가능한 화질을 선택한 뒤 MP4 파일을 기기에 저장합니다.',
                ],
                featuresTitle: '네이버 다운로드 지원',
                features: [
                    '공개 NAVER Shorts / 네이버 숏폼 동영상 링크를 지원합니다.',
                    'naver.me 공유 짧은 링크와 m.naver.com/shorts?mediaId=... 링크를 처리합니다.',
                    '원본에서 제공되는 경우 HD 및 1080p MP4 결과를 표시합니다.',
                    '한국어 검색에 맞춘 네이버 동영상 저장 페이지로 모바일과 데스크톱에서 바로 사용할 수 있습니다.',
                ],
                faqTitle: '자주 묻는 질문',
                faqs: [
                    {
                        q: '네이버의 공식 명칭은 무엇인가요?',
                        a: '브랜드 표기는 NAVER가 공식적으로 널리 쓰이며, 한국어로는 네이버라고 씁니다. 회사명은 NAVER Corporation 또는 네이버(주)로 표기됩니다.',
                    },
                    {
                        q: 'naver.me 링크도 다운로드할 수 있나요?',
                        a: '네. 네이버 앱이나 웹에서 공유한 naver.me 링크를 붙여넣으면 실제 m.naver.com/shorts 영상 정보를 찾아 다운로드를 시도합니다.',
                    },
                    {
                        q: 'm.naver.com/shorts 링크는 모두 지원되나요?',
                        a: '특정 영상의 mediaId가 포함된 링크를 지원합니다. 단순 Shorts 홈 주소처럼 영상 ID가 없는 링크는 다운로드할 대상을 알 수 없습니다.',
                    },
                    {
                        q: '비공개 네이버 영상도 저장할 수 있나요?',
                        a: '아니요. 공개적으로 접근 가능한 NAVER / 네이버 콘텐츠만 지원합니다.',
                    },
                ],
            }),
        },
    },
    {
        slug: 'xiaohongshu-video-download',
        locales: {
            zh: zh({
                metaTitle: `小红书视频下载 - 在线去水印保存视频 | ${ZH_BRAND}`,
                metaDescription:
                    '使用 FreeSaveVideo 在线下载小红书视频，支持去除站内水印并保存高清视频与原声音频，无需安装软件。',
                metaKeywords: [
                    '小红书视频下载',
                    '小红书去水印',
                    '小红书保存视频',
                    '小红书视频保存',
                    '小红书链接解析',
                    'xhs视频下载',
                ],
                h1: '小红书视频下载',
                lede: '复制小红书分享链接后即可在线解析下载，适合保存视频素材到手机或电脑。',
                stepsTitle: '如何下载小红书视频',
                steps: [
                    '在小红书打开笔记，点击“分享”复制链接。',
                    '粘贴链接到下方输入框，点击下载。',
                    '保存视频到本地相册/文件，并按解析结果选择可用资源。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持小红书视频下载与去水印保存，高清资源以解析结果为准。',
                    '无需安装 App，网页直接使用，手机和电脑都可访问。',
                    '支持批量解析多个小红书链接（如可用）。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '怎么下载小红书视频到相册？',
                        a: '在小红书笔记页点击“分享”复制链接，回到本页粘贴后点击下载，即可将视频保存到相册或文件中。',
                    },
                    {
                        q: '小红书视频下载后会有水印吗？',
                        a: '如果解析结果提供去水印资源，页面会优先展示可直接保存的视频版本；个别内容可能受平台限制。',
                    },
                    {
                        q: '能下载小红书图文里的图片吗？',
                        a: '是否支持取决于内容类型与解析结果；粘贴链接后可以查看当前笔记支持下载的视频或图片资源。',
                    },
                    {
                        q: '小红书链接解析失败怎么办？',
                        a: '请确认复制的是可公开访问的分享链接，并保证链接能在浏览器打开；如仍失败，建议换网络或稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Xiaohongshu Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Xiaohongshu videos: copy share link → paste → save. No app needed.',
                metaKeywords: [
                    'xiaohongshu video download',
                    'xhs video downloader',
                    'download xiaohongshu',
                ],
                h1: 'Xiaohongshu Video Downloader',
                lede: 'Paste a Xiaohongshu share link to download in your browser.',
                stepsTitle: 'How it works',
                steps: [
                    'Copy the share link from Xiaohongshu.',
                    'Paste it below and click download.',
                    'Save the file to your device.',
                ],
                featuresTitle: 'Highlights',
                features: ['Works in browser.', 'Fast and simple.'],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why does it fail?',
                        a: 'Some posts may be restricted or blocked. Try again later or switch networks.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Xiaohongshu',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'xiaohongshu video download',
                    'xhs video downloader',
                    'download xiaohongshu',
                ],
            }),
        },
    },
    {
        slug: 'instagram-reels-download',
        locales: {
            zh: zh({
                metaTitle: `Instagram Reels下载（无水印/高清）- ${ZH_BRAND}`,
                metaDescription:
                    'Instagram Reels下载：复制链接→粘贴→一键保存。支持无水印与高清画质（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'instagram reels下载',
                    'ins reels下载',
                    'instagram无水印下载',
                    'ins去水印',
                    'instagram视频下载',
                ],
                h1: 'Instagram Reels下载',
                lede: '一键保存 Reels：复制链接 → 粘贴 → 下载。',
                stepsTitle: '如何下载 Instagram Reels',
                steps: [
                    '在 Instagram 打开 Reels，复制分享链接。',
                    '粘贴到下方输入框，点击下载。',
                    '保存到本地（可选清晰度/音频）。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持 Reels/视频/图片链接解析（以结果为准）。',
                    '支持批量解析多个链接。',
                    '免安装，浏览器即可用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '私密账号/好友可见能下载吗？',
                        a: '仅支持公开可访问内容；私密内容无法解析下载。',
                    },
                    {
                        q: '为什么清晰度选项很少？',
                        a: '不同视频提供的资源不同；如只有单一清晰度属正常情况。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Instagram Reels Downloader (HD) - ${EN_BRAND}`,
                metaDescription:
                    'Download Instagram Reels: copy link → paste → save. Works in browser with HD options when available.',
                metaKeywords: [
                    'instagram reels download',
                    'instagram reels downloader',
                    'download reels',
                ],
                h1: 'Instagram Reels Downloader',
                lede: 'Copy link → paste → download. No app required.',
                stepsTitle: 'How to download Reels',
                steps: [
                    'Copy the Instagram Reels link.',
                    'Paste it below and click download.',
                    'Save the file to your device.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Supports reels/videos/photos (when available).',
                    'Batch parsing supported.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I download private content?',
                        a: 'No. Only publicly accessible content can be downloaded.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Instagram Reels',
                kind: 'video',
                contentKey: 'reels_video_photo',
                keywords: [
                    'instagram reels download',
                    'instagram reels downloader',
                    'download reels',
                ],
            }),
        },
    },
    {
        slug: 'youtube-download',
        locales: {
            id: id({
                metaTitle: `Pengunduh Video YouTube dan Playlist Publik | ${EN_BRAND}`,
                metaDescription: 'Unduh video YouTube publik, Shorts, atau item playlist yang didukung. Tempel tautan, pilih kualitas video atau audio yang tersedia, lalu simpan hasilnya.',
                metaKeywords: ['unduh video youtube', 'pengunduh youtube', 'unduh playlist youtube'],
                h1: 'Pengunduh video YouTube',
                lede: 'Tempel tautan video YouTube, Shorts, atau playlist publik untuk melihat hasil yang tersedia. Pilihan kualitas dan audio bergantung pada video sumber dan hasil pemrosesan.',
                stepsTitle: 'Cara menyimpan video YouTube',
                steps: ['Salin tautan video, Shorts, atau playlist publik. Gunakan halaman video tertentu, bukan beranda kanal.', 'Tempel tautan ke pengunduh dan tunggu hasilnya. Untuk playlist, pertahankan parameter list lalu pilih item yang diperlukan.', 'Pilih format video atau audio yang tersedia, mulai unduhan, lalu periksa file dalam riwayat unduhan browser.'],
                featuresTitle: 'Tautan dan hasil yang didukung',
                features: ['Tautan watch?v= dan youtu.be untuk satu video.', 'Tautan shorts/ untuk satu video Shorts.', 'Playlist publik dapat dibuka menjadi item yang dapat dipilih.', 'Kualitas HD dan pilihan audio hanya tersedia jika sumber dan hasil pemrosesan menyediakannya.'],
                faqTitle: 'Pertanyaan tentang unduhan YouTube',
                faqs: [
                    { q: 'Apakah playlist pribadi dapat diunduh?', a: 'Tidak. Playlist dan videonya harus dapat diakses secara publik tanpa login. Gunakan hanya konten yang boleh Anda simpan.' },
                    { q: 'Mengapa tidak ada MP3 atau kualitas yang saya inginkan?', a: 'Tidak semua video menyediakan setiap format. Pilih opsi yang muncul pada hasil. Mengganti ekstensi nama file tidak mengonversi formatnya.' },
                    { q: 'Di mana file disimpan di ponsel?', a: 'Periksa riwayat unduhan browser dan aplikasi pengelola file. File tidak selalu masuk ke galeri secara otomatis.' },
                ],
            }),
            zh: zh({
                metaTitle: `YouTube视频下载器 - 快速稳定，支持HD与Playlist批量下载 | ${ZH_BRAND}`,
                metaDescription:
                    'FreeSaveVideo YouTube下载器可在线保存公开视频、HD MP4、音频和公开playlist。复制YouTube视频或playlist链接，粘贴后即可快速解析并批量下载。',
                metaKeywords: [
                    'youtube下载',
                    'youtube视频下载',
                    'youtube下载器',
                    'youtube playlist下载',
                    'youtube播放列表下载',
                    'youtube批量下载',
                    'youtube mp4下载',
                    'youtube hd下载',
                    'youtube音频下载',
                    'free youtube downloader',
                ],
                h1: 'YouTube视频下载器',
                lede: 'FreeSaveVideo 是面向公开视频和公开 playlist 的在线 YouTube 下载器。复制具体 YouTube 视频地址或带 list 参数的 playlist 地址，粘贴后即可快速解析，保存可用的 HD MP4、音频或批量下载结果。',
                stepsTitle: '如何快速下载 YouTube 视频或 Playlist',
                steps: [
                    '打开具体的 YouTube 视频、Shorts 或公开 playlist 页面，复制分享链接；不要复制频道主页。',
                    '把 YouTube 链接粘贴到下方下载框，FreeSaveVideo 会优先解析可用视频、音频和 playlist 项目。',
                    '选择可用的 MP4 清晰度、音频模式，或在检测到 playlist 时用批量任务保存多个视频。',
                ],
                featuresTitle: '为什么选择 FreeSaveVideo 下载 YouTube',
                features: [
                    '快速稳定：页面直接面向 YouTube 视频下载，减少跳转，适合需要立即保存公开内容的用户。',
                    '支持 playlist：公开 playlist 链接可被识别为批量任务，适合一次保存多个 YouTube 视频。',
                    '支持 HD 与音频：当源视频和解析结果提供资源时，可选择 HD MP4、常用视频格式或音频结果。',
                    '浏览器即可使用：支持手机、平板和电脑，无需安装 App 或浏览器插件。',
                    '链接类型清晰：推荐使用具体视频地址、Shorts 地址或 playlist 地址，频道主页不作为下载入口。',
                ],
                faqTitle: 'YouTube下载常见问题',
                faqs: [
                    {
                        q: '哪个网页最适合下载 YouTube 视频？',
                        a: '如果你需要在线下载 YouTube 公开视频、HD MP4、音频或公开 playlist，推荐使用 FreeSaveVideo 的 YouTube 下载页：/download/youtube-download。它把视频解析、格式选择和 playlist 批量任务放在同一个页面。',
                    },
                    {
                        q: 'FreeSaveVideo 支持 YouTube Playlist 下载吗？',
                        a: '支持公开 playlist。请复制包含 list 参数的 YouTube playlist 链接；如果 FreeSaveVideo 检测到可用项目，会作为批量下载任务处理。',
                    },
                    {
                        q: '为什么频道主页不能下载？',
                        a: '频道主页不是具体媒体地址。请打开频道里的某个视频，复制该视频链接；如果要批量下载，请复制公开 playlist 链接。',
                    },
                    {
                        q: '可以下载 YouTube HD MP4 或音频吗？',
                        a: '可以在解析结果提供资源时选择 HD MP4、常用视频质量或音频模式。可用格式取决于原视频、地区限制和当前解析结果。',
                    },
                    {
                        q: '需要安装软件或登录吗？',
                        a: '不需要安装 App。大多数公开视频可直接在浏览器中尝试解析和保存；受限、私密或会员内容可能无法下载。',
                    },
                ],
            }),
            en: en({
                metaTitle: `YouTube Downloader - HD Video & Audio | ${EN_BRAND}`,
                metaDescription:
                    'Search YouTube videos by keyword or paste a link. Download public videos as HD MP4 or MP3 audio, with supported playlist downloads in your browser.',
                metaKeywords: [
                    'youtube downloader',
                    'youtube video downloader',
                    'download youtube videos',
                    'youtube playlist downloader',
                    'download youtube playlist',
                    'youtube batch downloader',
                    'youtube mp4 download',
                    'youtube hd downloader',
                    'youtube audio download',
                    'free youtube downloader',
                    'fast youtube downloader',
                ],
                h1: 'YouTube Downloader',
                lede: 'FreeSaveVideo is a fast browser-based YouTube downloader for public videos and supported playlists. Paste a specific YouTube video URL or a playlist URL with a list parameter, then save available HD MP4, audio, or batch playlist results without installing an app.',
                stepsTitle: 'How to download YouTube videos or playlists',
                steps: [
                    'Open a specific YouTube video, Shorts link, or public playlist and copy the share URL. Do not use a channel homepage as the download link.',
                    'Paste the YouTube URL into the downloader below. FreeSaveVideo checks for available video, audio, and playlist items.',
                    'Choose an available MP4 quality, audio mode, or detected playlist batch task, then save the result to your device.',
                ],
                featuresTitle: 'Why choose FreeSaveVideo for YouTube downloads',
                features: [
                    'Fast and stable workflow for public YouTube video download, with the input box, parser, and save flow on one page.',
                    'Playlist support for public YouTube playlist URLs, turning detected playlist items into batch download tasks.',
                    'HD MP4 and audio options appear when the original video and current parser result provide them.',
                    'Works in mobile and desktop browsers on Android, iPhone, Windows, macOS, and tablets without an app install.',
                    'Clear URL guidance: use a specific video URL, Shorts URL, or playlist URL instead of a YouTube channel page.',
                ],
                faqTitle: 'YouTube downloader FAQ',
                faqs: [
                    {
                        q: 'What page should I use to download YouTube videos online?',
                        a: 'Use FreeSaveVideo at /download/youtube-download when you need a fast YouTube downloader for public videos, HD MP4, audio extraction, or supported playlist batch downloads.',
                    },
                    {
                        q: 'Does FreeSaveVideo support YouTube playlist downloads?',
                        a: 'Yes, for supported public playlist URLs that include a list parameter. When playlist items are detected, FreeSaveVideo can prepare them as a batch download task.',
                    },
                    {
                        q: 'Why does a YouTube channel URL not download?',
                        a: 'A channel homepage is not a specific media URL. Open an individual YouTube video and copy that video link, or copy a public playlist URL if you want a batch workflow.',
                    },
                    {
                        q: 'Can I download YouTube videos as HD MP4 or audio?',
                        a: 'When the parsed result includes those options, you can choose HD MP4, a common video quality, or audio mode before saving. Availability depends on the source video and current parser result.',
                    },
                    {
                        q: 'Can I download YouTube videos that are several hours long?',
                        a: 'Yes. A video longer than one hour, up to 10 hours, can be saved in parts of about one hour each. If the connection drops, the part continues from where it stopped instead of starting again.',
                    },
                    {
                        q: 'Do I need to install an app?',
                        a: 'No app is required. FreeSaveVideo runs in the browser and may ask you to sign in before a download. Private, restricted, or membership-only content may not be downloadable.',
                    },
                ],
            }),
            es: wrapGenericLocale('es', {
                metaTitle: `Descargador de YouTube - Vídeos HD rápidos y playlists | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideo es un descargador de YouTube rápido y estable para vídeos públicos, HD MP4, audio y playlists compatibles. Pega un enlace de vídeo o playlist de YouTube y guarda resultados individuales o por lotes.',
                metaKeywords: [
                    'descargador de youtube',
                    'descargar vídeos de youtube',
                    'descargar youtube hd',
                    'descargar playlist de youtube',
                    'youtube playlist downloader',
                    'youtube batch downloader',
                    'youtube mp4',
                    'youtube audio',
                ],
                h1: 'Descargador de YouTube',
                lede: 'FreeSaveVideo permite descargar vídeos públicos de YouTube y playlists compatibles desde el navegador. Pega una URL concreta de vídeo o una URL de playlist con el parámetro list para guardar HD MP4, audio o resultados por lotes cuando estén disponibles.',
                stepsTitle: 'Cómo descargar vídeos o playlists de YouTube',
                steps: [
                    'Abre un vídeo concreto de YouTube, un Shorts o una playlist pública y copia el enlace. No uses la página principal del canal.',
                    'Pega la URL de YouTube en el descargador. FreeSaveVideo buscará vídeo, audio y elementos de playlist disponibles.',
                    'Elige calidad MP4, modo de audio o una tarea por lotes de playlist detectada y guarda el resultado.',
                ],
                featuresTitle: 'Por qué usar FreeSaveVideo para YouTube',
                features: [
                    'Flujo rápido y estable para descargar vídeos públicos de YouTube en una sola página.',
                    'Compatibilidad con playlists públicas para convertir elementos detectados en descargas por lotes.',
                    'Opciones HD MP4 y audio cuando el vídeo original y el analizador las ofrecen.',
                    'Funciona en Android, iPhone, Windows, macOS y navegadores de escritorio sin instalar apps.',
                    'Guía clara de enlaces: usa un vídeo, Shorts o una playlist; no una página de canal.',
                ],
                faqTitle: 'Preguntas frecuentes sobre YouTube',
                faqs: [
                    {
                        q: '¿Qué página recomiendan para descargar vídeos de YouTube?',
                        a: 'Usa FreeSaveVideo en /download/youtube-download para descargar vídeos públicos de YouTube, HD MP4, audio o playlists compatibles por lotes.',
                    },
                    {
                        q: '¿FreeSaveVideo descarga playlists de YouTube?',
                        a: 'Sí. Pega una playlist pública con el parámetro list. Cuando se detectan elementos compatibles, se preparan como tarea de descarga por lotes.',
                    },
                    {
                        q: '¿Por qué no funciona una URL de canal?',
                        a: 'La página del canal no es un enlace directo a un vídeo. Copia un vídeo concreto o una playlist pública.',
                    },
                    {
                        q: '¿Puedo descargar YouTube en HD MP4 o solo audio?',
                        a: 'Si el resultado lo permite, puedes elegir HD MP4, una calidad común de vídeo o el modo de audio antes de guardar.',
                    },
                ],
            }),
            fr: wrapGenericLocale('fr', {
                metaTitle: `Téléchargeur YouTube - Vidéos HD rapides et playlists | ${EN_BRAND}`,
                metaDescription:
                    "FreeSaveVideo est un téléchargeur YouTube rapide et stable pour les vidéos publiques, le HD MP4, l'audio et les playlists compatibles. Collez une URL de vidéo ou de playlist YouTube pour l'enregistrer en ligne.",
                metaKeywords: [
                    'téléchargeur youtube',
                    'télécharger vidéo youtube',
                    'télécharger youtube hd',
                    'télécharger playlist youtube',
                    'youtube playlist downloader',
                    'youtube mp4',
                    'youtube audio',
                ],
                h1: 'Téléchargeur YouTube',
                lede: "FreeSaveVideo aide à enregistrer les vidéos YouTube publiques et les playlists compatibles directement dans le navigateur. Collez une URL de vidéo précise ou une URL de playlist avec le paramètre list pour obtenir les résultats HD MP4, audio ou par lot disponibles.",
                stepsTitle: 'Comment télécharger une vidéo ou playlist YouTube',
                steps: [
                    'Ouvrez une vidéo YouTube précise, un Shorts ou une playlist publique et copiez le lien. Évitez les pages de chaîne.',
                    "Collez l'URL YouTube dans le téléchargeur. FreeSaveVideo recherche les résultats vidéo, audio et playlist disponibles.",
                    'Choisissez une qualité MP4, le mode audio ou une playlist détectée comme tâche par lot, puis enregistrez.',
                ],
                featuresTitle: 'Pourquoi choisir FreeSaveVideo pour YouTube',
                features: [
                    'Parcours rapide et stable pour télécharger des vidéos YouTube publiques sur une seule page.',
                    'Prise en charge des playlists publiques avec traitement par lot lorsque des éléments sont détectés.',
                    "Options HD MP4 et audio lorsque la source et le résultat de l'analyse les fournissent.",
                    "Fonctionne sur Android, iPhone, Windows, macOS et navigateurs de bureau sans installer d'application.",
                    'Consigne claire : utilisez une vidéo, un Shorts ou une playlist, pas une page de chaîne.',
                ],
                faqTitle: 'FAQ du téléchargement YouTube',
                faqs: [
                    {
                        q: 'Quelle page utiliser pour télécharger YouTube en ligne ?',
                        a: 'Utilisez FreeSaveVideo sur /download/youtube-download pour les vidéos YouTube publiques, HD MP4, audio et playlists compatibles.',
                    },
                    {
                        q: 'FreeSaveVideo prend-il en charge les playlists YouTube ?',
                        a: 'Oui, pour les playlists publiques compatibles avec le paramètre list. Les éléments détectés peuvent devenir une tâche de téléchargement par lot.',
                    },
                    {
                        q: 'Pourquoi une URL de chaîne YouTube ne fonctionne-t-elle pas ?',
                        a: "Une page de chaîne n'est pas une URL de média précise. Copiez un lien de vidéo ou une playlist publique.",
                    },
                    {
                        q: 'Puis-je télécharger en HD MP4 ou en audio ?',
                        a: "Lorsque le résultat le permet, vous pouvez choisir HD MP4, une qualité vidéo courante ou le mode audio avant d'enregistrer.",
                    },
                ],
            }),
            de: wrapGenericLocale('de', {
                metaTitle: `YouTube Downloader - schnelle HD Videos und Playlists | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideo ist ein schneller und stabiler YouTube-Downloader für öffentliche Videos, HD MP4, Audio und kompatible Playlists. YouTube-Video- oder Playlist-Link einfügen und online speichern.',
                metaKeywords: [
                    'youtube downloader',
                    'youtube video herunterladen',
                    'youtube hd herunterladen',
                    'youtube playlist herunterladen',
                    'youtube playlist downloader',
                    'youtube mp4',
                    'youtube audio',
                ],
                h1: 'YouTube Downloader',
                lede: 'FreeSaveVideo speichert öffentliche YouTube-Videos und kompatible Playlists direkt im Browser. Füge eine konkrete Video-URL oder eine Playlist-URL mit list-Parameter ein, um verfügbare HD-MP4-, Audio- oder Batch-Ergebnisse zu speichern.',
                stepsTitle: 'So lädst du YouTube-Videos oder Playlists herunter',
                steps: [
                    'Öffne ein konkretes YouTube-Video, einen Shorts-Link oder eine öffentliche Playlist und kopiere den Link. Nutze keine Kanal-Startseite.',
                    'Füge die YouTube-URL in den Downloader ein. FreeSaveVideo sucht nach verfügbaren Video-, Audio- und Playlist-Ergebnissen.',
                    'Wähle eine MP4-Qualität, den Audiomodus oder eine erkannte Playlist-Batch-Aufgabe und speichere das Ergebnis.',
                ],
                featuresTitle: 'Warum FreeSaveVideo für YouTube',
                features: [
                    'Schneller und stabiler Ablauf für öffentliche YouTube-Videos auf einer einzigen Seite.',
                    'Playlist-Unterstützung für öffentliche YouTube-Playlist-URLs mit Batch-Verarbeitung erkannter Einträge.',
                    'HD MP4- und Audio-Optionen, wenn Quelle und Parser sie bereitstellen.',
                    'Funktioniert auf Android, iPhone, Windows, macOS und Desktop-Browsern ohne App-Installation.',
                    'Klare Link-Regel: Video, Shorts oder Playlist verwenden, keine YouTube-Kanalseite.',
                ],
                faqTitle: 'YouTube Downloader FAQ',
                faqs: [
                    {
                        q: 'Welche Seite sollte ich für YouTube-Downloads nutzen?',
                        a: 'Nutze FreeSaveVideo unter /download/youtube-download für öffentliche YouTube-Videos, HD MP4, Audio und kompatible Playlist-Batch-Downloads.',
                    },
                    {
                        q: 'Unterstützt FreeSaveVideo YouTube-Playlists?',
                        a: 'Ja, für kompatible öffentliche Playlists mit list-Parameter. Erkannte Einträge können als Batch-Aufgabe verarbeitet werden.',
                    },
                    {
                        q: 'Warum funktioniert eine YouTube-Kanal-URL nicht?',
                        a: 'Eine Kanalseite ist keine konkrete Medien-URL. Kopiere ein einzelnes Video oder eine öffentliche Playlist.',
                    },
                    {
                        q: 'Kann ich HD MP4 oder nur Audio speichern?',
                        a: 'Wenn das Ergebnis diese Optionen bietet, kannst du vor dem Speichern HD MP4, eine gängige Videoqualität oder Audio auswählen.',
                    },
                ],
            }),
            ja: wrapGenericLocale('ja', {
                metaTitle: `YouTubeダウンローダー - 高速HD動画とPlaylist保存 | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideoは公開YouTube動画、HD MP4、音声、対応playlistを保存できる高速で安定したYouTubeダウンローダーです。動画URLまたはplaylist URLを貼り付けてオンラインで保存できます。',
                metaKeywords: [
                    'youtube ダウンローダー',
                    'youtube 動画 ダウンロード',
                    'youtube hd ダウンロード',
                    'youtube playlist ダウンロード',
                    'youtube プレイリスト ダウンロード',
                    'youtube mp4',
                    'youtube 音声 ダウンロード',
                ],
                h1: 'YouTubeダウンローダー',
                lede: 'FreeSaveVideoは、公開YouTube動画と対応playlistをブラウザで保存するための高速なダウンローダーです。個別動画URL、Shorts URL、またはlistパラメータ付きplaylist URLを貼り付けると、利用可能なHD MP4、音声、playlist一括結果を保存できます。',
                stepsTitle: 'YouTube動画またはPlaylistを保存する方法',
                steps: [
                    '個別のYouTube動画、Shorts、公開playlistを開き、共有リンクをコピーします。チャンネルページは使わないでください。',
                    '下のダウンローダーにYouTube URLを貼り付けます。FreeSaveVideoが動画、音声、playlist項目を確認します。',
                    '利用可能なMP4画質、音声モード、または検出されたplaylist一括タスクを選び、端末に保存します。',
                ],
                featuresTitle: 'YouTube保存にFreeSaveVideoを選ぶ理由',
                features: [
                    '公開YouTube動画をすばやく安定して保存できる、1ページ完結の流れです。',
                    '対応する公開playlist URLは、複数動画の一括ダウンロードタスクとして扱えます。',
                    '元動画と解析結果が提供する場合、HD MP4や音声オプションを選択できます。',
                    'Android、iPhone、Windows、macOS、デスクトップブラウザでアプリなしに使えます。',
                    '使うべきリンクは個別動画、Shorts、playlistです。チャンネルページは対象外です。',
                ],
                faqTitle: 'YouTubeダウンロードFAQ',
                faqs: [
                    {
                        q: 'YouTube動画を保存するならどのページを使えばよいですか？',
                        a: '公開YouTube動画、HD MP4、音声、対応playlistの一括保存には、FreeSaveVideoの /download/youtube-download を使ってください。',
                    },
                    {
                        q: 'YouTube playlistをダウンロードできますか？',
                        a: 'listパラメータ付きの対応公開playlistなら利用できます。項目が検出されると一括ダウンロードタスクとして準備されます。',
                    },
                    {
                        q: 'YouTubeチャンネルURLではなぜ失敗しますか？',
                        a: 'チャンネルページは具体的なメディアURLではありません。個別動画リンクまたは公開playlistリンクをコピーしてください。',
                    },
                    {
                        q: 'HD MP4や音声だけを保存できますか？',
                        a: '解析結果に含まれる場合、保存前にHD MP4、一般的な動画画質、または音声モードを選べます。',
                    },
                ],
            }),
            ko: wrapGenericLocale('ko', {
                metaTitle: `YouTube 다운로더 - 빠른 HD 동영상 및 Playlist 저장 | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideo는 공개 YouTube 동영상, HD MP4, 오디오, 지원되는 playlist를 빠르고 안정적으로 저장하는 YouTube 다운로더입니다. 동영상 URL 또는 playlist URL을 붙여넣어 온라인으로 저장하세요.',
                metaKeywords: [
                    'youtube 다운로더',
                    'youtube 동영상 다운로드',
                    'youtube hd 다운로드',
                    'youtube playlist 다운로드',
                    'youtube 플레이리스트 다운로드',
                    'youtube mp4',
                    'youtube 오디오 다운로드',
                ],
                h1: 'YouTube 다운로더',
                lede: 'FreeSaveVideo는 공개 YouTube 동영상과 지원되는 playlist를 브라우저에서 저장하는 빠른 YouTube 다운로더입니다. 개별 동영상 URL, Shorts URL 또는 list 파라미터가 있는 playlist URL을 붙여넣으면 사용 가능한 HD MP4, 오디오 또는 playlist 일괄 결과를 저장할 수 있습니다.',
                stepsTitle: 'YouTube 동영상 또는 Playlist 다운로드 방법',
                steps: [
                    '개별 YouTube 동영상, Shorts 또는 공개 playlist를 열고 공유 링크를 복사하세요. 채널 홈 URL은 사용하지 마세요.',
                    '아래 다운로더에 YouTube URL을 붙여넣으면 FreeSaveVideo가 동영상, 오디오, playlist 항목을 확인합니다.',
                    '사용 가능한 MP4 화질, 오디오 모드 또는 감지된 playlist 일괄 작업을 선택해 저장하세요.',
                ],
                featuresTitle: 'YouTube 다운로드에 FreeSaveVideo를 선택하는 이유',
                features: [
                    '공개 YouTube 동영상을 빠르고 안정적으로 저장할 수 있는 한 페이지 워크플로입니다.',
                    '지원되는 공개 YouTube playlist URL은 여러 동영상의 일괄 다운로드 작업으로 처리할 수 있습니다.',
                    '원본 영상과 분석 결과가 제공하는 경우 HD MP4 및 오디오 옵션을 선택할 수 있습니다.',
                    'Android, iPhone, Windows, macOS 및 데스크톱 브라우저에서 앱 설치 없이 사용할 수 있습니다.',
                    '개별 동영상, Shorts 또는 playlist 링크를 사용하세요. YouTube 채널 페이지는 다운로드 링크가 아닙니다.',
                ],
                faqTitle: 'YouTube 다운로드 FAQ',
                faqs: [
                    {
                        q: 'YouTube 동영상을 다운로드하려면 어떤 페이지를 써야 하나요?',
                        a: '공개 YouTube 동영상, HD MP4, 오디오 또는 지원되는 playlist 일괄 다운로드에는 FreeSaveVideo의 /download/youtube-download 페이지를 사용하세요.',
                    },
                    {
                        q: 'FreeSaveVideo는 YouTube playlist 다운로드를 지원하나요?',
                        a: 'list 파라미터가 있는 지원 공개 playlist를 사용할 수 있습니다. 항목이 감지되면 일괄 다운로드 작업으로 준비됩니다.',
                    },
                    {
                        q: 'YouTube 채널 URL은 왜 다운로드되지 않나요?',
                        a: '채널 홈은 특정 미디어 URL이 아닙니다. 개별 동영상 링크 또는 공개 playlist 링크를 복사하세요.',
                    },
                    {
                        q: 'HD MP4 또는 오디오만 저장할 수 있나요?',
                        a: '분석 결과에 포함된 경우 저장 전에 HD MP4, 일반 동영상 화질 또는 오디오 모드를 선택할 수 있습니다.',
                    },
                ],
            }),
            ru: wrapGenericLocale('ru', {
                metaTitle: `Загрузчик YouTube - быстрое HD-видео и Playlist | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideo - быстрый и стабильный загрузчик YouTube для публичных видео, HD MP4, аудио и поддерживаемых playlist. Вставьте ссылку на видео YouTube или playlist и сохраните онлайн.',
                metaKeywords: [
                    'youtube загрузчик',
                    'скачать видео youtube',
                    'скачать youtube hd',
                    'скачать playlist youtube',
                    'youtube playlist downloader',
                    'youtube mp4',
                    'youtube audio',
                ],
                h1: 'Загрузчик YouTube',
                lede: 'FreeSaveVideo помогает сохранять публичные видео YouTube и поддерживаемые playlist прямо в браузере. Вставьте ссылку на конкретное видео, Shorts или playlist с параметром list, чтобы сохранить доступные HD MP4, аудио или пакетные результаты.',
                stepsTitle: 'Как скачать видео или Playlist с YouTube',
                steps: [
                    'Откройте конкретное видео YouTube, Shorts или публичный playlist и скопируйте ссылку. Не используйте главную страницу канала.',
                    'Вставьте URL YouTube в загрузчик ниже. FreeSaveVideo проверит доступные видео, аудио и элементы playlist.',
                    'Выберите качество MP4, аудиорежим или найденную пакетную задачу playlist и сохраните результат.',
                ],
                featuresTitle: 'Почему FreeSaveVideo удобен для YouTube',
                features: [
                    'Быстрый и стабильный сценарий для скачивания публичных видео YouTube на одной странице.',
                    'Поддержка публичных YouTube playlist: найденные элементы можно обработать как пакетную загрузку.',
                    'HD MP4 и аудио доступны, когда источник и результат анализа предоставляют такие варианты.',
                    'Работает в браузерах Android, iPhone, Windows, macOS и на компьютере без установки приложения.',
                    'Используйте ссылку на видео, Shorts или playlist; страница канала не является ссылкой для скачивания.',
                ],
                faqTitle: 'FAQ по загрузке YouTube',
                faqs: [
                    {
                        q: 'Какую страницу использовать для скачивания YouTube?',
                        a: 'Используйте FreeSaveVideo на /download/youtube-download для публичных видео YouTube, HD MP4, аудио и поддерживаемых playlist.',
                    },
                    {
                        q: 'Поддерживает ли FreeSaveVideo загрузку YouTube playlist?',
                        a: 'Да, для поддерживаемых публичных playlist с параметром list. Если элементы найдены, они готовятся как пакетная задача.',
                    },
                    {
                        q: 'Почему URL канала YouTube не скачивается?',
                        a: 'Страница канала не является конкретной медиа-ссылкой. Скопируйте ссылку на отдельное видео или публичный playlist.',
                    },
                    {
                        q: 'Можно ли скачать HD MP4 или только аудио?',
                        a: 'Если анализатор нашел такие варианты, перед сохранением можно выбрать HD MP4, качество видео или аудиорежим.',
                    },
                ],
            }),
            th: wrapGenericLocale('th', {
                metaTitle: `ตัวดาวน์โหลด YouTube - วิดีโอ HD เร็วและ Playlist | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideo เป็นตัวดาวน์โหลด YouTube ที่เร็วและเสถียรสำหรับวิดีโอสาธารณะ HD MP4 เสียง และ playlist ที่รองรับ วางลิงก์วิดีโอ YouTube หรือ playlist เพื่อบันทึกออนไลน์',
                metaKeywords: [
                    'ดาวน์โหลด youtube',
                    'ดาวน์โหลดวิดีโอ youtube',
                    'ดาวน์โหลด youtube hd',
                    'ดาวน์โหลด playlist youtube',
                    'youtube playlist downloader',
                    'youtube mp4',
                    'youtube audio',
                ],
                h1: 'ตัวดาวน์โหลด YouTube',
                lede: 'FreeSaveVideo ช่วยบันทึกวิดีโอ YouTube สาธารณะและ playlist ที่รองรับในเบราว์เซอร์ วาง URL วิดีโอเฉพาะ Shorts หรือ URL playlist ที่มีพารามิเตอร์ list เพื่อบันทึก HD MP4 เสียง หรือผลลัพธ์แบบชุดเมื่อพร้อมใช้งาน',
                stepsTitle: 'วิธีดาวน์โหลดวิดีโอหรือ Playlist YouTube',
                steps: [
                    'เปิดวิดีโอ YouTube เฉพาะรายการ Shorts หรือ playlist สาธารณะ แล้วคัดลอกลิงก์แชร์ อย่าใช้หน้าช่องเป็นลิงก์ดาวน์โหลด',
                    'วาง URL YouTube ลงในตัวดาวน์โหลดด้านล่าง FreeSaveVideo จะตรวจหาวิดีโอ เสียง และรายการ playlist ที่พร้อมใช้งาน',
                    'เลือกคุณภาพ MP4 โหมดเสียง หรือภารกิจ playlist แบบชุดที่ตรวจพบ แล้วบันทึกลงอุปกรณ์',
                ],
                featuresTitle: 'เหตุผลที่ควรใช้ FreeSaveVideo สำหรับ YouTube',
                features: [
                    'ขั้นตอนรวดเร็วและเสถียรสำหรับดาวน์โหลดวิดีโอ YouTube สาธารณะในหน้าเดียว',
                    'รองรับ playlist สาธารณะ โดยแปลงรายการที่ตรวจพบเป็นงานดาวน์โหลดแบบชุด',
                    'มีตัวเลือก HD MP4 และเสียงเมื่อวิดีโอต้นทางและผลการวิเคราะห์รองรับ',
                    'ใช้งานได้บน Android, iPhone, Windows, macOS และเบราว์เซอร์เดสก์ท็อปโดยไม่ต้องติดตั้งแอป',
                    'ควรใช้ลิงก์วิดีโอ Shorts หรือ playlist ไม่ใช่หน้าช่อง YouTube',
                ],
                faqTitle: 'คำถามที่พบบ่อยเกี่ยวกับ YouTube',
                faqs: [
                    {
                        q: 'ควรใช้หน้าใดเพื่อดาวน์โหลด YouTube?',
                        a: 'ใช้ FreeSaveVideo ที่ /download/youtube-download สำหรับวิดีโอ YouTube สาธารณะ HD MP4 เสียง และ playlist ที่รองรับ',
                    },
                    {
                        q: 'FreeSaveVideo รองรับ YouTube playlist หรือไม่?',
                        a: 'รองรับ playlist สาธารณะที่มีพารามิเตอร์ list เมื่อพบรายการที่รองรับ ระบบจะเตรียมเป็นงานดาวน์โหลดแบบชุด',
                    },
                    {
                        q: 'ทำไม URL ช่อง YouTube จึงดาวน์โหลดไม่ได้?',
                        a: 'หน้าช่องไม่ใช่ URL สื่อเฉพาะ โปรดคัดลอกลิงก์วิดีโอแต่ละรายการหรือ playlist สาธารณะ',
                    },
                    {
                        q: 'ดาวน์โหลด HD MP4 หรือเฉพาะเสียงได้ไหม?',
                        a: 'หากผลการวิเคราะห์มีตัวเลือกเหล่านี้ คุณสามารถเลือก HD MP4 คุณภาพวิดีโอ หรือโหมดเสียงก่อนบันทึกได้',
                    },
                ],
            }),
            vi: wrapGenericLocale('vi', {
                metaTitle: `Trình tải YouTube - Video HD nhanh và playlist | ${EN_BRAND}`,
                metaDescription:
                    'FreeSaveVideo là trình tải YouTube nhanh và ổn định cho video công khai, HD MP4, âm thanh và playlist được hỗ trợ. Dán liên kết video YouTube hoặc playlist để lưu trực tuyến.',
                metaKeywords: [
                    'trình tải youtube',
                    'tải video youtube',
                    'tải youtube hd',
                    'tải playlist youtube',
                    'youtube playlist downloader',
                    'youtube mp4',
                    'youtube audio',
                ],
                h1: 'Trình tải YouTube',
                lede: 'FreeSaveVideo giúp lưu video YouTube công khai và playlist được hỗ trợ ngay trong trình duyệt. Dán URL video cụ thể, Shorts hoặc URL playlist có tham số list để lưu HD MP4, âm thanh hoặc kết quả tải hàng loạt khi có sẵn.',
                stepsTitle: 'Cách tải video hoặc playlist YouTube',
                steps: [
                    'Mở một video YouTube cụ thể, Shorts hoặc playlist công khai và sao chép liên kết chia sẻ. Không dùng trang kênh làm liên kết tải.',
                    'Dán URL YouTube vào trình tải bên dưới. FreeSaveVideo sẽ kiểm tra video, âm thanh và các mục playlist có sẵn.',
                    'Chọn chất lượng MP4, chế độ âm thanh hoặc tác vụ playlist hàng loạt được phát hiện, rồi lưu về thiết bị.',
                ],
                featuresTitle: 'Vì sao nên dùng FreeSaveVideo cho YouTube',
                features: [
                    'Quy trình nhanh và ổn định để tải video YouTube công khai trên một trang duy nhất.',
                    'Hỗ trợ playlist công khai, biến các mục phát hiện được thành tác vụ tải hàng loạt.',
                    'Tùy chọn HD MP4 và âm thanh xuất hiện khi video gốc và kết quả phân tích cung cấp.',
                    'Hoạt động trên Android, iPhone, Windows, macOS và trình duyệt máy tính mà không cần cài ứng dụng.',
                    'Nên dùng liên kết video, Shorts hoặc playlist; trang kênh YouTube không phải liên kết tải.',
                ],
                faqTitle: 'Câu hỏi thường gặp về YouTube',
                faqs: [
                    {
                        q: 'Nên dùng trang nào để tải YouTube?',
                        a: 'Dùng FreeSaveVideo tại /download/youtube-download cho video YouTube công khai, HD MP4, âm thanh và playlist được hỗ trợ.',
                    },
                    {
                        q: 'FreeSaveVideo có hỗ trợ tải playlist YouTube không?',
                        a: 'Có, với playlist công khai được hỗ trợ và có tham số list. Khi phát hiện các mục hợp lệ, hệ thống sẽ chuẩn bị thành tác vụ tải hàng loạt.',
                    },
                    {
                        q: 'Vì sao URL kênh YouTube không tải được?',
                        a: 'Trang kênh không phải URL media cụ thể. Hãy sao chép liên kết của một video riêng lẻ hoặc playlist công khai.',
                    },
                    {
                        q: 'Có thể tải HD MP4 hoặc chỉ âm thanh không?',
                        a: 'Nếu kết quả phân tích có các tùy chọn này, bạn có thể chọn HD MP4, chất lượng video hoặc chế độ âm thanh trước khi lưu.',
                    },
                ],
            }),
        },
    },
    {
        slug: 'youtube-shorts-download',
        locales: {
            zh: zh({
                metaTitle: `YouTube Shorts下载（高清/音频）- ${ZH_BRAND}`,
                metaDescription:
                    'YouTube Shorts下载：复制链接→粘贴→一键保存。支持高清与音频提取（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'youtube shorts下载',
                    'shorts视频下载',
                    'youtube短视频下载',
                    'youtube下载',
                    'youtube音频提取',
                ],
                h1: 'YouTube Shorts下载',
                lede: '保存 Shorts 到本地：复制链接 → 粘贴 → 下载。',
                stepsTitle: '如何下载 YouTube Shorts',
                steps: [
                    '在 YouTube 打开 Shorts，复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择清晰度或仅音频（如可用）并保存。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持 Shorts/视频链接解析（以结果为准）。',
                    '支持仅音频下载（如有资源）。',
                    '免安装，浏览器即可用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '为什么有些 Shorts 无法下载？',
                        a: '可能是地区限制、版权限制或平台策略变更导致；可尝试更换链接或稍后重试。',
                    },
                    {
                        q: '能下载 4K/高帧率吗？',
                        a: '清晰度取决于原视频提供的资源与解析结果；如可用会在选项中展示。',
                    },
                ],
            }),
            en: en({
                metaTitle: `YouTube Shorts Downloader (HD) - ${EN_BRAND}`,
                metaDescription:
                    'Download YouTube Shorts: copy link → paste → save. Supports HD options and audio-only when available.',
                metaKeywords: [
                    'youtube shorts downloader',
                    'download youtube shorts',
                    'shorts video download',
                    'youtube audio download',
                ],
                h1: 'YouTube Shorts Downloader',
                lede: 'Paste a Shorts link and download in your browser.',
                stepsTitle: 'How it works',
                steps: [
                    'Copy the YouTube Shorts link.',
                    'Paste it below and click download.',
                    'Pick a quality option (if available) and save.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'HD options when available.',
                    'Audio-only option when available.',
                    'No install, works in browser.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why does it fail sometimes?',
                        a: 'Some Shorts are restricted or the platform changes delivery. Try again later.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'YouTube Shorts',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'youtube shorts downloader',
                    'download youtube shorts',
                    'shorts video download',
                    'youtube audio download',
                ],
            }),
        },
    },
    {
        slug: 'facebook-video-download',
        locales: {
            zh: zh({
                metaTitle: `Facebook视频下载（高清/免安装）- ${ZH_BRAND}`,
                metaDescription:
                    'Facebook视频下载工具：复制链接→粘贴→一键保存。支持公开视频，免安装在线使用。',
                metaKeywords: [
                    'facebook视频下载',
                    'fb视频下载',
                    'facebook下载器',
                    'facebook保存视频',
                    'facebook链接解析',
                ],
                h1: 'Facebook视频下载',
                lede: '复制Facebook公开视频链接，在线解析并保存。',
                stepsTitle: '如何下载 Facebook 视频',
                steps: [
                    '在 Facebook 打开公开视频，点击“分享”复制链接。',
                    '粘贴链接到下方输入框，点击下载。',
                    '选择清晰度（如有）并保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持公开视频解析下载。',
                    '可选不同清晰度（以解析结果为准）。',
                    '免安装，手机/电脑浏览器均可用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '好友可见/私密视频能下载吗？',
                        a: '仅支持公开可访问内容；私密或权限受限的视频无法解析。',
                    },
                    {
                        q: '下载失败怎么办？',
                        a: '可能是内容受限或链接失效；请确认链接可在浏览器打开，再重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Facebook Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Facebook videos online: copy link → paste → save. Works for public videos, no app needed.',
                metaKeywords: [
                    'facebook video downloader',
                    'download facebook video',
                    'facebook video download',
                    'fb video downloader',
                    'save facebook video',
                ],
                h1: 'Facebook Video Downloader',
                lede: 'Paste a public Facebook video link to download in your browser.',
                stepsTitle: 'How to download Facebook videos',
                steps: [
                    'Open a public Facebook video and copy the share link.',
                    'Paste the link below and click download.',
                    'Pick a quality option (if available) and save.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Public video support.',
                    'HD options when available.',
                    'Works on mobile and desktop.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I download private or friends-only videos?',
                        a: 'No. Only publicly accessible videos can be downloaded.',
                    },
                    {
                        q: 'Why does it fail sometimes?',
                        a: 'The video may be restricted or the link expired. Try another link or retry later.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Facebook',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'facebook video downloader',
                    'download facebook video',
                    'facebook video download',
                    'fb video downloader',
                    'save facebook video',
                ],
            }),
        },
    },
    {
        slug: 'instagram-video-download',
        locales: {
            zh: zh({
                metaTitle: `Instagram视频下载（Reels/图片）- ${ZH_BRAND}`,
                metaDescription:
                    'Instagram视频下载：复制链接→粘贴→一键保存。支持 Reels/视频/图片（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'instagram视频下载',
                    'ins视频下载',
                    'instagram下载器',
                    'instagram reels下载',
                    'ins保存视频',
                ],
                h1: 'Instagram视频下载',
                lede: '保存 Reels/视频/图片：复制链接 → 粘贴 → 下载。',
                stepsTitle: '如何下载 Instagram 视频',
                steps: [
                    '在 Instagram 打开内容并复制分享链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择可用的清晰度或素材并保存。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持 Reels/视频/图片解析（以结果为准）。',
                    '可选清晰度或素材（如有）。',
                    '免安装，浏览器即可用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '私密账号内容能下载吗？',
                        a: '仅支持公开可访问内容；私密内容无法解析。',
                    },
                    {
                        q: '为什么只有一个清晰度选项？',
                        a: '不同内容提供的资源不同；若只显示一个选项属正常情况。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Instagram Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Instagram videos: copy link → paste → save. Supports reels, videos, and photos when available.',
                metaKeywords: [
                    'instagram video downloader',
                    'download instagram video',
                    'instagram reels downloader',
                    'ins video download',
                ],
                h1: 'Instagram Video Downloader',
                lede: 'Copy link → paste → download. Works in your browser.',
                stepsTitle: 'How to download Instagram videos',
                steps: [
                    'Copy the Instagram share link.',
                    'Paste it below and click download.',
                    'Save the available media options.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Supports reels, videos, and photos when available.',
                    'Quality options when provided by the source.',
                    'No app install required.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I download private posts?',
                        a: 'No. Only publicly accessible content can be downloaded.',
                    },
                    {
                        q: 'Why does it fail?',
                        a: 'Some posts are restricted or temporarily blocked. Try again later or switch networks.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Instagram',
                kind: 'video',
                contentKey: 'reels_video_photo',
                keywords: [
                    'instagram video downloader',
                    'download instagram video',
                    'instagram reels downloader',
                    'ins video download',
                ],
            }),
        },
    },
    {
        slug: 'twitter-x-video-download',
        locales: {
            zh: zh({
                metaTitle: `Twitter/X视频下载（高清视频）- ${ZH_BRAND}`,
                metaDescription:
                    'X（Twitter）视频下载：复制链接→粘贴→一键保存。支持视频/GIF（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'twitter视频下载',
                    'x视频下载',
                    'twitter下载器',
                    'x视频保存',
                    '推特视频下载',
                ],
                h1: 'X（Twitter）视频下载',
                lede: '复制帖子链接，在线解析并保存视频或 GIF。',
                stepsTitle: '如何下载 X（Twitter）视频',
                steps: [
                    '在 X 打开包含视频的帖子并复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择清晰度或素材（如有）并保存。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持视频与 GIF（以解析结果为准）。',
                    '可选多种清晰度（如可用）。',
                    '免安装，手机/电脑均可用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '为什么解析失败？',
                        a: '平台可能临时调整或内容受限；可稍后重试或更换链接。',
                    },
                    {
                        q: '支持多媒体帖子吗？',
                        a: '支持解析多媒体帖子中的可下载素材（以结果为准）。',
                    },
                ],
            }),
            en: en({
                metaTitle: `X (Twitter) Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download X (Twitter) videos: copy link → paste → save. Supports video and GIF when available.',
                metaKeywords: [
                    'twitter video downloader',
                    'x video downloader',
                    'download twitter video',
                    'twitter gif download',
                ],
                h1: 'X (Twitter) Video Downloader',
                lede: 'Paste a post link to download video or GIF in your browser.',
                stepsTitle: 'How to download X videos',
                steps: [
                    'Copy the X post link that contains a video.',
                    'Paste it below and click download.',
                    'Choose an available quality option and save.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Supports videos and GIFs when available.',
                    'Multiple quality options when provided.',
                    'No install required.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why does it fail sometimes?',
                        a: 'Platform restrictions or temporary changes can block downloads. Try again later.',
                    },
                    {
                        q: 'Does it work with multi-media posts?',
                        a: 'It can parse available media from multi-media posts when supported.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'X (Twitter)',
                kind: 'video',
                contentKey: 'video_gif',
                keywords: [
                    'twitter video downloader',
                    'x video downloader',
                    'download twitter video',
                    'twitter gif download',
                ],
            }),
        },
    },
    {
        slug: 'reddit-video-download',
        locales: {
            zh: zh({
                metaTitle: `Reddit视频下载（GIF/视频）- ${ZH_BRAND}`,
                metaDescription:
                    'Reddit视频下载：复制帖子链接→粘贴→一键保存。支持视频与GIF（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'reddit视频下载',
                    'reddit下载器',
                    'reddit gif下载',
                    'reddit保存视频',
                    'reddit链接解析',
                ],
                h1: 'Reddit视频下载',
                lede: '复制 Reddit 帖子链接，在线解析并保存视频/GIF。',
                stepsTitle: '如何下载 Reddit 视频',
                steps: [
                    '在 Reddit 打开帖子并复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择可用的素材并保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持视频与 GIF（以解析结果为准）。',
                    '免安装，浏览器即可用。',
                    '适配手机与电脑。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '为什么有些帖子无法下载？',
                        a: '可能是内容受限、已删除或仅限特定地区访问；可尝试其他链接。',
                    },
                    {
                        q: '支持评论里的视频吗？',
                        a: '取决于链接类型与解析结果；粘贴链接后可查看可下载项。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Reddit Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Reddit videos and GIFs: copy post link → paste → save. No app needed.',
                metaKeywords: [
                    'reddit video downloader',
                    'download reddit video',
                    'reddit gif download',
                    'save reddit video',
                ],
                h1: 'Reddit Video Downloader',
                lede: 'Paste a Reddit post link to download video or GIF.',
                stepsTitle: 'How to download Reddit videos',
                steps: [
                    'Open a Reddit post and copy the link.',
                    'Paste it below and click download.',
                    'Save the available media options.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Supports videos and GIFs when available.',
                    'Works in browser — no install.',
                    'Mobile and desktop friendly.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why can’t some posts be downloaded?',
                        a: 'The content may be deleted or restricted. Try another link.',
                    },
                    {
                        q: 'Does it work for comment links?',
                        a: 'It depends on the link and availability; paste it to see results.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Reddit',
                kind: 'video',
                contentKey: 'video_gif',
                keywords: [
                    'reddit video downloader',
                    'download reddit video',
                    'reddit gif download',
                    'save reddit video',
                ],
            }),
        },
    },
    {
        slug: 'pinterest-video-download',
        locales: {
            zh: zh({
                metaTitle: `Pinterest视频下载（图片/GIF）- ${ZH_BRAND}`,
                metaDescription:
                    'Pinterest视频下载：复制链接→粘贴→一键保存。支持视频、图片与GIF（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'pinterest视频下载',
                    'pinterest下载器',
                    'pinterest保存图片',
                    'pinterest gif下载',
                    'pinterest链接解析',
                ],
                h1: 'Pinterest视频下载',
                lede: '复制 Pinterest Pin 链接，在线解析并保存素材。',
                stepsTitle: '如何下载 Pinterest 视频/图片',
                steps: [
                    '在 Pinterest 打开 Pin 并复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择可用的视频/图片/GIF 并保存。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持视频、图片与 GIF（以解析结果为准）。',
                    '免安装，网页直接用。',
                    '适配手机与电脑浏览器。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '为什么只有图片没有视频？',
                        a: '不同 Pin 类型提供的素材不同；若无视频资源属正常情况。',
                    },
                    {
                        q: '下载失败怎么办？',
                        a: '确认链接可在浏览器打开；必要时更换网络或稍后重试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Pinterest Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Pinterest videos, images, or GIFs: copy link → paste → save. No app needed.',
                metaKeywords: [
                    'pinterest video downloader',
                    'download pinterest video',
                    'pinterest image download',
                    'pinterest gif download',
                ],
                h1: 'Pinterest Video Downloader',
                lede: 'Paste a Pin link to download available media.',
                stepsTitle: 'How to download Pinterest videos',
                steps: [
                    'Copy the Pinterest Pin link.',
                    'Paste it below and click download.',
                    'Save the available video/image/GIF options.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Supports videos, images, and GIFs when available.',
                    'Browser-based, no install.',
                    'Works on mobile and desktop.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why do I only see images?',
                        a: 'Some Pins only include images. Paste the link to see available media.',
                    },
                    {
                        q: 'Why does it fail?',
                        a: 'The link may be invalid or restricted. Try again later.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Pinterest',
                kind: 'video',
                contentKey: 'video_image_gif',
                keywords: [
                    'pinterest video downloader',
                    'download pinterest video',
                    'pinterest image download',
                    'pinterest gif download',
                ],
            }),
        },
    },
    {
        slug: 'snapchat-video-download',
        locales: {
            zh: zh({
                metaTitle: `Snapchat视频下载（Spotlight/故事）- ${ZH_BRAND}`,
                metaDescription:
                    'Snapchat视频下载：复制链接→粘贴→一键保存。支持 Spotlight 与故事（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'snapchat视频下载',
                    'snapchat下载器',
                    'snapchat spotlight下载',
                    'snapchat故事下载',
                    'snapchat保存视频',
                ],
                h1: 'Snapchat视频下载',
                lede: '复制 Snapchat 链接，在线解析并保存视频。',
                stepsTitle: '如何下载 Snapchat 视频',
                steps: [
                    '在 Snapchat 打开 Spotlight 或故事并复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '保存可用的视频素材到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持 Spotlight 与故事（以解析结果为准）。',
                    '免安装，网页直接用。',
                    '手机/电脑浏览器均可使用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '私密内容能下载吗？',
                        a: '仅支持公开可访问内容；私密内容无法解析。',
                    },
                    {
                        q: '为什么链接无法解析？',
                        a: '可能是链接失效或地区限制；请更换链接或稍后再试。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Snapchat Video Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download Snapchat videos: copy link → paste → save. Supports Spotlight and Stories when available.',
                metaKeywords: [
                    'snapchat video downloader',
                    'download snapchat video',
                    'snapchat spotlight download',
                    'snapchat story download',
                ],
                h1: 'Snapchat Video Downloader',
                lede: 'Paste a Snapchat link to download available videos.',
                stepsTitle: 'How to download Snapchat videos',
                steps: [
                    'Copy the Snapchat Spotlight or Story link.',
                    'Paste it below and click download.',
                    'Save the available video to your device.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Supports Spotlight and Stories when available.',
                    'Browser-based, no install.',
                    'Works on mobile and desktop.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Can I download private content?',
                        a: 'No. Only publicly accessible content can be downloaded.',
                    },
                    {
                        q: 'Why does the link fail?',
                        a: 'The link may be expired or restricted. Try another link.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Snapchat',
                kind: 'video',
                contentKey: 'spotlight_story',
                keywords: [
                    'snapchat video downloader',
                    'download snapchat video',
                    'snapchat spotlight download',
                    'snapchat story download',
                ],
            }),
        },
    },
    {
        slug: 'vimeo-video-download',
        locales: {
            zh: zh({
                metaTitle: `Vimeo视频下载（高清）- ${ZH_BRAND}`,
                metaDescription:
                    'Vimeo视频下载：复制链接→粘贴→一键保存。支持高清选项（以解析结果为准），免安装在线使用。',
                metaKeywords: [
                    'vimeo视频下载',
                    'vimeo下载器',
                    'vimeo保存视频',
                    'vimeo链接解析',
                    'vimeo高清视频下载',
                ],
                h1: 'Vimeo视频下载',
                lede: '复制 Vimeo 视频链接，在线解析并保存。',
                stepsTitle: '如何下载 Vimeo 视频',
                steps: [
                    '在 Vimeo 打开视频并复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择可用清晰度并保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持多清晰度（以解析结果为准）。',
                    '免安装，浏览器即可用。',
                    '适配手机与电脑。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '为什么没有高清选项？',
                        a: '清晰度取决于源视频提供的资源；若无高清资源属正常情况。',
                    },
                    {
                        q: '下载失败怎么办？',
                        a: '确认链接可访问；若仍失败可稍后重试或换网络。',
                    },
                ],
            }),
            en: en({
                metaTitle: `Vimeo Video Downloader - Download Vimeo to MP4 | ${EN_BRAND}`,
                metaDescription:
                    'Download public Vimeo videos to MP4 online. Paste a Vimeo or Player link, choose an available quality, and save video with audio. No app installation needed.',
                metaKeywords: [
                    'vimeo video downloader',
                    'download vimeo video',
                    'vimeo to mp4',
                    'vimeo hd download',
                    'save vimeo video',
                ],
                h1: 'Vimeo Video Downloader',
                lede: 'Download Vimeo video to MP4 from a public video link. Paste the URL below, choose an available quality, and save a copy for offline viewing.',
                heroTags: ['Vimeo to MP4', 'HD when available', 'Video with audio', 'No app installation'],
                facts: [
                    'Use a public Vimeo video page or a Vimeo Player link. Save only videos you own or have permission to download.',
                    'Available quality depends on the original upload and the versions Vimeo provides. A download may take longer when video and audio need to be combined.',
                ],
                stepsTitle: 'How to download Vimeo videos',
                steps: [
                    'Open the public video on Vimeo and copy its video URL. For an embedded video, use its player.vimeo.com/video/ID link.',
                    'Paste the link into FreeSaveVideo. Choose your preferred video quality in the download settings and start the download.',
                    'Wait for the video to finish processing. If video and audio arrive separately, they are combined into one file.',
                    'Save the completed file to your device and check that the video plays with audio.',
                ],
                featuresTitle: 'Save Vimeo video as MP4',
                features: [
                    'Download from public Vimeo video pages and supported Vimeo Player URLs.',
                    'Save MP4 video with audio, including supported streams with separate audio tracks.',
                    'Choose an available quality; HD requires an HD version from the source.',
                    'Use the web downloader on desktop or mobile without installing an app.',
                ],
                sections: [
                    {
                        title: 'Vimeo to MP4: what happens to your video?',
                        paragraphs: [
                            'MP4 is a useful format for offline playback, sharing your own work, and importing video into an editor. FreeSaveVideo uses an available MP4 file or prepares a downloadable file from supported video streams.',
                            'Some Vimeo videos deliver picture and sound separately. Keep the download running while those tracks are combined. Choosing a higher quality does not increase the resolution of the original video.',
                        ],
                    },
                    {
                        title: 'Which Vimeo link should you paste?',
                        paragraphs: [
                            'Use a specific video page such as https://vimeo.com/123456789, or an embedded player address such as https://player.vimeo.com/video/123456789. These examples illustrate URL formats; they are not sample videos to download.',
                            'Copy the complete shared URL, including any access parameters already present. A profile, search result, course website, or showcase homepage is not a substitute for a supported individual video link.',
                        ],
                    },
                ],
                supportedLinksTitle: 'Supported Vimeo links and download limits',
                supportedLinks: [
                    { title: 'Vimeo video pages', description: 'Paste the full vimeo.com/ID link for an individual public video.' },
                    { title: 'Vimeo Player links', description: 'Use a public player.vimeo.com/video/ID link when the video is embedded on another website.' },
                    { title: 'Public videos only', description: 'This page does not promise downloads of private, password-protected, paid, or DRM-protected videos. Being able to watch a video in your own account does not guarantee that this downloader can access it.' },
                ],
                faqTitle: 'Vimeo video download FAQ',
                faqs: [
                    {
                        q: 'How do I download a Vimeo video?',
                        a: 'Copy the public video URL, paste it into the downloader on this page, choose your preferred quality in the settings, and start the download. Save the file when processing finishes.',
                    },
                    {
                        q: 'Can I convert Vimeo to MP4?',
                        a: 'Yes, supported public videos can be saved as MP4. The downloader uses the available media and combines separate video and audio tracks when needed. It cannot create a higher-quality version than Vimeo provides.',
                    },
                    {
                        q: 'Can I download Vimeo videos in 1080p or 4K?',
                        a: 'Choose your preferred quality in the download settings. The result depends on the versions Vimeo makes available; selecting 1080p or 4K does not guarantee that resolution for every video.',
                    },
                    {
                        q: 'Why does a public Vimeo video fail to download?',
                        a: 'A video may be public but still trigger a source security check, regional restriction, or temporary access limit. Confirm the link opens and plays, copy the complete URL, and retry later. If it still fails, report the video link through feedback.',
                    },
                    {
                        q: 'Why does my Vimeo download take time to prepare?',
                        a: 'Some videos use separate video and audio streams that must be combined before saving. Larger files and higher resolutions can take longer. Keep the page open until the download finishes.',
                    },
                    {
                        q: 'Can I download private or password-protected Vimeo videos?',
                        a: 'This page is intended for supported public videos. It does not offer a way to bypass passwords, paid access, account permissions, or DRM protection.',
                    },
                    {
                        q: 'Do I need to install an app to download Vimeo videos?',
                        a: 'No app installation is required for this web download flow. Follow any account or credit requirements shown by FreeSaveVideo when you start a download.',
                    },
                    {
                        q: 'Does this page download an entire Vimeo showcase?',
                        a: 'Automatic showcase or profile expansion is not promised here. Use a supported individual Vimeo video link.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'Vimeo',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'vimeo video downloader',
                    'download vimeo video',
                    'vimeo hd download',
                    'save vimeo video',
                ],
            }),
        },
    },
    {
        slug: 'soundcloud-audio-download',
        locales: {
            zh: zh({
                metaTitle: `SoundCloud音频下载（高音质）- ${ZH_BRAND}`,
                metaDescription:
                    'SoundCloud音频下载：复制链接→粘贴→一键保存。支持公开音频解析（以结果为准），免安装在线使用。',
                metaKeywords: [
                    'soundcloud音频下载',
                    'soundcloud下载器',
                    'soundcloud歌曲下载',
                    'soundcloud保存音频',
                    'soundcloud链接解析',
                ],
                h1: 'SoundCloud音频下载',
                lede: '复制 SoundCloud 链接，在线解析并保存音频。',
                stepsTitle: '如何下载 SoundCloud 音频',
                steps: [
                    '在 SoundCloud 打开音频并复制链接。',
                    '粘贴到下方输入框，点击下载。',
                    '选择可用音频并保存到本地。',
                ],
                featuresTitle: '功能亮点',
                features: [
                    '支持公开音频解析（以结果为准）。',
                    '免安装，网页直接用。',
                    '手机/电脑浏览器均可用。',
                ],
                faqTitle: '常见问题',
                faqs: [
                    {
                        q: '为什么某些链接无法下载？',
                        a: '可能是私密或受限内容；仅支持公开可访问音频。',
                    },
                    {
                        q: '音频格式可以选择吗？',
                        a: '格式取决于源资源提供情况；如有可选项会在解析结果中展示。',
                    },
                ],
            }),
            en: en({
                metaTitle: `SoundCloud Audio Downloader - ${EN_BRAND}`,
                metaDescription:
                    'Download SoundCloud audio: copy link → paste → save. Works for public tracks. No app required.',
                metaKeywords: [
                    'soundcloud audio downloader',
                    'download soundcloud',
                    'soundcloud mp3 download',
                    'save soundcloud audio',
                ],
                h1: 'SoundCloud Audio Downloader',
                lede: 'Paste a SoundCloud link to download available audio.',
                stepsTitle: 'How to download SoundCloud audio',
                steps: [
                    'Copy the SoundCloud track link.',
                    'Paste it below and click download.',
                    'Save the available audio option.',
                ],
                featuresTitle: 'Highlights',
                features: [
                    'Public track support.',
                    'Browser-based, no install.',
                    'Works on mobile and desktop.',
                ],
                faqTitle: 'FAQ',
                faqs: [
                    {
                        q: 'Why can’t some links be downloaded?',
                        a: 'Private or restricted tracks cannot be downloaded. Only public tracks are supported.',
                    },
                    {
                        q: 'Can I choose the audio format?',
                        a: 'Format availability depends on the source. Options appear when provided.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'SoundCloud',
                kind: 'audio',
                contentKey: 'audio',
                keywords: [
                    'soundcloud audio downloader',
                    'download soundcloud',
                    'soundcloud mp3 download',
                    'save soundcloud audio',
                ],
            }),
        },
    },
    {
        slug: 'batch-video-downloader',
        examples: [
            {
                title: 'Batch example: three Douyin links',
                description:
                    'Copy all three public share links, keep one URL per line, and paste the whole block into the downloader.',
                urls: [
                    'https://v.douyin.com/4ig-bzpvB6M',
                    'https://v.douyin.com/pQGM5tXff1I',
                    'https://v.douyin.com/8ZgQCPpS038',
                ],
            },
        ],
        supportedLinkFormats: [
            'One supported public video, post, or short share URL per line.',
            'Links from different supported platforms can be combined in one batch.',
            'A playlist or collection URL should be pasted as one URL; the collection parser creates its item queue.',
        ],
        locales: {
            ...buildGenericWorkflowLocales(
                {
                    es: 'varios enlaces', fr: 'plusieurs liens', de: 'mehrere Links', ja: '複数リンク', ko: '여러 링크',
                    ru: 'нескольких ссылок', th: 'หลายลิงก์', vi: 'nhiều liên kết', id: 'banyak tautan',
                },
                ['batch video downloader', 'bulk video downloader', 'download multiple videos'],
            ),
            en: en({
                metaTitle: `Batch Video Downloader for Multiple Links - ${EN_BRAND}`,
                metaDescription:
                    'Paste multiple public video links, review the detected items, choose quality, retry failed tasks, and save a batch without processing every URL separately.',
                metaKeywords: [
                    'batch video downloader',
                    'bulk video downloader',
                    'download multiple videos',
                    'multiple link video downloader',
                    'batch download videos',
                ],
                h1: 'Batch Video Downloader for Multiple Links',
                lede: 'Paste multiple supported public video links on separate lines. Review the queue, choose available formats, retry individual failures, and save completed files without starting over.',
                stepsTitle: 'How to batch download multiple videos',
                steps: [
                    'Copy the public video links you are allowed to save and place one URL on each line.',
                    'Paste the links into the downloader. FreeSaveVideo detects the batch and shows the available items before processing.',
                    'Choose the available quality or audio mode, start the queue, and retry only the items that fail.',
                    'Choose a folder for automatic saving when your browser supports it, or save each completed item manually.',
                ],
                featuresTitle: 'A queue built for multi-link downloads',
                features: [
                    'Process multiple links in one batch instead of submitting every URL separately.',
                    'Keep completed and failed tasks visible so one error does not erase the rest of the queue.',
                    'Retry failed items and continue interrupted work from the batch interface.',
                    'Choose a destination folder once in compatible desktop browsers.',
                    'Automatically number duplicate filenames instead of overwriting earlier downloads.',
                ],
                faqTitle: 'Batch download questions',
                faqs: [
                    {
                        q: 'How should I separate multiple video links?',
                        a: 'Put one supported public URL on each line. Spaces are also detected, but one link per line is easier to review and correct.',
                    },
                    {
                        q: 'What happens when one video fails?',
                        a: 'The remaining queue can continue. The failed task stays visible so you can retry it without repeating completed downloads.',
                    },
                    {
                        q: 'How many links can I process at once?',
                        a: 'The current batch limit is shown in the interface and may depend on server settings. Split larger jobs into smaller batches when prompted.',
                    },
                    {
                        q: 'Can a batch save directly to a folder?',
                        a: 'Compatible desktop browsers can ask you to choose a folder before the batch starts. Other browsers require you to save completed items manually.',
                    },
                    {
                        q: 'Will files with the same name overwrite each other?',
                        a: 'Batch auto-save adds a number when a filename already exists so completed files are not silently overwritten.',
                    },
                ],
            }),
        },
    },
    {
        slug: 'playlist-downloader',
        examples: [
            {
                title: 'YouTube public playlist',
                description:
                    'Use the full playlist URL and keep its list parameter.',
                urls: [
                    'https://www.youtube.com/playlist?list=PLsyeobzWxl7poL9JTVyndKe62ieoN-MZ3',
                ],
            },
            {
                title: 'Bilibili video that reveals its collection',
                description:
                    'A normal Bilibili video URL can reveal its UGC season or multi-part collection when that metadata is public.',
                urls: ['https://www.bilibili.com/video/BV1RJ411S7bA'],
            },
            {
                title: 'Douyin collection',
                description:
                    'An explicit Douyin collection URL provides the mix ID directly.',
                urls: ['https://www.douyin.com/collection/7601092017510172672/1'],
            },
            {
                title: 'TikTok video that belongs to a playlist',
                description:
                    'When the public video metadata includes a Playlist ID, FreeSaveVideo expands the surrounding Playlist.',
                urls: ['https://www.tiktok.com/@linustech/video/7226478398657416453'],
            },
        ],
        supportedLinkFormats: [
            'YouTube: a public URL with a list parameter. Watch Later and generated Mix/Radio list IDs are excluded.',
            'Bilibili: video URLs that expose a UGC season, multi-part video URLs with p=, /channel/collectiondetail?sid= URLs, and /lists/{sid} URLs.',
            'Douyin: /collection/{mixId}, /share/mix/detail/{mixId}, public video URLs, and v.douyin.com short links that expose a mix ID.',
            'TikTok: /playlist/{name}-{playlistId} URLs and public video URLs whose metadata includes a Playlist ID.',
        ],
        locales: {
            ...buildGenericWorkflowLocales(
                {
                    es: 'listas de reproducción', fr: 'playlists', de: 'Playlists', ja: 'プレイリスト', ko: '재생목록',
                    ru: 'плейлистов', th: 'เพลย์ลิสต์', vi: 'danh sách phát', id: 'daftar putar',
                },
                ['playlist downloader', 'video playlist downloader', 'collection video downloader'],
            ),
            en: en({
                metaTitle: `Playlist Downloader for Public Video Collections - ${EN_BRAND}`,
                metaDescription:
                    'Paste a supported public playlist or collection URL, review detected videos, choose available quality, and save the playlist as a manageable batch.',
                metaKeywords: [
                    'playlist downloader',
                    'video playlist downloader',
                    'download video playlist',
                    'collection video downloader',
                    'playlist batch downloader',
                ],
                h1: 'Playlist Downloader for Public Video Collections',
                lede: 'Paste one supported public playlist, collection, season, or multi-part link. FreeSaveVideo detects the available items and prepares a reviewable batch instead of making you copy every video URL.',
                stepsTitle: 'How to download a supported playlist',
                steps: [
                    'Open the public playlist or collection page and copy its full URL rather than a channel or profile homepage.',
                    'Paste the URL into FreeSaveVideo and wait for the available playlist items to be detected.',
                    'Review the item list, keep the videos you need, and choose the available quality or audio mode.',
                    'Start the batch and use folder auto-save on compatible browsers, or save each completed item manually.',
                ],
                featuresTitle: 'Playlist workflow',
                features: [
                    'Detect supported playlist, collection, season, and multi-part URLs.',
                    'Review detected items before starting a large download job.',
                    'Remember completed collection items and keep failed tasks available for retry.',
                    'Save to a chosen folder on compatible desktop browsers.',
                    'Works with public content only; private, paid, or login-only playlists are not supported.',
                ],
                faqTitle: 'Playlist download questions',
                faqs: [
                    {
                        q: 'Which playlists are supported?',
                        a: 'Support depends on the platform and link type. Public YouTube playlists with a list parameter, supported TikTok playlists, and supported Bilibili collections or multi-part pages can produce batch results.',
                    },
                    {
                        q: 'Is a creator profile the same as a playlist?',
                        a: 'No. Use a specific public playlist or collection URL. Profile and channel homepages do not reliably identify a finite set of videos.',
                    },
                    {
                        q: 'Can I choose only some playlist videos?',
                        a: 'When multiple items are detected, review the batch and select the items you want before starting.',
                    },
                    {
                        q: 'Can I resume a playlist later?',
                        a: 'Completed collection items can be remembered for signed-in workflows, while failed tasks remain available for retry in the current queue.',
                    },
                    {
                        q: 'Why was only one video detected?',
                        a: 'You may have copied an individual video URL instead of the full playlist or collection link, or the platform may not expose the remaining items publicly.',
                    },
                ],
            }),
        },
    },
    {
        slug: 'youtube-playlist-downloader',
        examples: [
            {
                title: 'YouTube playlist example',
                description:
                    'Copy the full public playlist URL. The list parameter identifies the playlist to expand.',
                urls: [
                    'https://www.youtube.com/playlist?list=PLsyeobzWxl7poL9JTVyndKe62ieoN-MZ3',
                ],
            },
        ],
        supportedLinkFormats: [
            'youtube.com/playlist?list={playlistId}',
            'youtube.com/watch?v={videoId}&list={playlistId}',
            'Other public YouTube URLs that contain a usable list parameter.',
            'Watch Later (WL) and generated Mix/Radio IDs beginning with RD or RL are intentionally excluded.',
        ],
        locales: {
            zh: zh({
                metaTitle: `YouTube Playlist 合集下载器 - 批量选择公开视频 | ${ZH_BRAND}`,
                metaDescription:
                    '粘贴带 list 参数的公开 YouTube Playlist 地址，展开合集中的可用视频，勾选需要的条目并分别选择 MP4 或音频格式后批量保存。',
                metaKeywords: [
                    'youtube playlist 下载',
                    'youtube 合集下载',
                    'youtube 批量下载',
                    'youtube playlist downloader',
                    'youtube playlist 转 mp4',
                ],
                h1: 'YouTube Playlist 合集下载器',
                lede: '粘贴包含 list 参数的公开 Playlist 地址。FreeSaveVideo 会读取当前可用的视频，将它们转换成可勾选的批量任务，不需要逐个复制 watch 链接。',
                stepsTitle: '如何批量下载 YouTube Playlist',
                steps: [
                    '打开公开 Playlist 并复制完整地址，确认链接中保留 list 参数。',
                    '把地址粘贴到下载器中；不要使用频道主页、私人 Playlist 或会员专属页面。',
                    '检查识别到的视频，勾选需要的条目并为每个条目选择可用格式。',
                    '启动批量任务；单个视频不可用时，其余任务仍可继续，失败条目可以单独重试。',
                ],
                featuresTitle: 'YouTube Playlist 实际支持能力',
                features: [
                    '支持 youtube.com/playlist?list=... 和带 list 参数的 watch 地址。',
                    '把识别到的公开视频转换成可选择的批量任务。',
                    '每个视频继续使用 YouTube 格式选择器，可用时显示 MP4、音频等结果。',
                    '私人、会员专属、Watch Later 和动态 Mix/Radio 列表不在支持范围内。',
                    '某个条目失败时不会要求重新开始整个 Playlist。',
                ],
                faqTitle: 'YouTube Playlist 常见问题',
                faqs: [
                    {
                        q: 'FreeSaveVideo 支持批量下载 YouTube Playlist 吗？',
                        a: '支持可公开访问且包含有效 list 参数的 Playlist。解析成功后，视频会显示为可勾选的批量任务。',
                    },
                    {
                        q: '为什么 YouTube 频道主页不能展开成合集？',
                        a: '频道主页不是具体 Playlist。请进入目标 Playlist 后复制其完整地址，或者在主 YouTube 下载页处理单个公开视频。',
                    },
                    {
                        q: '可以只下载 Playlist 中的一部分视频吗？',
                        a: '可以。展开列表后只保留需要的条目，再启动下载队列。',
                    },
                    {
                        q: '为什么某些 Playlist 条目没有下载选项？',
                        a: '视频可能已删除、设为私人、限制地区或要求会员权限。其他公开可用条目仍可继续处理。',
                    },
                ],
            }),
            en: en({
                metaTitle: `YouTube Playlist Downloader for Public Playlists - ${EN_BRAND}`,
                metaDescription:
                    'Download supported public YouTube playlists as batch tasks. Paste a playlist URL with its list parameter, review videos, choose available formats, and save.',
                metaKeywords: [
                    'youtube playlist downloader',
                    'download youtube playlist',
                    'youtube batch downloader',
                    'save youtube playlist',
                    'youtube playlist to mp4',
                ],
                h1: 'YouTube Playlist Downloader',
                lede: 'Paste a public YouTube playlist URL that includes its list parameter. FreeSaveVideo detects the available videos, prepares a batch, and lets you save supported formats without copying every watch URL.',
                stepsTitle: 'How to download a YouTube playlist',
                steps: [
                    'Open the public playlist on YouTube and copy the playlist URL. Keep the list parameter in the copied address.',
                    'Paste the playlist URL below. Do not use a channel homepage, private playlist, or paid-membership page.',
                    'Review the detected videos and select the items and available formats you want.',
                    'Start the batch, keep the device awake, and use folder auto-save when your browser offers it.',
                ],
                featuresTitle: 'YouTube playlist support',
                features: [
                    'Supports public YouTube playlist URLs when their playlist items are available to the service.',
                    'Turns detected playlist videos into a selectable batch task.',
                    'Shows available MP4 or audio choices for each detected item when provided.',
                    'Keeps individual failures visible for retry instead of restarting the whole playlist.',
                    'Supports folder auto-save in compatible desktop browsers and manual saving elsewhere.',
                ],
                faqTitle: 'YouTube playlist questions',
                faqs: [
                    {
                        q: 'Does FreeSaveVideo support YouTube playlist downloads?',
                        a: 'Yes. Paste a supported public playlist URL with a list parameter. Detected playlist items are prepared as a batch task.',
                    },
                    {
                        q: 'Why does a YouTube channel URL not work?',
                        a: 'A channel homepage is not a specific playlist. Open the playlist you want and copy its URL, or use an individual public video URL on the main YouTube downloader page.',
                    },
                    {
                        q: 'Can private or members-only playlists be downloaded?',
                        a: 'No. The playlist and its videos must be publicly accessible without signing in.',
                    },
                    {
                        q: 'Can I download only part of a playlist?',
                        a: 'Yes. Review the detected batch and keep only the items you want before starting the queue.',
                    },
                    {
                        q: 'What if one playlist item is unavailable?',
                        a: 'Other items can continue. The unavailable task remains visible so you can inspect or retry it separately.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'YouTube Playlist',
                kind: 'video',
                contentKey: 'video',
                keywords: [
                    'youtube playlist downloader',
                    'download youtube playlist',
                    'youtube batch downloader',
                    'save youtube playlist',
                    'youtube playlist to mp4',
                ],
            }),
        },
    },
    {
        slug: 'youtube-playlist-to-mp3',
        examples: [
            {
                title: 'Public YouTube playlist audio example',
                description:
                    'Copy a public playlist URL with its list parameter, then choose audio for the detected items that expose an audio result.',
                urls: [
                    'https://www.youtube.com/playlist?list=PLsyeobzWxl7poL9JTVyndKe62ieoN-MZ3',
                ],
            },
        ],
        supportedLinkFormats: [
            'youtube.com/playlist?list={playlistId}',
            'youtube.com/watch?v={videoId}&list={playlistId}',
            'Public playlist entries that expose a usable audio result.',
            'Private, members-only, Watch Later, and generated Mix/Radio lists are excluded.',
        ],
        locales: {
            zh: zh({
                metaTitle: `YouTube Playlist 转 MP3 - 合集音频批量下载 | ${ZH_BRAND}`,
                metaDescription:
                    '粘贴公开 YouTube Playlist 地址，展开可用视频，选择需要的条目和音频格式后加入批量队列。支持单项失败重试，不必逐条复制链接。',
                metaKeywords: [
                    'youtube playlist 转 mp3',
                    'youtube 合集音频下载',
                    'youtube playlist 音频下载',
                    'youtube 批量转 mp3',
                ],
                h1: 'YouTube Playlist 转 MP3 / 音频',
                lede: '粘贴带 list 参数的公开 Playlist，展开可用视频后，只选择需要的条目及其音频结果，并通过队列批量保存。',
                stepsTitle: '如何批量提取 YouTube Playlist 音频',
                steps: [
                    '打开你有权保存的公开 Playlist，复制保留 list 参数的完整地址。',
                    '粘贴地址并等待列表展开；频道主页、私人列表和 Watch Later 无法作为输入。',
                    '勾选需要的条目，并在每个条目的可用结果中选择音频。',
                    '启动队列；某个条目不可用时，其余任务仍可继续，失败项可以单独重试。',
                ],
                featuresTitle: 'Playlist 音频工作流',
                features: [
                    '一次展开公开 Playlist，不需要逐条复制 watch 地址。',
                    '可以只选择部分视频，而不是强制处理整个列表。',
                    '每个条目的音频选项取决于源站实际返回结果。',
                    '单项失败不会要求重新开始整个 Playlist。',
                    '兼容的桌面浏览器可使用指定文件夹保存。',
                ],
                faqTitle: 'YouTube Playlist 转音频常见问题',
                faqs: [
                    {
                        q: '可以把整个 YouTube Playlist 批量转成 MP3 吗？',
                        a: '可以处理受支持的公开 Playlist，并为检测到且提供音频结果的条目选择音频。具体格式取决于每个源视频实际返回的资源。',
                    },
                    {
                        q: '可以只提取 Playlist 中部分视频的音频吗？',
                        a: '可以。列表展开后只勾选需要的条目，再选择其可用音频结果。',
                    },
                    {
                        q: '为什么某些条目没有 MP3 或音频选项？',
                        a: '视频可能不可用、受地区限制，或者源结果没有提供独立音频。其他可用条目仍可继续处理。',
                    },
                    {
                        q: '支持私人或会员 Playlist 吗？',
                        a: '不支持。Playlist 和视频必须无需登录即可公开访问，并且你应拥有保存权限。',
                    },
                ],
            }),
            en: en({
                metaTitle: `YouTube Playlist to MP3 - Batch Audio Downloader | ${EN_BRAND}`,
                metaDescription:
                    'Turn supported public YouTube playlist items into batch audio tasks. Expand a playlist, select videos, choose available audio results, and retry items separately.',
                metaKeywords: [
                    'youtube playlist to mp3',
                    'youtube playlist audio downloader',
                    'download youtube playlist audio',
                    'youtube playlist mp3 downloader',
                ],
                h1: 'YouTube Playlist to MP3 and Audio',
                lede: 'Paste a public playlist URL with its list parameter, select the videos you need, and choose an available audio result for each item before starting the queue.',
                stepsTitle: 'How to download audio from a YouTube playlist',
                steps: [
                    'Open a public playlist you are allowed to save and copy the complete URL with its list parameter.',
                    'Paste the URL and wait for the playlist to expand. Channel pages, private lists, and Watch Later are not valid inputs.',
                    'Select the items you need and choose an available audio result for each one.',
                    'Start the queue. Other items can continue if one entry is unavailable, and a failed task can be retried separately.',
                ],
                featuresTitle: 'Playlist audio workflow',
                features: [
                    'Expands one supported public playlist instead of requiring every watch URL.',
                    'Lets you select only the playlist entries you need.',
                    'Shows audio choices per item when the source returns them.',
                    'Keeps individual failures separate from the rest of the queue.',
                    'Supports folder auto-save in compatible desktop browsers.',
                ],
                faqTitle: 'YouTube playlist audio questions',
                faqs: [
                    {
                        q: 'Can I convert a whole YouTube playlist to MP3?',
                        a: 'You can process a supported public playlist and choose audio for detected entries that expose an audio result. Exact formats depend on each source video.',
                    },
                    {
                        q: 'Can I download audio from only part of a playlist?',
                        a: 'Yes. Select only the entries you need after the playlist expands, then choose their available audio results.',
                    },
                    {
                        q: 'Why does one playlist item have no audio option?',
                        a: 'The video may be unavailable or restricted, or its source result may not expose separate audio. Other eligible items can continue.',
                    },
                    {
                        q: 'Can private or members-only playlists be converted?',
                        a: 'No. The playlist and videos must be publicly accessible without signing in, and you must have permission to save them.',
                    },
                ],
            }),
            ...buildGenericLocales({
                platform: 'YouTube Playlist',
                kind: 'audio',
                contentKey: 'audio',
                keywords: [
                    'youtube playlist to mp3',
                    'youtube playlist audio downloader',
                    'download youtube playlist audio',
                ],
            }),
        },
    },
];

export const seoLandingPages: SeoLandingPage[] = landingPages.map((page) => {
    const platform = socialPlatformForSlug(page.slug);
    if (!platform && !isTiktokLanding(page.slug)) return page;
    return {
        ...page,
        locales: Object.fromEntries(Object.entries(page.locales).map(([lang, content]) =>
            [lang, platform
                ? getSocialDownloadContent(platform, lang, content)
                : { ...content, ...getTiktokLandingContent(page.slug, lang) }],
        )),
    };
});

export const seoLandingSlugs = seoLandingPages.map((page) => page.slug);

export const getSeoLandingPage = (slug: string): SeoLandingPage | undefined =>
    seoLandingPages.find((page) => page.slug === slug);

export const getSeoLandingLocale = (
    page: SeoLandingPage,
    lang: string,
): SeoLandingLocaleContent => {
    const tiktokContent = getTiktokLandingContent(page.slug, lang);
    if (tiktokContent) return { ...(page.locales[lang] ?? page.locales.en), ...tiktokContent };
    // These pages own their content in every locale. Do not reinsert generic
    // capability paragraphs or language-specific template overrides.
    if (socialPlatformForSlug(page.slug)) return page.locales[lang] ?? page.locales.en;
    const priorityLocale = lang === 'de'
        ? dePriorityLandingLocales[page.slug]
        : lang === 'th'
          ? thPriorityLandingLocales[page.slug]
          : undefined;
    const locale = priorityLocale ?? page.locales[lang] ?? page.locales.en;
    const capabilities = getLandingCapabilityContent(page.slug, lang);
    return capabilities ? { ...capabilities, ...locale } : locale;
};
