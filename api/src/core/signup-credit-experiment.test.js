import assert from "node:assert/strict";
import test from "node:test";
import {
    getSignupCreditGroup,
    isSignupCreditExperimentEnabled,
    resolveSignupCredits,
} from "./signup-credit-experiment.js";

test("experiment is off unless explicitly enabled", () => {
    assert.equal(isSignupCreditExperimentEnabled({}), false);
    assert.equal(isSignupCreditExperimentEnabled({ SIGNUP_CREDIT_EXPERIMENT: "0" }), false);
    assert.equal(isSignupCreditExperimentEnabled({ SIGNUP_CREDIT_EXPERIMENT: "true" }), true);
    assert.deepEqual(resolveSignupCredits({ clerkUserId: "user_a", environment: {} }),
        { points: 20, experimentGroup: null });
});

test("blocked duplicate signups get no credits and no group", () => {
    assert.deepEqual(
        resolveSignupCredits({ clerkUserId: "user_a", blocked: true, environment: { SIGNUP_CREDIT_EXPERIMENT: "1" } }),
        { points: 0, experimentGroup: null },
    );
});

test("groups are stable per user and split roughly in half", () => {
    const environment = { SIGNUP_CREDIT_EXPERIMENT: "1" };
    let low = 0;
    const total = 2000;
    for (let i = 0; i < total; i += 1) {
        const id = `user_${i}`;
        const first = resolveSignupCredits({ clerkUserId: id, environment });
        assert.deepEqual(resolveSignupCredits({ clerkUserId: id, environment }), first);
        assert.equal(first.experimentGroup, getSignupCreditGroup(id));
        assert.equal(first.points, first.experimentGroup === "low_credit" ? 6 : 20);
        if (first.experimentGroup === "low_credit") low += 1;
    }
    assert.ok(low > total * 0.45 && low < total * 0.55, `low_credit share ${low}/${total}`);
});
