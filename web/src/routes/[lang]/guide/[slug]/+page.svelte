<script lang="ts">
    import env from '$lib/env';
    import { getGuideContent } from '$lib/seo/guide-content';
    import { isTiktokLanding } from '$lib/seo/tiktok-content';
    import { FREESAVEVIDEO_EXTENSION_STORE_URL } from '$lib/extension/freesavevideo';
    import { getGuidePage } from '$lib/seo/guide-pages';
    import { getSeoLandingLocale, getSeoLandingPage } from '$lib/seo/landing-pages';
    import { getRelatedDownloadLinks, getRelatedGuideLinks } from '$lib/seo/internal-links';
    import { getSeoRuntimeContent } from '$lib/seo/runtime-content';

    import SupportedServices from '$components/save/SupportedServices.svelte';
    import InlineDownloader from '$components/save/InlineDownloader.svelte';
    import { getAlternativeUi } from '$lib/seo/alternative-copy';

    export let data: {
        lang: string;
        slug: string;
        guide: import('$lib/seo/guide-pages').GuidePage;
        landing: import('$lib/seo/landing-pages').SeoLandingPage;
    };

    $: downloaderUi = getAlternativeUi(data.lang);

    const fallbackHost = env.HOST || 'freesavevideo.online';

    $: isTiktok = isTiktokLanding(data.guide.landingSlug);
    $: content = getGuideContent(data.guide, data.lang);
    $: isZh = data.lang === 'zh';
    $: isJa = data.lang === 'ja';
    $: isTh = data.lang === 'th';
    type GuideUiCopy = {
        directory: string;
        guides: string;
        faq: string;
        discover: string;
        douyinTitle: string;
        douyinBody: string;
        cta: string;
        ctaHint: string;
        related: string;
    };
    const guideUiCopy: Record<string, GuideUiCopy> = {
        es: {
            directory: 'Directorio de descargadores de vídeo populares', guides: 'Guías de descarga populares', faq: 'Preguntas frecuentes sobre descargas', discover: 'Descubrir vídeos populares',
            douyinTitle: 'Videotutorial: cómo copiar el enlace correcto de un vídeo de Douyin', douyinBody: 'Si copiaste una página de búsqueda o jingxuan en lugar del enlace para compartir un vídeo, este tutorial muestra cómo abrir primero el vídeo y copiar la URL correcta.',
            cta: 'Descargar ahora', ctaHint: 'Abrir el descargador',
            related: 'Enlaces relacionados',
        },
        fr: {
            directory: 'Répertoire des téléchargeurs populaires', guides: 'Guides de téléchargement populaires', faq: 'FAQ sur le téléchargement', discover: 'Découvrir les vidéos populaires',
            douyinTitle: 'Tutoriel vidéo : copier le bon lien d’une vidéo Douyin', douyinBody: 'Si vous avez copié une page de recherche ou jingxuan au lieu du lien de partage d’une vidéo, ce tutoriel explique comment ouvrir la vidéo puis copier la bonne URL.',
            cta: 'Télécharger maintenant', ctaHint: 'Ouvrir le téléchargeur',
            related: 'Liens associés',
        },
        de: {
            directory: 'Beliebte Video-Downloader', guides: 'Beliebte Download-Anleitungen', faq: 'Häufige Fragen zum Download', discover: 'Beliebte Videos entdecken',
            douyinTitle: 'Videoanleitung: Den richtigen Douyin-Videolink kopieren', douyinBody: 'Falls du statt eines Freigabelinks eine Such- oder jingxuan-Seite kopiert hast, zeigt diese Anleitung, wie du zuerst das Video öffnest und dann die richtige URL kopierst.',
            cta: 'Jetzt herunterladen', ctaHint: 'Downloader öffnen',
            related: 'Verwandte Links',
        },
        vi: {
            directory: 'Danh mục công cụ tải video phổ biến', guides: 'Hướng dẫn tải xuống phổ biến', faq: 'Câu hỏi thường gặp về tải xuống', discover: 'Khám phá video phổ biến',
            douyinTitle: 'Video hướng dẫn: cách sao chép đúng liên kết video Douyin', douyinBody: 'Nếu bạn đã sao chép trang tìm kiếm hoặc jingxuan thay vì liên kết chia sẻ video, hướng dẫn này sẽ chỉ cách mở video trước rồi sao chép đúng URL.',
            cta: 'Tải xuống ngay', ctaHint: 'Mở trình tải xuống',
            related: 'Liên kết liên quan',
        },
        ko: {
            directory: '인기 동영상 다운로더 목록', guides: '인기 다운로드 가이드', faq: '다운로드 자주 묻는 질문', discover: '인기 동영상 둘러보기',
            douyinTitle: '동영상 안내: 올바른 Douyin 동영상 링크 복사 방법', douyinBody: '동영상 공유 링크 대신 검색 또는 jingxuan 페이지를 복사한 경우, 이 안내에서 실제 동영상을 먼저 연 다음 올바른 URL을 복사하는 방법을 확인할 수 있습니다.',
            cta: '지금 다운로드', ctaHint: '다운로더 열기',
            related: '관련 링크',
        },
        id: {
            directory: 'Direktori pengunduh populer', guides: 'Panduan unduhan populer', faq: 'Tanya jawab unduhan', discover: 'Temukan video populer',
            douyinTitle: 'Tutorial video: cara menyalin tautan video Douyin yang benar', douyinBody: 'Jika Anda menyalin halaman pencarian atau jingxuan, bukan tautan berbagi video, tutorial ini menunjukkan cara membuka videonya terlebih dahulu lalu menyalin URL yang benar.',
            cta: 'Unduh sekarang', ctaHint: 'Buka pengunduh',
            related: 'Tautan terkait',
        },
        ru: {
            directory: 'Каталог популярных загрузчиков', guides: 'Популярные руководства', faq: 'Частые вопросы о загрузке', discover: 'Популярные видео',
            douyinTitle: 'Видеоинструкция: как скопировать правильную ссылку на видео Douyin', douyinBody: 'Если вместо ссылки на видео вы скопировали страницу поиска или jingxuan, инструкция покажет, как сначала открыть видео, а затем скопировать правильный URL.',
            cta: 'Скачать сейчас', ctaHint: 'Открыть загрузчик',
            related: 'Связанные ссылки',
        },
    };
    $: uiCopy = guideUiCopy[data.lang];
    const homeLabels: Record<string, string> = { es: 'Inicio', fr: 'Accueil', de: 'Startseite', vi: 'Trang chủ', ko: '홈', id: 'Beranda', ru: 'Главная' };
    const guideLabels: Record<string, string> = { es: 'Guía', fr: 'Guide', de: 'Anleitung', vi: 'Hướng dẫn', ko: '가이드', id: 'Panduan', ru: 'Руководство' };
    $: pageKeywords = content.metaKeywords.join(',');
    $: canonicalUrl = `https://${fallbackHost}/${data.lang}/guide/${data.slug}`;
    $: downloadUrl = `https://${fallbackHost}/${data.lang}/download/${data.guide.landingSlug}`;
    $: guideIndexUrl = `/${data.lang}/guide`;
    $: faqUrl = `/${data.lang}/faq`;
    $: discoverUrl = `/${data.lang}/discover`;
    $: downloadHubUrl = `/${data.lang}/download`;
    $: learnUrl = '/en/learn';
    $: relatedGuides = getRelatedGuideLinks(
        data.slug,
        6,
        data.lang === 'en' ? 'international' : 'all',
        data.lang,
    );
    $: relatedDownloads = getRelatedDownloadLinks(
        data.guide.landingSlug,
        6,
        data.lang === 'en' ? 'international' : 'all',
        data.lang,
    );
    $: downloadHubLabel = isZh ? '\u70ed\u95e8\u5e73\u53f0\u89c6\u9891\u4e0b\u8f7d\u76ee\u5f55' : isTh ? 'รายการเครื่องมือดาวน์โหลดวิดีโอยอดนิยม' : uiCopy?.directory ?? 'Popular video downloader directory';
    $: guideHubLabel = isZh ? '\u70ed\u95e8\u5e73\u53f0\u4e0b\u8f7d\u6307\u5357' : isTh ? 'คู่มือดาวน์โหลดยอดนิยม' : uiCopy?.guides ?? 'Popular download guides';
    $: faqLabel = isZh ? '\u89c6\u9891\u4e0b\u8f7d\u5e38\u89c1\u95ee\u9898' : isTh ? 'คำถามที่พบบ่อยเกี่ยวกับการดาวน์โหลดวิดีโอ' : uiCopy?.faq ?? 'Video download FAQ';
    $: discoverLabel = isZh ? '\u70ed\u95e8\u89c6\u9891\u53d1\u73b0' : isTh ? 'ค้นพบวิดีโอยอดนิยม' : uiCopy?.discover ?? 'Trending video discovery';
    $: localizedDownloadHubLabel = isJa ? '人気動画ダウンローダー一覧' : downloadHubLabel;
    $: localizedGuideHubLabel = isJa ? '人気プラットフォームのダウンロードガイド' : guideHubLabel;
    $: localizedFaqLabel = isJa ? '動画ダウンロードのよくある質問' : faqLabel;
    $: localizedDiscoverLabel = isJa ? '人気動画を探す' : discoverLabel;
    const relatedGuideLabel = (slug: string, platform: string) => {
        const guide = getGuidePage(slug);
        return guide ? getGuideContent(guide, data.lang).title : platform;
    };
    const downloadLabel = (slug: string, platform: string) => {
        const landing = getSeoLandingPage(slug);
        return landing ? getSeoLandingLocale(landing, data.lang).h1 : platform;
    };
    $: showDouyinTutorialVideo = data.slug === 'douyin-download-guide';
    const douyinTutorialEmbedUrl =
        'https://player.bilibili.com/player.html?bvid=BV1sLB7BSEWu&page=1';
    $: douyinTutorialTitle = isZh
        ? '\u89c6\u9891\u6559\u7a0b\uff1a\u5982\u4f55\u83b7\u53d6\u6b63\u786e\u7684\u6296\u97f3\u89c6\u9891\u94fe\u63a5'
        : uiCopy?.douyinTitle ?? 'Video tutorial: how to copy the correct Douyin video link';
    $: douyinTutorialBody = isZh
        ? '\u5982\u679c\u4f60\u590d\u5236\u5230\u7684\u662f search \u6216 jingxuan \u9875\u9762\uff0c\u53ef\u4ee5\u5148\u770b\u4e0b\u9762\u7684\u6f14\u793a\uff0c\u6309\u6d41\u7a0b\u6253\u5f00\u5177\u4f53\u89c6\u9891\u540e\u518d\u590d\u5236\u5206\u4eab\u94fe\u63a5\u3002'
        : uiCopy?.douyinBody ?? 'If you copied a search or jingxuan page instead of a video share link, this tutorial shows how to open the actual video first and copy the right URL.';

    $: ctaLabel = isJa ? '今すぐダウンロード' : isZh ? '\u53bb\u4e0b\u8f7d' : isTh ? 'ดาวน์โหลดเลย' : uiCopy?.cta ?? 'Download Now';
    $: ctaHint = isJa ? 'ダウンローダーを開く' : isZh ? '\u8df3\u8f6c\u5230\u4e0b\u8f7d\u9875\u9762' : isTh ? 'เปิดเครื่องมือดาวน์โหลด' : uiCopy?.ctaHint ?? 'Open the downloader';
    $: runtimeContent = getSeoRuntimeContent(data.lang);
    $: freeTools = (isTiktok ? [] : runtimeContent.freeTools).map((tool) => ({
        title: tool.title,
        href: `/${data.lang}/${tool.path}`,
    }));
    $: faqJsonLd = content.faqs.length
        ? {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: content.faqs.map((item) => ({
                  '@type': 'Question',
                  name: item.q,
                  acceptedAnswer: { '@type': 'Answer', text: item.a },
              })),
          }
        : null;
    $: breadcrumbJsonLd = canonicalUrl
        ? {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                  {
                      '@type': 'ListItem',
                      position: 1,
                      name: isJa ? 'ホーム' : isZh ? '\u9996\u9875' : isTh ? 'หน้าแรก' : homeLabels[data.lang] ?? 'Home',
                      item: `https://${fallbackHost}/${data.lang}`,
                  },
                  {
                      '@type': 'ListItem',
                      position: 2,
                      name: isJa ? 'ガイド' : isZh ? '\u6307\u5357' : isTh ? 'คู่มือ' : guideLabels[data.lang] ?? 'Guide',
                      item: `https://${fallbackHost}/${data.lang}/guide`,
                  },
                  {
                      '@type': 'ListItem',
                      position: 3,
                      name: content.title,
                      item: canonicalUrl,
                  },
              ],
          }
        : null;
    $: howToJsonLd = canonicalUrl
        ? {
              '@context': 'https://schema.org',
              '@type': 'HowTo',
              name: content.title,
              description: content.metaDescription,
              step: content.steps.map((step, index) => ({
                  '@type': 'HowToStep',
                  position: index + 1,
                  name: step,
                  text: step,
              })),
          }
        : null;
    $: structuredData = [faqJsonLd, breadcrumbJsonLd, howToJsonLd].filter(Boolean);
