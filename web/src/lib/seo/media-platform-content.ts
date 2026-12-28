import type { SeoLandingLocaleContent } from './landing-pages';
import { getDownloadEvidence } from './download-evidence';

const okEvidence = getDownloadEvidence('ok')!;
const niconicoEvidence = getDownloadEvidence('niconico')!;
const kugouEvidence = getDownloadEvidence('kugou')!;
const podcastEvidence = getDownloadEvidence('podcast')!;

const reviewedAt = '2026-12-08';

const privacySource = { title: 'FreeSaveVideo privacy policy', href: '/en/about/privacy', note: 'Information processed for online downloads, temporary media handling and operational logs.' };
const supportSource = { title: 'Contact FreeSaveVideo support', href: '/en/support', note: 'Ask about a failed source link or data handling.' };

const enCommon = {
    faqTitle: 'Questions before you save',
    disclaimer: 'Save only public content you own or have permission to download. FreeSaveVideo is independent of the source platform. Private, deleted, paid and DRM-protected media cannot be recovered here.',
};

const handling = {
    title: 'How this download handles your link',
    paragraphs: [
        'The online downloader sends the link you submit to FreeSaveVideo to resolve and deliver the available media. Media can pass through temporary server processing; this is different from converting a local file entirely on your device.',
        'Request metadata may appear in operational or security logs. Avoid submitting confidential links. The privacy policy and support contact below explain how to raise a question about your data or a failed download.',
    ],
};

// ---------------------------------------------------------------- OK.ru

const okEn: SeoLandingLocaleContent = {
    ...enCommon,
    quickAnswer: 'To save a public OK.ru video as MP4, copy the link of one video uploaded to OK (ok.ru/video/ or m.ok.ru/video/), paste it into this form, and save the prepared file. Long videos are read in parts, so a 90-minute upload is practical. Videos that OK only embeds from YouTube or another site, live streams and restricted videos are outside this page.',
    reviewedAt,
    metaTitle: 'OK.ru Video Downloader - Save Odnoklassniki Videos as MP4 | FreeSaveVideo',
    metaDescription: 'Download a public video uploaded to OK.ru (Odnoklassniki) as MP4 from its ok.ru, m.ok.ru or videoembed link. Works for long videos; explains embeds and limits.',
    metaKeywords: ['ok.ru video downloader', 'odnoklassniki video download', 'download ok.ru video mp4', 'm.ok.ru video download'],
    h1: 'OK.ru Video Downloader',
    lede: 'Keep a public Odnoklassniki video as an MP4 for offline viewing. Paste the link to one video uploaded to OK, from the desktop site, the mobile site or an embed.',
    heroTags: ['ok.ru, m.ok.ru and embed links', 'Long videos in MP4', 'Works in your browser'],
    supportedLinksTitle: 'Copy the link to one OK video',
    supportedLinks: [
        { title: 'The video page', description: 'Open the video and copy its ok.ru/video/ address with the numeric video ID.' },
        { title: 'The mobile site', description: 'Links copied from m.ok.ru/video/ in a phone browser are accepted and refer to the same video.' },
        { title: 'An embedded player', description: 'An ok.ru/videoembed/ address from a player on another site works too. Paste the URL itself rather than the iframe HTML.' },
    ],
    stepsTitle: 'Download an OK.ru video as MP4',
    steps: [
        'Open the video on OK, confirm you have permission to save it, and copy its ok.ru/video/ or m.ok.ru/video/ link.',
        'Paste the link above and prepare the download. The highest rendition OK offers publicly is selected for the quality you choose.',
        'Save the ready MP4, then play it to check the picture and sound. Keep the page open until a long video finishes saving.',
    ],
    featuresTitle: 'An OK video you can open offline',
    features: ['Save a public video uploaded to OK.ru as MP4 with its sound.', 'Accepts desktop, mobile and videoembed links.', 'Long uploads are fetched in parts instead of one slow stream.'],
    sections: [
        {
            title: 'When is FreeSaveVideo a good fit for OK.ru?',
            paragraphs: [
                'Use it for one public video that was uploaded to OK itself and that you are allowed to keep: a family recording, a lecture, a cartoon compilation you have rights to watch offline. It accepts links from the full site, the mobile site and embedded players.',
                'Many OK posts only show a YouTube or other external player. Those videos are not hosted by OK, so copy the original source link instead. Groups, albums and whole profiles are not exported as a batch.',
            ],
        },
        {
            title: 'Long OK.ru videos and slow downloads',
            paragraphs: [
                'OK serves a plain download of a video noticeably slower than a download read in parts. FreeSaveVideo reads long OK videos in parts, so a feature-length upload does not stall halfway.',
                'Keep the browser tab open while a large file saves. On a phone, a 500 MB file needs free storage and a stable connection; Wi-Fi is the safer choice.',
            ],
        },
        { title: 'What we checked', paragraphs: [okEvidence.summary, okEvidence.scope] },
        handling,
    ],
    sources: [
        { title: 'OK.ru terms of use', href: 'https://ok.ru/regulations', note: 'The platform rules that apply to content you view and save. Reviewed December 8, 2026.' },
        { title: 'Public OK.ru sample used for our check', href: okEvidence.sourceUrl, note: 'One complete source-file check; see the scope above. This is not an independent review or a success-rate measurement.' },
        privacySource,
        supportSource,
    ],
    faqs: [
        { q: 'How do I download a video from OK.ru?', a: 'Copy the ok.ru/video/ link of one public video uploaded to OK, paste it above, and save the prepared MP4. Mobile m.ok.ru links and videoembed links are accepted too.' },
        { q: 'Why does an OK.ru link say the video is unsupported?', a: 'The post probably shows a player from YouTube or another site rather than a video uploaded to OK. Open the original video and use its own link. Removed, private and age-restricted videos also fail.' },
        { q: 'Can I save OK.ru live streams?', a: 'No. A stream that is still live is not offered as a complete file. Try again after the broadcast ends if OK keeps a recording.' },
        { q: 'What quality will the MP4 have?', a: 'You get the best public rendition OK offers for that video, up to the quality you choose. Our sample was 480p because that was the highest rendition available; the file is not upscaled.' },
        { q: 'Can I download a whole OK group or album?', a: 'No. Paste one video link at a time. This page does not export groups, albums or profiles.' },
    ],
};

