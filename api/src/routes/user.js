import express from "express";
import rateLimit from "express-rate-limit";
import { createMusicTimestampsHandler } from "./music-timestamps.js";
import { createSongRecognitionHandlers } from "./song-recognition.js";
import { createJobs as createSongJobs } from "../processing/song-recognition-jobs.js";
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { getXFollowStorage, createXFollowKey } from '../ai-video/x-follow-storage.js';
import { clerkClient, clerkMiddleware, getAuth, verifyToken } from "@clerk/express";
import { createUserPointsHandler } from "./user-points.js";
import { createClipMembershipSettlementHandler } from "./user-clip-settlement.js";
import { awardShareReward, isShareRewardRequest, listShareRewards } from "../db/share-rewards.js";

import {
    consumeUserPoints,
    startDownloadProtection,
    getOrCreateClipboardPersonalProfile,
    getActiveMembershipForUser,
    hasPaidOrder,
    getMembershipFeatureEligibility,
    getUserByClerkId,
    finalizePointsHold,
    listUsers,
    releasePointsHold,
    settleYoutubeClipMembership,
    rotateClipboardPersonalCode,
    touchClipboardPersonalDevice,
    updateUserPoints,
    upsertUserFromClerk,
} from "../db/users.js";
import {
    claimReferralReward,
    getReferrerProfileByReferralCode,
} from "../db/referrals.js";
import {
    createPromotionSubmission,
    getPromotionTypeConfig,
    listPromotionSubmissions,
    listPromotionSubmissionsForUser,
    reviewPromotionSubmission,
    submitXFollow,
    getXFollowProof,
    finishXFollowUpload,
    failXFollowUpload,
} from "../db/promotion-submissions.js";
import {
    listCreditOrders,
    listCreditOrdersForUser,
} from "../db/credit-orders.js";
import { listMembershipOrders } from "../db/membership-orders.js";
import { listUnmatchedBuyMeACoffeeReceipts } from "../db/buymeacoffee-receipts.js";
import { query as paymentQuery } from "../db/pg-client.js";
import { parseBuyMeACoffeePurchaseEvent } from "../payments/buymeacoffee.js";
import { fulfillBuyMeACoffeePurchase } from "../payments/buymeacoffee-fulfill.js";
import {
    getDownloadAttemptById,
    listDownloadAttempts,
    recordBrowserDownloadOutcome,
    recordBrowserLifecycle,
    recordHoldReleaseOutcome,
} from "../db/download-attempts.js";
import {
    buildHoldReleaseOutcome,
    normalizeBrowserDownloadOutcome,
    normalizeBrowserLifecycleReport,
} from "../core/browser-download-outcome.js";
import { generateDownloadProblemReport, listDownloadProblemReports } from "../db/download-problem-reports.js";
import {
    canPreviewStorageAsset,
    getAdminStorageAsset,
    getAdminStorageSummary,
    listAdminStorageAssets,
} from "../db/ai-video-storage-admin.js";
import {
    createCuriousCatActivity,
    deleteCuriousCatActivity,
    listBlindBoxLinks,
    listCuriousCatActivities,
    updateCuriousCatActivity,
} from "../db/curious-cat.js";
import {
    clearCollectionMemoryForUser,
    getDownloadedItemKeysForCollection,
    markDownloadedItemsForCollection,
    unmarkDownloadedItemsForCollection,
} from "../db/collection-memory.js";
import {
    createFeedback,
    countUnreadFeedbackForUser,
    countUnprocessedFeedback,
    listFeedback,
    listFeedbackForUser,
    markFeedbackSeenForUser,
    processFeedback,
} from "../db/feedback.js";
import {
    confirmRandomChatAdultByClerkId,
    countPendingRandomChatReports,
    getRandomChatAdultStatusByClerkId,
    listRandomChatReports,
    reviewRandomChatReport,
} from "../db/random-chat-safety.js";
import { requireAuth as requireAdminAuth } from "../middleware/admin-auth.js";
import {
    buildClipboardPersonalSessionId,
    createClipboardPersonalWsTicket,
} from "../core/clipboard-personal.js";
import {
    getClipboardPersonalSessionRuntime,
    invalidateClipboardPersonalSession,
} from "../core/signaling.js";
import { extract } from "../processing/url.js";
import weibo from "../processing/services/weibo.js";
import { createStream } from "../stream/manage.js";
import { getAiVideoObjectStorage } from "../ai-video/object-storage.js";

const router = express.Router();

const isClerkApiConfigured = !!process.env.CLERK_SECRET_KEY;
const isClerkAuthConfigured =
    isClerkApiConfigured && !!process.env.CLERK_PUBLISHABLE_KEY;
const REFERRAL_CLAIM_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const mapClerkUser = (clerkUser) => {
    const primaryEmail =
        clerkUser.emailAddresses?.find(
            (e) => e.id === clerkUser.primaryEmailAddressId,
        )?.emailAddress ??
        clerkUser.emailAddresses?.[0]?.emailAddress ??
        null;

    const fullName =
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
        clerkUser.username ||
        null;

    return {
        clerkUserId: clerkUser.id,
        primaryEmail,
        fullName,
        avatarUrl: clerkUser.imageUrl,
        clerkCreatedAt: clerkUser.createdAt,
    };
};

const jsonError = (res, status, code, message) => {
    return res.status(status).json({
        status: "error",
        error: { code, message },
    });
};

