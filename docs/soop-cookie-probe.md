# SOOP login probe

`pnpm -C api soop:probe` (`api/src/util/probe-soop-cookie.js`) checks that the `sooplive` cookie
in api7's `D:\code\cobalt_bam\api\src\cookies.json` can still open age-restricted videos, and
emails when it cannot. It only reports: SOOP logins are not refreshed automatically. Ordinary
SOOP videos do not need the login.

It asks SOOP for the metadata of an age-restricted (grade 19) video and reads `adult_status`.
Ordinary videos cannot be used, because SOOP answers `pass` for them even when signed out.

| Status | Meaning | Mail |
|---|---|---|
| `ok` | the login opens an age-restricted video | only a recovery mail after an alert |
| `expired` | signed out, not age-verified, or no cookie in the file | at once |
| `no_sample` | every sample video is deleted or no longer age-restricted | after 2 runs in a row |
| `error` | network or unexpected answer | after 2 runs in a row |

Each problem is mailed once. Options: `--dry-run` (no mail, no state change), `--test-mail`,
`--cookie-file <path>`. Mail uses the same `PROBE_SMTP_*` / `YUANBAO_PROBE_SMTP_*` settings as
the other probes. Optional: `SOOP_PROBE_VIDEO_IDS` (comma separated) replaces the sample videos,
`SOOP_PROBE_MAIL_TO` sets the recipient, `SOOP_PROBE_STATE_DIR` moves the state.
State and log: `%USERPROFILE%\.codex\task-artifacts\soop-probe\`.

## Scheduling

Windows scheduled task `\freesavevideo\SoopProbe` on api7, every 6 hours (`cmd /c cd /d
D:\code\cobalt_bam\api && set SOOP_PROBE_NODE=api7&& node src\util\probe-soop-cookie.js`).

## When it alerts

Log in to SOOP with the age-verified account, open an age-restricted video and copy the full
`Cookie` request header sent to `api.m.sooplive.com` from DevTools. Stop the `FreesaveApi`
service first, because the running API can rewrite the cookies file from memory. Replace the
entry in the `sooplive` array, start `FreesaveApi` and `FreesaveTunnel` again, then run
`pnpm -C api soop:probe` to confirm.
