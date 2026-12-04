import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import test from "node:test";
import * as reportCore from "../core/download-problem-report.js";

// Optional isolated PostgreSQL engine (see download-protection.test.js).
const enginePath = process.env.DOWNLOAD_PROTECTION_TEST_PGLITE;
const HOUR = 60 * 60 * 1000;

test("download problem report SQL against PostgreSQL", { skip: !enginePath }, async (t) => {
    const { PGlite } = await import(pathToFileURL(enginePath).href);
    const db = new PGlite();
    t.after(() => db.close());
    const query = async (sql, params) => {
        const result = await db.query(sql, params);
        return { ...result, rowCount: result.rows.length || result.affectedRows || 0 };
    };

    await db.exec(`
        CREATE TABLE users (id SERIAL PRIMARY KEY, primary_email TEXT, points INTEGER, download_success_count INTEGER,
            is_disabled BOOLEAN DEFAULT false, created_at BIGINT);
        CREATE TABLE download_attempts (id SERIAL PRIMARY KEY, request_id TEXT, user_id INTEGER, source_url TEXT,
            service TEXT, status TEXT, body_status TEXT, error_code TEXT, submitted_at BIGINT, metadata JSONB);
        CREATE TABLE user_points_holds (id SERIAL PRIMARY KEY, hold_id TEXT, user_id INTEGER, status TEXT,
            expires_at BIGINT, finalized_at BIGINT, released_at BIGINT);
    `);
    const now = 1000 * HOUR;
    // 1: in window, failed YouTube download. 2: in window, succeeded. 3: registered 30 minutes ago (outside window).
    await query(`INSERT INTO users (id, primary_email, points, download_success_count, created_at) VALUES
        (1, 'fail@test', 20, 0, $1), (2, 'ok@test', 20, 1, $1), (3, 'late@test', 20, 0, $2);`,
    [now - 5 * HOUR, now - HOUR / 2]);
    await query(`INSERT INTO user_points_holds (hold_id, user_id, status, expires_at) VALUES ('h1', 1, 'held', $1);`, [now - 2 * HOUR]);
    await query(`INSERT INTO download_attempts (request_id, user_id, source_url, service, status, body_status, submitted_at, metadata) VALUES
        ('r1', 1, 'https://www.youtube.com/watch?v=a', 'youtube', 'success', 'local-processing', $1, '{"pointsHoldId":"h1"}'),
        ('r2', 2, 'https://www.youtube.com/watch?v=b', 'youtube', 'success', 'local-processing', $1, '{"browserOutcome":{"state":"processed"}}'),
        ('r3', 3, 'https://www.youtube.com/watch?v=c', 'youtube', 'success', 'local-processing', $2, '{"browserOutcome":{"state":"failed"}}');`,
    [now - 3 * HOUR, now - HOUR / 4]);

    const source = await readFile(new URL("./download-problem-reports.js", import.meta.url), "utf8");
    const executable = source.replace(/^import[\s\S]*?;\r?\n/gm, "").replace(/^export /gm, "");
    const sandbox = { ...reportCore, query, env: { dbType: "postgresql" }, Date, JSON, Math, Number };
    vm.runInContext(`${executable}\nthis.api = { initDownloadProblemReportsDatabase, generateDownloadProblemReport, listDownloadProblemReports };`,
        vm.createContext(sandbox));
    const api = sandbox.api;

    await api.initDownloadProblemReportsDatabase();
    const report = await api.generateDownloadProblemReport({ now });
    assert.ok(report.id);
    assert.equal(report.cohort.registered, 2);
    assert.equal(report.cohort.download_failed, 1);
    assert.equal(report.users.length, 1);
    assert.equal(report.users[0].email, "fail@test");
    assert.deepEqual(report.users[0].groups[0].classes, { expired: 1 });
    assert.equal(report.youtube.attempts, 2);
    assert.equal(report.youtube.successRate, 0.5);

    const listed = await api.listDownloadProblemReports({ limit: 5 });
    assert.equal(listed.length, 1);
    assert.equal(listed[0].id, report.id);
    assert.equal(listed[0].users[0].userId, 1);
});