const okRu: SeoLandingLocaleContent = {
    faqTitle: 'Вопросы перед сохранением',
    disclaimer: 'Сохраняйте только публичные видео, которые принадлежат вам или которые вам разрешено скачивать. FreeSaveVideo не связан с OK.ru. Приватные, удалённые, платные и защищённые DRM видео здесь не восстановить.',
    quickAnswer: 'Чтобы сохранить публичное видео с OK.ru в MP4, скопируйте ссылку на одно видео, загруженное в Одноклассники (ok.ru/video/ или m.ok.ru/video/), вставьте её в форму и сохраните готовый файл. Длинные видео читаются частями, поэтому даже полуторачасовой ролик скачивается без зависаний. Видео, которые OK лишь встраивает с YouTube или других сайтов, прямые эфиры и закрытые видео не поддерживаются.',
    reviewedAt,
    metaTitle: 'Скачать видео с Одноклассников (OK.ru) в MP4 | FreeSaveVideo',
    metaDescription: 'Скачайте публичное видео, загруженное в Одноклассники, в MP4 по ссылке ok.ru, m.ok.ru или videoembed. Подходит для длинных видео; объясняем ограничения.',
    metaKeywords: ['скачать видео с одноклассников', 'ok.ru скачать видео', 'скачать видео с ok.ru в mp4', 'm.ok.ru скачать видео'],
    h1: 'Скачать видео с Одноклассников',
    lede: 'Сохраните публичное видео из Одноклассников в MP4 для просмотра без интернета. Вставьте ссылку на одно видео, загруженное в OK, с полной версии сайта, мобильной версии или из встроенного плеера.',
    heroTags: ['Ссылки ok.ru, m.ok.ru и videoembed', 'Длинные видео в MP4', 'Работает в браузере'],
    supportedLinksTitle: 'Скопируйте ссылку на одно видео OK',
    supportedLinks: [
        { title: 'Страница видео', description: 'Откройте видео и скопируйте адрес ok.ru/video/ с числовым ID видео.' },
        { title: 'Мобильная версия', description: 'Ссылки m.ok.ru/video/ из браузера на телефоне тоже подходят и ведут на то же видео.' },
        { title: 'Встроенный плеер', description: 'Подойдёт и адрес ok.ru/videoembed/ из плеера на другом сайте. Вставляйте сам адрес, а не HTML-код iframe.' },
    ],
    stepsTitle: 'Как скачать видео с OK.ru в MP4',
    steps: [
        'Откройте видео в Одноклассниках, убедитесь, что вам можно его сохранить, и скопируйте ссылку ok.ru/video/ или m.ok.ru/video/.',
        'Вставьте ссылку в форму выше и подготовьте загрузку. Будет выбрано лучшее публичное качество в пределах выбранного вами.',
        'Сохраните готовый MP4 и проверьте изображение и звук. Не закрывайте страницу, пока длинное видео не сохранится.',
    ],
    featuresTitle: 'Видео из OK для просмотра офлайн',
    features: ['Сохраняет публичное видео, загруженное в OK.ru, в MP4 со звуком.', 'Принимает ссылки полной и мобильной версии, а также videoembed.', 'Длинные видео загружаются частями, а не одним медленным потоком.'],
    sections: [
        {
            title: 'Когда FreeSaveVideo подходит для OK.ru',
            paragraphs: [
                'Используйте форму для одного публичного видео, загруженного в сами Одноклассники, которое вам разрешено сохранить: семейная запись, лекция, сборник мультфильмов для просмотра в дороге. Подходят ссылки с полной версии, мобильной версии и из встроенных плееров.',
                'Многие посты в OK показывают плеер YouTube или другого сайта. Такие видео хранятся не в OK, поэтому скопируйте ссылку на оригинал. Группы, альбомы и профили целиком не выгружаются.',
            ],
        },
        {
            title: 'Длинные видео и медленная загрузка',
            paragraphs: [
                'OK заметно медленнее отдаёт видео одним потоком, чем по частям. FreeSaveVideo читает длинные видео OK частями, поэтому полнометражный ролик не зависает на середине.',
                'Не закрывайте вкладку, пока большой файл сохраняется. На телефоне для файла в 500 МБ нужны свободная память и стабильная сеть; надёжнее использовать Wi-Fi.',
            ],
        },
        {
            title: 'Что мы проверили',
            paragraphs: [
                '8 декабря 2026 года мы полностью получили одно публичное видео, загруженное в OK: MP4 480p длительностью 1 час 30 минут, 580 361 469 байт. Видео H.264 и звук AAC успешно декодировались.',
                'Это была проверка извлечения и полного файла в нашей серверной среде, а не сохранение через сайт и не проверка всех ссылок OK.ru. Встроенные с других сайтов видео, прямые эфиры и закрытые видео в этот сценарий не входят.',
            ],
        },
        {
            title: 'Как обрабатывается ваша ссылка',
            paragraphs: [
                'Онлайн-загрузчик отправляет ссылку в FreeSaveVideo, чтобы найти и передать доступное видео. Медиа может временно проходить через сервер; это не то же самое, что обработка файла только на вашем устройстве.',
                'Метаданные запроса могут попадать в служебные журналы и журналы безопасности. Не отправляйте конфиденциальные ссылки. Политика конфиденциальности и контакт поддержки указаны ниже.',
            ],
        },
    ],
    sources: [
        { title: 'Лицензионное соглашение OK.ru', href: 'https://ok.ru/regulations', note: 'Правила платформы для просматриваемого и сохраняемого контента. Проверено 8 декабря 2026 года.' },
        { title: 'Публичное видео OK.ru из нашей проверки', href: okEvidence.sourceUrl, note: 'Одна полная проверка файла; см. описание выше. Это не независимый обзор и не измерение доли успешных загрузок.' },
        { title: 'Политика конфиденциальности FreeSaveVideo', href: '/en/about/privacy', note: 'Какие данные обрабатываются при онлайн-загрузке и в служебных журналах.' },
        { title: 'Поддержка FreeSaveVideo', href: '/en/support', note: 'Сообщите о неработающей ссылке или задайте вопрос о данных.' },
    ],
    faqs: [
        { q: 'Как скачать видео с Одноклассников?', a: 'Скопируйте ссылку ok.ru/video/ на одно публичное видео, загруженное в OK, вставьте её выше и сохраните готовый MP4. Ссылки m.ok.ru и videoembed тоже подходят.' },
        { q: 'Почему ссылка OK.ru не поддерживается?', a: 'Скорее всего, в посте показан плеер YouTube или другого сайта, а не видео, загруженное в OK. Откройте оригинал и используйте его ссылку. Удалённые, приватные и видео с возрастным ограничением тоже не скачиваются.' },
        { q: 'Можно ли сохранить прямой эфир?', a: 'Нет. Идущий эфир не доступен как готовый файл. Попробуйте после окончания трансляции, если OK сохранит запись.' },
        { q: 'Какое будет качество MP4?', a: 'Лучшее публичное качество, которое OK даёт для этого видео, в пределах выбранного вами. В нашей проверке это было 480p; файл не увеличивается искусственно.' },
        { q: 'Можно ли скачать всю группу или альбом?', a: 'Нет. Вставляйте ссылки по одной. Группы, альбомы и профили целиком не выгружаются.' },
    ],
};

