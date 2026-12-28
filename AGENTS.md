# cobalt_bam — Agent Context (project-wide)

## Repo map
- `api/`: Node 20 (ESM) Express API (media downloader + users/payments + discover/social module)
- `web/`: SvelteKit frontend (Cloudflare Pages adapter + Pages Functions)
- `cobalt-chart/`: Helm chart for API (GKE)
- `docs/`: API docs + ops docs (`docs/api.md`, `docs/discover-ops.md`, websocket docs)
- Upstream code reference: when the user says "upstream code", treat the local git branch `sync-api-from-upstream` as the canonical upstream-synced reference unless they explicitly mean the deployed upstream server runtime instead.

## Supported languages
- `de` (German)
- `en` (English)
- `es` (Spanish)
- `fr` (French)
- `ja` (Japanese)
- `ko` (Korean)
- `ru` (Russian)
- `th` (Thai)
- `vi` (Vietnamese)
- `zh` (Chinese)

## Shell/file access rule (must-follow)
- Do not use PowerShell cmdlets to read or write repository files. This includes `Get-Content`, `Set-Content`, `Out-File`, `[IO.File]::WriteAllLines`, and similar PowerShell file APIs.
- For reading files, use `rg`, `python -c` with `Path(...).read_text(encoding='utf-8')`, or project-native tools.
- For editing files, use `apply_patch` for targeted edits. If scripting is necessary, use Python with explicit `encoding='utf-8'`.
- PowerShell may still be used only as the command launcher on Windows, but not as the file reader/writer.

## Production architecture
- **Frontend**: Cloudflare Pages (project: `freesavevideo-online`)
- **Backend**: GKE (namespace: `infra`), exposed as `https://api.freesavevideo.online/`
- **WebSocket**: `wss://api.freesavevideo.online/ws` (see `docs/websocket-troubleshooting.md`)
- **Network ACL note**: `api1.freesavevideo.online` is protected by a Cloudflare rule and only allows the API server egress IP. External/manual checks to `api1` are expected to fail and should not be treated as downtime.
- **Upstream server (api2) note**: `upstreamUrl=https://api2.freesavevideo.online`. In this setup, the agent can inspect upstream logs directly from local runtime (for example, `docker logs -f cobalt-upstream`).
- **Local upstream runtime note**: when switching upstream to the home-IP container, run it from `D:\code\cobalt_bam\api` with `pnpm start`.
- **Cloudflared exposure note**: to expose the local upstream service for end-to-end verification, run `cloudflared tunnel run freesave`.
- **Kubernetes ops note**: the agent has `kubectl` access. When debugging API production issues, first run `kubectl get pod -n infra` to locate API pods, then run `kubectl logs -n infra <pod-name> --since=30m` (or `-f`) to inspect API logs.

## Supported download services
- List is in `README.md` / `api/README.md` (core logic + patterns live in `api/src/processing/service-config.js`)

## FFmpeg reliability (2026-10-11)
- Dailymotion performance measurements: `docs/dailymotion-performance-2026-10-11.md`. For `xbdiup6`, full server processing with current AAC re-encoding took 164.699 s vs 22.335 s with audio copy; local 300-second samples confirmed AAC encoding CPU cost. These are controlled server tests, not browser downloads or a guaranteed speedup. Do not remove all HLS audio workarounds based on this one video.
- Dailymotion MP4 optimization: preserve `hlsAudioCodec` from the extractor through match-action and encrypted stream data. Only explicitly advertised AAC-LC (`mp4a.40.2`) selects audio copy with `aac_adtstoasc`; unknown codecs/profiles keep AAC encoding. Modified full remux was validated in an isolated production-container process (14.469 s, full audio decode and three A/V seek samples), not a live deployment or optimized browser download.
- Dailymotion competitor delivery and SEO findings: `docs/dailymotion-research-2026-10-11.md`. Klipa's observed browser delivery used its own complete MP4 endpoint; direct Dailymotion CDN MP4 extraction by its backend is unproven. Our Dailymotion playlist expansion is unsupported; landing copy must reflect this.
- Read `docs/ffmpeg-hls-incident-2026-10-11.md` when investigating empty downloads, FFmpeg crashes, or HLS processing.
- Linux HLS processing (`isHLS === true`) must use `/usr/bin/ffmpeg` via `selectFfmpegExecutable` in `api/src/stream/ffmpeg.js`; do not rely on a platform-specific allowlist for HLS. Windows keeps the packaged binary. Preserve existing system-FFmpeg service workarounds for non-HLS inputs.
- Dailymotion `xbdiup6` reproduced `ffmpeg-static` SIGSEGV with zero output; the system binary produced a valid five-second H.264/AAC MP4 using the same inputs and parameters. This is sample validation, not full browser download validation; other platforms were assessed from code, not proven to crash.
- yt-dlp metadata extraction and FFmpeg processing are separate stages. Using yt-dlp for extraction does not ensure that the later API merge uses system FFmpeg. The generic full-file fallback explicitly supplies the system FFmpeg location on Linux.
- Keep FFmpeg warning diagnostics and the selected executable in failure logs. Do not interpret every download failure as this binary issue or assume all static builds are unreliable.

