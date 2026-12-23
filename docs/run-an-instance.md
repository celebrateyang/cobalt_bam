# how to host a cobalt instance yourself
## using docker compose and package from github (recommended)
to run the cobalt docker package, you need to have `docker` and `docker-compose` installed and configured.

if you need help with installing docker, follow *only the first step* of these tutorials by digitalocean:
- [how to install docker](https://www.digitalocean.com/community/tutorial-collections/how-to-install-and-use-docker)
- [how to install docker compose](https://www.digitalocean.com/community/tutorial-collections/how-to-install-docker-compose)

## how to run a cobalt docker package:
1. create a folder for cobalt config file, something like this:
    ```sh
    mkdir cobalt
    ```

2. go to cobalt folder, and create a docker compose config file:
    ```sh
    cd cobalt && nano docker-compose.yml
    ```
    i'm using `nano` in this example, it may not be available in your distro. you can use any other text editor.

3. copy and paste the [sample config from here](examples/docker-compose.example.yml) for either web or api instance (or both, if you wish) and edit it to your needs.
    make sure to replace default URLs with your own or cobalt won't work correctly.

4. finally, start the cobalt container (from cobalt directory):
    ```sh
    docker compose up -d
    ```

if you want your instance to support services that require authentication to view public content, create `cookies.json` file in the same directory as `docker-compose.yml`. example cookies file [can be found here](examples/cookies.example.json).
for vimeo, adding `vimeo_bearer` (`access_token=<token>`) lets cobalt prefer Vimeo's direct file links and keep downloads on redirect instead of tunneling through your server when possible.

### SOOP age-verified sessions on the home upstream

Add a `sooplive` array to the JSON file selected by `COOKIE_PATH`. Each entry
must be the full Cookie request header from a SOOP browser session whose account
has completed age verification and can play the requested video. Use the header
sent to `api.m.sooplive.com/station/video/a/view`; a Netscape cookie export must
be converted to header format first. Never commit real session values.

SOOP cookies load only when `IS_UPSTREAM_SERVER=true`. Restart the upstream after
editing the file. In this deployment, run `pnpm start` from `api/` on the home
machine and expose it with `cloudflared tunnel run freesave` as usual.

The main API sends all SOOP requests directly to the first URL configured in
`UPSTREAM_CN_URLS` (the home `api2` node in this deployment). Keep that URL first;
an empty list disables SOOP forwarding. There is no failover to other nodes.
Media processing uses that upstream's tunnel, preserving its network exit.
Session cookies are sent only to the SOOP metadata endpoint, not to the browser
or indiscriminately to CDN hosts. Extra CDN authentication, if required, still
needs verification with the actual account; cookie support alone does not prove
a complete download works. Expired or insufficient sessions retain the age error.

Validate using the affected VOD: confirm authenticated metadata contains usable
media URLs, then download the entire MP4 through the upstream and verify audio,
video, and duration. Do not log Cookie headers or signed media URLs.

cobalt package will update automatically thanks to watchtower.

it's highly recommended to use a reverse proxy (such as nginx) if you want your instance to face the public internet. look up tutorials online.

## run cobalt api outside of docker (useful for local development)
requirements:
- node.js >= 18
- git
- pnpm
- `yt-dlp` (recommended for YouTube and generic fallback extraction when running outside Docker)

1. clone the repo: `git clone https://github.com/imputnet/cobalt`.
2. go to api/src directory: `cd cobalt/api/src`.
3. install dependencies: `pnpm install`.
4. create `.env` file in the same directory.
5. add needed environment variables to `.env` file. only `API_URL` is required to run cobalt.
    - if you don't know what api url to use for local development, use `http://localhost:9000/`.
6. run cobalt: `pnpm start`.

if you're running outside Docker and want YouTube or the generic fallback extractor to work reliably, install `yt-dlp` and make sure it's available in `PATH`. if it's installed somewhere custom, set `YTDLP_BIN` to the executable path.

### optional: NOWPayments crypto credit and membership checkout

NOWPayments provides one-time USD-priced credit packs and the founding annual
membership paid with supported cryptocurrencies. Configure:

- `NOWPAYMENTS_API_KEY`
- `NOWPAYMENTS_IPN_SECRET`
- `NOWPAYMENTS_IPN_CALLBACK_URL` (defaults to `<API_URL>/payments/nowpayments/ipn`)
- `NOWPAYMENTS_PAYOUT_CURRENCY` (defaults to `usdcmatic`; must match the account's
  actual hosted-checkout settlement currency)
- `NOWPAYMENTS_API_BASE` (optional; defaults to `https://api.nowpayments.io`)

The production IPN listener is:

```text
https://api.freesavevideo.online/payments/nowpayments/ipn
```

The checkout endpoints create a hosted NOWPayments invoice without a
`pay_currency`, so the customer chooses the enabled coin and network on the
NOWPayments page. Enabled choices are controlled by the merchant account's Coin
settings. The API validates `x-nowpayments-sig` with HMAC-SHA512, binds the
remote `invoice_id` and subsequent `payment_id` to the local order, and grants
credits or membership time only for a fully paid `finished` payment.
`confirming`, `confirmed`, and `partially_paid` do not grant access. The
authenticated checkout endpoints are
`POST /payments/credits/nowpayments` and
`POST /payments/memberships/nowpayments`. Repeated IPNs and order-status syncs
are idempotent. Never expose the API key or IPN secret to the browser or commit
them.

NOWPayments applies its current minimum after the customer selects a coin. The
hosted page may hide or reject a coin whose network or settlement minimum is
above the invoice price. The configured payout currency is used to validate the
final `outcome_currency` before granting the purchase.

### optional: Buy Me a Coffee credit checkout

Buy Me a Coffee provides fixed USD Shop products for international card
checkout. Configure the production webhook signing secret:

- `BUYMEACOFFEE_WEBHOOK_SECRET`
- `BUYMEACOFFEE_PRODUCT_199_ID` (optional; defaults to `581332`)
- `BUYMEACOFFEE_PRODUCT_199_URL` (optional; defaults to the public $1.99 product)
- `BUYMEACOFFEE_PRODUCT_499_ID` (optional; defaults to `581334`)
- `BUYMEACOFFEE_PRODUCT_499_URL` (optional; defaults to the public $4.99 product)

Create a Buy Me a Coffee webhook with this endpoint:

```text
https://api.freesavevideo.online/payments/buymeacoffee/webhook
```

Subscribe to `extra_purchase.created`, `extra_purchase.updated`, and
`extra_purchase.refunded`. Copy the
webhook detail page's Signing Secret into `BUYMEACOFFEE_WEBHOOK_SECRET`.
Keep quantity selection and pay-what-you-want off. Remove the payment-code
question from all Shop credit and membership products, and update their
descriptions and thank-you messages to ask buyers to use the same verified email
as their FreeSaveVideo account in **Contact information > Email** at checkout.
These merchant-dashboard changes are separate from deploying this repository.

Signed successful callbacks without a code match `supporter_email` against Clerk
and the local users table. Only a unique enabled account with that exact verified
email is eligible. Addresses are trimmed and lowercased; dots and plus aliases
are never removed. A matching pending product order is reserved; if none exists,
an order is created from the validated product. Credits or membership duration
are then granted using the existing transactional fulfillment logic. Legacy
order-code callbacks remain supported for purchases made before this change.
Clerk/network/database errors return HTTP 500 for provider retry. Missing,
unverified, ambiguous, or unmatched emails remain in the admin receipt list.

Each receipt is locked and bound to one order. Both credit and membership
fulfillment check the same receipt and both order tables, so repeated callbacks
or later code submissions cannot reuse a transaction. Membership activation
starts at fulfillment and extends existing membership without losing paid days.

Before enabling the new production callback handler, reconcile payments already
granted manually. The admin receipt list has **Grant benefits** (grant the paid
product once) and **Record already granted manually** (mark the order paid and
receipt fulfilled without changing points or subscriptions). Both require an
explicit website user ID. Do not use Grant benefits for a payment already added
through the user balance editor. There is no automatic historical backfill.
See [rollout details](buymeacoffee-email-fulfillment.md).
Verify a real same-email purchase without submitting a code after deployment;
a dashboard test only verifies connectivity and signatures.
The account page preserves `bmc_order` in its URL so refreshing restores the
authenticated order. Closing the instructions does not cancel the
provider payment. Keep the receipt if reconciliation is needed; do not pay again.
The API verifies `x-signature-sha256` against the raw request body, then checks
Shop product ID, USD amount, quantity, and transaction ID before granting
benefits. Dashboard test events (`live_mode=false`) never grant benefits.

### optional: discover/social module
if you want to use the Discover page (`/discover`) and the admin console (`/console-manage-2025`), initialize the social tables (and re-run after pulling schema updates):

```sh
pnpm -C api init-social
```

### ubuntu 22.04 workaround
`nscd` needs to be installed and running so that the `ffmpeg-static` binary can resolve DNS ([#101](https://github.com/imputnet/cobalt/issues/101#issuecomment-1494822258)):

```bash
sudo apt install nscd
sudo service nscd start
```

## list of all environment variables
### variables for api
| variable name         | default   | example                 | description |
|:----------------------|:----------|:------------------------|:------------|
| `API_PORT`            | `9000`    | `9000`                  | changes port from which api server is accessible. |
| `API_LISTEN_ADDRESS`  | `0.0.0.0` | `127.0.0.1`             | changes address from which api server is accessible. **if you are using docker, you usually don't need to configure this.** |
| `API_URL`             | ➖        | `https://api.cobalt.tools/` | changes url from which api server is accessible. <br> ***REQUIRED TO RUN THE API***. |
| `API_NAME`            | `unknown` | `ams-1`                 | api server name that is shown in `/api/serverInfo`. |
| `API_EXTERNAL_PROXY`  | ➖        | `http://user:password@127.0.0.1:8080`| url of the proxy that will be passed to [`ProxyAgent`](https://undici.nodejs.org/#/docs/api/ProxyAgent) and used for all external requests. HTTP(S) only. |
| `CORS_WILDCARD`       | `1`       | `0`                     | toggles cross-origin resource sharing. <br> `0`: disabled. `1`: enabled. |
| `CORS_URL`            | not used  | `https://cobalt.tools`  | cross-origin resource sharing url. api will be available only from this url if `CORS_WILDCARD` is set to `0`. |
| `COOKIE_PATH`         | not used  | `/cookies.json`         | path for cookie file relative to main folder. |
| `UPSTREAM_URLS` | not used | `https://api3.example.com,https://api4.example.com` | comma-separated cobalt upstream pool used by download fallbacks and generic upstream extraction. supersedes `INSTAGRAM_UPSTREAM_URL` when set. |
| `UPSTREAM_GLOBAL_URLS` | not used | `https://api3.example.com` | optional comma-separated global/overseas upstream pool. overrides automatic region detection for matching URLs and may add URLs not present in `UPSTREAM_URLS`. |
| `UPSTREAM_CN_URLS` | not used | `https://api2.freesavevideo.online` | optional comma-separated China mainland upstream pool. overrides automatic region detection for matching URLs and may add URLs not present in `UPSTREAM_URLS`. |
| `UPSTREAM_API_KEY` | not used | `11111111-1111-1111-1111-111111111111` | optional `Api-Key` value sent to upstream nodes. supersedes `INSTAGRAM_UPSTREAM_API_KEY` when set. |
| `UPSTREAM_TIMEOUT_MS` | `12000` | `8000` | headers wait timeout (ms) for ordinary upstream fallback requests. supersedes `INSTAGRAM_UPSTREAM_TIMEOUT_MS` when set. |
| `UPSTREAM_YOUTUBE_HEADERS_TIMEOUT_MS` | `20000` | `20000` | YouTube-specific upstream headers wait timeout (ms). Allows normal yt-dlp work to finish without using the same budget for JSON body transfer. |
| `UPSTREAM_BODY_TIMEOUT_MS` | `5000` | `5000` | timeout (ms) for reading the upstream JSON response after headers arrive. |
| `UPSTREAM_MAX_ATTEMPTS` | `2` | `1` | maximum upstream nodes to try for one request. Instagram download fallback tries each eligible global node once instead, unless the caller supplies an explicit attempt limit. single-node pools are tried once. |
| `UPSTREAM_CIRCUIT_FAILURES` | `3` | `3` | consecutive node-level failures before an upstream is temporarily removed from selection. |
| `UPSTREAM_CIRCUIT_COOLDOWN_MS` | `60000` | `120000` | cooldown before a failed upstream node can be tried again. |
| `UPSTREAM_HEALTH_CHECK_INTERVAL_MS` | `600000` | `600000` | active upstream `/health` polling interval on the main API. Set to 600000 for 10 minutes. |
| `INSTAGRAM_UPSTREAM_URLS` | not used | `https://api7.example.com` | comma-separated upstream nodes Instagram posts and stories are sent to; each must also be in the upstream pool. on a main server, it also stops using its own `instagram`/`instagram_bearer` login, so one session is used from one machine. on an upstream node (`IS_UPSTREAM_SERVER=true`), it stops Instagram from being handed on to other nodes. |
| `TWITTER_UPSTREAM_URLS` | not used | `https://api7.example.com` | comma-separated upstream nodes the Twitter/X fallback is sent to (when local extraction fails, e.g. sensitive media hidden from logged-out requests); each must also be in the upstream pool. keep the logged-in `twitter` cookie on these nodes. unset: any eligible global node. |
| `INSTAGRAM_UPSTREAM_URL` | not used | `https://example.ngrok-free.app/` | fallback cobalt instance used when instagram/bilibili/douyin extraction fails locally (e.g. WAF/rate-limits), and optionally for Instagram creator sync (Discover/admin). |
| `INSTAGRAM_UPSTREAM_API_KEY` | not used | `11111111-1111-1111-1111-111111111111` | optional `Api-Key` value (sent as `Authorization: Api-Key ...`) for `INSTAGRAM_UPSTREAM_URL`. |
| `INSTAGRAM_UPSTREAM_TIMEOUT_MS` | `12000` | `8000` | request timeout (ms) for upstream fallback. |
| `DOUYIN_UPSTREAM_MIN_BYTES` | `8388608` | `16777216` | route large Douyin files (bytes) through upstream fallback (default 8 MB). |
| `GENERIC_EXTRACTOR_ENABLED` | `1` | `1` | enables the generic unsupported-site fallback extractor. Keep URL safety validation enabled when exposing this publicly. |
| `GENERIC_USE_UPSTREAM` | `1` | `1` | tries upstream before local generic extraction when `UPSTREAM_URLS` or `INSTAGRAM_UPSTREAM_URL` is configured. |
| `GENERIC_HTML_PROBE_TIMEOUT_MS` | `3000` | `5000` | timeout in ms for the lightweight generic HTML probe stage. |
| `GENERIC_YTDLP_TIMEOUT_MS` | `35000` | `45000` | timeout in ms for generic `yt-dlp` extraction. |
| `GENERIC_FORCE_TUNNEL` | `1` | `0` | forces generic fallback downloads through cobalt tunnels instead of redirecting. |
| `PROCESSING_PRIORITY` | not used  | `10`                    | changes `nice` value* for ffmpeg subprocess. available only on unix systems. |
| `FREEBIND_CIDR`       | ➖        | `2001:db8::/32`         | IPv6 prefix used for randomly assigning addresses to cobalt requests. only supported on linux systems. see below for more info. |
| `RATELIMIT_WINDOW`    | `60`      | `120`                   | rate limit time window in **seconds**. |
| `RATELIMIT_MAX`       | `20`      | `30`                    | max requests per time window. requests above this amount will be blocked for the rate limit window duration. |
| `DURATION_LIMIT`      | `10800`   | `18000`                 | max allowed video duration in **seconds**, including YouTube video and audio downloads. YouTube extraction rejects longer media before creating tunnels; the main API also checks duration metadata returned by upstream instances. |
| `YOUTUBE_CLIP_CONCURRENCY` | `2` | `1`                   | how many YouTube clips (episodes) one upstream cuts at the same time. further browsers wait. `0` removes the limit. |
| `TUNNEL_LIFESPAN`     | `90`      | `120`                   | the duration for which tunnel info is stored in ram, **in seconds**. |
| `TUNNEL_DEBUG_LOGS`   | not used  | `true`                  | enables verbose `[TUNNEL]` and `[ITUNNEL]` stream debugging logs. leave unset in production unless investigating tunnel behavior. |
| `LOG_TIMESTAMPS`      | `1`       | `0`                     | prefixes every log line with an ISO-8601 UTC time. set to `0` if a log collector already adds times. |
| `YTDLP_BIN`           | not used  | `/usr/local/bin/yt-dlp` | optional path to a custom `yt-dlp` binary when not available in `PATH`. |

\* the higher the nice value, the lower the priority. [read more here](https://en.wikipedia.org/wiki/Nice_(Unix)).

#### Douyin upstream relay (large files)
When a Douyin file is larger than `DOUYIN_UPSTREAM_MIN_BYTES`, the main server can use the upstream instance as a relay so the CDN sees the upstream IP while the browser downloads from the main domain.

Flow (high level):
- main server detects a large Douyin file.
- main server calls upstream (via `UPSTREAM_URLS`, or legacy `INSTAGRAM_UPSTREAM_URL`) to resolve the media.
- upstream returns a direct CDN URL.
- main server uses upstream `/relay` to fetch the CDN media with proper headers and streams it back to the user.

Notes:
- `/relay` is available only on upstream instances (`IS_UPSTREAM_SERVER=true`).
- if `UPSTREAM_API_KEY` or `INSTAGRAM_UPSTREAM_API_KEY` is set, `/relay` requires `Authorization: Api-Key ...`.
- direct browser downloads from Douyin CDN can return 403 without proper Referer/UA, so the relay path keeps the request server-side.

#### Upstream pool health
When multiple upstream URLs are configured, the API tracks node-level failures and temporarily removes unhealthy nodes after `UPSTREAM_CIRCUIT_FAILURES` consecutive network/timeout/5xx failures. The admin-protected `GET /upstreams/health` endpoint returns the current pool state, including circuit status, consecutive failures, latency, and last success/failure times.

Each upstream request carries `X-FSV-Trace-ID`. Main API logs split `headers_ms`, `body_ms`, `upstream_app_ms`, and inferred `tunnel_ms`; the upstream app logs the same trace around request receipt, yt-dlp start/completion, and response start/completion. Timeout failures are not automatically replayed on another node because the first node may still be finishing expensive extraction work. Network failures can still use node-level failover.

Upstream nodes are region-aware. By default, hostnames matching `api<number>.freesavevideo.online` are classified by parity: odd numbers are `global`, even numbers are `cn`. Foreign services such as YouTube, Amazon Live, Instagram, X/Twitter, Facebook, TikTok, and NicoNico use global upstreams only. China services such as Douyin, Bilibili, Kuaishou, Haokan, Xiaohongshu, and CCTV prefer `cn` upstreams and automatically fall back to `global` upstreams when cn nodes are unavailable or fail. Use `UPSTREAM_GLOBAL_URLS` and `UPSTREAM_CN_URLS` to override or extend the automatic classification.

On the main API, Instagram posts first use the public GraphQL fast path. If that returns no media, the API queries eligible global upstreams concurrently before trying slower local cookie/mobile/embed fallbacks. The first valid redirect wins and the other pending requests are cancelled without marking those nodes unhealthy. If every upstream fails, local fallbacks still run; the same pool is not queried twice. Self and circuit-open nodes are skipped. Each node retains the configured header and body timeouts, which overlap rather than accumulating across nodes. No hostname is pinned: adding a working Instagram cookie to an existing node lets it serve subsequent requests without changing the main API's routing code. Upstream servers retain their local session extraction before upstream fallback.

The main API actively checks each upstream node's `/health` endpoint every `UPSTREAM_HEALTH_CHECK_INTERVAL_MS` milliseconds (default 10 minutes). Health check failures use the same circuit-breaker settings as request failures, so set `UPSTREAM_CIRCUIT_FAILURES=1` if a single failed health check should immediately remove a node from routing until cooldown.

To add more upstream servers in production, prefer setting the CircleCI project environment variable instead of editing `.circleci/config.yml`:

```txt
UPSTREAM_URLS=https://api3.freesavevideo.online,https://api4.freesavevideo.online
```

The deploy job uses that environment variable when present, otherwise it falls back to the chart default single upstream (`https://api3.freesavevideo.online`).

#### FREEBIND_CIDR
setting a `FREEBIND_CIDR` allows cobalt to pick a random IP for every download and use it for all
requests it makes for that particular download. to use freebind in cobalt, you need to follow its [setup instructions](https://github.com/imputnet/freebind.js?tab=readme-ov-file#setup) first. if you configure this option while running cobalt
in a docker container, you also need to set the `API_LISTEN_ADDRESS` env to `127.0.0.1`, and set
`network_mode` for the container to `host`.