// ---------------------------------------------------------------- Niconico

const niconicoEn: SeoLandingLocaleContent = {
    ...enCommon,
    quickAnswer: 'To save a public Niconico video as MP4, copy its nicovideo.jp/watch/ link (for example sm9), paste it into this form, and save the prepared file. Video and audio are merged into one MP4. Without a premium Niconico account the platform usually offers lower renditions such as 360p, and members-only, paid and live content is outside this page.',
    reviewedAt,
    metaTitle: 'Niconico Video Downloader - Save nicovideo.jp to MP4 | FreeSaveVideo',
    metaDescription: 'Download a public Niconico (nicovideo.jp) video as MP4 from its watch link. Video and audio merged into one file, with honest notes on quality and paid content.',
    metaKeywords: ['niconico video downloader', 'nicovideo download', 'niconico to mp4', 'download nico nico douga video'],
    h1: 'Niconico Video Downloader',
    lede: 'Keep a public Niconico video as one MP4 with its sound. Paste the watch link of a video you are allowed to save, from the desktop or smartphone site.',
    heroTags: ['watch links like sm9', 'Video and audio in one MP4', 'Works in your browser'],
    supportedLinksTitle: 'Copy the link to one Niconico video',
    supportedLinks: [
        { title: 'The watch page', description: 'Open the video and copy its nicovideo.jp/watch/ address, such as watch/sm9 or watch/so followed by digits.' },
        { title: 'The smartphone site', description: 'A sp.nicovideo.jp/watch/ link from a phone browser refers to the same video.' },
        { title: 'An embedded player', description: 'An embed.nicovideo.jp/watch/ address from another site works too. nico.ms short links are not accepted; open them and copy the full watch link.' },
    ],
    stepsTitle: 'Download a Niconico video as MP4',
    steps: [
        'Open the video on Niconico, confirm you have permission to save it, and copy its watch link.',
        'Paste the link above and prepare the download. The separate video and audio streams are combined into one MP4.',
        'Save the ready file, then play it to check the picture and sound. Comments that scroll over the player are not part of the video file.',
    ],
    featuresTitle: 'A Niconico video you can open offline',
    features: ['Save a public Niconico video as MP4 with its sound.', 'Video and audio streams are merged into one file.', 'Accepts desktop, smartphone and embed watch links.'],
    sections: [
        {
            title: 'When is FreeSaveVideo a good fit for Niconico?',
            paragraphs: [
                'Use it for one public video you are allowed to keep, such as your own upload, a freely shared clip or a work whose creator permits offline viewing. The link must open the video for a guest without a Niconico account.',
                'Members-only channel videos, paid videos, live broadcasts and timeshift recordings require access that this page does not use. For those, use Niconico itself.',
            ],
        },
        {
            title: 'Why is my Niconico download only 360p?',
            paragraphs: [
                'Niconico decides which renditions a viewer receives. Without a premium account, guests are usually offered lower renditions, and FreeSaveVideo saves what is publicly offered rather than upscaling it.',
                'Choosing a higher quality in the settings does not unlock renditions that Niconico does not offer publicly. Our sample check returned a 360p file for this reason.',
            ],
        },
        { title: 'What we checked', paragraphs: [niconicoEvidence.summary, niconicoEvidence.scope] },
        handling,
    ],
    sources: [
        { title: 'Niconico terms of use', href: 'https://account.nicovideo.jp/rules/account', note: 'The platform rules for viewing and using content. Reviewed December 8, 2026.' },
        { title: 'Public Niconico sample used for our check', href: niconicoEvidence.sourceUrl, note: 'One complete source-file check; see the scope above. This is not an independent review or a success-rate measurement.' },
        privacySource,
        supportSource,
    ],
    faqs: [
        { q: 'How do I download a video from Niconico?', a: 'Copy the nicovideo.jp/watch/ link of one public video, paste it above, and save the prepared MP4. Smartphone and embed watch links are accepted too.' },
        { q: 'Why is the downloaded Niconico video low quality?', a: 'Niconico usually offers guests lower renditions than premium members. FreeSaveVideo saves the best rendition publicly offered for that video and does not upscale it.' },
        { q: 'Can I save paid, members-only or live Niconico content?', a: 'No. Content that needs a purchase, a channel membership or an active broadcast is outside this page.' },
        { q: 'Are the scrolling comments included?', a: 'No. The MP4 contains the video and its sound. Comments drawn over the Niconico player are not part of the file.' },
        { q: 'Do nico.ms short links work?', a: 'Not directly. Open the short link in your browser, then copy the full nicovideo.jp/watch/ address and paste that.' },
    ],
};