## Direct Bridge download flow
- "Direct Bridge" means: the API extracts real media resource URLs, returns them to the browser as `redirect` metadata, and avoids creating a `/tunnel` URL for that service.
- Use Direct Bridge for services where browser/CDN direct download is stable and server proxying is unnecessary or less reliable. Current examples: `deeplearningai`, `tiktok`.
- API shape: return `status: "redirect"` with `url`, `filename`, `service`, `directUrl`, and optional `directUrlCandidates`. Do not attach `tunnelUrl` for Direct Bridge services.
- Web flow: detect the service-specific redirect response, open a preview/download modal, preview with the direct URL, try direct `fetch` first, and auto-save when CORS allows it.
- CORS handling follows the SnapWC-style route-around model: frontend JS cannot bypass CORS; on direct fetch failure, try the browser extension via `FSV_EXTENSION_DOWNLOAD`; if unavailable, offer browser handoff with an `<a download target="_blank" rel="noreferrer noopener nofollow">` link and copy-link action.
- Extension flow: content bridge must allowlist the direct CDN/resource URLs, then call `chrome.downloads.download` through `FSV_DOWNLOAD_URL`. Add a platform adapter when the source page has stable metadata that can expose cleaner media candidates.
- Do not silently fall back to API tunnel for Direct Bridge unless the product decision changes explicitly; this flow is intentionally direct-first, extension-second, browser-handoff-last.

## Deployment (prod)

### API (GKE)
- **Trigger**: push to GitHub `main` runs CircleCI (`.circleci/config.yml`), which uses path filtering: the API deploys only when `api/`, `cobalt-chart/`, `.circleci/config.yml` or `.circleci/deploy.yml` changed. Web-only, extension-only and docs/README pushes do not redeploy the API.
- **Pipeline**: build & push image `gcr.io/ebay-mag/kubein/cobalt:<tag>` then `helm upgrade --install cobalt ./cobalt-chart -n infra ...`
- **Social sync CronJob**: `infra/cluster-metrics` runs every 12 hours (`0 */12 * * *`) and executes `node src/util/sync-enabled-accounts.js` inside the same image

### Web (Cloudflare Pages)
- Build: `pnpm -C web build`
- Deploy: `npx wrangler@4 pages deploy ".svelte-kit/cloudflare" --project-name "freesavevideo-online" --branch "main"`
- Sitemap dates: `pnpm build` ends with `scripts/update-sitemap-lastmod.mjs`, which sets each sitemap `<lastmod>` to the date that page's content last changed (fingerprints in `web/seo-lastmod.json`) and queues changed URLs in `web/.indexnow-pending.json` (gitignored). Commit `web/seo-lastmod.json` whenever a build changes it. After the deploy is live, run `pnpm -C web indexnow:submit` (needs `INDEXNOW_KEY`) to send only those changed URLs; `--all` sends the whole sitemap.
- After deploy: `node web/scripts/verify-libav-assets.mjs --url https://freesavevideo.online` (also run on the `*.pages.dev` preview URL). `pnpm build` already checks the build output. On 2026-12-04 a single flipped bit in a deployed LibAV `.wasm` made every browser-processed download fail with `queue.generic_error` (WebAssembly `RuntimeError` at `initializing`) until the next deploy; if the check fails, rebuild and redeploy.
- Build-time env vars live on the Cloudflare Pages project (see `web/README.md`): `WEB_DEFAULT_API`, `WEB_CLERK_PUBLISHABLE_KEY`, `WEB_TURNSTILE_KEY`, etc.

