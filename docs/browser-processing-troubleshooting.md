# Browser media processing failures

An API `200 / local-processing` response confirms extraction, not browser
processing or file saving. The admin download table now displays the API result
and browser outcome separately:

- `browser: unconfirmed`: no browser outcome has been received. This includes
  older clients, interrupted sessions and failed telemetry delivery.
- `browser: processed`: the queue produced the output file. This does not prove
  that the user saved it to disk.
- `browser: failed`: the queue reported a terminal failure.
- `browser: cancelled` / `superseded` / `released`: no queue outcome arrived, but
  the points hold was released. The reason is shown below the badge, for example
  `mobile_large_download_cancelled` (the user declined the mobile large-download
  dialog) or `youtube_auto_quality_original` (re-requested in another quality).
  A queue outcome always takes precedence over a release annotation. The hold is
  linked through `metadata.pointsHoldId`; attempts recorded before this change
  have no link and stay unconfirmed.
- `browser: expired` (`hold_expired`): no outcome arrived and the hold reached
  its TTL without a finalize or release, which usually means the page was closed
  or suspended mid-download. Expiry is only applied lazily, so this state is
  derived when the admin list is read (`withHoldSettlement` in
  `api/src/db/download-attempts.js`) and is not stored.

The admin POINTS column shows how the linked hold was settled (`finalized`,
`released`, `expired` or still `held`), the points actually charged, and
`protected` for new-user protection. `points_outcome` itself only records the
state at admission (`held` for every browser-queued download), and is shown
underneath. Attempts without a linked hold show only `points_outcome`.

API logs: `[download-outcome]` records every browser outcome report, and
`[hold-finalize]` / `[hold-release]` record hold settlement. An attempt with a
`held` points outcome and none of these lines usually means the page was closed,
suspended or discarded before the queue finished (common for long downloads on
mobile browsers). While a task is active on a mobile device the queue requests a
screen wake lock (`web/src/lib/task-manager/download-wake-lock.ts`); this reduces,
but cannot prevent, tab suspension.

Tunnel logs: every proxied `/tunnel` request writes one `[TUNNEL END]` line on
the node that served it (for YouTube local processing this is the upstream
node, e.g. api5, not GKE). `outcome=finish` means the whole response was
handed to the client socket; `client_closed` means the browser or Cloudflare
went away first; `upstream_error` means the source stream failed.
`bytes_to_client` is the client-socket delta (headers included), while
`bytes_from_upstream` counts bytes read from the source. A `client_closed`
line with a large `upstream_idle_ms` means the source stopped sending and the
browser gave up (the fetch worker retries a chunk after about 30 s without
progress). All API log lines start with an ISO-8601 UTC time; set
`LOG_TIMESTAMPS=0` to turn that off.

New-user download protection: the first 2 minutes after activation are free.
After that, protection continues until the user's first successful download
(`download_success_count > 0`), for at most 7 days, and covers only one
unfinished protected hold at a time (re-checked under the user row lock in
`createPointsHold` / `consumeUserPoints`).

## Daily download problem report

CronJob `download-problem-report` (`0 1 * * *`, 09:00 Beijing) runs
`node src/util/download-problem-report.js` and stores one row in
`download_problem_reports` (kept 90 days). Admin page:
`/<lang>/console-manage-2025/download-problems` ("Preview now" builds the
current window without saving; `--dry-run` prints it from a pod).

- Cohort: users registered between 25 h and 1 h before the run. The 1-hour lag
  lets their points holds (1-hour TTL) settle into finalized/released/expired.
- Each attempt is classified (`classifyAttempt` in
  `api/src/core/download-problem-report.js`) from the browser outcome, the
  linked hold and the API error code. Invalid links, length limits,
  cancellations and in-progress downloads are not counted as failures.
- Since 2026-12-28 two more classes are not failures: `guided` (the answer opens
  a dialog that continues another way: YouTube videos over an hour, Xinpianchang
  and Magnific browser handoff) and `content_restricted` (age, region, live,
  private, members-only, paid or unavailable content). Saved reports are not
  recalculated: rates from 2026-12-24 to the deploy are too low because the
  long-video prompt was counted as a failure.
- Categories: `download_failed` (no successful download at all and at least one
  browser failure, expiry, unconfirmed attempt or unexpected API error — a
  single failure is enough), `repeated_failure` (some success, but one link
  failed 2+ times without success), `paywall` (blocked by
  `error.api.points.insufficient`; these users wanted the result).
- "Points still 20" is not used: protected downloads are charged 0 points, so
  most new users who succeeded still have 20 points.
- A queued attempt whose page lifecycle reports only ever show `waiting` is
  `queued_abandoned` (the user left while an earlier task was running; the
  browser queue runs one task at a time), shown as "left while queued" and not
  counted as a failure. When a queue task is replayed with the same `queueId`,
  older attempts without an outcome are dropped (the outcome is saved on the
  newest one).