const cleanStoredSourceUrl = (value) =>
    String(value || "")
        .trim()
        .replace(/^["']+|["']+$/g, "");

const sanitizeLogValue = (value, maxLength = 200) => {
    if (value === null || value === undefined) {
        return null;
    }

    const text = typeof value === "string" ? value : String(value);
    if (text.length <= maxLength) {
        return text;
    }

    return `${text.slice(0, maxLength)}…`;
};

const getHeaderValue = (headers, name) => {
    const value = headers?.[name];
    if (Array.isArray(value)) {
        return value.join(", ");
    }
    return value ?? null;
};

const buildHoldLogContext = (req) => {
    const rawUrl = req.body?.url ?? req.body?.targetUrl ?? null;
    const diagnostic = req.body?.failureDiagnostic ?? req.body?.failure_diagnostic ?? {};

    return {
        ip: sanitizeLogValue(req.ip, 80),
        forwarded: sanitizeLogValue(getHeaderValue(req.headers, "x-forwarded-for"), 200),
        cfConnectingIp: sanitizeLogValue(getHeaderValue(req.headers, "cf-connecting-ip"), 80),
        userAgent: sanitizeLogValue(getHeaderValue(req.headers, "user-agent"), 200),
        referer: sanitizeLogValue(getHeaderValue(req.headers, "referer"), 200),
        origin: sanitizeLogValue(getHeaderValue(req.headers, "origin"), 120),
        requestId: sanitizeLogValue(
            getHeaderValue(req.headers, "x-request-id")
                ?? req.body?.requestId
                ?? req.body?.request_id
                ?? null,
            120,
        ),
        reason: sanitizeLogValue(req.body?.reason ?? null, 120),
        queueId: sanitizeLogValue(req.body?.queueId ?? req.body?.queue_id ?? null, 120),
        itemId: sanitizeLogValue(req.body?.itemId ?? req.body?.item_id ?? null, 120),
        errorCode: sanitizeLogValue(req.body?.errorCode ?? req.body?.error_code ?? null, 120),
        failureDiagnostic: {
            candidateHost: sanitizeLogValue(diagnostic?.candidateHost, 120),
            candidateIndex: Number.isInteger(diagnostic?.candidateIndex)
                ? diagnostic.candidateIndex
                : null,
            candidateCount: Number.isInteger(diagnostic?.candidateCount)
                ? diagnostic.candidateCount
                : null,
            httpStatus: Number.isInteger(diagnostic?.httpStatus)
                ? diagnostic.httpStatus
                : null,
            contentType: sanitizeLogValue(diagnostic?.contentType, 120),
            failureKind: sanitizeLogValue(diagnostic?.failureKind, 40),
        },
        url: sanitizeLogValue(rawUrl, 200),
    };
};

const CLIPBOARD_DEVICE_PLATFORMS = new Set([
    "web",
    "ios",
    "android",
    "macos",
    "windows",
    "linux",
    "unknown",
]);

const parseClipboardDeviceInput = (body = {}) => {
    const rawDeviceId = typeof body?.deviceId === "string" ? body.deviceId.trim() : "";
    const rawDeviceName =
        typeof body?.deviceName === "string" ? body.deviceName.trim() : "";
    const rawPlatform =
        typeof body?.platform === "string"
            ? body.platform.trim().toLowerCase()
            : "";

    if (!rawDeviceId || rawDeviceId.length > 128) {
        return { ok: false, message: "deviceId is required (max 128 chars)" };
    }

    if (rawDeviceName.length > 64) {
        return { ok: false, message: "deviceName too long (max 64 chars)" };
    }

    const platform = CLIPBOARD_DEVICE_PLATFORMS.has(rawPlatform)
        ? rawPlatform
        : "unknown";

    return {
        ok: true,
        deviceId: rawDeviceId,
        deviceName: rawDeviceName || null,
        platform,
    };
};

// Public: lookup the inviter's display info for the invite landing page
router.get("/referrals/lookup", async (req, res) => {
    try {
        const rawCode = Array.isArray(req.query?.code)
            ? req.query.code[0]
            : req.query?.code;

        const referralCode =
            typeof rawCode === "string" ? rawCode.trim() : "";

        if (!referralCode) {
            return jsonError(
                res,
                400,
                "INVALID_INPUT",
                "referral code is required",
            );
        }

        if (referralCode.length > 64) {
            return jsonError(
                res,
                400,
                "INVALID_INPUT",
                "referral code is too long",
            );
        }

        const referrer = await getReferrerProfileByReferralCode(referralCode);
        if (!referrer) {
            return jsonError(
                res,
                404,
                "INVALID_CODE",
                "Referral code not found",
            );
        }

        return res.json({
            status: "success",
            data: {
                referrer,
            },
        });
    } catch (error) {
        console.error("GET /user/referrals/lookup error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to load referrer profile",
        );
    }
});

// Admin-only: list local users (paginated)
router.get("/admin/users", requireAdminAuth, async (req, res) => {
    try {
        const page = req.query?.page;
        const limit = req.query?.limit;
        const search = typeof req.query?.search === "string" ? req.query.search : "";
        const sort = typeof req.query?.sort === "string" ? req.query.sort : "created_at";
        const order = typeof req.query?.order === "string" ? req.query.order : "desc";

        const result = await listUsers({
            page,
            limit,
            search,
            sort,
            order,
        });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/users error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load users");
    }
});

router.get("/admin/ai-video/storage", requireAdminAuth, async (req, res) => {
    try {
        const result = await listAdminStorageAssets({
            page: req.query?.page,
            limit: req.query?.limit,
            search: req.query?.search,
            kind: req.query?.kind,
            kindGroup: req.query?.kindGroup,
            product: req.query?.product,
            jobStatus: req.query?.jobStatus,
            cleanupStatus: req.query?.cleanupStatus,
            userId: req.query?.userId,
            createdFrom: req.query?.createdFrom,
            createdTo: req.query?.createdTo,
            sort: req.query?.sort,
            order: req.query?.order,
        });
        return res.json({ status: "success", data: result });
    } catch (error) {
        console.error("GET /user/admin/ai-video/storage error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load AI video storage");
    }
});

router.get("/admin/ai-video/storage/summary", requireAdminAuth, async (_, res) => {
    try {
        const summary = await getAdminStorageSummary();
        return res.json({ status: "success", data: { summary } });
    } catch (error) {
        console.error("GET /user/admin/ai-video/storage/summary error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load AI video storage summary");
    }
});

router.post("/admin/ai-video/storage/:assetId/preview-url", requireAdminAuth, async (req, res) => {
    try {
        const asset = await getAdminStorageAsset(req.params.assetId, { product: req.query?.product || "highlight" });
        if (!asset) {
            return jsonError(res, 404, "AI_VIDEO_ASSET_NOT_FOUND", "AI video asset not found");
        }
        if (!canPreviewStorageAsset(asset)) {
            return jsonError(res, 404, "AI_VIDEO_ASSET_NOT_FOUND", "AI video asset unavailable");
        }
        if (asset.product === "video_agent") {
            const head = await getAiVideoObjectStorage().headObject(asset.objectKey);
            if (head.generation !== asset.objectGeneration || head.sizeBytes !== asset.sizeBytes) {
                return jsonError(res, 404, "AI_VIDEO_ASSET_NOT_FOUND", "AI video asset changed");
            }
        }
        const url = await getAiVideoObjectStorage().createDownloadUrl(
            asset.objectKey,
            5 * 60 * 1000,
            {
                responseDisposition: "inline",
                responseType: asset.mime || (asset.kind === "output" || asset.kind === "source"
                    ? "video/mp4"
                    : "text/plain"),
            },
        );
        return res.json({
            status: "success",
            data: {
                url,
                expiresAt: Date.now() + 5 * 60 * 1000,
            },
        });
    } catch (error) {
        console.error("POST /user/admin/ai-video/storage/:assetId/preview-url error:", error);
        return jsonError(res, 502, "AI_VIDEO_STORAGE_ERROR", "Failed to create preview URL");
    }
});

// Admin-only: provider payments awaiting reconciliation (paginated)
router.get("/admin/buymeacoffee-receipts", requireAdminAuth, async (req, res) => {
    try {
        const data = await listUnmatchedBuyMeACoffeeReceipts({
            page: req.query?.page, limit: req.query?.limit,
        });
        return res.json({ status: "success", data });
    } catch (error) {
        console.error("GET /user/admin/buymeacoffee-receipts error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load payment receipts");
    }
});

// Admin-only: list credit orders (paginated)
router.post("/admin/buymeacoffee-receipts/:transactionId/resolve", requireAdminAuth, async (req, res) => {
    try {
        const userId = Number(req.body?.userId);
        const mode = req.body?.mode;
        if (!Number.isSafeInteger(userId) || userId <= 0 || !["grant", "record_manual"].includes(mode)) {
            return jsonError(res, 400, "INVALID_REQUEST", "A user ID and resolution mode are required");
        }
        const user = (await paymentQuery("SELECT id,clerk_user_id,is_disabled FROM users WHERE id=$1", [userId])).rows[0];
        if (!user || user.is_disabled) return jsonError(res, 400, "INVALID_USER", "User is missing or disabled");
        const receipt = (await paymentQuery("SELECT * FROM buymeacoffee_receipts WHERE transaction_id=$1", [req.params.transactionId])).rows[0];
        if (!receipt || receipt.refunded) return jsonError(res, 400, "RECEIPT_NOT_PAYABLE", "Payment is missing or refunded");
        const allowAmountMismatch = req.body?.allowAmountMismatch === true;
        const parsed = parseBuyMeACoffeePurchaseEvent(receipt.raw_notify, { allowAmountMismatch });
        if (!parsed.ok || parsed.test) return jsonError(res, 400, parsed.code || "INVALID_RECEIPT", "Receipt cannot be fulfilled");
        const result = await fulfillBuyMeACoffeePurchase(parsed, receipt.raw_notify, {
            user, manual: mode === "record_manual", adminAmountOverride: allowAmountMismatch,
            note: JSON.stringify({ adminId: req.user?.id, mode, amountOverride: allowAmountMismatch && parsed.amountFen !== parsed.product.amountFen,
                actualAmountFen: parsed.amountFen, expectedAmountFen: parsed.product.amountFen, currency: parsed.product.currency,
                note: String(req.body?.note || "").slice(0, 1000) }),
        });
        if (!result.ok) return jsonError(res, 409, result.code, "Payment needs further review");
        return res.json({ status: "success", data: { code: result.code } });
    } catch (error) {
        console.error("Resolve Buy Me a Coffee receipt error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to resolve payment");
    }
});

router.get("/admin/orders", requireAdminAuth, async (req, res) => {
    try {
        const page = req.query?.page;
        const limit = req.query?.limit;
        const userId = req.query?.userId;
        const status = typeof req.query?.status === "string" ? req.query.status : "";
        const provider =
            typeof req.query?.provider === "string" ? req.query.provider : "";
        const search = typeof req.query?.search === "string" ? req.query.search : "";
        const sort = typeof req.query?.sort === "string" ? req.query.sort : "created_at";
        const order = typeof req.query?.order === "string" ? req.query.order : "desc";

        const result = await listCreditOrders({
            page,
            limit,
            userId,
            status,
            provider,
            search,
            sort,
            order,
        });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/orders error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load orders");
    }
});

// Admin-only: list membership orders (paginated)
router.get("/admin/membership-orders", requireAdminAuth, async (req, res) => {
    try {
        const page = req.query?.page;
        const limit = req.query?.limit;
        const userId = req.query?.userId;
        const status = typeof req.query?.status === "string" ? req.query.status : "";
        const provider =
            typeof req.query?.provider === "string" ? req.query.provider : "";
        const search = typeof req.query?.search === "string" ? req.query.search : "";
        const sort = typeof req.query?.sort === "string" ? req.query.sort : "created_at";
        const order = typeof req.query?.order === "string" ? req.query.order : "desc";

        const result = await listMembershipOrders({
            page,
            limit,
            userId,
            status,
            provider,
            search,
            sort,
            order,
        });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/membership-orders error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load membership orders");
    }
});

// Admin-only: daily download problem reports (new users registered 25h..1h before each run)
router.get("/admin/download-problem-reports", requireAdminAuth, async (req, res) => {
    try {
        const reports = await listDownloadProblemReports({ limit: req.query?.limit });
        res.json({ status: "success", data: { reports } });
    } catch (error) {
        console.error("GET /user/admin/download-problem-reports error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load download problem reports");
    }
});

// Admin-only: preview a report for the current window without saving it
router.get("/admin/download-problem-reports/preview", requireAdminAuth, async (req, res) => {
    try {
        const report = await generateDownloadProblemReport({ save: false });
        res.json({ status: "success", data: { report } });
    } catch (error) {
        console.error("GET /user/admin/download-problem-reports/preview error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to build download problem report");
    }
});

// Admin-only: list download attempts (paginated)
router.get("/admin/download-attempts", requireAdminAuth, async (req, res) => {
    try {
        const page = req.query?.page;
        const limit = req.query?.limit;
        const status = typeof req.query?.status === "string" ? req.query.status : "";
        const search = typeof req.query?.search === "string" ? req.query.search : "";
        const host = typeof req.query?.host === "string" ? req.query.host : "";
        const from = req.query?.from;
        const to = req.query?.to;
        const sort = typeof req.query?.sort === "string" ? req.query.sort : "submitted_at";
        const order = typeof req.query?.order === "string" ? req.query.order : "desc";

        const result = await listDownloadAttempts({
            page,
            limit,
            status,
            search,
            host,
            from,
            to,
            sort,
            order,
        });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/download-attempts error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to load download attempts",
        );
    }
});

router.get("/admin/download-attempts/:id/media-url", requireAdminAuth, async (req, res) => {
    try {
        const attempt = await getDownloadAttemptById(req.params.id);
        if (!attempt) {
            return jsonError(res, 404, "NOT_FOUND", "Download attempt not found");
        }

        if (attempt.status !== "success") {
            return jsonError(res, 409, "NOT_READY", "Only successful downloads have a media URL");
        }

        const sourceUrl = cleanStoredSourceUrl(attempt.source_url);
        const parsed = extract(sourceUrl);
        if (parsed?.host !== "weibo") {
            return jsonError(res, 400, "UNSUPPORTED_SERVICE", "Media URL refresh is currently available for Weibo downloads only");
        }

        const media = await weibo({
            ...parsed.patternMatch,
            quality: "max",
            url: sourceUrl,
        });
        if (!media?.urls || media?.error) {
            return jsonError(res, 502, "MEDIA_REFRESH_FAILED", "Failed to refresh the Weibo video URL");
        }

        return res.json({
            status: "success",
            data: {
                url: createStream({
                    type: "proxy",
                    url: media.urls,
                    headers: media.headers,
                    service: "weibo",
                    filename: media.filename || "weibo-video.mp4",
                    lifespanSec: 10 * 60,
                }),
                expires_in: 10 * 60,
            },
        });
    } catch (error) {
        console.error("GET /user/admin/download-attempts/:id/media-url error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to refresh media URL");
    }
});

router.get("/admin/curious-cat/activities", requireAdminAuth, async (_, res) => {
    try {
        const activities = await listCuriousCatActivities({
            includeInactive: true,
        });

        return res.json({
            status: "success",
            data: { activities },
        });
    } catch (error) {
        console.error("GET /user/admin/curious-cat/activities error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to load curious cat activities",
        );
    }
});

const validateCuriousCatActivityInput = (body = {}) => {
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const activityBody = typeof body?.body === "string" ? body.body.trim() : "";
    const buttonText =
        typeof body?.button_text === "string"
            ? body.button_text.trim()
            : typeof body?.buttonText === "string"
                ? body.buttonText.trim()
                : "";

    if (!name || !title || !activityBody || !buttonText) {
        return {
            ok: false,
            message: "name, title, body and buttonText are required",
        };
    }

    if (name.length > 120 || title.length > 160 || buttonText.length > 80) {
        return {
            ok: false,
            message: "name, title or buttonText is too long",
        };
    }

    if (activityBody.length > 4000) {
        return {
            ok: false,
            message: "body is too long",
        };
    }

    return { ok: true };
};

router.post("/admin/curious-cat/activities", requireAdminAuth, async (req, res) => {
    try {
        const validation = validateCuriousCatActivityInput(req.body);
        if (!validation.ok) {
            return jsonError(res, 400, "INVALID_INPUT", validation.message);
        }

        const activity = await createCuriousCatActivity(req.body);

        return res.json({
            status: "success",
            data: { activity },
        });
    } catch (error) {
        console.error("POST /user/admin/curious-cat/activities error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to create curious cat activity",
        );
    }
});

router.put("/admin/curious-cat/activities/:id", requireAdminAuth, async (req, res) => {
    try {
        const id = Number.parseInt(req.params?.id, 10);
        if (!Number.isFinite(id) || id <= 0) {
            return jsonError(res, 400, "INVALID_INPUT", "Invalid activity id");
        }

        const validation = validateCuriousCatActivityInput(req.body);
        if (!validation.ok) {
            return jsonError(res, 400, "INVALID_INPUT", validation.message);
        }

        const activity = await updateCuriousCatActivity(id, req.body);
        if (!activity) {
            return jsonError(res, 404, "NOT_FOUND", "Activity not found");
        }

        return res.json({
            status: "success",
            data: { activity },
        });
    } catch (error) {
        console.error("PUT /user/admin/curious-cat/activities/:id error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to update curious cat activity",
        );
    }
});

router.delete("/admin/curious-cat/activities/:id", requireAdminAuth, async (req, res) => {
    try {
        const id = Number.parseInt(req.params?.id, 10);
        if (!Number.isFinite(id) || id <= 0) {
            return jsonError(res, 400, "INVALID_INPUT", "Invalid activity id");
        }

        const activity = await deleteCuriousCatActivity(id);
        if (!activity) {
            return jsonError(res, 404, "NOT_FOUND", "Activity not found");
        }

        return res.json({
            status: "success",
            data: { activity },
        });
    } catch (error) {
        console.error("DELETE /user/admin/curious-cat/activities/:id error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to delete curious cat activity",
        );
    }
});

// Admin-only: list user feedback (paginated)
router.get("/admin/feedback", requireAdminAuth, async (req, res) => {
    try {
        const page = req.query?.page;
        const limit = req.query?.limit;
        const search = typeof req.query?.search === "string" ? req.query.search : "";

        const result = await listFeedback({ page, limit, search });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/feedback error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load feedback");
    }
});

router.get("/admin/feedback/stats", requireAdminAuth, async (_req, res) => {
    try {
        const unprocessed = await countUnprocessedFeedback();
        return res.json({
            status: "success",
            data: { unprocessed },
        });
    } catch (error) {
        console.error("GET /user/admin/feedback/stats error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load feedback stats");
    }
});

// Admin-only: add/update process note for feedback.
router.post("/admin/feedback/:id/process", requireAdminAuth, async (req, res) => {
    try {
        const id = Number.parseInt(req.params?.id, 10);
        if (!Number.isFinite(id) || id <= 0) {
            return jsonError(res, 400, "INVALID_INPUT", "Invalid feedback id");
        }

        const processNoteRaw = req.body?.processNote;
        const processNote =
            typeof processNoteRaw === "string" ? processNoteRaw.trim() : "";

        if (processNote.length > 4000) {
            return jsonError(
                res,
                400,
                "INVALID_INPUT",
                "processNote is too long",
            );
        }

        const updated = await processFeedback({
            id,
            processNote,
        });

        if (!updated) {
            return jsonError(
                res,
                404,
                "NOT_FOUND",
                "Feedback not found",
            );
        }

        return res.json({
            status: "success",
            data: {
                feedback: updated,
            },
        });
    } catch (error) {
        console.error("POST /user/admin/feedback/:id/process error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to process feedback",
        );
    }
});

router.get("/admin/random-chat-reports", requireAdminAuth, async (req, res) => {
    try {
        const result = await listRandomChatReports({
            page: req.query?.page,
            limit: req.query?.limit,
            status: typeof req.query?.status === "string" ? req.query.status : "",
        });
        return res.json({ status: "success", data: result });
    } catch (error) {
        console.error("GET /user/admin/random-chat-reports error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load chat reports");
    }
});

router.get("/admin/random-chat-reports/stats", requireAdminAuth, async (_req, res) => {
    try {
        const pending = await countPendingRandomChatReports();
        return res.json({ status: "success", data: { pending } });
    } catch (error) {
        console.error("GET /user/admin/random-chat-reports/stats error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load chat report stats");
    }
});

router.post("/admin/random-chat-reports/:id/review", requireAdminAuth, async (req, res) => {
    try {
        const id = Number.parseInt(req.params?.id, 10);
        const status = typeof req.body?.status === "string" ? req.body.status.trim() : "";
        const adminNote = typeof req.body?.adminNote === "string"
            ? req.body.adminNote.trim().slice(0, 4000)
            : "";
        if (!Number.isFinite(id) || id <= 0 || !["reviewed", "actioned", "dismissed"].includes(status)) {
            return jsonError(res, 400, "INVALID_INPUT", "Invalid report review");
        }
        const report = await reviewRandomChatReport({
            id,
            status,
            adminNote,
            reviewedBy: req.user?.username || req.user?.email || "admin",
        });
        if (!report) return jsonError(res, 404, "NOT_FOUND", "Report not found");
        return res.json({ status: "success", data: { report } });
    } catch (error) {
        console.error("POST /user/admin/random-chat-reports/:id/review error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to review chat report");
    }
});

// Admin-only: list promotion submissions (paginated)
router.get('/admin/promotion-submissions/:id/x-proof', requireAdminAuth, async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) return jsonError(res, 400, 'INVALID_INPUT', 'Invalid id');
        const proof = await getXFollowProof(id);
        if (!proof) return jsonError(res, 404, 'NOT_FOUND', 'Proof not found');
        res.set({ 'Content-Type': proof.content_type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
        const chunks = [];
        for await (const chunk of getXFollowStorage().openReadStream(proof.object_key, proof.generation)) chunks.push(chunk);
        return res.send(Buffer.concat(chunks));
    } catch (error) { console.error('GET X proof error:', error); return jsonError(res, 500, 'SERVER_ERROR', 'Failed to load proof'); }
});

