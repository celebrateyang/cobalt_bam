import { query as defaultQuery } from "../db/pg-client.js";
import { getBuyMeACoffeeProductByKey, parseBuyMeACoffeePurchaseEvent } from "./buymeacoffee.js";
import { fulfillBuyMeACoffeePurchase } from "./buymeacoffee-fulfill.js";

export const MAX_CLAIM_ATTEMPTS = 5;
const CLAIM_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
// Only payments whose email matched no account are claimable. A payment made
// with an unverified address of an existing account stays with the admin.
const CLAIMABLE_REASONS = ["EMAIL_ACCOUNT_NOT_FOUND", "PAYMENT_EMAIL_MISSING",
    "EMAIL_MISMATCH_NO_PENDING_ORDER", "EMAIL_MISMATCH_MULTIPLE_ORDERS"];

export const normalizeClaimEmail = (value) => {
    const email = String(value || "").trim().toLowerCase();
    return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
};

// The signed-in owner of an unpaid order names the email used at Buy Me a
// Coffee. Exactly one unclaimed payment for the same product must match it.
export const claimBuyMeACoffeePayment = async ({ order, kind, user, email }, {
    query = defaultQuery, fulfill = fulfillBuyMeACoffeePurchase,
} = {}) => {
    const normalized = normalizeClaimEmail(email);
    if (!normalized) return { ok: false, code: "INVALID_EMAIL" };
    if (order.provider !== "buymeacoffee" || order.user_id !== user.id) return { ok: false, code: "NOT_FOUND" };
    if (order.status !== "CREATED") return { ok: false, code: "ORDER_NOT_PENDING" };
    const product = getBuyMeACoffeeProductByKey(order.product_key);
    if (!product || product.kind !== kind) return { ok: false, code: "NOT_FOUND" };

    const table = kind === "membership" ? "membership_orders" : "credit_orders";
    // Count the attempt before searching so guesses are limited per order.
    const counted = await query(`UPDATE ${table} SET provider_data = COALESCE(provider_data,'{}'::jsonb) ||
            jsonb_build_object('bmc_claim_attempts', COALESCE((provider_data->>'bmc_claim_attempts')::int,0) + 1)
        WHERE id=$1 AND user_id=$2 AND COALESCE((provider_data->>'bmc_claim_attempts')::int,0) < $3
        RETURNING id`, [order.id, user.id, MAX_CLAIM_ATTEMPTS]);
    if (!counted.rows.length) return { ok: false, code: "TOO_MANY_ATTEMPTS" };

    const receipts = (await query(`SELECT r.transaction_id, r.raw_notify FROM buymeacoffee_receipts r
        WHERE lower(trim(r.supporter_email))=$1 AND r.refunded=FALSE AND r.fulfilled_manually=FALSE
          AND r.bound_order_code IS NULL AND r.review_reason = ANY($2::text[])
          AND r.raw_notify->'data'->'extras'->0->>'id' = $3 AND r.first_received_at >= $4
          AND NOT EXISTS (SELECT 1 FROM credit_orders c WHERE c.provider='buymeacoffee'
              AND c.provider_transaction_id=r.transaction_id AND c.status='PAID')
          AND NOT EXISTS (SELECT 1 FROM membership_orders m WHERE m.provider='buymeacoffee'
              AND m.provider_transaction_id=r.transaction_id AND m.status='PAID')
        ORDER BY r.first_received_at LIMIT 2`,
    [normalized, CLAIMABLE_REASONS, String(product.productId), Number(order.created_at) - CLAIM_LOOKBACK_MS])).rows;
    if (receipts.length > 1) return { ok: false, code: "MULTIPLE_PAYMENTS" };
    if (!receipts.length) return { ok: false, code: "PAYMENT_NOT_FOUND" };

    const parsed = parseBuyMeACoffeePurchaseEvent(receipts[0].raw_notify);
    if (!parsed.ok || parsed.test || parsed.product.key !== order.product_key) return { ok: false, code: "PAYMENT_NOT_FOUND" };
    const result = await fulfill(parsed, receipts[0].raw_notify, { user, matchSource: "self_claim" });
    // A concurrent claim or webhook may have used the payment first.
    if (result.code !== "PAID") return { ok: false, code: "PAYMENT_NOT_FOUND" };
    return { ok: true, code: "CLAIMED", transactionId: parsed.transactionId };
};