const niconicoJa: SeoLandingLocaleContent = {
    faqTitle: '保存する前によくある質問',
    disclaimer: '保存できるのは、ご自身の動画か保存が許可された公開動画だけです。FreeSaveVideo はニコニコとは無関係のサービスです。非公開・削除済み・有料・DRM で保護された動画は取得できません。',
    quickAnswer: 'ニコニコの公開動画を MP4 で保存するには、nicovideo.jp/watch/ のリンク（例: sm9）をコピーしてこのフォームに貼り付け、準備ができたファイルを保存します。映像と音声は 1 つの MP4 にまとめられます。プレミアム会員でない場合、ニコニコが提供する画質は 360p などの低めの画質になることが多く、チャンネル会員限定・有料・生放送のコンテンツは対象外です。',
    reviewedAt,
    metaTitle: 'ニコニコ動画ダウンローダー - nicovideo を MP4 で保存 | FreeSaveVideo',
    metaDescription: 'ニコニコ動画（nicovideo.jp）の公開動画を watch リンクから MP4 で保存。映像と音声を 1 ファイルに結合し、画質や有料コンテンツの制限も正直に説明します。',
    metaKeywords: ['ニコニコ動画 ダウンロード', 'ニコニコ 保存', 'nicovideo ダウンロード', 'ニコニコ mp4 変換'],
    h1: 'ニコニコ動画ダウンローダー',
    lede: 'ニコニコの公開動画を音声付きの MP4 として保存できます。保存が許可された動画の watch リンクを、PC 版またはスマートフォン版から貼り付けてください。',
    heroTags: ['sm9 などの watch リンク', '映像と音声を 1 つの MP4 に', 'ブラウザだけで完結'],
    supportedLinksTitle: '1 本の動画のリンクをコピー',
    supportedLinks: [
        { title: '視聴ページ', description: '動画を開き、watch/sm9 や watch/so に数字が続く nicovideo.jp/watch/ のアドレスをコピーします。' },
        { title: 'スマートフォン版', description: 'スマートフォンのブラウザでコピーした sp.nicovideo.jp/watch/ のリンクも同じ動画として扱われます。' },
        { title: '埋め込みプレーヤー', description: '他サイトの embed.nicovideo.jp/watch/ のアドレスも使えます。nico.ms の短縮リンクは非対応なので、開いてから正式な watch リンクをコピーしてください。' },
    ],
    stepsTitle: 'ニコニコ動画を MP4 で保存する手順',
    steps: [
        'ニコニコで動画を開き、保存してよい動画か確認してから watch リンクをコピーします。',
        '上のフォームにリンクを貼り付けてダウンロードを準備します。別々の映像と音声が 1 つの MP4 に結合されます。',
        '準備ができたファイルを保存し、再生して映像と音声を確認します。プレーヤー上を流れるコメントは動画ファイルに含まれません。',
    ],
    featuresTitle: 'オフラインで見られるニコニコ動画',
    features: ['ニコニコの公開動画を音声付きの MP4 で保存。', '映像と音声のストリームを 1 ファイルに結合。', 'PC 版・スマートフォン版・埋め込みの watch リンクに対応。'],
    sections: [
        {
            title: 'FreeSaveVideo がニコニコに向いている場面',
            paragraphs: [
                'ご自身の投稿、自由に共有されているクリップ、投稿者がオフライン視聴を認めている作品など、保存が許可された公開動画 1 本に使ってください。ニコニコのアカウントなしで再生できるリンクである必要があります。',
                'チャンネル会員限定動画、有料動画、生放送、タイムシフトはこのページでは扱いません。それらはニコニコ公式の機能をご利用ください。',
            ],
        },
        {
            title: '保存した動画が 360p になるのはなぜ？',
            paragraphs: [
                'どの画質を配信するかはニコニコが決めます。プレミアム会員でない視聴者には低めの画質が提供されることが多く、FreeSaveVideo は公開されている画質をそのまま保存し、アップスケールはしません。',
                '設定で高画質を選んでも、ニコニコが公開していない画質は取得できません。私たちのサンプル検証でも、この理由で 360p のファイルになりました。',
            ],
        },
        {
            title: '私たちが確認したこと',
            paragraphs: [
                '2026 年 12 月 8 日、ニコニコの公開動画（sm9）を 1 本、完全に取得しました。長さ 5 分 20 秒、360p の MP4（16,411,095 バイト）で、映像と音声のストリームを結合したものです。どちらも正常にデコードできました。',
                'これはニコニコのアカウントを使わずに、当社の本番サーバー環境で行った抽出と完全ファイルの確認であり、サイト経由の保存やすべての動画を検証したものではありません。会員限定・有料・生放送のコンテンツは対象外です。',
            ],
        },
        {
            title: 'リンクの取り扱いについて',
            paragraphs: [
                'オンラインダウンローダーは、送信されたリンクを FreeSaveVideo に送り、利用可能なメディアを取得して届けます。メディアは一時的にサーバーを経由することがあり、端末内だけで変換する方式とは異なります。',
                'リクエストのメタデータが運用ログやセキュリティログに残る場合があります。機密性の高いリンクは送信しないでください。プライバシーポリシーとサポート窓口は下記をご覧ください。',
            ],
        },
    ],
    sources: [
        { title: 'ニコニコ 利用規約', href: 'https://account.nicovideo.jp/rules/account', note: '視聴とコンテンツ利用に関するプラットフォームの規約。2026 年 12 月 8 日に確認。' },
        { title: '検証に使ったニコニコの公開動画', href: niconicoEvidence.sourceUrl, note: '完全ファイルの検証 1 件です。範囲は上記のとおりで、第三者レビューや成功率の測定ではありません。' },
        { title: 'FreeSaveVideo プライバシーポリシー', href: '/en/about/privacy', note: 'オンラインダウンロード、一時的なメディア処理、運用ログで扱う情報。' },
        { title: 'FreeSaveVideo サポート', href: '/en/support', note: '失敗したリンクやデータの扱いについて問い合わせできます。' },
    ],
    faqs: [
        { q: 'ニコニコ動画を保存するには？', a: '公開動画 1 本の nicovideo.jp/watch/ リンクをコピーして上に貼り付け、準備ができた MP4 を保存します。スマートフォン版や埋め込みの watch リンクも使えます。' },
        { q: '保存した動画の画質が低いのはなぜ？', a: 'ニコニコは、プレミアム会員でない視聴者には低めの画質を提供することが多いためです。FreeSaveVideo はその動画で公開されている最良の画質を保存し、アップスケールはしません。' },
        { q: '有料・会員限定・生放送のコンテンツは保存できますか？', a: 'できません。購入、チャンネル会員、配信中の放送が必要なコンテンツはこのページの対象外です。' },
        { q: '流れるコメントも保存されますか？', a: 'いいえ。MP4 に含まれるのは映像と音声です。ニコニコのプレーヤー上に描画されるコメントはファイルに含まれません。' },
        { q: 'nico.ms の短縮リンクは使えますか？', a: 'そのままでは使えません。ブラウザで短縮リンクを開き、正式な nicovideo.jp/watch/ のアドレスをコピーして貼り付けてください。' },
    ],
};

