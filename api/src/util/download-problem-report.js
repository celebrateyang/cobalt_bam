import "../config.js";
import { closePool } from "../db/pg-client.js";
import {
    generateDownloadProblemReport,
    initDownloadProblemReportsDatabase,
} from "../db/download-problem-reports.js";

// Daily CronJob: report new users (registered 25h..1h ago) with download problems.
// Pass --dry-run to print the report without saving it.
const dryRun = process.argv.includes("--dry-run");

const run = async () => {
    if (!dryRun) await initDownloadProblemReportsDatabase();
    const report = await generateDownloadProblemReport({ save: !dryRun });
    const { cohort, youtube } = report;
    console.log(
        `[download-problem-report] id=${report.id ?? "dry-run"} window_start=${report.windowStart} window_end=${report.windowEnd}`
        + ` registered=${cohort.registered} with_attempts=${cohort.withAttempts} with_success=${cohort.withSuccess}`
        + ` download_failed=${cohort.download_failed} repeated_failure=${cohort.repeated_failure} paywall=${cohort.paywall}`
        + ` youtube_attempts=${youtube.attempts} youtube_succeeded=${youtube.succeeded} youtube_failed=${youtube.failed}`
        + ` youtube_success_rate=${youtube.successRate ?? "n/a"}`,
    );
    if (dryRun) console.log(JSON.stringify(report, null, 2));
};

run()
    .then(async () => {
        await closePool();
        process.exit(0);
    })
    .catch(async (error) => {
        console.error("[download-problem-report] failed:", error);
        try {
            await closePool();
        } catch {
            // ignore close failure
        }
        process.exit(1);
    });
