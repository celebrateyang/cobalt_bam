# Instagram login probe

`pnpm -C api instagram:probe` (`api/src/util/probe-instagram-cookie.js`) checks that the
Instagram logins in a node's cookies file still work, and emails when they stop.

## Why

Instagram extraction tries GraphQL, the post page and the mobile API with the `instagram`
cookies and `instagram_bearer` tokens, then falls back to the anonymous embed page. Posts that
disable embedding (many Reels) can only be fetched while a login works. When Instagram revokes
the session (cookie requests get 302 to the home page, GraphQL/mobile API get 401), those posts
fail with `error.api.fetch.empty` while embeddable posts keep working, so the failure is easy
to miss. On 2026-12-13 every node had been in this state since at least 2026-12-11.

Instagram revokes sessions on its side; Set-Cookie rotation cannot bring them back. The probe
therefore only reports. It never writes the cookies file (the API owns it and rewrites it).

## What it does

- Reads the cookies file: `--cookie-file`, else `INSTAGRAM_PROBE_COOKIE_FILE`, else
  `COOKIE_PATH` from `api/.env`, else `src/cookies.json`; relative paths resolve against `api/`.
- For each `instagram` cookie: `GET https://www.instagram.com/accounts/edit/` with the cookie,
  redirects not followed. Signed in = 200 with a non-zero `"actorID"` in the page; a revoked
  session is redirected to `/` (anonymous: to `/accounts/login/`) = expired; 429 = rate limited.
  The web `api/v1/accounts/current_user/` endpoint is not used for cookies: it answered 302/400
  to a working cookie on 2026-12-13.
- For each `instagram_bearer` token: `GET https://i.instagram.com/api/v1/accounts/current_user/?edit=true`
  with `Authorization: Bearer`. 200 with `user` = signed in; 3xx, 401/403, `require_login` or
  `login_required`/`checkpoint_required`/`challenge_required` = expired. (Not verified against a
  live token.)
- Status: `ok`; `expired` (no login works, or no entries/file; alerts at once); `partial`
  (some work; alerts at once); `rate_limited` and `error` (alert after 2 runs in a row).
  One alert per streak, one recovery mail afterwards.
- Mail lists the node, the cookies file and each credential's result, never cookie values.
- State and log live outside the repo: `%USERPROFILE%/.codex/task-artifacts/instagram-probe/`
  (`state.json`, `probe.log`; override with `INSTAGRAM_PROBE_STATE_DIR`).
- Exit code: 0 ok, 1 expired/partial, 2 other.
- Flags: `--dry-run` (no mail, no state), `--test-mail`, `--cookie-file <path>`.

## Configuration (`api/.env`)

- SMTP: `PROBE_SMTP_USER` / `PROBE_SMTP_PASS` (Gmail app password), optional
  `PROBE_SMTP_HOST` / `PROBE_SMTP_PORT`. The existing `YUANBAO_PROBE_SMTP_*` values are used
  when these are not set, so one app password serves both probes.
- `INSTAGRAM_PROBE_NODE`: name shown in mails (`api3`, `api5`, `api7`); defaults to the hostname.
- `INSTAGRAM_PROBE_MAIL_TO`: recipient; defaults to `YUANBAO_PROBE_MAIL_TO`, then the SMTP user.

## Routing: one login on api7

Since 2026-12-13 Instagram is pinned to api7 with `INSTAGRAM_UPSTREAM_URLS`
(`cobalt-chart/values.yaml` `instagram.upstreamUrls`, see `docs/run-an-instance.md`):
GKE sends Instagram posts and stories only to api7 and no longer uses its own Instagram login;
GKE still tries anonymous GraphQL/embed itself when api7 has nothing. Set the same variable in
api7's own `api/.env` so api7 does not hand Instagram on to api3/api5. The only login to
maintain is the `instagram` entry in api7's `D:\code\cobalt_bam\api\src\cookies.json`.

## Scheduling

The probe runs on api7 as the Windows scheduled task `\freesavevideo\InstagramProbe`, every
6 hours (`cmd /c cd /d D:\code\cobalt_bam\api && set INSTAGRAM_PROBE_NODE=api7&& node
src\util\probe-instagram-cookie.js`). Other nodes need it only if Instagram is routed to them.

## When it alerts

Log in to Instagram in a browser and copy the full `Cookie` request header from DevTools.
Stop the API on that node first (on api7: the `FreesaveApi` NSSM service), because the running
API rewrites the cookies file from memory and can overwrite a new cookie. Replace the entry in
the `instagram` array of the node's cookies file, start the API again, then run
`pnpm -C api instagram:probe` to confirm.
