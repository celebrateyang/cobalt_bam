# cobalt api documentation
this document provides info about methods and acceptable variables for all cobalt api requests.

> if you are looking for the documentation for the old (7.x) api, you can find
> it [here](https://github.com/imputnet/cobalt/blob/7/docs/api.md)
<!-- TODO: authorization -->

## POST: `/user/music-timestamps`

Send a Clerk bearer token and JSON `{"url":"https://www.youtube.com/watch?v=rfscVS0vtbw"}`.
All active membership plans include `music_timestamp`. The API checks membership
on every request and does not debit points or reserve a download. This route
accepts YouTube, Douyin, Kuaishou and Bilibili video links, with up to 12
requests per minute per user per instance.

Successful responses contain `data.duration` (seconds or null), `data.chapters`
(an array of `{time, title}` entries in seconds) and `data.description`.
An empty chapter list is valid. The browser can parse a timed description or
accept a pasted track list. The member editor also supports manual marking,
experimental transition detection and on-screen title OCR on local files.
Media stays in the browser. This endpoint does not perform audio recognition.
Authentication and membership errors use 401
and 403. Unsupported links return 400. Missing metadata returns 422 or 503.

## Song recognition: `/user/song-recognition`

Finds the start time and title of every song in a YouTube, Douyin, Kuaishou or
Bilibili video. All calls need a Clerk bearer token. Transcription is billed by
OpenAI, so only accounts listed in `SONG_RECOGNITION_USERS` (Clerk user IDs or
emails, comma separated) can start a job; the list is empty by default.

- `GET /user/song-recognition` returns `data.enabled` for the current account.
- `POST /user/song-recognition` with `{"url":"..."}` starts a job, or returns the
  existing one for the same video.
- `GET /user/song-recognition/:id` returns `status` (`running`, `done`, `failed`),
  `stage` (`audio`, `listen`, `names`), `progress` (0-1) and, when done, `duration`
  and `songs` (`{time, title}`; an empty title means the song was not recognized).

The server samples 20 of every 45 seconds, transcribes the samples with
`gpt-transcribe` (`SONG_RECOGNITION_MODEL` overrides it), searches the words in
NetEase Cloud Music's unofficial lyrics search and accepts a title only when the
heard words occur in its full lyrics. Instrumental tracks and songs shorter than
the sampling step can be missed. One job runs at a time, results stay in memory
for 24 hours, and `SONG_RECOGNITION_DAILY_MINUTES` (default 240) caps the audio
sent per UTC day. The cap and the results reset when the API restarts.

## POST: `/duration`

Send JSON `{"url":"https://www.youtube.com/watch?v=..." }` for one public
video on Douyin, Kuaishou, YouTube, Bilibili, TikTok, Vimeo, Dailymotion or
Instagram. The endpoint uses the regular API session and service restrictions
and an additional limit of 12 requests per minute. No Clerk login, points or
membership reservation is required.

Success returns `{"status":"ok","duration":125}` in whole seconds. The
response never includes media links. For `unsupported`, `unavailable` or an
API error, let the user enter a duration manually.

## POST: `/youtube/search`

Search public YouTube videos by keyword without downloading media or consuming download points.
Use the same API-key/session authorization as the downloader and include `Accept: application/json`
and `Content-Type: application/json`.

Request: `{ "query": "2026 top songs" }`. Queries must contain 2–120 characters and must not be URLs.
The response is `{ "status": "ok", "query": "2026 top songs", "items": [...] }`, with at most 12 items.
Each item contains `id`, canonical `url`, `title`, `channel`, `thumbnail` and `duration` in seconds
(`null` when unknown). Live and upcoming videos are excluded.

The server uses its existing yt-dlp installation with metadata-only search, a three-minute cache,
shared work for identical concurrent queries, and at most two active searches per instance.
The endpoint permits 12 requests per minute per existing rate-limit identity, in addition to the
regular API limit. Limits and cache are per instance unless the limiter uses the configured Redis store.

Errors use the regular `{ "status": "error", "error": { "code": "..." } }` shape:
`error.api.youtube.search.invalid_query` (400), `error.api.youtube.search.busy` (429),
`error.api.youtube.search.timeout` (503), and `error.api.youtube.search.unavailable` (503).
The existing API rate-limit and authorization errors may also be returned.

## POST: `/`
cobalt's main processing endpoint.



request body type: `application/json`
response body type: `application/json`

```
⚠️ you must include Accept and Content-Type headers with every `POST /` request.

Accept: application/json
Content-Type: application/json
```

### request body
| key                          | type      | expected value(s)                  | default   | description                                                                     |
|:-----------------------------|:----------|:-----------------------------------|:----------|:--------------------------------------------------------------------------------|
| `url`                        | `string`  | URL to download                    | --        | **must** be included in every request.                                          |
| `youtubeClip`                | `object`  | `{ "start": 0, "end": 60 }`     | --        | Optional single YouTube clip; integer start and end in seconds. See below.     |
| `youtubeFull360`             | `boolean` | `true`                             | --        | Request a direct 360p MP4 for one over-limit YouTube video. See below.         |
| `videoQuality`               | `string`  | `144 / ... / 2160 / 4320 / max`    | `1080`    | `720` quality is recommended for phones.                                        |
| `audioFormat`                | `string`  | `best / mp3 / ogg / wav / opus`    | `mp3`     |                                                                                 |
| `audioBitrate`               | `string`  | `320 / 256 / 128 / 96 / 64 / 8`    | `128`     | specifies the bitrate to use for the audio. applies only to audio conversion.   |
| `filenameStyle`              | `string`  | `classic / pretty / basic / nerdy` | `classic` | changes the way files are named. previews can be seen in the web app.           |
| `downloadMode`               | `string`  | `auto / audio / mute`              | `auto`    | `audio` downloads only the audio, `mute` skips the audio track in videos.       |
| `youtubeVideoCodec`          | `string`  | `h264 / av1 / vp9`                 | `h264`    | `h264` is recommended for phones.                                               |
| `youtubeDubLang`             | `string`  | `en / ru / cs / ja / ...`          | --        | specifies the language of audio to download, when the youtube video is dubbed   |
| `youtubeDubBrowserLang`      | `boolean` | `true / false`                     | `false`   | uses value from the Accept-Language header for `youtubeDubLang`.                |
| `alwaysProxy`                | `boolean` | `true / false`                     | `false`   | tunnels all downloads through the processing server, even when not necessary.   |
| `disableMetadata`            | `boolean` | `true / false`                     | `false`   | disables file metadata when set to `true`.                                      |
| `tiktokFullAudio`            | `boolean` | `true / false`                     | `false`   | enables download of original sound used in a tiktok video.                      |
| `tiktokH265`                 | `boolean` | `true / false`                     | `false`   | changes whether 1080p h265 videos are preferred or not.                         |
| `twitterGif`                 | `boolean` | `true / false`                     | `true`    | changes whether twitter gifs are converted to .gif                              |

### response
the response will always be a JSON object containing the `status` key, which will be one of:
- `error` - something went wrong
- `picker` - we have multiple items to choose from
- `redirect` - you are being redirected to the direct service URL
- `tunnel` - cobalt is proxying the download for you

### tunnel/redirect response
| key          | type     | values                                                      |
|:-------------|:---------|:------------------------------------------------------------|
| `status`     | `string` | `tunnel / redirect`                                         |
| `url`        | `string` | url for the cobalt tunnel, or redirect to an external link  |
| `filename`   | `string` | cobalt-generated filename for the file being downloaded     |

YouTube `redirect`, `tunnel`, and `local-processing` responses may also include
`estimatedSizeBytes` (a positive integer) and `estimatedSizeSource` (`metadata`,
`approximate`, or `bitrate`). The estimate covers the selected media streams;
separate video and audio sizes are summed. It is not a guaranteed final output
length. Unknown sizes and playlist inputs omit these fields. Upstream instances
must run an extractor version that emits them; the main API preserves the fields.

### YouTube time-range downloads

When a single YouTube video exceeds the configured duration limit, the error
`error.api.content.too_long` includes `context.limit` in minutes and, when
available, `context.sourceDuration` in seconds. The web app offers a separate
clip dialog that uses the server clip mode below. Submit one range as `youtubeClip: { start, end }`, in whole seconds;
the end is exclusive. The upstream obtains the source duration from yt-dlp
metadata and both roles validate the range against the configured limit. Do not
submit or rely on a client-supplied source duration.

With `youtubeClip: { start, end, mode: "server" }` the upstream cuts the clip
and the response (version 3) is `tunnel` with `type: "youtube-clip"`,
`service: "youtube"`, one tunnel `url`, a WebM `filename`, the validated clip
`duration` and `youtubeClip: { version: 3, start, end, sourceDuration, height }`.
The tunnel emits only the selected range: the video track (compatible VP9 up to
the requested quality) is stream-copied from the last keyframe at or before
`start`, so the file can begin a few seconds early; the Opus audio is decoded
from that same keyframe time and re-encoded so the tracks stay in sync. The
response header `X-Clip-Start` reports the actual start in seconds. The
upstream reads the source tracks with bounded 10 MB byte ranges, because
googlevideo throttles open-ended ranges. On failure after headers are sent the
connection is reset instead of ending cleanly. There is no fallback to a
complete download. The main API accepts a server-mode result only in this
version 3 shape; a node without server clip support cannot be accepted or
billed as a clip. Server-mode tunnels defer billing like browser-queued
downloads; the client settles the reservation as described below after it has
received the complete file.

With `downloadMode: "audio"` (server mode only) the clip contains just the
audio, in the requested `audioFormat` and `audioBitrate`; `best` gives Opus or
M4A depending on the source. It is always re-encoded, so it starts exactly at
`start`. The response is the same version 3 tunnel, with
`youtubeClip.audioOnly: true` instead of `height`. YouTube Music links must
use `downloadMode: "audio"`.

Clips are cut from sources of up to ten hours; one clip is still bounded by
`DURATION_LIMIT`. Each upstream cuts at most `YOUTUBE_CLIP_CONCURRENCY` clips
at once. When every node is full the API answers `error.api.youtube.clip.busy`;
when a node fills up between that answer and the download, its tunnel answers
`503` with `Retry-After` and the client repeats the same tunnel request.

With `youtubeOfferSplit: true` a YouTube video longer than one hour, but within
`DURATION_LIMIT`, is not downloaded: the API answers `error.api.youtube.long_video`
with `context.sourceDuration`, and charges nothing. The web app then offers
one-hour episodes (each a server clip), a custom range, or the complete video,
which repeats the request without the flag.

Without `mode`, the version 2 response is `local-processing` with `service: "youtube"`,
`type: "merge"`, `source.kind: "direct"`, two YouTube CDN track URLs in
`source.urls`, an empty `tunnel` array, a WebM output filename, the validated
clip `duration`, and `youtubeClip: { version: 2, start, end, sourceDuration,
height }`. It has no tunnel fallback. The URLs are source tracks, not pre-cut files. Clients must
read ranges and produce the selected segment locally; opening or saving a
track directly does not produce the requested clip. The retained browser clip code
lets the user choose a maximum resolution up to 1080p and selects compatible
VP9 video with Opus audio, writes WebM to browser private
storage, validates the output, and lets the user save it. It requires a browser
supporting OPFS sync access handles in workers, cross-origin byte-range access
to the YouTube media URLs, and sufficient free storage. YouTube may reject
direct browser requests because of CORS, IP binding, expiration or network
policy; clients report failure and release the reservation instead of using a
server tunnel. The current browser build only supports source tracks up to
2 GiB each and may select a lower available resolution.
In this version 2 mode, audio-only is rejected. In both modes, mute, subtitles, live/HLS, playlists, incompatible encodings or
unverifiable track sizes are rejected. Processing time and device resource use
can be substantial for long clips; YouTube media URLs can
expire before very long jobs finish. This client-side design does not enforce
the requested range against a modified client that reads the source URLs.

For signed-in users, the API reserves points based on the verified clip
duration, or reserves a membership use. After producing a validated output the
client finalizes the returned `points.holdId` through the existing points-hold
endpoint, or posts `{ "usageEventId": <points.memberUsageId>, "success": true }`
to `/user/youtube-clip/membership/settle` with Clerk authorization. On failure use the
points-hold release endpoint or settle the member usage with `success: false`.
The member endpoint is owner-scoped and final outcomes are idempotent; pending
reservations expire after 24 hours. Network or page interruption can leave a
reservation pending until it expires. Personal-agent clip requests are rejected
because their immediate-charge flow cannot confirm browser completion.

Deploy updated YouTube upstreams, then the main API, then the web client. Version
1 tunnel clips and version 2 direct clips are deliberately incompatible: during
the mixed rollout clip downloads can fail until all three roles are updated.
The main API checks the upstream's version, range, duration, direct media hosts
and response shape before accepting or billing it. No deployment is performed
by these changes.

### YouTube full 360p evaluation

For a single YouTube video exceeding the normal duration limit, clients can
explicitly request `youtubeFull360: true`. The upstream uses YouTube metadata
from its Android extractor client and accepts only an HTTPS progressive MP4
containing both video and audio at 360p, with a known duration above the limit.
The response is a `redirect` with `service: "youtube"`, `url`, `directUrl`,
`filename`, `duration`, and `youtubeFull360: { version: 1, height: 360,
sourceDuration }`. The main API verifies the response and URL before exposing
it; legacy upstreams cannot satisfy this mode by returning ordinary downloads.
Other platforms, batch, clip, audio-only, mute, subtitles and HLS requests do
not support this mode. Missing formats return `error.api.youtube.full360.unsupported`.

The direct URL expires and can fail when used on another network or device.
The browser hands it off to the user and cannot guarantee that the download
completed. During evaluation this explicit mode does not charge points or
consume membership usage; pricing and reliable completion confirmation are not
yet defined. It is separate from the existing duration limit for normal
downloads. Roll out updated YouTube upstreams before the main API and web app.

On mobile devices, the web client asks before starting YouTube downloads estimated
at 500 MiB or larger. Users can continue the existing download or copy the video
link for downloading on a computer, then transfer the file at `/<lang>/clipboard`.
File transfer accepts files up to 2 GiB. Files over 200 MiB use a versioned protocol
with browser temporary storage and acknowledgements after each window of disk
writes. Both devices must load the updated web client. Receiving requires browser
support for OPFS writable files and sufficient storage; failure does not fall back
to buffering the whole large file in memory. Keep both pages open during transfer.
Completed temporary files are removed when dismissed or the transfer page is
disposed; interrupted files older than 24 hours are cleaned on the next large
transfer. This transfer protocol does not provide reconnect/resume across pages.

### douyin upstream relay (large files)
for large douyin files, the main server can use an upstream instance as a relay so the cdn sees the upstream IP, while the browser still downloads from the main domain.

flow (simplified):
```
client -> main api
main api -> upstream (resolve)
upstream -> main api (cdn url)
main api -> upstream /relay (server-side)
upstream -> cdn (with referer/ua)
upstream -> main api -> client (stream)
```

notes:
- direct browser downloads from douyin cdn can return 403 without proper referer/user-agent.
- the relay path keeps the cdn request server-side and adds the required headers.
- in our production setup, douyin cdn may detect the api server IP on large files and close the connection around ~8MB; routing large files through the upstream relay avoids that.

### picker response
| key             | type     | values                                                                                           |
|:----------------|:---------|:-------------------------------------------------------------------------------------------------|
| `status`        | `string` | `picker`                                                                                         |
| `audio`         | `string` | **optional** returned when an image slideshow (such as on tiktok) has a general background audio |
| `audioFilename` | `string` | **optional** cobalt-generated filename, returned if `audio` exists                               |
| `picker`        | `array`  | array of objects containing the individual media                                                 |

#### picker object
| key          | type      | values                                                      |
|:-------------|:----------|:------------------------------------------------------------|
| `type`       | `string`  | `photo` / `video` / `gif`                                   |
| `url`        | `string`  |                                                             |
| `thumb`      | `string`  | **optional** thumbnail url                                  |
| `kind`       | `string`  | **optional** `video` / `audio` / `mute` hint for UI         |
| `label`      | `string`  | **optional** short quality label (for example `720p MP4`)    |
| `note`       | `string`  | **optional** secondary note (for example file size)          |

### error response
| key          | type     | values                                                      |
|:-------------|:---------|:------------------------------------------------------------|
| `status`     | `string` | `error`                                                     |
| `error`      | `object` | contains more context about the error                       |

#### error object
| key          | type     | values                                                      |
|:-------------|:---------|:------------------------------------------------------------|
| `code`       | `string` | machine-readable error code explaining the failure reason   |
| `context`    | `object` | **optional** container for providing more context           |

#### error.context object
| key          | type     | values                                                                                                         |
|:-------------|:---------|:---------------------------------------------------------------------------------------------------------------|
| `service`    | `string` | **optional**, stating which service was being downloaded from                                                  |
| `limit`      | `number` | **optional** number providing the ratelimit maximum number of requests, or maximum downloadable video duration |

For a valid URL whose platform is not registered in `service-config.js`, the API may first try the generic extractor. If that also fails, the response uses `error.api.platform.unsupported` and includes explicit request metadata:

```json
{
    "status": "error",
    "error": {
        "code": "error.api.platform.unsupported",
        "context": { "domain": "example.co.uk" }
    },
    "platformRequest": {
        "eligible": true,
        "domain": "example.co.uk"
    }
}
```

Clients must use `platformRequest.eligible`, not error-message text, to decide whether to show the platform wishlist entry point. Errors from a configured service, including `link.unsupported`, `fetch.*`, and `content.*`, do not carry this metadata.

## platform request endpoints

- `GET /platform-requests`: public paginated list; supports `page`, `limit`, `sort`, `status`, and `search`.
- `GET /platform-requests/:id`: public request details.
- `POST /platform-requests/preview`: normalize a URL/domain and report `new`, `already_requested`, or `already_supported` without fetching the target website.
- `POST /platform-requests`: Clerk-authenticated creation; the creator automatically receives one vote.
- `POST /platform-requests/:id/vote`: Clerk-authenticated vote.
- `DELETE /platform-requests/:id/vote`: Clerk-authenticated vote removal.
- `GET /platform-requests/admin` and `PATCH /platform-requests/admin/:id`: admin-JWT list and status/note update.

Only the registrable domain and generated `https://<domain>/` homepage are stored. Original video paths, query parameters, fragments, credentials, and ports are discarded.

## internal new-user download protection

Normal accounts registered with Clerk after the first protection schema rollout receive one
2-minute points-free window. Existing local users and older Clerk accounts first synchronized
after rollout remain ineligible. The rollout timestamp is persisted and is not reset on restart.

The web client calls Clerk-authenticated `POST /user/download-protection/start` on an explicit
download action, before balance prechecks or collection expansion. No request body is required.
The response has the same balance/membership shape as `GET /user/points`, including the internal
`data.user.download_protection_active` boolean and the real points balance. The POST atomically
sets the start once; GET balance reads, automatic previews and YouTube searches never activate it.
The download endpoint also activates before link validation/extraction, including failed attempts.
Activation commits separately and is not rolled back when the download fails.

Each download's points policy is determined at authenticated admission. Tasks admitted within
the window stay free even when extraction or finalization finishes later. Queue-id claims persist
that policy for retries; normal replay, ownership, expiry and rate-limit rules still apply.
Protected queue holds store `points=0`, the original `required_points`, and
`charge_policy=new_user_protection`. Membership quotas and non-download consumption (including
Discover viewing) are unchanged. No protection notice or countdown is added to the web interface.

First-download grace is no longer granted. Historical grace data is retained, and pre-existing
valid holds settle at their recorded amount. Before serving the new API code, run
`pnpm -C api init-users` (or `node init-users.js` from the API directory in the production image)
against the intended database. Normal API startup does not call `initUserDatabase` automatically.
The migration is repeatable. Deploy the API before the web client that calls the new POST endpoint.

Run `pnpm -C api test:download-protection` and `pnpm -C web test:download-protection`.
The API SQL integration test uses an optional isolated PGlite installation outside the repository:
set `DOWNLOAD_PROTECTION_TEST_PGLITE` to that installation's absolute `dist/index.js` path.
Without that variable only the SQL integration suite is skipped; no production database is used.

## points hold flow (browser-queued downloads)
when `batch=true` or the response is handled by the browser processing queue, the api creates a points hold per item. the hold is finalized only after the item completes successfully.

the web client sends a stable `queueId` (1-120 ASCII letters, numbers, `_`, or `-`). points holds are unique per user and `queueId`. retries of the same URL reuse the existing hold; reusing a `queueId` for another URL is rejected.

the api claims a queue id before contacting the source platform. concurrent duplicates are rejected, and completed responses are replayed without another extraction. queued responses are replayed only while their hold remains active; finalized queue ids cannot be reused for a new extraction.

direct bridge responses normally do not create holds because they do not enter the browser processing queue. WeChat article batch redirects are the exception: the web app fetches those CDN URLs through its processing queue, so they use a hold and charge only after the file completes. other direct bridge responses commit their immediate points charge and cached idempotent response in the same database transaction, so a lost response can be retried without another charge. protected downloads follow the same lifecycle with a zero charge.

### success path (hold -> finalize)
1) client sends `POST /` with a stable `queueId`
2) server calculates required points and creates a hold (`status=held`, `expires_at = now + POINTS_HOLD_TTL_SECONDS`)
3) client stores `holdId` on the queue item
4) when the item finishes, client calls `POST /user/points/hold/finalize`
5) server deducts points and marks the hold `finalized`