router.get("/admin/promotion-submissions", requireAdminAuth, async (req, res) => {
    try {
        const page = req.query?.page;
        const limit = req.query?.limit;
        const search = typeof req.query?.search === "string" ? req.query.search : "";
        const status = typeof req.query?.status === "string" ? req.query.status : "";

        const result = await listPromotionSubmissions({
            page,
            limit,
            search,
            status,
        });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/promotion-submissions error:", error);
        return jsonError(
            res,
            500,
            "SERVER_ERROR",
            "Failed to load promotion submissions",
        );
    }
});

// Admin-only: review a promotion submission and optionally award points.
router.post(
    "/admin/promotion-submissions/:id/review",
    requireAdminAuth,
    async (req, res) => {
        try {
            const id = Number.parseInt(req.params?.id, 10);
            if (!Number.isFinite(id) || id <= 0) {
                return jsonError(res, 400, "INVALID_INPUT", "Invalid submission id");
            }

            const actionRaw = req.body?.action;
            const action = typeof actionRaw === "string" ? actionRaw.trim().toLowerCase() : "";
            if (action !== "approve" && action !== "reject") {
                return jsonError(
                    res,
                    400,
                    "INVALID_INPUT",
                    "action must be 'approve' or 'reject'",
                );
            }

            const rawAwardedPoints = req.body?.awardedPoints;
            const awardedPoints =
                rawAwardedPoints === undefined || rawAwardedPoints === null || rawAwardedPoints === ""
                    ? undefined
                    : typeof rawAwardedPoints === "string"
                        ? Number.parseInt(rawAwardedPoints, 10)
                        : rawAwardedPoints;

            if (action === "approve") {
                if (
                    awardedPoints !== undefined &&
                    (!Number.isFinite(awardedPoints) ||
                        !Number.isInteger(awardedPoints) ||
                        awardedPoints < 0)
                ) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "awardedPoints must be a non-negative integer",
                    );
                }
            }

            const adminNoteRaw = req.body?.adminNote;
            const adminNote =
                typeof adminNoteRaw === "string" ? adminNoteRaw.trim() : "";
            if (adminNote.length > 4000) {
                return jsonError(
                    res,
                    400,
                    "INVALID_INPUT",
                    "adminNote is too long",
                );
            }

            const result = await reviewPromotionSubmission({
                submissionId: id,
                reviewer: req.user?.username ?? req.user?.email ?? "admin",
                action,
                awardedPoints,
                adminNote: adminNote || null,
            });

            if (!result.ok) {
                if (result.code === "NOT_FOUND") {
                    return jsonError(
                        res,
                        404,
                        "NOT_FOUND",
                        "Promotion submission not found",
                    );
                }

                if (result.code === "ALREADY_REVIEWED") {
                    return jsonError(
                        res,
                        409,
                        "ALREADY_REVIEWED",
                        "Promotion submission has already been reviewed",
                    );
                }

                return jsonError(
                    res,
                    400,
                    "INVALID_INPUT",
                    "Invalid review request",
                );
            }

            return res.json({
                status: "success",
                data: {
                    submission: result.submission,
                    userPointsAfter: result.userPointsAfter ?? null,
                },
            });
        } catch (error) {
            console.error("POST /user/admin/promotion-submissions/:id/review error:", error);
            return jsonError(
                res,
                500,
                "SERVER_ERROR",
                "Failed to review promotion submission",
            );
        }
    },
);