## API surface (high level)
- **Downloader**: `POST /` and `POST /expand` (request schema: `docs/api.md`), may return `redirect` or `tunnel`; tunnel served at `GET /tunnel`
- **Health/info**: `GET /`, `GET /health`, `GET /ws/health`
- **Social/Discover**: routes under `/social` (admin console + discover content)
  - Admin auth is **JWT** (env `JWT_SECRET`; middleware: `api/src/middleware/admin-auth.js`)
  - Data: `social_accounts`, `social_videos`, `social_video_events_daily`
- **Users**: routes under `/user`
  - End-user auth is **Clerk** (`@clerk/express`): `/me`, `/points/consume`, `/feedback`, `/collection-memory/*`
  - Admin endpoints: `/user/admin/*` (uses the same admin JWT)
- **Payments**: routes under `/payments`
  - WeChat Pay credits top-up (`/payments/credits/wechat/native`, `/payments/wechat/notify`)

## Auth/config notes
- Downloader endpoint auth is optional (supports API keys + sessions; see envs in `docs/run-an-instance.md` + code in `api/src/core/env.js`)
- Turnstile + JWT sessions exist (when configured): `api/src/security/turnstile.js`, `api/src/security/jwt.js`
- Multi-instance requires Redis (`API_INSTANCE_COUNT>=2` ⇒ `API_REDIS_URL`): `api/src/core/env.js`
- API envs already include `CLERK_SECRET_KEY` and `CLERK_PUBLISHABLE_KEY` in `api/.env`; do not ask again.
- For project details, read the code or add logs to verify; avoid asking the user for information that can be derived from the repo.
- Local testing: set `IS_UPSTREAM_SERVER=false` in `api/.env` so Clerk points/memory flows are enabled (the user often runs local API as upstream otherwise).

## Data/storage notes
- DB is PostgreSQL in prod (`DB_TYPE=postgresql` + `DB_*`); user + social modules require Postgres (`api/src/db/*`)
- Social/resource tables are created manually; dev: from `api/` run `pnpm run init-social`; prod (no pnpm): run `node init-social.js` (calls `src/setup-social.js` / `initDatabase`).
- Some services may need cookies for reliable extraction; cookie file is configured via `COOKIE_PATH` and mounted in Helm (`cobalt-chart/templates/deployment.yaml`)
- Instagram extraction may use an upstream fallback (`INSTAGRAM_UPSTREAM_URL`) to bypass WAF/rate-limits (see `docs/run-an-instance.md`)

## Web UI (notable routes)
- Main downloader UI: `/<lang>/`
- Discover: `/<lang>/discover`
- Admin console entry: `/<lang>/console-manage-2025`
  - Pages: `/accounts`, `/videos`, `/users`, `/orders`, `/feedback`
  - Admin token is issued by `/social/auth/login` and stored client-side as `admin_token`

## Discover/social sync + thumbnail expiry
- Sync implementation: `api/src/processing/social/sync.js` (TikTok: embed scrape + oEmbed; Instagram: profile API + oEmbed)
- `thumbnail_url` is often a signed URL with expiry (TikTok commonly ~2 days via `x-expires`)
- Tools:
  - Analyze TTL: `pnpm -C api social:thumb-expiry`
  - Sync enabled accounts: `pnpm -C api social:sync-enabled` (CronJob uses this)

## Product constraints & response format

- Keep generated task artifacts (screenshots, audit reports, observation JSON, and operational tracking Markdown) outside the repository. Use `%USERPROFILE%/.codex/task-artifacts/<project-or-task>/` and absolute paths in follow-up tasks. Do not add these files under `docs/`; maintained project documentation and product assets may remain in the repository when needed.
- No paid 3rd-party APIs; prefer free oEmbed; scraping as fallback; allow graceful degradation.
- Responses use fixed format: `PM:` + `Dev:`; every `Dev` message asks 0~3 clarifying questions first, then provides方案与任务拆分.

