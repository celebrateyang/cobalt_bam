import assert from "node:assert/strict";
import { test } from "node:test";
import { withHoldExpiryOutcome } from "./download-attempts.js";

const now = 1_000_000;
const row = (hold, metadata = { pointsHoldId: "h1" }) => ({
    id: 1, metadata,
    hold_status: null, hold_expires_at: null, hold_finalized_at: null, hold_released_at: null,
    ...hold,
});

test("expired held hold without a browser outcome is reported as expired", () => {
    const result = withHoldExpiryOutcome(row({ hold_status: "held", hold_expires_at: now - 1 }), now);
    assert.equal(result.metadata.browserOutcome.state, "expired");
    assert.equal(result.metadata.browserOutcome.source, "hold_expiry");
    assert.equal(result.metadata.browserOutcome.reason, "hold_expired");
    assert.equal(result.metadata.pointsHoldId, "h1");
    assert.equal(result.hold_status, undefined);
});

test("lazily expired hold (released at or after expiry) is reported as expired", () => {
    const result = withHoldExpiryOutcome(row({ hold_status: "released", hold_expires_at: now - 10, hold_released_at: now - 5 }), now);
    assert.equal(result.metadata.browserOutcome.state, "expired");
});

test("active, finalized, early-released or already-reported holds are left unchanged", () => {
    const cases = [
        row({ hold_status: "held", hold_expires_at: now + 1 }),
        row({ hold_status: "finalized", hold_expires_at: now - 1, hold_finalized_at: now - 100 }),
        row({ hold_status: "released", hold_expires_at: now - 1, hold_released_at: now - 100 }),
        row({ hold_status: "held", hold_expires_at: now - 1 }, { pointsHoldId: "h1", browserOutcome: { state: "failed" } }),
        row({}, { isBrowserQueued: true }),
    ];
    for (const input of cases) {
        const result = withHoldExpiryOutcome(input, now);
        assert.notEqual(result.metadata?.browserOutcome?.state, "expired");
        assert.equal("hold_status" in result, false);
    }
});
