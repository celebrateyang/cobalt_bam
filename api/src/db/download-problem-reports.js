import { env } from "../config.js";
import { query } from "./pg-client.js";
import { buildDownloadProblemReport, getReportWindow } from "../core/download-problem-report.js";

const isPostgresEnabled = () => env.dbType === "postgresql";
export const REPORT_RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export const initDownloadProblemReportsDatabase = async () => {
    if (!isPostgresEnabled()) return;
    await query(`
        CREATE TABLE IF NOT EXISTS download_problem_reports (
            id SERIAL PRIMARY KEY,
            window_start BIGINT NOT NULL,
            window_end BIGINT NOT NULL,
            generated_at BIGINT NOT NULL,
            report JSONB NOT NULL
        );
    `);
    await query(`
        CREATE INDEX IF NOT EXISTS idx_download_problem_reports_generated_at
        ON download_problem_reports(generated_at DESC);
    `);
};

const ATTEMPT_COLUMNS = `
    d.user_id, d.request_id, d.source_url, d.service, d.status, d.body_status,
    d.error_code, d.submitted_at, d.metadata,
    h.status AS hold_status, h.expires_at AS hold_expires_at,
    h.finalized_at AS hold_finalized_at, h.released_at AS hold_released_at
`;
const HOLD_JOIN = `
    LEFT JOIN user_points_holds h
        ON h.hold_id = d.metadata->>'pointsHoldId' AND h.user_id = d.user_id
`;

// Read-only: users registered in the window, all of their retained attempts,
// and every attempt submitted in the window (for the YouTube success rate).
export const loadReportInputs = async ({ windowStart, windowEnd }) => {
    const users = await query(
        `
        SELECT id, primary_email, points, download_success_count, created_at
        FROM users
        WHERE created_at >= $1 AND created_at < $2
          AND COALESCE(is_disabled, false) = false;
        `,
        [windowStart, windowEnd],
    );
    const attempts = await query(
        `
        SELECT ${ATTEMPT_COLUMNS}
        FROM download_attempts d
        ${HOLD_JOIN}
        WHERE d.user_id IN (
            SELECT id FROM users WHERE created_at >= $1 AND created_at < $2
        );
        `,
        [windowStart, windowEnd],
    );
    const windowAttempts = await query(
        `
        SELECT ${ATTEMPT_COLUMNS}
        FROM download_attempts d
        ${HOLD_JOIN}
        WHERE d.submitted_at >= $1 AND d.submitted_at < $2;
        `,
        [windowStart, windowEnd],
    );
    return { users: users.rows, attempts: attempts.rows, windowAttempts: windowAttempts.rows };
};

export const generateDownloadProblemReport = async ({ now = Date.now(), save = true } = {}) => {
    const { windowStart, windowEnd } = getReportWindow(now);
    const inputs = await loadReportInputs({ windowStart, windowEnd });
    const report = buildDownloadProblemReport({ ...inputs, windowStart, windowEnd, now });
    if (!save) return report;
    const saved = await query(
        `
        INSERT INTO download_problem_reports (window_start, window_end, generated_at, report)
        VALUES ($1, $2, $3, $4::jsonb)
        RETURNING id;
        `,
        [windowStart, windowEnd, now, JSON.stringify(report)],
    );
    await query(`DELETE FROM download_problem_reports WHERE generated_at < $1;`, [now - REPORT_RETENTION_DAYS * DAY_MS]);
    return { id: saved.rows[0]?.id ?? null, ...report };
};

export const listDownloadProblemReports = async ({ limit = 14 } = {}) => {
    const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 14, 1), 90);
    const result = await query(
        `
        SELECT id, report
        FROM download_problem_reports
        ORDER BY generated_at DESC
        LIMIT $1;
        `,
        [safeLimit],
    );
    return result.rows.map((row) => ({ id: row.id, ...row.report }));
};