## Encoding hygiene (must-follow)
- When editing files with non-ASCII text (e.g., Chinese), always read/write as UTF-8.
- Avoid PowerShell defaults that can introduce mojibake; prefer `python` with `encoding='utf-8'` or `apply_patch` to preserve Unicode.
- If you add new UI strings, keep them ASCII unless you can guarantee UTF-8 encoding and the file already contains Unicode.
- For `web/i18n/**/*.json`, DO NOT use `Get-Content` + `Set-Content`/`Out-File` rewrite flows. Use only:
  - `apply_patch` for localized edits, or
  - Python scripts that explicitly read/write with `encoding='utf-8'`.
- After any i18n edit, run `pnpm -C web i18n:check-encoding` before finalizing changes.

### Correct UTF-8 reading workflow (must-follow)
- Do not decide that a UTF-8 file is corrupted from PowerShell `Get-Content`, `Select-String`, or terminal-rendered output alone; Windows console codepages can display valid UTF-8 text as mojibake.
- To verify file content, read bytes/text with Python using `Path(...).read_text(encoding='utf-8')`, then print samples with `value.encode("unicode_escape").decode()` so the terminal cannot hide or create mojibake.
- Keep verification scripts ASCII-only. Represent non-ASCII expected text as Unicode escapes such as `r'\u4e2d\u6587'`, then decode inside Python with `.encode('ascii').decode('unicode_escape')`.
- Before fixing suspected encoding damage, confirm with at least one byte-safe check, such as an exact Unicode-escape sample match, `pnpm -C web i18n:check-encoding` for i18n files, or `rg -n "�|\\uFFFD|锟|鎴|馃" <file>`.
- If UTF-8 Python reads and Unicode-escape spot checks are clean, treat mojibake shown by PowerShell or the terminal as a display issue and do not rewrite the file.

### Safe copywriting edit workflow (must-follow)
- Treat PowerShell command text itself as unsafe for non-ASCII. Even when Python reads/writes files with `encoding='utf-8'`, non-ASCII literals embedded in a PowerShell here-string can be converted to `?` before Python receives them.
- For multi-locale or non-ASCII copy edits, use one of these safe approaches:
  1. Prefer `apply_patch` for small targeted edits.
  2. If a script is needed, keep the script source ASCII-only and represent non-ASCII text as Unicode escapes such as `\u597d\u770b\u89c6\u9891`, or load the copy from an existing UTF-8 file instead of embedding literal CJK/JP/KR/RU/TH text in the shell command.
  3. In Python, always use `Path(...).read_text(encoding='utf-8')` and `write_text(..., encoding='utf-8')`, and `json.dumps(..., ensure_ascii=False, indent=4)` for JSON.
- After scripted i18n edits, run all of:
  - `pnpm -C web i18n:check-encoding`
  - `rg -n "\?\?|�|\\uFFFD|锟|鎴|馃" web/i18n`
  - Spot-check the exact changed keys with Python using `value.encode("unicode_escape").decode()` for non-Latin locales, so terminal codepages cannot hide corruption.
- If the encoding check reports repeated `?` or missing expected script characters, stop feature work immediately. Restore or rewrite only the corrupted keys using an ASCII-only Python script with Unicode escapes, then rerun the checks before continuing.
- Do not ignore encoding warnings just because the build passes; a clean `pnpm -C web i18n:check-encoding` is required for any copy/i18n change.

### Encoding incident notes (2026-02)
- Root cause: in Windows PowerShell, `Get-Content` on UTF-8-without-BOM files may be decoded with legacy codepage, then writing back as UTF-8 corrupts CJK text.
- DO NOT use this pattern on CJK files:
  - `Get-Content` -> mutate array -> `[IO.File]::WriteAllLines(...)`
  - `Set-Content` / `Out-File` without explicit UTF-8 handling
- Safe edit order for CJK files:
  1. Prefer `apply_patch` for targeted edits.
  2. If scripting is required, use Python with explicit `encoding='utf-8'` for both read and write.
  3. Avoid full-file rewrite if a localized patch is enough.
  4. After edits, run a quick mojibake scan:
     - `rg -n "�|\\uFFFD|锟|鎴|馃" <file>`
     - and spot-check known CJK UI strings.