// ---------------------------------------------------------------- Kugou

const kugouZh: SeoLandingLocaleContent = {
    faqTitle: '保存前的常见问题',
    disclaimer: '请只保存你拥有或已获授权下载的公开内容。FreeSaveVideo 与酷狗音乐无关。VIP 专享、付费、已下架及受 DRM 保护的歌曲无法在这里获取。',
    quickAnswer: '要把酷狗音乐里可免费播放的歌曲保存为 MP3，复制单曲页链接（kugou.com/mixsong/ 开头），粘贴到本页表单，然后保存生成的文件。本页不会解锁 VIP 专享或付费歌曲，这类歌曲会直接提示失败，而不是返回一段试听片段。歌单、专辑和歌手主页也不支持批量导出。',
    reviewedAt,
    metaTitle: '酷狗音乐下载 - 免费歌曲保存为 MP3 | FreeSaveVideo',
    metaDescription: '粘贴酷狗音乐单曲页链接（kugou.com/mixsong/ 或手机版 m.kugou.com），把可免费播放的歌曲保存为 MP3，离线也能听。本页说明支持的链接格式、VIP 和付费歌曲的限制，以及手机上怎么保存。',
    metaKeywords: ['酷狗音乐下载', '酷狗歌曲下载mp3', '酷狗音乐链接下载', 'kugou mp3 下载'],
    h1: '酷狗音乐下载',
    lede: '把酷狗音乐中可免费播放的歌曲保存为 MP3，离线也能听。粘贴一首歌的单曲页链接即可，电脑版和手机版链接都可以。',
    heroTags: ['单曲页链接', '保存为 MP3', '浏览器内完成'],
    supportedLinksTitle: '复制一首歌的链接',
    supportedLinks: [
        { title: '电脑版单曲页', description: '在酷狗网页版打开歌曲，复制 kugou.com/mixsong/ 开头、以 .html 结尾的地址。' },
        { title: '手机版单曲页', description: '手机浏览器里 m.kugou.com/mixsong/ 开头的同一首歌链接也可以使用。' },
    ],
    stepsTitle: '把酷狗歌曲保存为 MP3',
    steps: [
        '在酷狗打开歌曲，确认它可以免费播放且你有权保存，然后复制单曲页链接。',
        '把链接粘贴到上方表单并开始处理。可免费播放的歌曲会生成完整的 MP3。',
        '保存生成的文件，播放一遍确认是完整歌曲。处理完成前请不要关闭页面。',
    ],
    featuresTitle: '可以离线播放的酷狗歌曲',
    features: ['把酷狗可免费播放的歌曲保存为完整 MP3。', '支持电脑版和手机版单曲页链接。', 'VIP 专享歌曲会明确提示失败，不会拿试听片段冒充完整歌曲。'],
    sections: [
        {
            title: '什么情况下适合用 FreeSaveVideo 保存酷狗歌曲',
            paragraphs: [
                '适合保存一首可免费播放、你有权离线收听的歌曲，例如通勤路上想听的公开歌曲。只需粘贴单曲页链接，不需要安装客户端。',
                '酷狗上许多热门歌曲需要 VIP 或单曲购买。这些歌曲不在本页范围内，请使用酷狗官方客户端的下载功能。',
            ],
        },
        {
            title: '为什么有些酷狗歌曲提示无法下载',
            paragraphs: [
                '同一个榜单里，有的歌曲免费，有的需要 VIP。需要 VIP 的歌曲不会返回可播放的完整文件，本页会直接提示失败。',
                '歌曲下架、地区限制或链接不是单曲页时也会失败。请重新打开歌曲页面，复制 mixsong 开头的单曲链接再试。',
            ],
        },
        {
            title: '我们实际检查了什么',
            paragraphs: [
                '2026 年 12 月 8 日，我们完整获取了一首酷狗音乐中可免费播放的歌曲：时长 4 分 6 秒的 MP3，大小 3,950,756 字节，解码正常。同一次检查中，从酷狗首页选取的 6 首歌里有 2 首因需要 VIP 而没有返回可播放的文件。',
                '这是在我们生产服务器环境中进行的提取和完整文件检查，并非通过网站完成的保存，也不是成功率统计。VIP 专享和付费歌曲不会被解锁，会直接失败而不是返回试听片段。',
            ],
        },
        {
            title: '你的链接会如何被处理',
            paragraphs: [
                '在线下载会把你提交的链接发送给 FreeSaveVideo，用于解析并交付可获取的音频。音频可能临时经过服务器处理，这与完全在本机转换文件不同。',
                '请求的元数据可能出现在运行日志或安全日志中。请不要提交保密链接。隐私政策和客服联系方式见下方。',
            ],
        },
    ],
    sources: [
        { title: '酷狗用户服务协议', href: 'https://www.kugou.com/about/protocol.html', note: '平台关于内容使用的规则。2026 年 12 月 8 日查阅。' },
        { title: '我们检查用的酷狗公开歌曲', href: kugouEvidence.sourceUrl, note: '一次完整文件检查，范围见上文。不是第三方评测，也不是成功率统计。' },
        { title: 'FreeSaveVideo 隐私政策', href: '/en/about/privacy', note: '在线下载、临时媒体处理和运行日志中涉及的信息。' },
        { title: '联系 FreeSaveVideo 客服', href: '/en/support', note: '反馈失败的链接或咨询数据处理问题。' },
    ],
    faqs: [
        { q: '怎么把酷狗歌曲下载成 MP3？', a: '复制一首可免费播放歌曲的 kugou.com/mixsong/ 单曲页链接，粘贴到上方，保存生成的 MP3 即可。手机版 m.kugou.com 链接也可以。' },
        { q: '酷狗 VIP 歌曲可以下载吗？', a: '不可以。需要 VIP 或单曲购买的歌曲不在本页范围内，会直接提示失败。请使用酷狗官方客户端的下载功能。' },
        { q: '下载到的会是试听片段吗？', a: '不会。本页只交付可免费播放歌曲的完整文件；如果酷狗只提供试听，本页会提示失败，不会把片段当作完整歌曲。' },
        { q: '可以批量下载歌单或专辑吗？', a: '不可以。请一次粘贴一首歌的单曲页链接。歌单、专辑和歌手主页不支持批量导出。' },
        { q: '手机上保存的 MP3 在哪里？', a: '在 iPhone 上，请到浏览器下载列表或"文件"App 查看；在安卓手机上，请到"下载"文件夹查看。音乐 App 不一定会自动识别新文件。' },
    ],
};

