<script lang="ts">
    import { onDestroy, onMount } from 'svelte';
    import { page } from '$app/stores';
    import type { SeoLandingLocaleContent } from '$lib/seo/landing-pages';
    import { getWechatChannelsUi } from '$lib/seo/wechat-channels-landing';

    export let lang: string;
    export let content: SeoLandingLocaleContent;

    $: ui = getWechatChannelsUi(lang);
    $: articleHref = '/zh/download/wechat-video-download';

    let input = '';
    let busy = false;
    let ready = false;
    let disposed = false;
    let message = '';
    let hasError = false;

    const wechatHosts = new Set(['weixin.qq.com', 'channels.weixin.qq.com', 'mp.weixin.qq.com']);

    // Pull the first URL out of pasted share text such as "标题 https://weixin.qq.com/sph/xxx".
    function parseWechatUrl(value: string): string | null {
        const candidate = value.trim().match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? value.trim();
        try {
            const url = new URL(candidate);
            if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
            if (!wechatHosts.has(url.hostname)) return null;
            url.protocol = 'https:';
            if (url.hostname === 'weixin.qq.com' && /^\/sph\/[A-Za-z0-9]+\/?$/.test(url.pathname)) return url.toString();
            if (url.hostname === 'channels.weixin.qq.com' && url.pathname === '/finder-preview/pages/sph' && url.searchParams.get('id')) return url.toString();
            if (url.hostname === 'mp.weixin.qq.com' && /^\/s\/[^/]+/.test(url.pathname)) return url.toString();
            return null;
        } catch {
            return null;
        }
    }

    async function submit() {
        if (busy) return;
        message = '';
        hasError = false;
        const url = parseWechatUrl(input);
        if (!url) {
            hasError = true;
            message = ui.formInvalid;
            return;
        }
        busy = true;
        try {
            const { loadTranslations } = await import('$lib/i18n/translations');
            await Promise.all(['save', 'button', 'dialog', 'error', 'auth', 'queue'].map((key) => loadTranslations(lang, key)));
            const { savingHandler, buildSaveRequest } = await import('$lib/api/saving-handler');
            if (disposed) return;
            const response = await savingHandler({ request: buildSaveRequest(url) });
            if (disposed) return;
            if (response?.status === 'error') {
                hasError = true;
                message = ui.formFailed;
            } else if (response) {
                message = ui.formReady;
            }
        } catch {
            if (!disposed) {
                hasError = true;
                message = ui.formFailed;
            }
        } finally {
            if (!disposed) busy = false;
        }
    }

    onMount(() => {
        ready = true;
        const candidate = $page.url.searchParams.get('url') || $page.url.searchParams.get('u');
        if (candidate && parseWechatUrl(candidate)) input = candidate;
    });
    onDestroy(() => {
        disposed = true;
    });

    const stepIcons = ['…', '⇥', '↓'];
</script>