const updatePointsHandler = async (req, res) => {
    try {
        const id = Number.parseInt(req.params?.id, 10);
        if (!Number.isFinite(id) || id <= 0) {
            return jsonError(res, 400, "INVALID_INPUT", "Invalid user id");
        }

        const rawPoints = req.body?.points;
        const points =
            typeof rawPoints === "string"
                ? Number.parseInt(rawPoints, 10)
                : rawPoints;

        if (!Number.isFinite(points) || !Number.isInteger(points) || points < 0) {
            return jsonError(
                res,
                400,
                "INVALID_INPUT",
                "points must be a non-negative integer",
            );
        }

        const user = await updateUserPoints(id, points);
        if (!user) {
            return jsonError(res, 404, "USER_NOT_FOUND", "User not found");
        }

        res.json({
            status: "success",
            data: {
                user,
            },
        });
    } catch (error) {
        console.error(`${req.method} /user/admin/users/:id/points error:`, error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to update points");
    }
};

// Admin-only: update user points (use POST to keep CORS simple)
router.post("/admin/users/:id/points", requireAdminAuth, updatePointsHandler);
// Optional: allow PATCH as well for REST-style clients.
router.patch("/admin/users/:id/points", requireAdminAuth, updatePointsHandler);

router.get("/admin/users/:id/share-rewards", requireAdminAuth, async (req, res) => {
    const userId = Number(req.params.id);
    if (!Number.isSafeInteger(userId) || userId <= 0) return jsonError(res, 400, "INVALID_INPUT", "Invalid user id");
    try {
        return res.json({ status: "success", data: { rewards: await listShareRewards(userId) } });
    } catch (error) {
        console.error("GET share rewards failed:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load share rewards");
    }
});

router.post("/admin/users/:id/share-rewards", requireAdminAuth, async (req, res) => {
    const input = { userId: Number(req.params.id), requestId: req.body?.requestId, note: req.body?.note };
    if (!isShareRewardRequest(input)) return jsonError(res, 400, "INVALID_INPUT", "A request UUID and review note are required");
    try {
        const result = await awardShareReward({ ...input, reviewer: req.user?.username || req.user?.email || "admin" });
        if (!result.ok) return jsonError(res, result.code === "USER_NOT_FOUND" ? 404 : 400, result.code, "Unable to award share reward");
        return res.json({ status: "success", data: result });
    } catch (error) {
        console.error("POST share reward failed:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to award share reward; retry the same request");
    }
});

// Admin-only: list credit orders for a user (paginated)
router.get("/admin/users/:id/orders", requireAdminAuth, async (req, res) => {
    try {
        const id = Number.parseInt(req.params?.id, 10);
        if (!Number.isFinite(id) || id <= 0) {
            return jsonError(res, 400, "INVALID_INPUT", "Invalid user id");
        }

        const page = req.query?.page;
        const limit = req.query?.limit;
        const status = typeof req.query?.status === "string" ? req.query.status : "";
        const provider =
            typeof req.query?.provider === "string" ? req.query.provider : "";
        const search = typeof req.query?.search === "string" ? req.query.search : "";
        const sort = typeof req.query?.sort === "string" ? req.query.sort : "created_at";
        const order = typeof req.query?.order === "string" ? req.query.order : "desc";

        const result = await listCreditOrdersForUser({
            userId: id,
            page,
            limit,
            status,
            provider,
            search,
            sort,
            order,
        });

        res.json({
            status: "success",
            data: result,
        });
    } catch (error) {
        console.error("GET /user/admin/users/:id/orders error:", error);
        return jsonError(res, 500, "SERVER_ERROR", "Failed to load user orders");
    }
});

if (!isClerkApiConfigured) {
    router.get("/features/:feature/eligibility", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.get("/chat/eligibility", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.get(["/me", "/points"], (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.post("/points/consume", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.get("/curious-cat/activities", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.get("/blind-box/links", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.post("/feedback", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.post("/promotion-submissions", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.get("/promotion-submissions/my", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.get("/feedback/my", (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });

    router.post("/admin/sync-all", requireAdminAuth, (_, res) => {
        res.status(501).json({
            status: "error",
            error: {
                code: "CLERK_NOT_CONFIGURED",
                message:
                    "Clerk is not configured on this server (missing CLERK_SECRET_KEY)",
            },
        });
    });
} else {
    // Admin-only: sync all Clerk users into local DB (for one-off backfills).
    router.post("/admin/sync-all", requireAdminAuth, async (req, res) => {
        try {
            let offset = 0;
            const limit = 100;
            let synced = 0;
            const failures = [];

            /* Clerk API: paginate through all users */
            while (true) {
                const page = await clerkClient.users.getUserList({
                    limit,
                    offset,
                });

                const clerkUsers = Array.isArray(page)
                    ? page
                    : Array.isArray(page?.data)
                        ? page.data
                        : [];

                for (const clerkUser of clerkUsers) {
                    try {
                        await upsertUserFromClerk(mapClerkUser(clerkUser));
                        synced += 1;
                    } catch (error) {
                        console.error(
                            "Sync clerk user failed:",
                            clerkUser.id,
                            error,
                        );
                        failures.push(clerkUser.id);
                    }
                }

                const totalCount =
                    typeof page?.totalCount === "number" ? page.totalCount : null;
                const hasNext = Array.isArray(page)
                    ? page.length === limit
                    : totalCount != null
                        ? offset + clerkUsers.length < totalCount
                        : clerkUsers.length === limit;

                if (!hasNext) break;
                offset += limit;
            }

            res.json({
                status: "success",
                data: {
                    synced,
                    failed: failures,
                },
            });
        } catch (error) {
            console.error("POST /user/admin/sync-all error:", error);
            res.status(500).json({
                status: "error",
                error: {
                    code: "SYNC_FAILED",
                    message: "Failed to sync Clerk users",
                },
            });
        }
    });

    if (!isClerkAuthConfigured) {
        router.get("/features/:feature/eligibility", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.get("/chat/eligibility", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.get(["/me", "/points"], (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.post("/points/consume", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.get("/curious-cat/activities", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.get("/blind-box/links", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.post("/feedback", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.post("/promotion-submissions", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.get("/promotion-submissions/my", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });

        router.get("/feedback/my", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message:
                        "Clerk request auth is not configured on this server (missing CLERK_PUBLISHABLE_KEY)",
                },
            });
        });
        router.get("/notifications/status", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message: "Clerk request auth is not configured",
                },
            });
        });
        router.post("/feedback/mark-seen", (_, res) => {
            res.status(501).json({
                status: "error",
                error: {
                    code: "CLERK_NOT_CONFIGURED",
                    message: "Clerk request auth is not configured",
                },
            });
        });
    } else {
        router.use(clerkMiddleware());

        router.post("/downloads/outcome", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                const report = normalizeBrowserDownloadOutcome(req.body, req.headers["user-agent"]);
                if (!report) return jsonError(res, 400, "INVALID_INPUT", "Invalid browser download outcome");
                const saved = await recordBrowserDownloadOutcome({ ...report, clerkUserId: auth.userId });
                const d = report.outcome.diagnostic;
                console.log(`[download-outcome] request_id=${report.requestId} userId=${auth.userId} state=${report.outcome.state} error_code=${report.outcome.errorCode ?? "none"} stage=${d.workerStage ?? "none"} elapsed_ms=${d.elapsedMs ?? "none"} candidate_host=${d.candidateHost ?? "none"} http=${d.httpStatus ?? "none"} saved=${saved}`);
                if (!saved) return jsonError(res, 404, "NOT_FOUND", "Queued download attempt not found");
                return res.json({ status: "success" });
            } catch (error) {
                console.error("POST /user/downloads/outcome error:", error);
                return jsonError(res, 500, "SERVER_ERROR", "Could not record browser outcome");
            }
        });

        // Sent with navigator.sendBeacon while the page is hidden or unloading.
        // A text/plain body avoids a CORS preflight, so the token travels in it.
        router.post(
            "/downloads/lifecycle",
            express.text({ type: "text/plain", limit: "16kb" }),
            async (req, res) => {
                try {
                    const report = normalizeBrowserLifecycleReport(req.body, req.headers["user-agent"]);
                    if (!report) return jsonError(res, 400, "INVALID_INPUT", "Invalid browser lifecycle report");
                    let clerkUserId;
                    try {
                        const payload = await verifyToken(report.token, { secretKey: process.env.CLERK_SECRET_KEY });
                        clerkUserId = typeof payload?.sub === "string" ? payload.sub : null;
                    } catch {
                        clerkUserId = null;
                    }
                    if (!clerkUserId) return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                    let saved = 0;
                    for (const item of report.items) {
                        if (await recordBrowserLifecycle({ ...item, clerkUserId })) saved++;
                        const e = item.entry;
                        console.log(`[download-lifecycle] request_id=${item.requestId} userId=${clerkUserId} event=${e.event} queue_state=${e.queueState ?? "none"} worker=${e.worker ?? "none"} step=${e.step ?? "-"}/${e.steps ?? "-"} pct=${e.percentage ?? "-"} bytes=${e.bytes ?? "-"} stalled=${e.networkStalled ?? "-"} hidden_ms=${e.hiddenMs ?? "-"} persisted=${e.persisted ?? "-"}`);
                    }
                    return res.json({ status: "success", saved });
                } catch (error) {
                    console.error("POST /user/downloads/lifecycle error:", error);
                    return jsonError(res, 500, "SERVER_ERROR", "Could not record browser lifecycle");
                }
            },
        );

        const ensureLocalUserByClerkId = async (clerkUserId) => {
            const existing = await getUserByClerkId(clerkUserId);
            if (existing) return existing;

            const clerkUser = await clerkClient.users.getUser(clerkUserId);
            return upsertUserFromClerk(mapClerkUser(clerkUser));
        };

        router.post('/x-follow-submissions', express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '2mb' }), async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                const username = String(req.header('X-Follow-Username') || '').replace(/^@/, '').trim().toLowerCase();
                const image = req.body;
                const type = req.header('content-type')?.split(';')[0].toLowerCase();
                const validImage = Buffer.isBuffer(image) && image.length > 0 && (
                    (type === 'image/png' && image.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) ||
                    (type === 'image/jpeg' && image.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) ||
                    (type === 'image/webp' && image.subarray(0, 4).toString('ascii') === 'RIFF' && image.subarray(8, 12).toString('ascii') === 'WEBP')
                );
                if (!/^[a-z0-9_]{1,15}$/.test(username) || !validImage) return jsonError(res, 400, 'INVALID_INPUT', 'Invalid X username or image');
                const user = await ensureLocalUserByClerkId(auth.userId);
                if (!user || user.is_disabled) return jsonError(res, 403, "ACCOUNT_DISABLED", "Account disabled");
                const objectKey = createXFollowKey();
                const result = await submitXFollow({ userId: user.id, clerkUserId: auth.userId, username, contentType: type, objectKey });
                if (!result.ok) return jsonError(res, 409, result.code, 'An application is pending or this reward has already been claimed');
                try {
                    const storage = getXFollowStorage();
                    await pipeline(Readable.from([image]), storage.createWriteStream(objectKey, { metadata: { contentType: type } }));
                    const metadata = await storage.headObject(objectKey);
                    if (!await finishXFollowUpload(result.id, metadata.generation)) throw new Error('Upload no longer active');
                } catch (error) {
                    await failXFollowUpload(result.id).catch(failure => console.error('Failed to mark X proof upload failed:', failure));
                    throw error;
                }
                return res.json({ status: 'success', data: result });
            } catch (error) {
                console.error('POST X follow submission error:', error);
                return jsonError(res, 500, 'SERVER_ERROR', 'Failed to submit application');
            }
        });

        router.get("/points", createUserPointsHandler({
            getAuth, getUserByClerkId, getActiveMembershipForUser, hasPaidOrder,
        }));

        router.post("/download-protection/start", createUserPointsHandler({
            getAuth, getUserByClerkId, getActiveMembershipForUser, startDownloadProtection,
        }));

        router.get("/me", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return res.status(401).json({
                        status: "error",
                        error: {
                            code: "UNAUTHORIZED",
                            message: "Unauthenticated",
                        },
                    });
                }

                const clerkUser = await clerkClient.users.getUser(auth.userId);
                const user = await upsertUserFromClerk(mapClerkUser(clerkUser));
                if (user?.is_disabled) {
                    return jsonError(
                        res,
                        403,
                        user.signup_block_reason === "duplicate_normalized_email"
                            ? "DUPLICATE_SIGNUP_BLOCKED"
                            : "ACCOUNT_DISABLED",
                        "This account is not allowed to register.",
                    );
                }
                const membership = await getActiveMembershipForUser(user.id);

                res.json({
                    status: "success",
                    data: {
                        user: {
                            ...user,
                            membership,
                        },
                    },
                });
            } catch (error) {
                console.error("GET /user/me error:", error);
                res.status(500).json({
                    status: "error",
                    error: {
                        code: "SERVER_ERROR",
                        message: "Failed to load user profile",
                    },
                });
            }
        });

        router.post("/music-timestamps",
            rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: "draft-7", legacyHeaders: false,
                keyGenerator: req => getAuth(req).userId || "anonymous" }),
            createMusicTimestampsHandler({
                getAuth, ensureUser: ensureLocalUserByClerkId, eligibility: getMembershipFeatureEligibility,
            }),
        );

        const songRecognition = createSongRecognitionHandlers({
            getAuth, ensureUser: ensureLocalUserByClerkId, jobs: createSongJobs(),
        });
        router.get("/song-recognition", songRecognition.access);
        router.post("/song-recognition", songRecognition.start);
        router.get("/song-recognition/:id", songRecognition.read);

        router.get("/features/:feature/eligibility", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const user = await ensureLocalUserByClerkId(auth.userId);
                if (user?.is_disabled) {
                    return jsonError(res, 403, "ACCOUNT_DISABLED", "Account disabled");
                }

                const eligibility = await getMembershipFeatureEligibility(
                    user.id,
                    req.params.feature,
                );
                if (!eligibility.supported) {
                    return jsonError(
                        res,
                        404,
                        "FEATURE_NOT_FOUND",
                        "Unknown membership feature",
                    );
                }

                return res.json({
                    status: "success",
                    data: eligibility,
                });
            } catch (error) {
                console.error(
                    "GET /user/features/:feature/eligibility error:",
                    error,
                );
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to verify feature eligibility",
                );
            }
        });

        router.get("/chat/eligibility", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const user = await ensureLocalUserByClerkId(auth.userId);
                if (user?.is_disabled) {
                    return jsonError(res, 403, "ACCOUNT_DISABLED", "Account disabled");
                }

                const eligibility = await getMembershipFeatureEligibility(
                    user.id,
                    "random_chat",
                );
                const adultStatus = await getRandomChatAdultStatusByClerkId(auth.userId);

                return res.json({
                    status: "success",
                    data: {
                        ...eligibility,
                        eligible: eligibility.eligible && adultStatus.confirmed,
                        reason: eligibility.eligible && !adultStatus.confirmed
                            ? "AGE_CONFIRMATION_REQUIRED"
                            : eligibility.reason,
                        requireMembership: true,
                        requireAdultConfirmation: true,
                        adultConfirmed: adultStatus.confirmed,
                        adultConfirmedAt: adultStatus.confirmedAt,
                    },
                });
            } catch (error) {
                console.error("GET /user/chat/eligibility error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to verify chat eligibility",
                );
            }
        });

        router.get("/curious-cat/activities", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const activities = await listCuriousCatActivities();

                return res.json({
                    status: "success",
                    data: { activities },
                });
            } catch (error) {
                console.error("GET /user/curious-cat/activities error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load curious cat activities",
                );
            }
        });

        router.get("/blind-box/links", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const result = await listBlindBoxLinks({
                    page: req.query?.page,
                    limit: req.query?.limit,
                });

                return res.json({
                    status: "success",
                    data: {
                        links: result.links,
                        pagination: result.pagination,
                        lifetimeHours: 48,
                    },
                });
            } catch (error) {
                console.error("GET /user/blind-box/links error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load blind box links",
                );
            }
        });

        router.get("/clipboard/personal", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                await ensureLocalUserByClerkId(auth.userId);

                const profile = await getOrCreateClipboardPersonalProfile(auth.userId);
                if (!profile) {
                    return jsonError(res, 404, "USER_NOT_FOUND", "User not found");
                }

                const sessionId = buildClipboardPersonalSessionId(
                    auth.userId,
                    profile.codeVersion,
                );
                const rawDeviceId = Array.isArray(req.query?.deviceId)
                    ? req.query.deviceId[0]
                    : req.query?.deviceId;
                const deviceId = typeof rawDeviceId === "string"
                    && rawDeviceId.trim()
                    && rawDeviceId.trim().length <= 128
                    ? rawDeviceId.trim()
                    : null;
                const runtime = getClipboardPersonalSessionRuntime(sessionId, deviceId);

                return res.json({
                    status: "success",
                    data: {
                        personalCode: profile.personalCode,
                        codeVersion: profile.codeVersion,
                        hasActiveSession: runtime.hasActiveSession,
                        onlinePeers: runtime.onlinePeers,
                        maxPeers: runtime.maxPeers,
                        currentDeviceConnected: runtime.currentDeviceConnected,
                        currentDeviceRole: runtime.currentDeviceRole,
                        creatorOnline: runtime.creatorOnline,
                        joinerOnline: runtime.joinerOnline,
                        sessionState: runtime.sessionState,
                        recommendedAction: runtime.recommendedAction,
                        activeSession: runtime.hasActiveSession
                            ? {
                                sessionId,
                                onlinePeers: runtime.onlinePeers,
                                maxPeers: runtime.maxPeers,
                                expiresAt: runtime.expiresAt,
                            }
                            : null,
                    },
                });
            } catch (error) {
                console.error("GET /user/clipboard/personal error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load personal clipboard session",
                );
            }
        });

        router.post("/chat/age-confirmation", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                }
                if (req.body?.isAdult !== true) {
                    return jsonError(
                        res,
                        400,
                        "AGE_CONFIRMATION_REQUIRED",
                        "You must confirm that you are at least 18 years old",
                    );
                }
                const user = await ensureLocalUserByClerkId(auth.userId);
                if (!user || user.is_disabled) {
                    return jsonError(res, 403, "ACCOUNT_DISABLED", "Account disabled");
                }
                const confirmation = await confirmRandomChatAdultByClerkId(auth.userId);
                return res.json({ status: "success", data: confirmation });
            } catch (error) {
                console.error("POST /user/chat/age-confirmation error:", error);
                return jsonError(res, 500, "SERVER_ERROR", "Failed to save age confirmation");
            }
        });

        router.post("/clipboard/personal/enter", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                }

                const parsed = parseClipboardDeviceInput(req.body);
                if (!parsed.ok) {
                    return jsonError(res, 422, "INVALID_DEVICE", parsed.message);
                }

                await ensureLocalUserByClerkId(auth.userId);
                const profile = await getOrCreateClipboardPersonalProfile(auth.userId);
                if (!profile) {
                    return jsonError(res, 404, "USER_NOT_FOUND", "User not found");
                }

                const sessionId = buildClipboardPersonalSessionId(
                    auth.userId,
                    profile.codeVersion,
                );
                const runtime = getClipboardPersonalSessionRuntime(sessionId, parsed.deviceId);
                const role = runtime.recommendedAction === "restart"
                    ? "creator"
                    : runtime.currentDeviceRole
                        || (runtime.recommendedAction === "create" ? "creator" : "joiner");
                const action = role === "creator" ? "create" : "join";
                const ticket = createClipboardPersonalWsTicket({
                    clerkUserId: auth.userId,
                    sessionId,
                    deviceId: parsed.deviceId,
                    codeVersion: profile.codeVersion,
                    action,
                });

                await touchClipboardPersonalDevice({
                    clerkUserId: auth.userId,
                    deviceId: parsed.deviceId,
                    deviceName: parsed.deviceName,
                    platform: parsed.platform,
                    ip: req.ip || null,
                    userAgent: typeof req.headers?.["user-agent"] === "string"
                        ? req.headers["user-agent"]
                        : null,
                });

                return res.json({
                    status: "success",
                    data: {
                        sessionType: "personal",
                        sessionId,
                        codeVersion: profile.codeVersion,
                        maxPeers: runtime.maxPeers,
                        onlinePeers: runtime.onlinePeers,
                        recommendedAction: runtime.recommendedAction,
                        currentDeviceConnected: runtime.currentDeviceConnected,
                        currentDeviceRole: runtime.currentDeviceRole,
                        creatorOnline: runtime.creatorOnline,
                        joinerOnline: runtime.joinerOnline,
                        sessionState: runtime.sessionState,
                        action,
                        wsTicket: ticket.token,
                        wsTicketExpiresAt: ticket.expiresAt,
                    },
                });
            } catch (error) {
                console.error("POST /user/clipboard/personal/enter error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to enter personal clipboard session",
                );
            }
        });

        router.post("/clipboard/personal/open", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const parsed = parseClipboardDeviceInput(req.body);
                if (!parsed.ok) {
                    return jsonError(res, 422, "INVALID_DEVICE", parsed.message);
                }

                await ensureLocalUserByClerkId(auth.userId);
                const profile = await getOrCreateClipboardPersonalProfile(auth.userId);
                if (!profile) {
                    return jsonError(res, 404, "USER_NOT_FOUND", "User not found");
                }

                const sessionId = buildClipboardPersonalSessionId(
                    auth.userId,
                    profile.codeVersion,
                );
                const ticket = createClipboardPersonalWsTicket({
                    clerkUserId: auth.userId,
                    sessionId,
                    deviceId: parsed.deviceId,
                    codeVersion: profile.codeVersion,
                    action: "create",
                });

                await touchClipboardPersonalDevice({
                    clerkUserId: auth.userId,
                    deviceId: parsed.deviceId,
                    deviceName: parsed.deviceName,
                    platform: parsed.platform,
                    ip: req.ip || null,
                    userAgent:
                        typeof req.headers?.["user-agent"] === "string"
                            ? req.headers["user-agent"]
                            : null,
                });

                const runtime = getClipboardPersonalSessionRuntime(sessionId);

                return res.json({
                    status: "success",
                    data: {
                        sessionType: "personal",
                        sessionId,
                        personalCode: profile.personalCode,
                        codeVersion: profile.codeVersion,
                        maxPeers: runtime.maxPeers,
                        onlinePeers: runtime.onlinePeers,
                        wsTicket: ticket.token,
                        wsTicketExpiresAt: ticket.expiresAt,
                    },
                });
            } catch (error) {
                console.error("POST /user/clipboard/personal/open error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to open personal clipboard session",
                );
            }
        });

        router.post("/clipboard/personal/join", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const parsed = parseClipboardDeviceInput(req.body);
                if (!parsed.ok) {
                    return jsonError(res, 422, "INVALID_DEVICE", parsed.message);
                }

                await ensureLocalUserByClerkId(auth.userId);
                const profile = await getOrCreateClipboardPersonalProfile(auth.userId);
                if (!profile) {
                    return jsonError(res, 404, "USER_NOT_FOUND", "User not found");
                }

                const sessionId = buildClipboardPersonalSessionId(
                    auth.userId,
                    profile.codeVersion,
                );
                const ticket = createClipboardPersonalWsTicket({
                    clerkUserId: auth.userId,
                    sessionId,
                    deviceId: parsed.deviceId,
                    codeVersion: profile.codeVersion,
                    action: "join",
                });

                await touchClipboardPersonalDevice({
                    clerkUserId: auth.userId,
                    deviceId: parsed.deviceId,
                    deviceName: parsed.deviceName,
                    platform: parsed.platform,
                    ip: req.ip || null,
                    userAgent:
                        typeof req.headers?.["user-agent"] === "string"
                            ? req.headers["user-agent"]
                            : null,
                });

                const runtime = getClipboardPersonalSessionRuntime(sessionId);

                return res.json({
                    status: "success",
                    data: {
                        sessionType: "personal",
                        sessionId,
                        codeVersion: profile.codeVersion,
                        maxPeers: runtime.maxPeers,
                        onlinePeers: runtime.onlinePeers,
                        wsTicket: ticket.token,
                        wsTicketExpiresAt: ticket.expiresAt,
                    },
                });
            } catch (error) {
                console.error("POST /user/clipboard/personal/join error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to join personal clipboard session",
                );
            }
        });

        router.post("/clipboard/personal/reset-code", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                await ensureLocalUserByClerkId(auth.userId);
                const rotated = await rotateClipboardPersonalCode(auth.userId);
                if (!rotated) {
                    return jsonError(res, 404, "USER_NOT_FOUND", "User not found");
                }

                const previousSessionId = buildClipboardPersonalSessionId(
                    auth.userId,
                    rotated.previousCodeVersion,
                );
                const invalidation = invalidateClipboardPersonalSession(
                    previousSessionId,
                    "PERSONAL_CODE_ROTATED",
                );

                return res.json({
                    status: "success",
                    data: {
                        personalCode: rotated.personalCode,
                        codeVersion: rotated.codeVersion,
                        rotatedAt: rotated.rotatedAt,
                        invalidatedSessionId: invalidation.invalidated
                            ? previousSessionId
                            : null,
                        kickedPeers: invalidation.kickedPeers,
                    },
                });
            } catch (error) {
                console.error("POST /user/clipboard/personal/reset-code error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to reset personal clipboard code",
                );
            }
        });

        router.post("/referrals/claim", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const rawCode =
                    req.body?.code ??
                    req.body?.referralCode ??
                    req.body?.referral_code ??
                    "";

                const referralCode =
                    typeof rawCode === "string" ? rawCode.trim() : "";

                if (!referralCode) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "referral code is required",
                    );
                }

                if (referralCode.length > 64) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "referral code is too long",
                    );
                }

                const clerkUser = await clerkClient.users.getUser(auth.userId);
                const clerkCreatedAt =
                    typeof clerkUser?.createdAt === "number"
                        ? clerkUser.createdAt
                        : null;

                if (
                    clerkCreatedAt != null &&
                    Date.now() - clerkCreatedAt > REFERRAL_CLAIM_MAX_AGE_MS
                ) {
                    return jsonError(
                        res,
                        400,
                        "REFERRAL_TOO_OLD",
                        "Referral claim window expired",
                    );
                }

                const user = await upsertUserFromClerk(mapClerkUser(clerkUser));
                if (user?.is_disabled) {
                    return jsonError(
                        res,
                        403,
                        user.signup_block_reason === "duplicate_normalized_email"
                            ? "DUPLICATE_SIGNUP_BLOCKED"
                            : "ACCOUNT_DISABLED",
                        "This account is not allowed to claim a referral reward.",
                    );
                }

                const result = await claimReferralReward({
                    referralCode,
                    referredUserId: user.id,
                });

                if (!result.ok) {
                    if (result.code === "INVALID_CODE") {
                        return jsonError(
                            res,
                            404,
                            "INVALID_CODE",
                            "Referral code not found",
                        );
                    }

                    if (result.code === "SELF_REFERRAL") {
                        return jsonError(
                            res,
                            400,
                            "SELF_REFERRAL",
                            "Cannot refer yourself",
                        );
                    }

                    if (result.code === "REFERRED_USER_DISABLED") {
                        return jsonError(
                            res,
                            403,
                            "ACCOUNT_DISABLED",
                            "This account is not allowed to claim a referral reward.",
                        );
                    }

                    return jsonError(
                        res,
                        500,
                        "SERVER_ERROR",
                        "Failed to claim referral reward",
                    );
                }

                return res.json({
                    status: "success",
                    data: {
                        claimed: !!result.claimed,
                        rewardedPoints: result.claimed
                            ? result.rewardedPoints ?? 0
                            : 0,
                        inviteeRewardedPoints: result.claimed
                            ? result.inviteeRewardedPoints ?? 0
                            : 0,
                    },
                });
            } catch (error) {
                console.error("POST /user/referrals/claim error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to claim referral reward",
                );
            }
        });

        router.post("/points/consume", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const rawPoints = req.body?.points;
                const points =
                    typeof rawPoints === "string"
                        ? Number.parseInt(rawPoints, 10)
                        : rawPoints;

                if (
                    !Number.isFinite(points) ||
                    !Number.isInteger(points) ||
                    points <= 0
                ) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "points must be a positive integer",
                    );
                }

                const user = await getUserByClerkId(auth.userId);
                if (!user) {
                    return jsonError(
                        res,
                        404,
                        "USER_NOT_SYNCED",
                        "User profile has not been synced yet",
                    );
                }

                const updated = await consumeUserPoints(user.id, points);
                if (!updated) {
                    return jsonError(
                        res,
                        409,
                        "INSUFFICIENT_POINTS",
                        "Not enough points",
                    );
                }

                return res.json({
                    status: "success",
                    data: {
                        user: updated,
                        deducted: points,
                    },
                });
            } catch (error) {
                console.error("POST /user/points/consume error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to deduct points",
                );
            }
        });

        router.post("/youtube-clip/membership/settle", createClipMembershipSettlementHandler({
            getAuth, getUserByClerkId, settleYoutubeClipMembership,
        }));

        router.post("/points/hold/finalize", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const rawHoldId = req.body?.holdId ?? req.body?.hold_id ?? "";
                const holdId =
                    typeof rawHoldId === "string" ? rawHoldId.trim() : "";

                if (!holdId) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "holdId is required",
                    );
                }

                const logContext = buildHoldLogContext(req);
                console.log(`[hold-finalize] Request: userId=${auth.userId} holdId=${holdId} context=${JSON.stringify(logContext)}`);

                const user = await getUserByClerkId(auth.userId);
                if (!user) {
                    return jsonError(
                        res,
                        404,
                        "USER_NOT_SYNCED",
                        "User profile has not been synced yet",
                    );
                }

                const result = await finalizePointsHold({
                    userId: user.id,
                    holdId,
                    reason: req.body?.reason ?? null,
                    markDownloadSuccess: true,
                });

                console.log(
                    `[hold-finalize] Result: request_id=${logContext.requestId ?? "none"} userId=${user.id} holdId=${holdId} ok=${result.ok} status=${result.status ?? "none"} charged=${result.charged ?? "none"} code=${result.code ?? "none"}`,
                );

                if (!result.ok) {
                    if (result.code === "HOLD_NOT_FOUND") {
                        return jsonError(
                            res,
                            404,
                            "HOLD_NOT_FOUND",
                            "Hold not found",
                        );
                    }

                    if (result.code === "HOLD_EXPIRED") {
                        return jsonError(
                            res,
                            410,
                            "HOLD_EXPIRED",
                            "Hold expired",
                        );
                    }

                    if (result.code === "INSUFFICIENT_POINTS") {
                        return jsonError(
                            res,
                            409,
                            "INSUFFICIENT_POINTS",
                            "Not enough points",
                        );
                    }

                    return jsonError(
                        res,
                        500,
                        "SERVER_ERROR",
                        "Failed to finalize points hold",
                    );
                }


                return res.json({
                    status: "success",
                    data: {
                        holdId,
                        status: result.status,
                        charged: result.charged ?? 0,
                        ...(result.direct && { direct: result.direct }),
                        before: result.pointsBefore ?? null,
                        after: result.pointsAfter ?? null,
                    },
                });
            } catch (error) {
                console.error("POST /user/points/hold/finalize error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to finalize points hold",
                );
            }
        });

        router.post("/points/hold/release", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const rawHoldId = req.body?.holdId ?? req.body?.hold_id ?? "";
                const holdId =
                    typeof rawHoldId === "string" ? rawHoldId.trim() : "";

                if (!holdId) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "holdId is required",
                    );
                }

                const logContext = buildHoldLogContext(req);
                console.log(`[hold-release] Request: userId=${auth.userId} holdId=${holdId} context=${JSON.stringify(logContext)}`);

                const user = await getUserByClerkId(auth.userId);
                if (!user) {
                    return jsonError(
                        res,
                        404,
                        "USER_NOT_SYNCED",
                        "User profile has not been synced yet",
                    );
                }

                const result = await releasePointsHold({
                    userId: user.id,
                    holdId,
                    reason: req.body?.reason ?? null,
                });

                console.log(`[hold-release] Result: request_id=${logContext.requestId ?? "none"} userId=${user.id} holdId=${holdId} ok=${result.ok} status=${result.status ?? 'none'} code=${result.code ?? 'none'}`);

                if (result.ok) {
                    // Best effort: a missing audit row must not fail the refund.
                    recordHoldReleaseOutcome({
                        userId: user.id,
                        holdId,
                        outcome: buildHoldReleaseOutcome(
                            req.body?.reason,
                            req.headers["user-agent"],
                            req.body?.errorCode,
                        ),
                    }).catch((error) => {
                        console.warn(`[hold-release] audit update failed holdId=${holdId}:`, error?.message ?? error);
                    });
                }

                if (!result.ok) {
                    if (result.code === "HOLD_NOT_FOUND") {
                        return jsonError(
                            res,
                            404,
                            "HOLD_NOT_FOUND",
                            "Hold not found",
                        );
                    }

                    return jsonError(
                        res,
                        500,
                        "SERVER_ERROR",
                        "Failed to release points hold",
                    );
                }


                return res.json({
                    status: "success",
                    data: {
                        holdId,
                        status: result.status,
                    },
                });
            } catch (error) {
                console.error("POST /user/points/hold/release error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to release points hold",
                );
            }
        });

        router.get("/collection-memory", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const collectionKey =
                    typeof req.query?.collectionKey === "string"
                        ? req.query.collectionKey.trim()
                        : "";

                if (!collectionKey) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "collectionKey is required",
                    );
                }

                const user = await ensureLocalUserByClerkId(auth.userId);

                const { memory, itemKeys } =
                    await getDownloadedItemKeysForCollection({
                        userId: user.id,
                        collectionKey,
                    });

                return res.json({
                    status: "success",
                    data: {
                        collection: memory
                            ? {
                                collectionKey: memory.collection_key,
                                service: memory.service,
                                kind: memory.kind,
                                collectionId: memory.collection_id,
                                title: memory.title,
                                sourceUrl: memory.source_url,
                                lastMarkedAt: memory.last_marked_at,
                            }
                            : null,
                        downloadedItemKeys: itemKeys,
                    },
                });
            } catch (error) {
                console.error("GET /user/collection-memory error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load collection memory",
                );
            }
        });

        router.post("/collection-memory/mark", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const collectionKeyRaw = req.body?.collectionKey;
                const collectionKey =
                    typeof collectionKeyRaw === "string"
                        ? collectionKeyRaw.trim()
                        : "";

                if (!collectionKey) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "collectionKey is required",
                    );
                }

                const items = Array.isArray(req.body?.items) ? req.body.items : [];
                if (!items.length) {
                    return res.json({
                        status: "success",
                        data: { added: 0, updated: 0 },
                    });
                }

                const title =
                    typeof req.body?.title === "string" ? req.body.title : undefined;
                const sourceUrl =
                    typeof req.body?.sourceUrl === "string"
                        ? req.body.sourceUrl
                        : undefined;

                const user = await ensureLocalUserByClerkId(auth.userId);

                const result = await markDownloadedItemsForCollection({
                    userId: user.id,
                    collectionKey,
                    title,
                    sourceUrl,
                    items,
                });

                if (!result.ok) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "Invalid collection memory payload",
                    );
                }

                return res.json({
                    status: "success",
                    data: {
                        added: result.added ?? 0,
                        updated: result.updated ?? 0,
                    },
                });
            } catch (error) {
                console.error("POST /user/collection-memory/mark error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to mark collection memory",
                );
            }
        });

        router.post("/collection-memory/unmark", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const collectionKeyRaw = req.body?.collectionKey;
                const collectionKey =
                    typeof collectionKeyRaw === "string"
                        ? collectionKeyRaw.trim()
                        : "";

                if (!collectionKey) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "collectionKey is required",
                    );
                }

                const itemKeys = Array.isArray(req.body?.itemKeys)
                    ? req.body.itemKeys
                    : [];
                if (!itemKeys.length) {
                    return res.json({
                        status: "success",
                        data: { deleted: 0 },
                    });
                }

                const user = await ensureLocalUserByClerkId(auth.userId);

                const result = await unmarkDownloadedItemsForCollection({
                    userId: user.id,
                    collectionKey,
                    itemKeys,
                });

                if (!result.ok) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "Invalid collection memory payload",
                    );
                }

                return res.json({
                    status: "success",
                    data: {
                        deleted: result.deleted ?? 0,
                    },
                });
            } catch (error) {
                console.error("POST /user/collection-memory/unmark error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to unmark collection memory",
                );
            }
        });

        router.post("/collection-memory/clear", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const collectionKeyRaw = req.body?.collectionKey;
                const collectionKey =
                    typeof collectionKeyRaw === "string"
                        ? collectionKeyRaw.trim()
                        : "";

                if (!collectionKey) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "collectionKey is required",
                    );
                }

                const user = await ensureLocalUserByClerkId(auth.userId);

                const result = await clearCollectionMemoryForUser({
                    userId: user.id,
                    collectionKey,
                });

                if (!result.ok) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "Invalid collectionKey",
                    );
                }

                return res.json({
                    status: "success",
                    data: { deleted: result.deleted ?? 0 },
                });
            } catch (error) {
                console.error("POST /user/collection-memory/clear error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to clear collection memory",
                );
            }
        });

        router.get("/promotion-submissions/my", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const page = req.query?.page;
                const limit = req.query?.limit;

                const result = await listPromotionSubmissionsForUser({
                    clerkUserId: auth.userId,
                    page,
                    limit,
                });

                return res.json({
                    status: "success",
                    data: result,
                });
            } catch (error) {
                console.error("GET /user/promotion-submissions/my error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load promotion submissions",
                );
            }
        });

        router.post("/promotion-submissions", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const rawPromotionType =
                    req.body?.promotionType ??
                    req.body?.type ??
                    req.body?.promotion_type;
                const promotionType =
                    typeof rawPromotionType === "string"
                        ? rawPromotionType.trim().toLowerCase()
                        : "";

                const rawAccessMethod =
                    req.body?.accessMethod ??
                    req.body?.access_method ??
                    req.body?.access;
                const accessMethod =
                    typeof rawAccessMethod === "string" ? rawAccessMethod.trim() : "";

                if (!promotionType) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "promotionType is required",
                    );
                }

                const typeConfig = getPromotionTypeConfig(promotionType);
                if (!typeConfig) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "promotionType must be 'share', 'post' or 'video'",
                    );
                }

                if (!accessMethod) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "accessMethod is required",
                    );
                }

                if (accessMethod.length > 4000) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "accessMethod is too long",
                    );
                }

                const user = await ensureLocalUserByClerkId(auth.userId);

                const created = await createPromotionSubmission({
                    userId: user.id,
                    clerkUserId: auth.userId,
                    promotionType: typeConfig.key,
                    accessMethod,
                });

                if (!created.ok) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "Invalid promotion submission",
                    );
                }

                return res.json({
                    status: "success",
                    data: {
                        submission: created.submission,
                    },
                });
            } catch (error) {
                console.error("POST /user/promotion-submissions error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to submit promotion request",
                );
            }
        });

        router.get("/feedback/my", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const page = req.query?.page;
                const limit = req.query?.limit;

                const result = await listFeedbackForUser({
                    clerkUserId: auth.userId,
                    page,
                    limit,
                });

                return res.json({
                    status: "success",
                    data: result,
                });
            } catch (error) {
                console.error("GET /user/feedback/my error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load feedback",
                );
            }
        });

        router.get("/notifications/status", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                }

                const feedbackUnread = await countUnreadFeedbackForUser({
                    clerkUserId: auth.userId,
                });

                return res.json({
                    status: "success",
                    data: {
                        feedbackUnread,
                        hasUnread: feedbackUnread > 0,
                    },
                });
            } catch (error) {
                console.error("GET /user/notifications/status error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to load notification status",
                );
            }
        });

        router.post("/feedback/mark-seen", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(res, 401, "UNAUTHORIZED", "Unauthenticated");
                }

                const seenThrough = Number(req.body?.seenThrough);
                if (!Number.isFinite(seenThrough) || seenThrough <= 0) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "Invalid seenThrough timestamp",
                    );
                }

                const marked = await markFeedbackSeenForUser({
                    clerkUserId: auth.userId,
                    seenThrough,
                });

                return res.json({
                    status: "success",
                    data: { marked },
                });
            } catch (error) {
                console.error("POST /user/feedback/mark-seen error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to mark feedback seen",
                );
            }
        });

        router.post("/feedback", async (req, res) => {
            try {
                const auth = getAuth(req);
                if (!auth.userId) {
                    return jsonError(
                        res,
                        401,
                        "UNAUTHORIZED",
                        "Unauthenticated",
                    );
                }

                const videoUrlRaw = req.body?.videoUrl;
                const phenomenonRaw = req.body?.phenomenon;
                const suggestionRaw = req.body?.suggestion;

                const videoUrl =
                    typeof videoUrlRaw === "string" ? videoUrlRaw.trim() : "";
                const phenomenon =
                    typeof phenomenonRaw === "string" ? phenomenonRaw.trim() : "";
                const suggestion =
                    typeof suggestionRaw === "string"
                        ? suggestionRaw.trim()
                        : "";

                if (!videoUrl) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "videoUrl is required",
                    );
                }

                if (!phenomenon) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "phenomenon is required",
                    );
                }

                if (videoUrl.length > 2048) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "videoUrl is too long",
                    );
                }

                if (phenomenon.length > 8000) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "phenomenon is too long",
                    );
                }

                if (suggestion.length > 8000) {
                    return jsonError(
                        res,
                        400,
                        "INVALID_INPUT",
                        "suggestion is too long",
                    );
                }

                const user = await ensureLocalUserByClerkId(auth.userId);

                const feedback = await createFeedback({
                    userId: user.id,
                    clerkUserId: auth.userId,
                    videoUrl,
                    phenomenon,
                    suggestion: suggestion || null,
                });

                res.json({
                    status: "success",
                    data: {
                        feedback,
                    },
                });
            } catch (error) {
                console.error("POST /user/feedback error:", error);
                return jsonError(
                    res,
                    500,
                    "SERVER_ERROR",
                    "Failed to submit feedback",
                );
            }
        });
    }
}

export default router;
