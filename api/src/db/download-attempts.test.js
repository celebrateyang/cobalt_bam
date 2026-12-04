import assert from "node:assert/strict";
import { test } from "node:test";
import { withHoldSettlement } from "./download-attempts.js";

const now = 1_000_000;
const row = (hold, metadata = { pointsHoldId: "h1" }) => ({
    id: 1, metadata,
    hold_status: null, hold_expires_at: null, hold_finalized_at: null, hold_released_at: null,
    hold_points: 2, hold_charge_policy: "standard",
    ...hold,
});

test("expired held hold without a browser outcome is reported as expired", () => {
    const result = withHoldSettlement(row({ hold_status: "held", hold_expires_at: now - 1 }), now);
    assert.equal(result.metadata.browserOutcome.state, "expired");
    assert.equal(result.metadata.browserOutcome.source, "hold_expiry");
    assert.equal(result.metadata.browserOutcome.reason, "hold_expired");
    assert.equal(result.metadata.pointsHoldId, "h1");
    assert.deepEqual(result.hold, { status: "expired", points: 0, protected: false });
    assert.equal(result.hold_status, undefined);
});

test("lazily expired hold (released at or after expiry) is reported as expired", () => {
    const result = withHoldSettlement(row({ hold_status: "released", hold_expires_at: now - 10, hold_released_at: now - 5 }), now);
    assert.equal(result.metadata.browserOutcome.state, "expired");
    assert.equal(result.hold.status, "expired");
});

test("settlement reports the points actually charged", () => {
    const finalized = withHoldSettlement(row({ hold_status: "finalized", hold_expires_at: now + 1, hold_finalized_at: now - 1 }), now);
    assert.deepEqual(finalized.hold, { status: "finalized", points: 2, protected: false });
    const protectedFinal = withHoldSettlement(row({ hold_status: "finalized", hold_expires_at: now + 1,
        hold_finalized_at: now - 1, hold_points: 0, hold_charge_policy: "new_user_protection" }), now);
    assert.deepEqual(protectedFinal.hold, { status: "finalized", points: 0, protected: true });
    const released = withHoldSettlement(row({ hold_status: "released", hold_expires_at: now + 1, hold_released_at: now - 1 }), now);
    assert.deepEqual(released.hold, { status: "released", points: 0, protected: false });
    const active = withHoldSettlement(row({ hold_status: "held", hold_expires_at: now + 1 }), now);
    assert.deepEqual(active.hold, { status: "held", points: 2, protected: false });
});

test("active, finalized, early-released or already-reported holds keep their browser outcome", () => {
    const cases = [
        row({ hold_status: "held", hold_expires_at: now + 1 }),
        row({ hold_status: "finalized", hold_expires_at: now - 1, hold_finalized_at: now - 100 }),
        row({ hold_status: "released", hold_expires_at: now - 1, hold_released_at: now - 100 }),
        row({ hold_status: "held", hold_expires_at: now - 1 }, { pointsHoldId: "h1", browserOutcome: { state: "failed" } }),
        row({}, { isBrowserQueued: true }),
    ];
    for (const input of cases) {
        const result = withHoldSettlement(input, now);
        assert.notEqual(result.metadata?.browserOutcome?.state, "expired");
        assert.equal("hold_status" in result, false);
    }
    assert.equal(withHoldSettlement(row({}, { isBrowserQueued: true }), now).hold, undefined);
});