sequence (success):
```
client -> api POST / (queueId=stable-task-id)
api -> db createPointsHold (status=held, expires_at=now+TTL)
api -> client { points: { holdId, required, outcome:"held" } }
client -> queue itemDone -> finalizeQueueHold
client -> api POST /user/points/hold/finalize
api -> db finalizePointsHold (users.points -= hold.points, status=finalized)
```

### failure path (no charge)
1) client sends `POST /` with a stable `queueId` (same hold creation)
2) queue worker fails (`fetch/ffmpeg` error)
3) client calls `POST /user/points/hold/release`
4) server marks the hold `released` (no points deducted)

sequence (failure):
```
queue worker -> itemError
client -> api POST /user/points/hold/release
api -> db releasePointsHold (status=released, no users.points change)
```

### hold expiry
holds are not released by a scheduled job. instead, any points operation calls `expireUserPointsHolds` first:
```
expireUserPointsHolds:
  UPDATE user_points_holds
  SET status='released'
  WHERE status='held' AND expires_at <= now
```
if finalize happens after TTL, the hold will already be released and the response will show `charged=0`.(因为finalize执行时第一步，会把expired即create+TTL< Nowtime 的hold直接设置为release)

## GET: `/`
returns current basic server info.
response body type: `application/json`

### response body
| key         | type     | variables                                                |
|:------------|:---------|:---------------------------------------------------------|
| `cobalt`    | `object` | information about the cobalt instance                    |
| `git`       | `object` | information about the codebase that is currently running |

