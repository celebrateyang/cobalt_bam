import { createHash } from "node:crypto";

// Signup credit A/B test. New accounts are split by a stable hash of their
// Clerk user id: "control" keeps the standard signup credits, "low_credit"
// receives fewer. Off by default; when off every new account gets the
// standard amount and no group is recorded. Invitee referral bonus is
// separate (see db/referrals.js) and unaffected.
export const SIGNUP_CREDIT_EXPERIMENT_NAME = "signup_credits_2026_12";
export const STANDARD_SIGNUP_POINTS = 20;
export const LOW_CREDIT_SIGNUP_POINTS = 6;

export const SIGNUP_CREDIT_GROUP = Object.freeze({
    control: "control",
    lowCredit: "low_credit",
});

const isEnabledValue = (value) =>
    ["1", "true", "on", "yes"].includes(String(value ?? "").toLowerCase().trim());

export const isSignupCreditExperimentEnabled = (environment = process.env) =>
    isEnabledValue(environment.SIGNUP_CREDIT_EXPERIMENT);

export const getSignupCreditGroup = (clerkUserId) => {
    const digest = createHash("sha256")
        .update(`${SIGNUP_CREDIT_EXPERIMENT_NAME}:${String(clerkUserId ?? "")}`)
        .digest();
    return digest[0] % 2 === 0 ? SIGNUP_CREDIT_GROUP.control : SIGNUP_CREDIT_GROUP.lowCredit;
};

// Returns the credits and the group label to store on a newly created user.
// Blocked duplicate signups always get 0 credits and are kept out of the test.
export const resolveSignupCredits = ({ clerkUserId, blocked = false, environment = process.env }) => {
    if (blocked) return { points: 0, experimentGroup: null };
    if (!isSignupCreditExperimentEnabled(environment)) {
        return { points: STANDARD_SIGNUP_POINTS, experimentGroup: null };
    }
    const experimentGroup = getSignupCreditGroup(clerkUserId);
    return {
        points: experimentGroup === SIGNUP_CREDIT_GROUP.lowCredit
            ? LOW_CREDIT_SIGNUP_POINTS
            : STANDARD_SIGNUP_POINTS,
        experimentGroup,
    };
};