</script>

<svelte:head>
    <title>{content.metaTitle}</title>
    <meta name="description" content={content.metaDescription} />
    <meta name="keywords" content={pageKeywords} />
    <meta property="og:title" content={content.metaTitle} />
    <meta property="og:description" content={content.metaDescription} />
    <meta property="og:type" content="article" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={content.metaTitle} />
    <meta name="twitter:description" content={content.metaDescription} />
    <meta name="twitter:image" content={`https://${fallbackHost}/og.png`} />
    <meta name="twitter:image:alt" content="FreeSaveVideo video downloader preview" />
    {#if structuredData.length}
        {#each structuredData as ld}
            {@html `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`}
        {/each}
    {/if}
</svelte:head>

<div class="page">
    <div class="services">
        <SupportedServices />
    </div>

    <main class="container">
        <section class="hero">
            <div class="hero-copy">
                <p class="eyebrow">{runtimeContent.labels.downloadGuide}</p>
                <h1>{content.title}</h1>
                <p class="lede">{content.lede}</p>
                <InlineDownloader
                    lang={data.lang}
                    inputId={`${data.slug}-video-link`}
                    label={downloaderUi.paste}
                    buttonLabel={downloaderUi.continue}
                    hint={downloaderUi.hint}
                />
                <div class="cta-row">
                    <a class="btn primary" href={downloadUrl}>{ctaLabel}</a>
                    <span class="cta-hint">{ctaHint}</span>
                </div>
            </div>
            <div class="hero-card">
                <h2>{content.stepsTitle}</h2>
                <ol class="step-list">
                    {#each content.steps as step}
                        <li>{step}</li>
                    {/each}
                </ol>
            </div>
        </section>

        {#if showDouyinTutorialVideo}
            <section class="card tutorial-video">
                <div class="tutorial-video-copy">
                    <h2>{douyinTutorialTitle}</h2>
                    <p>{douyinTutorialBody}</p>
                </div>
                <div class="tutorial-video-frame">
                    <iframe
                        src={douyinTutorialEmbedUrl}
                        title={douyinTutorialTitle}
                        loading="lazy"
                        allowfullscreen
                    ></iframe>
                </div>
            </section>
        {/if}

        {#each content.sections as section}
            <section class="card details">
                <h2>{section.title}</h2>
                {#each section.paragraphs as paragraph}<p>{paragraph}</p>{/each}
            </section>
        {/each}
        {#if isTiktok && (data.lang === 'en' || isZh)}
            <a class="btn" href={FREESAVEVIDEO_EXTENSION_STORE_URL} target="_blank" rel="noreferrer noopener">FreeSaveVideo - Chrome Web Store</a>
        {/if}

        {#if content.features.length}
            <section class="card tips">
                <h2>{content.featuresTitle}</h2>
                <ul>
                    {#each content.features as feature}
                        <li>{feature}</li>
                    {/each}
                </ul>
            </section>
        {/if}

        {#if content.faqs.length}
        <section class="card faq">
            <h2>{content.faqTitle}</h2>
            <div class="faq-list">
                {#each content.faqs as item}
                    <details class="faq-item">
                        <summary>{item.q}</summary>
                        <p>{item.a}</p>
                    </details>
                {/each}
            </div>
        </section>
        {/if}

        <section class="card related">
            <h2>{isJa ? '関連リンク' : isZh ? '\u5ef6\u4f38\u94fe\u63a5' : isTh ? 'ลิงก์ที่เกี่ยวข้อง' : uiCopy?.related ?? 'Related links'}</h2>
            <div class="related-links">
                <a class="related-link related-link--primary" href={downloadHubUrl}>
                    {localizedDownloadHubLabel}
                </a>
                <a class="related-link related-link--primary" href={downloadUrl}>
                    {downloadLabel(data.guide.landingSlug, data.guide.platform)}
                </a>
                <a class="related-link related-link--primary" href={guideIndexUrl}>
                    {localizedGuideHubLabel}
                </a>
                {#if data.lang === 'en' && !isTiktok}
                    <a class="related-link related-link--primary" href={learnUrl}>
                        Learning and troubleshooting guides
                    </a>
                {/if}
                <a class="related-link related-link--primary" href={faqUrl}>
                    {localizedFaqLabel}
                </a>
                {#if !isTiktok}
                <a class="related-link related-link--primary" href={discoverUrl}>
                    {localizedDiscoverLabel}
                </a>
                {/if}
                {#each (isTiktok ? relatedGuides.filter((guide) => guide.slug.startsWith('tiktok-')).slice(0, 2) : relatedGuides) as guide}
                    <a class="related-link" href={`/${data.lang}/guide/${guide.slug}`}>
                        {relatedGuideLabel(guide.slug, guide.platform)}
                    </a>
                {/each}
                {#each (isTiktok ? relatedDownloads.filter((item) => isTiktokLanding(item.slug)).slice(0, 2) : relatedDownloads) as item}
                    <a class="related-link" href={`/${data.lang}/download/${item.slug}`}>
                        {downloadLabel(item.slug, item.platform)}
                    </a>
                {/each}
            </div>
        </section>

        {#if freeTools.length}
        <section class="card related">
            <h2>{runtimeContent.labels.toolsWithoutPoints}</h2>
            <div class="related-links">
                {#each freeTools as tool}
                    <a class="related-link" href={tool.href}>
                        {tool.title}
                    </a>
                {/each}
            </div>
        </section>
        {/if}


        <p class="disclaimer">{content.disclaimer}</p>
    </main>
</div>

<style>
    .page {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(var(--padding) / 1.25);
        padding: 0 var(--padding) calc(var(--padding) * 2);
        background:
            radial-gradient(
                circle at 12% 8%,
                rgba(var(--accent-rgb), 0.12),
                transparent 50%
            ),
            radial-gradient(
                circle at 88% 14%,
                rgba(var(--accent-rgb), 0.08),
                transparent 45%
            );
    }

    .services {
        width: 100%;
        max-width: 1020px;
    }

    .container {
        width: 100%;
        max-width: 1020px;
        display: flex;
        flex-direction: column;
        gap: calc(var(--padding) / 1.1);
    }

    .hero {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
        gap: 20px;
        padding: 22px;
        border-radius: calc(var(--border-radius) * 1.6);
        border: 1px solid var(--button-stroke);
        background: linear-gradient(
            135deg,
            rgba(var(--accent-rgb), 0.16),
            var(--button)
        );
        box-shadow: var(--button-box-shadow);
    }

    .eyebrow {
        margin: 0 0 8px;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: rgba(var(--accent-rgb), 0.9);
        font-weight: 700;
    }

    .hero-copy h1 {
        margin: 0;
        font-size: clamp(24px, 3.2vw, 34px);
        color: var(--secondary);
    }

    .lede {
        margin: 10px 0 0;
        color: var(--secondary);
        opacity: 0.85;
        font-size: 15.5px;
        line-height: 1.6;
    }

    .cta-row {
        margin-top: 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
    }

    .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 10px 16px;
        border-radius: 999px;
        border: 1px solid var(--surface-2, var(--popup-stroke));
        background: var(--button);
        box-shadow: var(--button-box-shadow);
        font-weight: 700;
        font-size: 0.9rem;
        color: var(--text);
        text-decoration: none;
        white-space: nowrap;
        transition: transform 0.12s ease, background 0.12s ease, opacity 0.12s ease;
    }

    .btn.primary {
        background: var(--accent);
        color: var(--white);
        border-color: transparent;
        box-shadow: none;
    }

    .btn.primary:hover {
        background: var(--accent-hover);
    }

    .cta-hint {
        color: var(--secondary);
        opacity: 0.7;
        font-size: 0.9rem;
    }

    .hero-card {
        background: var(--button);
        border-radius: calc(var(--border-radius) * 1.2);
        padding: 16px;
        border: 1px solid var(--button-stroke);
        box-shadow:
            var(--button-box-shadow),
            0 0 12px rgba(0, 0, 0, 0.08);
    }

    .hero-card h2 {
        margin: 0 0 10px;
        font-size: 18px;
        color: var(--secondary);
    }

    .step-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 10px;
        counter-reset: step;
    }

    .step-list li {
        counter-increment: step;
        display: grid;
        grid-template-columns: 28px 1fr;
        gap: 12px;
        align-items: start;
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--button-elevated);
        border: 1px solid var(--button-stroke);
    }

    .step-list li::before {
        content: counter(step);
        width: 28px;
        height: 28px;
        display: grid;
        place-items: center;
        border-radius: 9px;
        background: rgba(var(--accent-rgb), 0.2);
        color: var(--secondary);
        font-weight: 700;
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: calc(var(--padding) / 1.25);
    }

    .practical-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 12px;
    }

    .practical-grid h3 {
        margin: 0 0 8px;
        font-size: 14px;
        letter-spacing: 0.02em;
        text-transform: uppercase;
        color: rgba(var(--accent-rgb), 0.9);
    }

    .practical-grid ul {
        margin: 0;
        padding: 0 0 0 18px;
        color: var(--secondary);
        opacity: 0.9;
        line-height: 1.6;
        display: grid;
        gap: 8px;
    }

    .case-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 12px;
    }

    .failure-case {
        border: 1px solid var(--button-stroke);
        border-radius: 12px;
        background: var(--button-elevated);
        padding: 12px;
        display: grid;
        gap: 8px;
    }

    .failure-case h3 {
        margin: 0;
        font-size: 0.98rem;
        color: var(--secondary);
    }

    .case-symptoms {
        margin: 0;
        color: var(--subtext);
        font-size: 0.9rem;
        line-height: 1.5;
    }

    .case-fixes {
        margin: 0;
        padding-left: 18px;
        display: grid;
        gap: 6px;
        color: var(--secondary);
        opacity: 0.92;
        line-height: 1.55;
    }

    .tutorial-video {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .tutorial-video-copy p {
        margin: 8px 0 0;
        color: var(--secondary);
        opacity: 0.85;
        line-height: 1.6;
    }

    .tutorial-video-frame {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        border-radius: calc(var(--border-radius) * 1.1);
        border: 1px solid var(--button-stroke);
        background: #000;
    }

    .tutorial-video-frame iframe {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border: 0;
    }

    .card {
        background: var(--button);
        border-radius: calc(var(--border-radius) * 1.25);
        padding: calc(var(--padding) / 1.25);
        border: 1px solid var(--button-stroke);
        box-shadow:
            var(--button-box-shadow),
            0 0 10px 10px var(--button-stroke);
    }

    .card h2 {
        margin: 0 0 10px;
        font-size: 18px;
        color: var(--secondary);
    }

    .tips ul {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 10px;
        color: var(--secondary);
        opacity: 0.92;
        line-height: 1.6;
    }

    .tips li {
        position: relative;
        padding-left: 22px;
    }

    .tips li::before {
        content: '';
        position: absolute;
        left: 0;
        top: 0.6em;
        width: 10px;
        height: 10px;
        border-radius: 999px;
        background: rgba(var(--accent-rgb), 0.8);
    }

    .details p {
        margin: 0 0 10px;
        color: var(--secondary);
        opacity: 0.85;
        line-height: 1.6;
    }

    .details p:last-child {
        margin-bottom: 0;
    }



    .faq-list {
        display: grid;
        gap: 12px;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    }

    .faq-item {
        background: var(--button-elevated);
        border-radius: calc(var(--border-radius));
        padding: 12px 14px;
        border: 1px solid var(--button-stroke);
    }

    .faq-item summary {
        cursor: pointer;
        font-weight: 600;
        color: var(--secondary);
        list-style: none;
        outline: none;
    }

    .faq-item summary::-webkit-details-marker {
        display: none;
    }

    .faq-item p {
        margin: 8px 0 0;
        color: var(--secondary);
        opacity: 0.85;
        line-height: 1.6;
    }

    .related h2 {
        margin: 0 0 10px;
        font-size: 18px;
        color: var(--secondary);
    }

    .related-links {
        display: grid;
        gap: 10px;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }

    .related-link {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        min-height: 40px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--button-stroke);
        background: var(--button-elevated);
        color: var(--secondary);
        text-decoration: none;
        line-height: 1.45;
    }

    .related-link-desc {
        font-size: 0.83rem;
        opacity: 0.82;
    }

    .related-link:hover {
        background: var(--button-hover);
    }

    .related-link--primary {
        border-color: rgba(var(--accent-rgb), 0.3);
        background: rgba(var(--accent-rgb), 0.1);
        font-weight: 600;
    }

    .disclaimer {
        margin: 4px 0 0;
        padding: 0 2px;
        color: var(--secondary);
        opacity: 0.7;
        font-size: 13px;
        line-height: 1.6;
        text-align: center;
    }

    @media screen and (max-width: 800px) {
        .hero {
            grid-template-columns: 1fr;
            padding: 18px;
        }

        .hero-card {
            padding: 14px;
        }

        .step-list li {
            grid-template-columns: 24px 1fr;
        }

        .step-list li::before {
            width: 24px;
            height: 24px;
        }
    }
</style>