#### cobalt object
| key             | type       | description                                    |
|:----------------|:-----------|:-----------------------------------------------|
| `version`       | `string`   | current version                                |
| `url`           | `string`   | server url                                     |
| `startTime`     | `string`   | server start time in unix milliseconds         |
| `durationLimit` | `number`   | maximum downloadable video length in seconds   |
| `services`      | `string[]` | array of services which this instance supports |

#### git object
| key         | type     | variables         |
|:------------|:---------|:------------------|
| `commit`    | `string` | commit hash       |
| `branch`    | `string` | git branch        |
| `remote`    | `string` | git remote        |

# User points lookup

`GET /user/points` requires the current user's Clerk bearer token. It reads
the local user balance, membership, referral code and first-download eligibility
and returns them under `data.user`. It does not fetch a Clerk user profile,
create a user, or update user metadata. Responses use `Cache-Control: no-store`.

An unsynced user receives `404 USER_NOT_SYNCED`; a disabled user receives `403`.
Registration/login continues to synchronize user profiles via `GET /user/me`.
Only after `USER_NOT_SYNCED`, the frontend joins the current user's pending
registration sync or starts a recovery sync if none is running. After a
successful sync it retries the points lookup or Discover consumption once,
using a fresh token for the same user. Concurrent callers share the sync.
Network errors, timeouts and other error responses do not trigger consumption
retries. Failed synchronization leaves the request available for a manual retry.

`POST /user/points/consume`, `POST /user/points/hold/finalize` and
`POST /user/points/hold/release` also resolve the authenticated user from the
local database without fetching or upserting Clerk profile data. Missing local
users receive `404 USER_NOT_SYNCED`. The download entry point retains its
existing fallback that creates a local user if needed before reserving points.
Points transactions, hold ownership checks and idempotency remain unchanged.