const kugouEn: SeoLandingLocaleContent = {
    ...enCommon,
    quickAnswer: 'To save a free-to-play Kugou Music track as MP3, copy the song page link (kugou.com/mixsong/), paste it into this form, and save the prepared file. This page does not unlock VIP-only or paid tracks; those fail instead of returning a short preview. Playlists, albums and artist pages are not exported in bulk.',
    reviewedAt,
    metaTitle: 'Kugou Music Downloader - Save Free Kugou Songs as MP3 | FreeSaveVideo',
    metaDescription: 'Paste a Kugou Music song link to save a free-to-play track as MP3. Explains accepted links, VIP-only limits and saving on your phone.',
    metaKeywords: ['kugou music downloader', 'kugou mp3 download', 'download kugou song', 'kugou to mp3'],
    h1: 'Kugou Music Downloader',
    lede: 'Keep a free-to-play Kugou Music track as an MP3 for offline listening. Paste the song page link from the desktop or mobile site.',
    heroTags: ['Song page links', 'Saved as MP3', 'Works in your browser'],
    supportedLinksTitle: 'Copy the link to one song',
    supportedLinks: [
        { title: 'The desktop song page', description: 'Open the song on the Kugou website and copy its kugou.com/mixsong/ address ending in .html.' },
        { title: 'The mobile song page', description: 'An m.kugou.com/mixsong/ link to the same song from a phone browser works too.' },
    ],
    stepsTitle: 'Save a Kugou song as MP3',
    steps: [
        'Open the song on Kugou, confirm it is free to play and that you may keep it, and copy the song page link.',
        'Paste the link above and prepare the download. A free-to-play track is delivered as a complete MP3.',
        'Save the ready file and play it to confirm it is the full song. Keep the page open until saving finishes.',
    ],
    featuresTitle: 'A Kugou song you can play offline',
    features: ['Save a free-to-play Kugou track as a complete MP3.', 'Accepts desktop and mobile song page links.', 'VIP-only tracks fail clearly instead of returning a preview clip.'],
    sections: [
        {
            title: 'When is FreeSaveVideo a good fit for Kugou?',
            paragraphs: [
                'Use it for one free-to-play song you are allowed to keep for offline listening. Paste the song page link; no desktop client is needed.',
                'Many popular Kugou tracks require VIP access or a single-track purchase. Those are outside this page; use the official Kugou app to download them.',
            ],
        },
        {
            title: 'Why do some Kugou songs fail?',
            paragraphs: [
                'Within the same chart, some songs are free and others need VIP access. VIP-only songs do not return a complete playable file, so this page reports a failure.',
                'Removed songs, regional restrictions and links that are not song pages also fail. Reopen the song and copy its mixsong link again.',
            ],
        },
        { title: 'What we checked', paragraphs: [kugouEvidence.summary, kugouEvidence.scope] },
        handling,
    ],
    sources: [
        { title: 'Kugou user service agreement', href: 'https://www.kugou.com/about/protocol.html', note: 'The platform rules for using its content (Chinese). Reviewed December 8, 2026.' },
        { title: 'Public Kugou sample used for our check', href: kugouEvidence.sourceUrl, note: 'One complete source-file check; see the scope above. This is not an independent review or a success-rate measurement.' },
        privacySource,
        supportSource,
    ],
    faqs: [
        { q: 'How do I download a Kugou song as MP3?', a: 'Copy the kugou.com/mixsong/ link of one free-to-play song, paste it above, and save the prepared MP3. Mobile m.kugou.com links work too.' },
        { q: 'Can I download Kugou VIP songs?', a: 'No. Songs that need VIP access or a purchase are outside this page and fail. Use the official Kugou app for those.' },
        { q: 'Will I get a short preview instead of the full song?', a: 'No. This page delivers only the complete file of a free-to-play song. If Kugou offers only a preview, the request fails rather than passing off a clip as the song.' },
        { q: 'Can I download a whole playlist or album?', a: 'No. Paste one song page link at a time. Playlists, albums and artist pages are not exported in bulk.' },
        { q: 'Where does the MP3 go on my phone?', a: 'On iPhone, check the browser downloads list and the Files app. On Android, check Downloads. A music app may not pick up the new file automatically.' },
    ],
};