- YouTube success rate covers all users' attempts submitted in the window:
  succeeded / (succeeded + failed). Attempts recorded before 2026-12-04 have no
  hold link, so some appear as `unconfirmed` failures.

## One source file per tunnel (2026-12-28)

`urlCandidates` are mirrors of one file only for Bilibili. For Douyin and other
services they can be different encodings with different sizes. Every `/tunnel`
range request used to pick a random candidate, so the browser saw the total size
change (`resume_mismatch_reset`) and restarted from byte 0, or got a 416. The
tunnel now starts from the selected URL and remembers the file that answered
(`api/src/stream/tunnel-source-pin.js`, in memory, per API process). If that URL
fails halfway, only a candidate with the same total size may replace it;
otherwise the range fails. A request from byte 0 may choose another candidate.
Bilibili keeps its random spread.

## YouTube URL refresh per chunk (2026-12-12)

The browser fetches each YouTube track as many `/tunnel` range requests, and
each request rebuilds its stream from the URL stored at extraction time. When
googlevideo answered 403, the refreshed URL was forgotten after that request,
so every later 8 MB chunk ran yt-dlp again (about 4 s each; on api7 one 4K
download ran 1041 extractions in 2 h 50 min). The newest refreshed URL is now
kept per stored URL (`api/src/stream/youtube-url-refresh.js`), and a request
that hits 403 within 30 s of another refresh switches to that URL without
running yt-dlp. Upstream logs always print `[YOUTUBE 403] where=probe|chunk`
and `[YOUTUBE REFRESH] trace_id=... event=extract_start|refreshed|reused_recent_refresh|no_urls|error`;
many `refreshed` lines for one trace mean googlevideo keeps rejecting fresh
URLs from that node. The cause of the 403s was not confirmed: the same video
downloaded without any refresh on 2026-12-13.

## Corrupted LibAV assets (2026-12-04)

Between about 05:25 and 07:35 UTC on 2026-12-04, every browser-processed
download failed with `queue.generic_error`, `workerStage: initializing`,
`errorName: RuntimeError`, on both attempts within about 1 second (Windows
Chrome and iOS Safari). Pages deployment `a38c46f1` served
`libav-5.5.6.1.1-remux-cli.wasm.wasm` with one byte changed (`0x23` -> `0x03`
at offset 1049225); the glue JS was intact. The previous deployment
(`f438f3c3`) had a similar single-bit change (`var` -> `vaR`) in the remux
`.wasm.mjs`. The installed packages were intact and the next deployment
replaced the file, which ended the failures. The corruption happened while
building or uploading on the local machine; 40 repeated copies (794 MB) did not
reproduce it, so the source of the bit flips (memory, disk or upload) is
unconfirmed.

`pnpm build` now ends with `pnpm verify:libav`, which compares every
`_libav` file in the build output with `node_modules/@imput/*/dist` (SHA-256).
After deploying, run `node web/scripts/verify-libav-assets.mjs --url <origin>`
to compare the served files as well. A sudden burst of `RuntimeError` at
`initializing` across browsers points to this check first.

## Encoder initialization

The FFmpeg runner gives each phase a separate deadline:

| Phase | Deadline per attempt |
| --- | --- |
| Outer Worker startup | 15 seconds |
| LibAV JS/WASM initialization | 120 seconds |
| Input probing | 60 seconds |
| Encoding | No startup deadline |

Worker startup or initialization failure retries once in a fresh Worker, using
single-thread WASM directly inside that Worker. Probe and encoding failures do
not restart initialization. Retries belong to each task independently. Removal
or a terminal queue state terminates the Worker and clears its deadlines.

Remux tasks always run single-thread WASM inside their processing Worker. A
Chrome test with samples from YouTube `yWZa1UZzoBA` completed a ten-second
stream copy in direct mode, while pthread mode remained stuck after entering
render. The video's full inputs are about 445 MiB and 77 minutes; this sample
test does not establish successful completion of the whole download.

For remux only, 120 seconds without advancing output bytes or processed time
restarts the processing Worker once with the same downloaded input files.
Repeated zero-progress messages do not reset this deadline. A second stall
reports `queue.ffmpeg.crashed` with `workerStage: encoding` and `TimeoutError`,
so the existing failure flow releases the hold. Recovery does not submit a new
extraction or points reservation. Transcoding retains no render idle deadline.

If a YouTube audio task fails during browser processing, the user can explicitly
choose **download original audio (no conversion)**. This requests `audioFormat:
best`, disables metadata/cover processing and keeps a browser fetch queue. The
file keeps its original audio format rather than being renamed to MP3. The
previous hold release must succeed before retrying; the new format uses a new
request identity and normal points preview/reservation.

