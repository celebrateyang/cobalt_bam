import assert from "node:assert/strict";
import test from "node:test";

import { installLogTimestamps, isLogTimestampsEnabled, withTimestamp } from "./log-timestamps.js";

test("prefixes the first string so format specifiers keep working", () => {
    const now = new Date("2026-12-09T13:05:01.123Z");
    assert.deepEqual(withTimestamp(["[TUNNEL END] id=%s", "x"], now), ["[2026-12-09T13:05:01.123Z] [TUNNEL END] id=%s", "x"]);
    const error = new Error("boom");
    assert.deepEqual(withTimestamp([error], now), ["[2026-12-09T13:05:01.123Z]", error]);
});

test("installs once and can be turned off", () => {
    const lines = [];
    const target = { log: (...args) => lines.push(args), warn: (...args) => lines.push(args) };
    assert.equal(installLogTimestamps(target), true);
    assert.equal(installLogTimestamps(target), false);
    target.log("hello");
    assert.match(lines[0][0], /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] hello$/);
    assert.equal(lines[0].length, 1);
    for (const value of ["0", "false", "off", "NO"]) assert.equal(isLogTimestampsEnabled(value), false);
    for (const value of [undefined, "", "1", "true"]) assert.equal(isLogTimestampsEnabled(value), true);
});