// ---------------------------------------------------------------- Podcast

const podcastEn: SeoLandingLocaleContent = {
    ...enCommon,
    quickAnswer: 'To download podcast episodes as MP3, paste an Apple Podcasts show link or the show\'s public RSS feed URL into this form. A show expands into its episode list (up to the 500 newest episodes), and you pick the episodes to save. This works for podcasts that publish a public RSS feed; Apple Podcasts subscription, subscriber-only and Spotify-exclusive episodes are outside this page.',
    reviewedAt,
    metaTitle: 'Podcast Downloader - Save Apple Podcasts & RSS Episodes as MP3 | FreeSaveVideo',
    metaDescription: 'Download podcast episodes as MP3 from an Apple Podcasts link or public RSS feed. Expand a show into its episode list and save the episodes you choose.',
    metaKeywords: ['podcast downloader', 'download apple podcasts episode', 'podcast to mp3', 'rss podcast download', 'download podcast episodes'],
    h1: 'Podcast Downloader',
    lede: 'Save podcast episodes as audio files for offline listening. Paste an Apple Podcasts link or a public RSS feed, choose episodes from the list, and keep them on any device.',
    heroTags: ['Apple Podcasts and RSS feeds', 'Episode list up to 500', 'Works in your browser'],
    supportedLinksTitle: 'Paste a show page or a feed',
    supportedLinks: [
        { title: 'An Apple Podcasts show page', description: 'Copy the podcasts.apple.com/…/podcast/…/id address of a show. Its public feed is expanded into a list of episodes.' },
        { title: 'A public RSS feed', description: 'Paste the show\'s feed URL, typically ending in .xml or .rss or listed on the show\'s website as "RSS".' },
    ],
    stepsTitle: 'Download podcast episodes as MP3',
    steps: [
        'Copy the Apple Podcasts link or the public RSS feed URL of a show you are allowed to keep offline.',
        'Paste it above. The show expands into its episode list, newest first, up to 500 episodes.',
        'Choose the episodes you want and save them. Play one file to check that the whole episode was saved.',
    ],
    featuresTitle: 'Episodes you can play anywhere',
    features: ['Expand an Apple Podcasts show or RSS feed into its episode list.', 'Save the episodes you choose as the audio files the publisher provides.', 'Keep listening offline without a podcast app.'],
    sections: [
        {
            title: 'When is FreeSaveVideo a good fit for podcasts?',
            paragraphs: [
                'Use it to keep episodes of a public podcast on a device that has no podcast app, to archive a show you produce, or to listen offline on a long trip. The audio comes from the publisher\'s own feed.',
                'Your podcast app can already download episodes for offline listening inside that app. Choose this page when you need the audio file itself.',
            ],
        },
        {
            title: 'Which podcasts will not work?',
            paragraphs: [
                'Episodes sold through Apple Podcasts subscriptions, private subscriber feeds and Spotify-exclusive shows do not publish a public file. They are outside this page.',
                'Very large catalogues are cut to the 500 newest episodes. For an older episode, check the publisher\'s website.',
            ],
        },
        { title: 'What we checked', paragraphs: [podcastEvidence.summary, podcastEvidence.scope] },
        handling,
    ],
    sources: [
        { title: 'Apple Podcasts: podcast requirements', href: 'https://podcasters.apple.com/support/823-podcast-requirements', note: 'Apple\'s requirements for the public RSS feed that a show page is built on. Reviewed December 8, 2026.' },
        { title: 'RSS 2.0 specification', href: 'https://www.rssboard.org/rss-specification', note: 'Defines the enclosure element that links each episode to its audio file.' },
        { title: 'Public podcast sample used for our check', href: podcastEvidence.sourceUrl, note: 'One show expansion and one complete episode check; see the scope above. This is not an independent review or a success-rate measurement.' },
        privacySource,
        supportSource,
    ],
    faqs: [
        { q: 'How do I download an Apple Podcasts episode as MP3?', a: 'Paste the Apple Podcasts show link above. The show expands into its episode list; choose the episode and save it. The file is the audio the publisher provides, usually MP3.' },
        { q: 'Can I download every episode of a podcast at once?', a: 'You can choose several episodes from the expanded list. The list holds up to the 500 newest episodes of a show.' },
        { q: 'Can I download Spotify podcasts?', a: 'Spotify-exclusive shows do not publish a public feed, so they are outside this page. If the same show is also on Apple Podcasts or has an RSS feed, use that link.' },
        { q: 'Why does a paid or subscriber podcast fail?', a: 'Apple Podcasts subscription episodes and private subscriber feeds are not public. Only episodes listed in a public feed can be saved here.' },
        { q: 'Where do I find a podcast\'s RSS feed?', a: 'Check the show\'s website for an "RSS" link, or simply paste the Apple Podcasts show page, which is built on the same public feed.' },
    ],
};