## Persistent diagnostics

### Download Worker startup

The fetch runner allows three startup attempts, with a 15-second deadline per
attempt. Constructor failures, message-cloning failures and Worker error events
now report `workerStage: worker`, `errorName`, `elapsedMs` (the final attempt)
and `attempt` through the existing browser outcome endpoint. The browser console
also records the Worker error message, script filename and line number. Runtime
crashes after startup do not automatically restart a partially downloaded file.
Cancellation and late callbacks cannot restart a completed or removed task.

### Cloudflare Pages LibAV assets

Processing Worker and LibAV scripts need `Cross-Origin-Embedder-Policy:
require-corp` even when the homepage itself is not isolated: client navigation
from an isolated document (for example `/zh/remux`) retains that document's
policy. Pages static assets bypass server hooks, so these headers are in
`web/static/_headers`. The service worker bypasses processing assets to avoid
replaying cached responses with older policies. A startup handshake changes
the content-hashed Worker URLs so existing immutable HTTP cache entries cannot
hide the header rollout. Neither account nor homepage isolation is expanded.

For verification after deployment, open `/zh/remux` directly, navigate to the
homepage through its sidebar, and download a short YouTube video. Also test a
direct homepage load. Confirm fresh Worker scripts return the COEP header.
The recurrence on October 6 (request `4e0dff15-26f5-4aa8-9fc7-e8f65026fa15`)
reported `WorkerError`, attempt 3, elapsed 6 ms, with the points hold released.
A controlled Chrome test reproduced the same generic `Event` with undefined
message, filename and line when an isolated document loaded a Worker without
COEP. The same Worker started after adding COEP, and both variants started in
a non-isolated document. This confirms the policy defect; whether this user's
incident followed the isolated navigation path still needs deployed verification.

The Vite plugin copies LibAV into `_libav`, outside SvelteKit's asset manifest.
The Pages adapter must exclude `/_libav/*` from Function routing so Pages serves
these files directly. Keep this exclusion before `<all>` because the adapter
truncates exclusions when the total route count exceeds 100.

After the user builds and deploys the web app, check that the generated
`.svelte-kit/cloudflare/_routes.json` excludes `/_libav/*`, and that the public
remux/encode `.mjs` and `.wasm` assets return HTTP 200 with JavaScript/WASM MIME
types. Then test both `/zh/download/youtube-download` and `/zh/` with
`https://www.youtube.com/watch?v=6d_FXbWt12s`. Mock startup tests cannot replace
this production asset and browser verification.

Successful extraction responses include `downloadRequestId`. The browser posts
its terminal outcome to `POST /user/downloads/outcome` with a Clerk bearer token:

```json
{
  "requestId": "864b97cb-748a-4e63-8f38-fb8c8dca873a",
  "state": "failed",
  "errorCode": "queue.worker_didnt_start",
  "diagnostic": {
    "workerStage": "initializing",
    "elapsedMs": 240000,
    "attempt": 2,
    "threaded": false,
    "errorName": "TimeoutError"
  }
}
```

The API checks ownership of the exact request and stores bounded diagnostic
fields and the request's browser User-Agent in
`download_attempts.metadata.browserOutcome`. Successful processing also reports
initialization duration and whether it recovered on the second attempt. Reporting
is best effort and does not block completing a file or releasing points.

No schema migration is needed. Records survive Pod replacement and retain the
existing download-attempt retention policy (two days by default). Deploy both
the API and web changes to enable reporting; older clients remain unconfirmed.

## Targeted verification

Single queued downloads automatically start saving when processing completes.
With the default download preference, supported non-iOS browsers receive the
local file through the browser download manager even after transient activation
expires. iOS and gesture-gated preferences retain a saving dialog. Batch items
keep the bulk/folder flow; an authorized output directory takes priority. Each
task attempts automatic saving once, and manual repeat saving reuses its result
without a new extraction or points request. A browser download handoff is not
proof of a file being saved to disk, so the result and repeat-save action remain
available if the browser blocks or cancels the download.

- `pnpm -C web test:ffmpeg-startup`
- `pnpm -C web test:fetch-startup`
- `pnpm -C web test:worker-assets`
- `pnpm -C web test:saving`
- `node --test api/src/core/browser-download-outcome.test.js api/src/db/users.test.js`
- `pnpm -C api test:match-action` (requires an API URL for generating test tunnels)
- `pnpm -C web check`
- `pnpm -C web i18n:check-encoding`

The startup tests simulate delayed WASM initialization, bounded fallback, late
messages, cancellation, independent tasks, telemetry retries and points release
or finalization. A real Safari session is still useful for confirming a specific
browser/network failure; the original user's missing diagnostics cannot be
reconstructed from historical API success records.
