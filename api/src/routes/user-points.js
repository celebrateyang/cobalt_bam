import { isDownloadProtected } from '../core/download-protection.js';

// Balance reads have no user-write dependency; only explicit download actions
// supply the starter. Never activate protection from a GET/profile preview.
export const createUserPointsHandler = ({
    getAuth,
    getUserByClerkId,
    getActiveMembershipForUser,
    startDownloadProtection,
    hasPaidOrder = async () => false,
}) => async (req, res) => {
    const fail = (status, code, message) => res.status(status).json({
        status: "error", error: { code, message },
    });
    res.set("Cache-Control", "no-store");
    try {
        const { userId } = getAuth(req);
        if (!userId) return fail(401, "UNAUTHORIZED", "Unauthenticated");

        let user = await getUserByClerkId(userId);
        if (!user) return fail(404, "USER_NOT_SYNCED", "User profile has not been synced yet");
        if (user.is_disabled) {
            return fail(403,
                user.signup_block_reason === "duplicate_normalized_email"
                    ? "DUPLICATE_SIGNUP_BLOCKED" : "ACCOUNT_DISABLED",
                "This account is not allowed to register.");
        }
        if (startDownloadProtection) {
            user = await startDownloadProtection(user);
            if (!user) return fail(404, "USER_NOT_SYNCED", "User profile has not been synced yet");
            if (user.is_disabled) return fail(403, "ACCOUNT_DISABLED", "This account is not allowed to download.");
        }
        const [membership, hasPaid] = await Promise.all([
            getActiveMembershipForUser(user.id),
            // Only orders the offers, so it must never fail a balance read.
            hasPaidOrder(user.id).catch(() => false),
        ]);
        return res.json({
            status: "success",
            data: { user: {
                points: user.points,
                membership,
                has_paid: hasPaid,
                referral_code: user.referral_code,
                download_success_count: user.download_success_count,
                download_protection_active: isDownloadProtected(user),
            } },
        });
    } catch (error) {
        console.error("GET /user/points error:", error);
        return fail(500, "SERVER_ERROR", "Failed to load user points");
    }
};