const podcastZh: SeoLandingLocaleContent = {
    faqTitle: '保存前的常见问题',
    disclaimer: '请只保存你拥有或已获授权下载的公开内容。FreeSaveVideo 与各播客平台无关。付费订阅、私密订阅源和平台独占的节目无法在这里获取。',
    quickAnswer: '要把播客单集保存为 MP3，把 Apple Podcasts 节目链接或节目的公开 RSS 订阅地址粘贴到本页表单。节目会展开为单集列表（最多最新 500 集），你可以挑选要保存的单集。适用于发布公开 RSS 的播客；Apple Podcasts 付费订阅、私密订阅源和 Spotify 独占节目不在范围内。',
    reviewedAt,
    metaTitle: '播客下载 - Apple Podcasts 与 RSS 单集保存为 MP3 | FreeSaveVideo',
    metaDescription: '粘贴 Apple Podcasts 节目链接或公开 RSS 订阅地址，把节目展开为单集列表（最多最新 500 集），勾选需要的单集保存为 MP3，离线也能听。适用于发布公开 RSS 的播客。',
    metaKeywords: ['播客下载', 'apple podcasts 下载', '播客 mp3 下载', 'rss 播客下载'],
    h1: '播客下载',
    lede: '把播客单集保存为音频文件，离线也能听。粘贴 Apple Podcasts 链接或公开 RSS 订阅地址，从列表中选择单集，保存到任意设备。',
    heroTags: ['Apple Podcasts 与 RSS', '单集列表最多 500 集', '浏览器内完成'],
    supportedLinksTitle: '粘贴节目页或订阅地址',
    supportedLinks: [
        { title: 'Apple Podcasts 节目页', description: '复制 podcasts.apple.com 上节目的地址（含 id 数字）。公开订阅源会被展开成单集列表。' },
        { title: '公开 RSS 订阅地址', description: '粘贴节目的订阅地址，通常以 .xml 或 .rss 结尾，或在节目官网标注为"RSS"。' },
    ],
    stepsTitle: '把播客单集保存为 MP3',
    steps: [
        '复制你有权离线收听的节目的 Apple Podcasts 链接或公开 RSS 订阅地址。',
        '粘贴到上方。节目会按从新到旧展开为单集列表，最多 500 集。',
        '选择想要的单集并保存。播放其中一个文件，确认整集都已保存。',
    ],
    featuresTitle: '随处可听的播客单集',
    features: ['把 Apple Podcasts 节目或 RSS 订阅源展开为单集列表。', '把选中的单集保存为发布者提供的音频文件。', '不装播客 App 也能离线收听。'],
    sections: [
        {
            title: '什么情况下适合用 FreeSaveVideo 下载播客',
            paragraphs: [
                '适合在没有播客 App 的设备上保存公开节目、归档你自己制作的节目，或在长途旅行中离线收听。音频直接来自发布者自己的订阅源。',
                '播客 App 本身也能在 App 内离线下载。需要拿到音频文件本身时，再使用本页。',
            ],
        },
        {
            title: '哪些播客无法下载',
            paragraphs: [
                '通过 Apple Podcasts 付费订阅出售的单集、私密订阅源和 Spotify 独占节目不提供公开文件，不在本页范围内。',
                '节目单集很多时，只展开最新的 500 集。需要更早的单集，请查看发布者官网。',
            ],
        },
        {
            title: '我们实际检查了什么',
            paragraphs: [
                '2026 年 12 月 8 日，一个 Apple Podcasts 节目页通过其公开 RSS 订阅源展开为单集列表（上限为最新 500 集）。我们完整获取了最新一集：时长 45 分 39 秒的 MP3，大小 55,199,313 字节，解码正常。',
                '这是在我们生产服务器环境中进行的提取和完整文件检查，并非通过网站完成的保存。它适用于发布公开 RSS 的播客；付费订阅、Apple Podcasts 订阅专享和 Spotify 独占单集不在范围内。',
            ],
        },
        {
            title: '你的链接会如何被处理',
            paragraphs: [
                '在线下载会把你提交的链接发送给 FreeSaveVideo，用于解析并交付可获取的音频。音频可能临时经过服务器处理，这与完全在本机转换文件不同。',
                '请求的元数据可能出现在运行日志或安全日志中。请不要提交保密链接。隐私政策和客服联系方式见下方。',
            ],
        },
    ],
    sources: [
        { title: 'Apple Podcasts：播客要求', href: 'https://podcasters.apple.com/support/823-podcast-requirements', note: 'Apple 对节目页所依据的公开 RSS 订阅源的要求（英文）。2026 年 12 月 8 日查阅。' },
        { title: 'RSS 2.0 规范', href: 'https://www.rssboard.org/rss-specification', note: '定义了指向每集音频文件的 enclosure 元素（英文）。' },
        { title: '我们检查用的公开播客', href: podcastEvidence.sourceUrl, note: '一次节目展开和一集完整文件检查，范围见上文。不是第三方评测，也不是成功率统计。' },
        { title: 'FreeSaveVideo 隐私政策', href: '/en/about/privacy', note: '在线下载、临时媒体处理和运行日志中涉及的信息。' },
        { title: '联系 FreeSaveVideo 客服', href: '/en/support', note: '反馈失败的链接或咨询数据处理问题。' },
    ],
    faqs: [
        { q: '怎么把 Apple Podcasts 单集下载成 MP3？', a: '把 Apple Podcasts 节目链接粘贴到上方，节目会展开为单集列表，选择单集并保存即可。文件是发布者提供的音频，通常是 MP3。' },
        { q: '可以一次下载整个播客的所有单集吗？', a: '可以从展开的列表中选择多集。列表最多包含节目最新的 500 集。' },
        { q: '可以下载 Spotify 播客吗？', a: 'Spotify 独占节目没有公开订阅源，不在本页范围内。如果同一节目也上架了 Apple Podcasts 或有 RSS 订阅源，请使用那个链接。' },
        { q: '为什么付费或订阅制播客会失败？', a: 'Apple Podcasts 付费订阅单集和私密订阅源都不是公开内容。只有公开订阅源中列出的单集可以在这里保存。' },
        { q: '在哪里找到播客的 RSS 订阅地址？', a: '在节目官网查找"RSS"链接，或直接粘贴 Apple Podcasts 节目页，它基于同一个公开订阅源。' },
    ],
};

export const mediaPlatformContent = {
    ok: { en: okEn, ru: okRu },
    niconico: { en: niconicoEn, ja: niconicoJa },
    kugou: { zh: kugouZh, en: kugouEn },
    podcast: { en: podcastEn, zh: podcastZh },
};
