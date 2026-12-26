import type { DownloadPlatform } from './platform-download-landings';

/** Accept one specific source page, never arbitrary hosts, feeds or media URLs. */
export function parsePlatformDownloadInput(platform: DownloadPlatform, input: string): string | null {
    const matches = input.trim().match(/https?:\/\/[^\s<>"']+/gi) ?? [];
    if (matches.length !== 1) return null;
    try {
        const url = new URL(matches[0]);
        if (url.username || url.password || url.port) return null;
        const host = url.hostname.toLowerCase();
        const path = url.pathname;
        let valid = false;
        switch (platform) {
            case 'loom':
                valid = ['loom.com', 'www.loom.com'].includes(host)
                    && /^\/(?:share|embed)\/(?:[a-z0-9_-]+-)?[a-f0-9]{32}\/?$/i.test(path);
                break;
            case 'tumblr': {
                const blog = '[a-z0-9][a-z0-9-]{0,62}';
                const post = '[0-9]{1,24}';
                const suffix = '(?:/[^/]+)?/?';
                valid = (['tumblr.com', 'www.tumblr.com'].includes(host)
                    && new RegExp(`^/(?:blog/view/)?${blog}/${post}${suffix}$`, 'i').test(path))
                    || (new RegExp(`^${blog}\\.tumblr\\.com$`, 'i').test(host)
                        && !['www.tumblr.com', 'assets.tumblr.com', 'media.tumblr.com', 'static.tumblr.com'].includes(host)
                        && new RegExp(`^/post/${post}${suffix}$`, 'i').test(path));
                break;
            }
            case 'rutube':
                valid = ['rutube.ru', 'www.rutube.ru'].includes(host)
                    && /^\/(?:video|shorts|play\/embed)\/[a-f0-9]{32}\/?$/i.test(path);
                break;
            case 'bluesky':
                valid = ['bsky.app', 'www.bsky.app'].includes(host)
                    && /^\/profile\/(?:[a-z0-9.-]{1,128}|did:(?:plc|web):[a-z0-9._:%-]{1,110})\/post\/[a-z0-9]{1,128}\/?$/i.test(path);
                break;
            case 'vk':
                valid = ['vk.com', 'vk.ru', 'vkvideo.ru', 'www.vk.com', 'www.vk.ru', 'www.vkvideo.ru', 'm.vk.com', 'm.vk.ru', 'm.vkvideo.ru'].includes(host)
                    && /^\/(?:video|clip)-?[0-9]{1,10}_[0-9]{1,10}(?:_[a-z0-9]{1,18})?\/?$/i.test(path);
                break;
            case 'threads':
                valid = ['threads.com', 'threads.net', 'www.threads.com', 'www.threads.net'].includes(host)
                    && /^\/(?:@[a-z0-9._]{1,64}\/post|t|share)\/[a-z0-9_-]{1,64}\/?$/i.test(path);
                break;
            case 'streamable':
                valid = ['streamable.com', 'www.streamable.com'].includes(host)
                    && /^\/(?:[eos]\/)?[a-z0-9]{1,6}\/?$/i.test(path)
                    && !/^\/(?:login|signup|upload|videos|terms|about|blog|help)\/?$/i.test(path);
                break;
            case 'twitch':
                valid = (host === 'clips.twitch.tv' && /^\/[a-z0-9_-]{1,100}\/?$/i.test(path) && !/^\/embed\/?$/i.test(path))
                    || (['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'].includes(host)
                        && /^\/[a-z0-9_]{1,25}\/clip\/[a-z0-9_-]{1,100}\/?$/i.test(path));
                break;
            case 'ok':
                // m.ok.ru links refer to the same video as ok.ru.
                valid = ['ok.ru', 'www.ok.ru', 'm.ok.ru'].includes(host)
                    && /^\/(?:video|videoembed)\/[0-9]{1,20}\/?$/i.test(path);
                break;
            case 'niconico':
                valid = ['nicovideo.jp', 'www.nicovideo.jp', 'sp.nicovideo.jp', 'embed.nicovideo.jp'].includes(host)
                    && /^\/watch\/[a-z]{0,2}[0-9]{1,12}\/?$/i.test(path);
                break;
            case 'kugou':
                valid = ['kugou.com', 'www.kugou.com', 'm.kugou.com'].includes(host)
                    && /^\/mixsong\/[a-z0-9]{1,32}\.html$/i.test(path);
                break;
            case 'podcast':
                // Apple Podcasts show pages, or a public feed URL.
                valid = (host === 'podcasts.apple.com' && /^\/(?:[a-z]{2}\/)?podcast\/(?:[^/]+\/)?id[0-9]{1,15}\/?$/i.test(path))
                    || /\.(?:xml|rss|atom)$/i.test(path);
                break;
            case 'youtube-long': {
                // One video only: playlist and tracking parameters are dropped.
                const id = host === 'youtu.be' ? path.match(/^\/([\w-]{11})\/?$/)?.[1]
                    : !['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host) ? undefined
                        : /^\/watch\/?$/.test(path) ? url.searchParams.get('v')?.match(/^[\w-]{11}$/)?.[0]
                            : path.match(/^\/live\/([\w-]{11})\/?$/)?.[1];
                return id ? `https://www.youtube.com/watch?v=${id}` : null;
            }
            case 'cctv':
                // Mirrors the API pattern `:year/:month/:day/:id.shtml` on any
                // cctv.com / cctv.cn subdomain and on 12371.cn.
                valid = /^(?:[a-z0-9-]+\.)*(?:cctv\.com|cctv\.cn|12371\.cn)$/i.test(host)
                    && /^\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9_-]{1,64}\.shtml$/i.test(path);
                break;
        }
        if (!valid) return null;
        url.protocol = 'https:';
        url.hash = '';
        return url.toString();
    } catch {
        return null;
    }
}

export const getPlatformFormKind = (platform: string): 'video' | 'audio' =>
    ['kugou', 'podcast'].includes(platform) ? 'audio' : 'video';

export function getPlatformFormCopy(lang: string, kind: 'video' | 'audio' = 'video') {
    if (lang === 'zh') return {
        label: kind === 'audio' ? '歌曲或节目页面链接' : '视频页面链接', action: '解析并下载', busy: '解析中…',
        invalid: '请粘贴一个具体视频页面的完整链接。频道首页、栏目列表和直播页面不受支持。',
        started: '已开始处理。请在弹出的窗口中选择视频，并在下载队列里等待保存完成。',
        error: '暂时无法开始下载，请确认原视频可以公开播放后重试。',
        hint: '请使用视频页面的完整地址。可下载的清晰度取决于来源公开提供的版本。',
    };
    if (lang === 'ja') return {
        label: kind === 'audio' ? '音声ページのリンク' : '動画ページのリンク', action: 'ダウンロードを準備', busy: '準備中…',
        invalid: 'このサービスの公開動画 1 本のリンクを貼り付けてください。チャンネル、マイリスト、生放送のページは対象外です。',
        started: '準備ができました。表示される画面でメディアを選び、保存が終わるまでお待ちください。',
        error: 'ダウンロードを開始できませんでした。元の動画が公開されているか確認して、もう一度お試しください。',
        hint: '元のページの完全な URL を使ってください。画質と可否は配信元が公開している内容によって決まります。',
    };
    return lang === 'ru' ? {
        label: 'Ссылка на видео или клип', action: 'Подготовить загрузку', busy: 'Подготовка...',
        invalid: 'Вставьте одну ссылку на отдельное публичное видео этой платформы. Профили, ленты и прямые медиаадреса не принимаются.',
        started: 'Запрос подготовлен. Завершите выбор медиа и следите за обработкой и сохранением.',
        error: 'Не удалось начать загрузку. Проверьте исходный ролик и повторите попытку.',
        hint: 'Используйте полную ссылку на исходную страницу. Качество и доступность зависят от источника.',
    } : {
        label: kind === 'audio' ? 'Song or show link' : 'Video or post link', action: 'Prepare download', busy: 'Preparing...',
        invalid: 'Paste one specific public video, post or Clip link from this platform. Profiles, feeds and direct media resources are not accepted.',
        started: 'Media request prepared. Follow the media selection or download progress to finish saving.',
        error: 'The download could not be started. Check the original source and try again.',
        hint: 'Use the complete source page link. Quality and availability depend on the source.',
    };
}