<main class="wcp" tabindex="-1" data-first-focus data-focus-ring-hidden>
    <nav class="crumb" aria-label="Breadcrumb">
        <a href={`/${lang}`}>{ui.breadcrumbHome}</a><span aria-hidden="true">/</span>
        <a href={`/${lang}/download`}>{ui.breadcrumbDownload}</a><span aria-hidden="true">/</span>
        <span aria-current="page">{ui.breadcrumbCurrent}</span>
    </nav>

    <!-- HERO: deep-green stage, copy + downloader on the left, a vertical "viewfinder" phone on the right -->
    <section class="stage" aria-labelledby="wcp-title">
        <div class="stage-glow" aria-hidden="true"></div>
        <div class="stage-copy">
            <p class="eyebrow"><span class="rec" aria-hidden="true"></span>{ui.eyebrow}</p>
            <h1 id="wcp-title">
                <span class="h1-lead">{ui.h1Lead}</span>
                <span class="h1-accent">{ui.h1Accent}</span>
            </h1>
            <p class="lede">{content.lede}</p>
            <ul class="chips" aria-label={content.featuresTitle}>
                {#each ui.heroChips as chip}<li>{chip}</li>{/each}
            </ul>

            <form id="download" class="grab" on:submit|preventDefault={submit} action={`/${lang}`} method="GET" aria-busy={busy}>
                <label for="wcp-url">{ui.formLabel}</label>
                <div class="grab-row">
                    <div class="grab-input">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
                        <input
                            id="wcp-url"
                            name="u"
                            type="text"
                            inputmode="url"
                            bind:value={input}
                            on:input={() => { message = ''; hasError = false; }}
                            placeholder={ui.formPlaceholder}
                            autocomplete="off"
                            spellcheck="false"
                            required
                            aria-invalid={hasError}
                            aria-describedby="wcp-hint wcp-status"
                        />
                    </div>
                    <button type="submit" disabled={busy || !ready}>
                        {busy ? ui.formBusy : ui.formButton}
                        <span aria-hidden="true">↓</span>
                    </button>
                </div>
                <p id="wcp-hint" class="hint">{ui.formHint}</p>
                <p id="wcp-status" class="status" class:error={hasError} role="status" aria-live="polite">{message}</p>
                <noscript><p class="hint">{ui.formNoscript} <a href={`/${lang}`}>{ui.openDownloader}</a></p></noscript>
            </form>
        </div>

        <div class="phone-wrap" aria-hidden="true">
            <div class="phone">
                <div class="notch"></div>
                <div class="screen">
                    <span class="corner tl"></span><span class="corner tr"></span>
                    <span class="corner bl"></span><span class="corner br"></span>
                    <div class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></div>
                    <div class="side-actions"><i></i><i></i><i></i></div>
                    <div class="caption">
                        <strong>{ui.phoneAuthor}</strong>
                        <span>{ui.phoneCaption}</span>
                        <div class="progress"><b></b></div>
                    </div>
                </div>
            </div>
            <div class="float link-chip"><span class="dot"></span>weixin.qq.com/sph/<em>A1b2C3d4</em></div>
            <div class="float file-chip">
                <span class="file-ico">MP4</span>
                <span><strong>{ui.fileQuality}</strong><small>1080 × 1920</small></span>
                <span class="tick"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
            </div>
        </div>
    </section>

    <!-- GEO: one self-contained, citeable answer -->
    {#if content.quickAnswer}
        <section class="answer" aria-labelledby="wcp-answer">
            <div class="answer-tag">
                <h2 id="wcp-answer">{ui.quickAnswerLabel}</h2>
                {#if content.reviewedAt}<p>{ui.reviewedLabel} <time datetime={content.reviewedAt}>{content.reviewedAt}</time></p>{/if}
            </div>
            <p class="answer-body">{content.quickAnswer}</p>
        </section>
    {/if}

    <!-- Where the link comes from + link anatomy -->
    <section class="link-sec" aria-labelledby="wcp-link">
        <div class="sec-head">
            <p class="kicker">{ui.linkKicker}</p>
            <h2 id="wcp-link">{ui.linkTitle}</h2>
            <p>{ui.linkIntro}</p>
        </div>
        <div class="sources">
            {#each ui.linkSources as source, i}
                <article>
                    <span class="src-num">0{i + 1}</span>
                    <h3>{source.title}</h3>
                    <p>{source.body}</p>
                </article>
            {/each}
        </div>
        <figure class="anatomy">
            <figcaption>{ui.anatomyLabel}</figcaption>
            <div class="anatomy-row">
                {#each ui.anatomyParts as item, i}
                    <div class="part" class:part-id={i === ui.anatomyParts.length - 1}>
                        <code>{item.part}</code>
                        <span>{item.note}</span>
                    </div>
                {/each}
            </div>
        </figure>
    </section>

    <!-- HowTo steps (mirrors HowTo JSON-LD) -->
    <section class="steps-sec" aria-labelledby="wcp-steps">
        <div class="sec-head">
            <p class="kicker">{ui.stepsKicker}</p>
            <h2 id="wcp-steps">{content.stepsTitle}</h2>
        </div>
        <ol class="track">
            {#each content.steps as step, i}
                <li>
                    <span class="node">{stepIcons[i] ?? i + 1}</span>
                    <span class="step-no">STEP {i + 1}</span>
                    <p>{step}</p>
                </li>
            {/each}
        </ol>
    </section>

    <!-- Quality ladder + download route side by side -->
    <section class="duo">
        <article class="panel quality" aria-labelledby="wcp-quality">
            <p class="kicker">{ui.qualityKicker}</p>
            <h2 id="wcp-quality">{ui.qualityTitle}</h2>
            <p class="muted">{ui.qualityIntro}</p>
            <ol class="ladder">
                {#each ui.qualityTiers as tier, i}
                    <li style={`--rank:${i}`}>
                        <span class="rank">{i + 1}</span>
                        <div><strong>{tier.name}</strong><p>{tier.body}</p></div>
                    </li>
                {/each}
            </ol>
        </article>
        <article class="panel route" aria-labelledby="wcp-route">
            <p class="kicker">{ui.routeKicker}</p>
            <h2 id="wcp-route">{ui.routeTitle}</h2>
            <p class="muted">{ui.routeIntro}</p>
            <ol class="route-line">
                {#each ui.routeNodes as node}
                    <li><strong>{node.name}</strong><p>{node.body}</p></li>
                {/each}
            </ol>
        </article>
    </section>

    <!-- Features (visible list mirrors WebApplication.featureList) -->
    <section class="features" aria-labelledby="wcp-features">
        <h2 id="wcp-features">{content.featuresTitle}</h2>
        <ul>
            {#each content.features as feature}<li>{feature}</li>{/each}
        </ul>
    </section>

    <!-- Support matrix: a plain table is the easiest thing for crawlers and LLMs to quote -->
    <section class="matrix" aria-labelledby="wcp-matrix">
        <div class="sec-head">
            <p class="kicker">{ui.tableKicker}</p>
            <h2 id="wcp-matrix">{ui.tableTitle}</h2>
        </div>
        <div class="table-wrap">
            <table>
                <thead><tr><th scope="col">{ui.tableHead[0]}</th><th scope="col">{ui.tableHead[1]}</th><th scope="col">{ui.tableHead[2]}</th></tr></thead>
                <tbody>
                    {#each ui.tableRows as row}
                        <tr>
                            <th scope="row">{row[0]}</th>
                            <td><span class="pill" class:pill-no={row[1] === 'no'}>{row[1] === 'yes' ? ui.yes : ui.no}</span></td>
                            <td>{row[2]}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    </section>

    <!-- FAQ (mirrors FAQPage JSON-LD) -->
    <section class="faq" aria-labelledby="wcp-faq">
        <div class="sec-head">
            <p class="kicker">{ui.faqKicker}</p>
            <h2 id="wcp-faq">{content.faqTitle}</h2>
        </div>
        <div class="faq-list">
            {#each content.faqs as faq, i}
                <details open={i === 0}>
                    <summary><h3>{faq.q}</h3><span aria-hidden="true">+</span></summary>
                    <p>{faq.a}</p>
                </details>
            {/each}
        </div>
    </section>

    <section class="related" aria-labelledby="wcp-related">
        <h2 id="wcp-related">{ui.relatedTitle}</h2>
        <a class="article-card" href={articleHref} hreflang={lang === 'zh' ? undefined : 'zh'}>
            <span class="article-ico" aria-hidden="true">≡</span>
            <span><strong>{ui.articleLinkTitle}</strong><small>{ui.articleLinkBody}</small></span>
            <span class="arrow" aria-hidden="true">→</span>
        </a>
        <nav class="more" aria-label={ui.relatedTitle}>
            {#each ui.moreLinks as link}<a href={link.href}>{link.label}</a>{/each}
        </nav>
    </section>

    <section class="final">
        <div>
            <h2>{ui.finalTitle}</h2>
            <p>{ui.finalBody}</p>
        </div>
        <a href="#download">{ui.finalButton} <span aria-hidden="true">↑</span></a>
    </section>

    <footer><p>{content.disclaimer}</p></footer>
</main>

<style>
    .wcp {
        --line: var(--button-stroke);
        --stage-ink: var(--sidebar-tab-text);
        width: 100%;
        max-width: 1180px;
        margin: 0 auto;
        box-sizing: border-box;
        padding: 20px 24px 72px;
        color: var(--text);
    }
    .wcp :global(*) { box-sizing: border-box; }
    h1, h2, h3, p { margin-top: 0; }
    p { line-height: 1.7; }
    a { color: inherit; text-underline-offset: 4px; }
    .crumb { display: flex; flex-wrap: wrap; gap: 8px; color: var(--subtext); font-size: .82rem; margin-bottom: 14px; }
    .crumb a { text-decoration: none; }
    .crumb a:hover { text-decoration: underline; }
    .kicker { font-size: .74rem; font-weight: 750; letter-spacing: .14em; text-transform: uppercase; color: var(--accent-strong); margin-bottom: 10px; }
    .muted { color: var(--subtext); }

    /* ---------- stage ---------- */
    .stage {
        position: relative;
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr);
        gap: 40px;
        align-items: center;
        padding: 52px 52px 56px;
        border-radius: 32px;
        background: var(--sidebar-bg);
        color: var(--stage-ink);
        overflow: hidden;
        isolation: isolate;
    }
    .stage-glow {
        position: absolute; inset: 0; z-index: -1;
        background:
            radial-gradient(520px 340px at 88% 18%, rgba(var(--accent-rgb), .55), transparent 70%),
            radial-gradient(420px 300px at 6% 110%, rgba(var(--accent-rgb), .35), transparent 70%);
    }
    .stage-glow::after {
        content: ''; position: absolute; inset: 0;
        background-image: linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px);
        background-size: 44px 44px;
        mask-image: linear-gradient(120deg, transparent 20%, #000 60%, transparent 95%);
    }
    .eyebrow { display: inline-flex; align-items: center; gap: 10px; font-size: .82rem; font-weight: 650; padding: 7px 14px; border-radius: 999px; background: rgba(255,255,255,.12); margin-bottom: 22px; }
    .rec { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 4px rgba(var(--accent-rgb), .3); animation: pulse 1.8s ease-in-out infinite; }
    @keyframes pulse { 50% { box-shadow: 0 0 0 8px rgba(var(--accent-rgb), 0); } }
    h1 { display: flex; flex-direction: column; gap: 6px; font-size: clamp(2.5rem, 5.4vw, 4.6rem); line-height: 1.04; letter-spacing: -.045em; margin-bottom: 20px; }
    .h1-accent { align-self: flex-start; padding-right: .12em; border-radius: .12em; background: linear-gradient(transparent 58%, rgba(var(--accent-rgb), .75) 58%); }
    .lede { font-size: 1.06rem; max-width: 560px; opacity: .92; margin-bottom: 20px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0 0 28px; list-style: none; }
    .chips li { font-size: .8rem; font-weight: 650; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,.28); }

    .grab { background: var(--popup-bg); color: var(--text); border-radius: 22px; padding: 20px; box-shadow: 0 24px 60px rgba(0,0,0,.22); max-width: 600px; }
    .grab label { display: block; font-size: .86rem; font-weight: 700; margin-bottom: 10px; }
    .grab-row { display: flex; gap: 10px; }
    .grab-input { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 0 14px; border-radius: 14px; background: var(--background); border: 1.5px solid var(--input-border); transition: border-color .15s; }
    .grab-input:focus-within { border-color: var(--accent); box-shadow: 0 0 0 4px var(--accent-background); }
    .grab-input svg { width: 20px; height: 20px; color: var(--accent-strong); flex-shrink: 0; }
    .grab-input input { flex: 1; min-width: 0; height: 52px; border: 0; outline: 0; background: transparent; color: var(--text); font-size: 1rem; }
    .grab button { flex-shrink: 0; display: inline-flex; align-items: center; gap: 8px; height: 55px; padding: 0 22px; border: 0; border-radius: 14px; background: var(--accent); color: #fff; font-size: 1rem; font-weight: 750; cursor: pointer; transition: background .15s, transform .15s; }
    .grab button:hover:not(:disabled) { background: var(--accent-hover); transform: translateY(-1px); }
    .grab button:disabled { opacity: .6; cursor: progress; }
    .hint { color: var(--subtext); font-size: .8rem; margin: 12px 0 0; }
    .status:empty { display: none; }
    .status { margin: 8px 0 0; font-size: .86rem; font-weight: 650; color: var(--accent-strong); }
    .status.error { color: var(--red); }

    /* phone */
    .phone-wrap { position: relative; display: grid; place-items: center; min-height: 470px; }
    .phone { position: relative; width: 236px; aspect-ratio: 9 / 18.5; padding: 10px; border-radius: 38px; background: rgba(0,0,0,.55); box-shadow: 0 0 0 1px rgba(255,255,255,.18), 0 40px 80px rgba(0,0,0,.35); transform: rotate(5deg); }
    .notch { position: absolute; top: 16px; left: 50%; width: 70px; height: 18px; transform: translateX(-50%); border-radius: 10px; background: rgba(0,0,0,.7); z-index: 2; }
    .screen { position: relative; height: 100%; border-radius: 29px; overflow: hidden; background: linear-gradient(165deg, rgba(var(--accent-rgb), .95), rgba(var(--accent-rgb), .35) 55%, rgba(0,0,0,.6)); }
    .screen::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 30% 30%, rgba(255,255,255,.35), transparent 45%); }
    .corner { position: absolute; width: 22px; height: 22px; border: 3px solid rgba(255,255,255,.9); }
    .tl { top: 44px; left: 16px; border-right: 0; border-bottom: 0; border-top-left-radius: 6px; }
    .tr { top: 44px; right: 16px; border-left: 0; border-bottom: 0; border-top-right-radius: 6px; }
    .bl { bottom: 96px; left: 16px; border-right: 0; border-top: 0; border-bottom-left-radius: 6px; }
    .br { bottom: 96px; right: 16px; border-left: 0; border-top: 0; border-bottom-right-radius: 6px; }
    .play { position: absolute; top: 42%; left: 50%; transform: translate(-50%, -50%); width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.25); backdrop-filter: blur(6px); color: #fff; }
    .play svg { width: 28px; height: 28px; margin-left: 4px; }
    .side-actions { position: absolute; right: 12px; bottom: 120px; display: flex; flex-direction: column; gap: 12px; }
    .side-actions i { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,.3); }
    .caption { position: absolute; left: 16px; right: 16px; bottom: 22px; color: #fff; font-size: .74rem; display: flex; flex-direction: column; gap: 4px; }
    .caption strong { font-size: .82rem; }
    .progress { height: 3px; border-radius: 2px; background: rgba(255,255,255,.3); margin-top: 8px; overflow: hidden; }
    .progress b { display: block; width: 62%; height: 100%; background: #fff; animation: grow 4s ease-in-out infinite alternate; }
    @keyframes grow { from { width: 18%; } to { width: 88%; } }
    .float { position: absolute; display: flex; align-items: center; gap: 10px; border-radius: 16px; background: var(--popup-bg); color: var(--text); box-shadow: 0 18px 40px rgba(0,0,0,.25); font-size: .8rem; }
    .link-chip { top: 18%; left: -4%; padding: 10px 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; animation: drift 6s ease-in-out infinite; }
    .link-chip em { font-style: normal; color: var(--accent-strong); font-weight: 700; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
    .file-chip { bottom: 12%; right: -2%; padding: 10px 12px; animation: drift 6s ease-in-out -3s infinite; }
    .file-chip strong, .file-chip small { display: block; }
    .file-chip small { color: var(--subtext); }
    .file-ico { display: grid; place-items: center; width: 40px; height: 44px; border-radius: 9px; background: var(--accent-background); color: var(--accent-strong); font-size: .68rem; font-weight: 800; }
    .tick { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--accent); color: #fff; }
    .tick svg { width: 14px; height: 14px; }
    @keyframes drift { 50% { transform: translateY(-10px); } }

    /* ---------- quick answer ---------- */
    .answer { display: grid; grid-template-columns: 200px 1fr; gap: 28px; margin: 44px 0 0; padding: 28px 32px; border-radius: 24px; border: 1px solid var(--line); background: var(--accent-background); position: relative; }
    .answer::before { content: '“'; position: absolute; right: 26px; top: -14px; font-size: 6rem; line-height: 1; color: var(--accent); opacity: .35; font-family: Georgia, serif; }
    .answer-tag h2 { font-size: 1.05rem; margin-bottom: 6px; color: var(--accent-strong); }
    .answer-tag p { font-size: .78rem; color: var(--subtext); margin: 0; }
    .answer-body { font-size: 1.05rem; margin: 0; }

    /* ---------- generic section head ---------- */
    .sec-head { max-width: 680px; margin-bottom: 28px; }
    .sec-head h2, .panel h2, .features h2, .related h2, .final h2 { font-size: clamp(1.6rem, 3vw, 2.25rem); letter-spacing: -.035em; line-height: 1.15; margin-bottom: 12px; }
    .sec-head > p:last-child { color: var(--subtext); }
    .link-sec, .steps-sec, .matrix, .faq { padding-top: 88px; }

    /* sources */
    .sources { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .sources article { padding: 24px; border-radius: 20px; background: var(--button); border: 1px solid var(--line); transition: transform .2s; }
    .sources article:hover { transform: translateY(-3px); }
    .src-num { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .8rem; font-weight: 700; color: var(--accent-strong); }
    .sources h3 { font-size: 1.1rem; margin: 12px 0 8px; }
    .sources p { margin: 0; color: var(--subtext); font-size: .93rem; }
    .anatomy { margin: 20px 0 0; padding: 24px; border-radius: 20px; border: 1.5px dashed rgba(var(--accent-rgb), .55); }
    .anatomy figcaption { font-size: .82rem; font-weight: 700; color: var(--subtext); margin-bottom: 14px; }
    .anatomy-row { display: flex; flex-wrap: wrap; gap: 4px; }
    .part { display: flex; flex-direction: column; gap: 8px; }
    .part code { padding: 10px 12px; border-radius: 10px; background: var(--button); font-size: clamp(.82rem, 1.6vw, 1.05rem); word-break: break-all; }
    .part-id code { background: var(--accent); color: #fff; font-weight: 700; }
    .part span { font-size: .76rem; color: var(--subtext); padding-left: 4px; }

    /* steps */
    .track { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; position: relative; }
    .track::before { content: ''; position: absolute; top: 27px; left: 28px; right: 28px; height: 2px; background: repeating-linear-gradient(90deg, var(--accent) 0 10px, transparent 10px 18px); opacity: .6; }
    .track li { position: relative; padding-right: 28px; }
    .node { position: relative; display: grid; place-items: center; width: 56px; height: 56px; border-radius: 18px; background: var(--accent); color: #fff; font-size: 1.35rem; font-weight: 800; box-shadow: 0 0 0 8px var(--background); }
    .step-no { display: block; margin: 20px 0 8px; font-size: .74rem; font-weight: 800; letter-spacing: .14em; color: var(--accent-strong); }
    .track p { margin: 0; font-size: .98rem; }

    /* duo */
    .duo { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding-top: 88px; }
    .panel { padding: 32px; border-radius: 26px; border: 1px solid var(--line); background: var(--button); }
    .ladder, .route-line { list-style: none; padding: 0; margin: 22px 0 0; display: flex; flex-direction: column; gap: 12px; }
    .ladder li { display: flex; gap: 14px; align-items: flex-start; padding: 14px 16px; border-radius: 16px; background: var(--background); margin-left: calc(var(--rank) * 18px); border-left: 4px solid rgba(var(--accent-rgb), calc(1 - var(--rank) * .3)); }
    .rank { flex-shrink: 0; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 10px; background: var(--accent-background); color: var(--accent-strong); font-weight: 800; }
    .ladder p, .route-line p { margin: 2px 0 0; font-size: .9rem; color: var(--subtext); }
    .route-line li { position: relative; padding: 0 0 0 34px; }
    .route-line li::before { content: ''; position: absolute; left: 6px; top: 6px; width: 14px; height: 14px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 5px var(--accent-background); }
    .route-line li:not(:last-child)::after { content: ''; position: absolute; left: 12px; top: 26px; bottom: -10px; width: 2px; background: rgba(var(--accent-rgb), .4); }
    .route-line li:last-child::before { background: var(--sidebar-bg); }

    /* features */
    .features { margin-top: 88px; padding: 36px; border-radius: 26px; background: var(--sidebar-bg); color: var(--stage-ink); }
    .features ul { list-style: none; padding: 0; margin: 8px 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px 28px; }
    .features li { position: relative; padding-left: 28px; line-height: 1.6; font-size: .95rem; }
    .features li::before { content: ''; position: absolute; left: 0; top: .35em; width: 16px; height: 16px; border-radius: 5px; background: var(--accent); box-shadow: inset 0 0 0 4px rgba(255,255,255,.35); }

    /* matrix */
    .table-wrap { overflow-x: auto; border-radius: 20px; border: 1px solid var(--line); }
    table { width: 100%; border-collapse: collapse; min-width: 560px; font-size: .94rem; }
    th, td { text-align: left; padding: 15px 18px; border-bottom: 1px solid var(--line); vertical-align: top; }
    thead th { background: var(--button); font-size: .78rem; letter-spacing: .08em; text-transform: uppercase; color: var(--subtext); }
    tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
    tbody th { font-weight: 650; }
    tbody td:last-child { color: var(--subtext); }
    .pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: .78rem; font-weight: 750; background: var(--accent-background); color: var(--accent-strong); white-space: nowrap; }
    .pill-no { background: var(--button); color: var(--subtext); }

    /* faq */
    .faq-list { border-top: 1px solid var(--line); }
    details { border-bottom: 1px solid var(--line); }
    summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 20px; padding: 20px 4px; }
    summary::-webkit-details-marker { display: none; }
    summary h3 { margin: 0; font-size: 1.02rem; font-weight: 650; line-height: 1.5; }
    summary span { flex-shrink: 0; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--button); color: var(--accent-strong); font-size: 1.2rem; transition: transform .2s; }
    details[open] summary span { transform: rotate(45deg); background: var(--accent-background); }
    details p { margin: 0 4px 22px; color: var(--subtext); max-width: 820px; }

    /* related + final */
    .related { padding-top: 88px; }
    .article-card { display: flex; align-items: center; gap: 18px; padding: 22px 24px; border-radius: 22px; border: 1px solid var(--line); background: var(--button); text-decoration: none; transition: border-color .15s; }
    .article-card:hover { border-color: var(--accent); }
    .article-card strong, .article-card small { display: block; }
    .article-card small { color: var(--subtext); font-size: .88rem; margin-top: 4px; line-height: 1.55; }
    .article-ico { flex-shrink: 0; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: var(--accent-background); color: var(--accent-strong); font-size: 1.4rem; font-weight: 800; }
    .arrow { margin-left: auto; color: var(--accent-strong); font-size: 1.3rem; }
    .more { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    .more a { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line); background: var(--button); text-decoration: none; font-size: .88rem; }
    .more a:hover { border-color: var(--accent); color: var(--accent-strong); }
    .final { display: flex; justify-content: space-between; align-items: center; gap: 24px; margin-top: 88px; padding: 36px 40px; border-radius: 28px; background: linear-gradient(120deg, rgba(var(--accent-rgb), .18), var(--accent-background)); border: 1px solid rgba(var(--accent-rgb), .3); }
    .final h2 { margin-bottom: 6px; }
    .final p { margin: 0; color: var(--subtext); }
    .final > a { flex-shrink: 0; padding: 15px 24px; border-radius: 14px; background: var(--accent); color: #fff; font-weight: 750; text-decoration: none; }
    .final > a:hover { background: var(--accent-hover); }
    footer { padding: 28px 4px 0; color: var(--subtext); font-size: .8rem; }
    footer p { max-width: 760px; margin: 0; }

    @media (prefers-reduced-motion: reduce) {
        .rec, .progress b, .float { animation: none; }
    }
    @media (max-width: 920px) {
        .stage { grid-template-columns: 1fr; padding: 36px 26px 30px; }
        .phone-wrap { display: none; }
        .duo { grid-template-columns: 1fr; }
        .answer { grid-template-columns: 1fr; gap: 10px; }
    }
    @media (max-width: 680px) {
        .wcp { padding: 14px 16px 56px; }
        .stage { border-radius: 24px; padding: 28px 18px 20px; }
        .grab { padding: 16px; border-radius: 18px; }
        .grab-row { flex-direction: column; }
        .grab button { justify-content: center; width: 100%; }
        .sources, .track { grid-template-columns: 1fr; }
        .track { gap: 26px; }
        .track::before { top: 28px; bottom: 28px; left: 27px; right: auto; width: 2px; height: auto; background: repeating-linear-gradient(180deg, var(--accent) 0 10px, transparent 10px 18px); }
        .track li { display: grid; grid-template-columns: 56px 1fr; column-gap: 16px; padding-right: 0; }
        .track .node { grid-row: span 2; }
        .step-no { margin: 4px 0 4px; }
        .ladder li { margin-left: 0; }
        .panel, .features { padding: 24px 20px; }
        .answer { padding: 22px 20px; }
        .final { flex-direction: column; align-items: stretch; padding: 26px 22px; text-align: left; }
        .final > a { text-align: center; }
        .link-sec, .steps-sec, .matrix, .faq, .duo, .related { padding-top: 64px; }
        .features, .final { margin-top: 64px; }
    }
</style>