- If mojibake is detected:
  - stop further edits immediately,
  - restore text before continuing feature changes.

## Frontend build and deployment

### Sitemap indexing experiment (2026-11-04)
- On 2026-11-04, the focused `https://freesavevideo.online/sitemap.xml` was verified live. Google Search Console showed it submitted and successfully read on 2026-11-04, with 80 discovered pages; discovery does not imply indexing.
- The intended sitemap contains 80 URLs: the three URLs shown in the Search Console indexed-pages report last updated 2026-10-23 (`/en`, `/es/download`, `/ja/download`) and supported locale variants of 14 dedicated landing pages from the recent traffic review. The selection is maintained in `web/src/routes/sitemap.xml/+server.ts`.
- Track GSC sitemap processing, indexed pages and search impressions/clicks over time. Report meaningful changes and actionable issues; avoid detailed attribution work unless requested. Sitemap pruning alone is not evidence of improved indexing or search traffic. Do not assume removed URLs are deindexed.
- An older TikTok indexing experiment has its own tracking; this sitemap change is a concurrent change and can confound causal conclusions.

### All languages indexable (2026-12-27, current policy)
- User decision: the index-focus policy below is ended. Google still indexed only 4 URLs after four weeks, while the user reported ChatGPT referrals (which rely on Bing) at about a third of their former level. The noindex change is the suspected cause, not a proven one; the `/en` homepage also lost ChatGPT landings without a site change.
- Every routed translation is `index,follow` with hreflang again. Only `publicNoindexPaths`, `/about/*` and `/support` stay noindex (`web/src/lib/seo/indexing.ts`).
- The sitemap lists every public hub, landing, guide and learn page in every language it is routed in, replacing both the 2026-11-04 and 2026-11-30 selections. Do not trim it or noindex translations to help Google without the user asking.
- Judge recovery by ChatGPT/Bing referrals over the following weeks; recrawling takes time.

### Index-focus policy (2026-11-30, ended 2026-12-27, history only)
- GSC on 2026-11-30: 4 indexed, 176 not indexed (98 discovered-not-crawled, 45 crawled-not-indexed, 21 stale soft 404). URL Inspection showed crawl/index allowed and self canonical, so the cause is Google's quality selection, not a technical block. Search traffic is brand-only; 87 external links, all to `/en`.
- Policy (user-approved): non-English pages are `noindex,follow` (meta + `X-Robots-Tag`) and dropped from hreflang, except allowlisted hubs `/de/download`, `/es/download`, `/ja/download`. Pages with no English variant keep indexing. Source of truth: `indexableLocalizedPaths` / `shouldNoindexLocalizedPath` in `web/src/lib/seo/indexing.ts`.
- The sitemap now lists only indexable URLs: the 5 hubs plus the English variants of the featured landing slugs (supersedes the 80-URL selection above).
- Exception (2026-12-20, user-approved): GA showed ChatGPT referrals falling from ~170/day (12-08..10) to ~55/day (12-19) as Bing/OpenAI dropped the noindexed `/es`, `/fr`, `/de`, `/ru` homepages and `/fa/download/aparat-video-downloader` (Persian is Aparat's market). The `/de`, `/es`, `/fr` homepages and the Persian Aparat page are indexable again and in the sitemap. The `/en` homepage also lost most of its ChatGPT landings with no site change; that part is unexplained. AI-assistant referrals are evidence for indexing decisions too, not only GSC.
- Backlink work is off-site and tracked in `%USERPROFILE%/.codex/task-artifacts/freesavevideo-seo/backlinks-plan-2026-11-30.md`. Expect 4-12 weeks before index changes; do not re-open translations to indexing without new GSC evidence.

- The agent may run `pnpm build`, `pnpm run build`, or `pnpm -C web build` and complete frontend deployment to the existing Cloudflare Pages project when needed for the user's task.
- For frontend deployment, verify the production build-time configuration, run the build, deploy using the command above, and verify the deployment result.
- For routine development, prefer targeted checks and tests such as `pnpm -C web check`, API tests, syntax checks, and i18n encoding checks.

