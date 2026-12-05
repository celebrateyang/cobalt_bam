import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { recordBuyMeACoffeeReceipt } from "./buymeacoffee-receipts.js";
import { bindBuyMeACoffeeOrder } from "./buymeacoffee-matching.js";
import { markCreditOrderPaid } from "./credit-orders.js";
import { parseBuyMeACoffeePurchaseEvent } from "../payments/buymeacoffee.js";
import { claimBuyMeACoffeePayment, MAX_CLAIM_ATTEMPTS } from "../payments/buymeacoffee-claim.js";

const MINUTE = 60000;
const WINDOW = 10 * MINUTE;

test("payer email mismatch: unique recent checkout order is fulfilled, anything else waits for review or a claim", async () => {
    const db = new PGlite({ initialMemory: 128 * 1024 * 1024 });
    const query = (sql, params) => db.query(sql, params);
    const clientFactory = async () => ({ query, release() {} });
    const paidAt = Date.now() - 60 * MINUTE;
    try {
        await db.exec(`CREATE TABLE users (id int PRIMARY KEY,clerk_user_id text,primary_email text,points int,is_disabled boolean DEFAULT FALSE,updated_at bigint);
            INSERT INTO users(id,clerk_user_id,points) VALUES (1,'user_a',0),(2,'user_b',0),(3,'user_c',0);
            CREATE TABLE credit_orders(id serial PRIMARY KEY,user_id int,clerk_user_id text,provider text,product_key text,
                points int,amount_fen int,currency text,out_trade_no text UNIQUE,status text,provider_transaction_id text,
                created_at bigint,updated_at bigint,paid_at bigint,raw_notify jsonb,provider_data jsonb);
            CREATE TABLE membership_orders(id serial PRIMARY KEY,user_id int,clerk_user_id text,provider text,product_key text,
                plan_key text,duration_days int,amount_fen int,currency text,out_trade_no text UNIQUE,status text,
                provider_transaction_id text,created_at bigint,updated_at bigint,paid_at bigint,raw_notify jsonb,provider_data jsonb);`);
        const order = async (userId, code, createdAt, opened = createdAt + 5000) => (await query(`INSERT INTO credit_orders
            (user_id,clerk_user_id,provider,product_key,points,amount_fen,currency,out_trade_no,status,created_at,provider_data)
            VALUES ($1,$2,'buymeacoffee','buymeacoffee_usd_199',1200,199,'USD',$3,'CREATED',$4,$5) RETURNING *`,
        [userId, `user_${"abc"[userId - 1]}`, code, createdAt, opened ? { bmc_step_checkout_opened: opened } : {}])).rows[0];
        const purchase = async (txn, email, at = paidAt) => {
            const event = { type: "extra_purchase.created", live_mode: true, data: {
                transaction_id: txn, supporter_email: email, status: "succeeded", refunded: false,
                amount: 1.99, currency: "USD", created_at: at / 1000,
                extras: [{ id: 581332, quantity: 1, question_answers: [] }],
            } };
            const parsed = parseBuyMeACoffeePurchaseEvent(event);
            await recordBuyMeACoffeeReceipt(event, parsed, query);
            return parsed;
        };
        const fallback = parsed => bindBuyMeACoffeeOrder({ parsed, fallbackWindowMs: WINDOW, clientFactory });
        const pay = (parsed, code) => markCreditOrderPaid({ outTradeNo: code, providerTransactionId: parsed.transactionId,
            paidAt: parsed.paidAt, totalFen: parsed.amountFen, clientFactory });
        const setReason = (txn, reason) => query("UPDATE buymeacoffee_receipts SET review_reason=$2 WHERE transaction_id=$1", [txn, reason]);
        const points = async id => (await query("SELECT points FROM users WHERE id=$1", [id])).rows[0].points;

        // 1. One order, checkout opened 55 seconds before payment: fulfilled.
        await order(1, "cpt_unique_aaaaaaaaaaaa", paidAt - 55000);
        await order(2, "cpt_old_bbbbbbbbbbbbbbb", paidAt - WINDOW - MINUTE);
        await order(3, "cpt_unopened_ccccccccc", paidAt - 30000, null);
        const unique = await purchase("pi_unique", "other@icloud.com");
        const bound = await fallback(unique);
        assert.equal(bound.outTradeNo, "cpt_unique_aaaaaaaaaaaa");
        assert.equal((await pay(unique, bound.outTradeNo)).code, "PAID");
        assert.equal(await points(1), 1200);
        const match = (await query("SELECT provider_data FROM credit_orders WHERE out_trade_no=$1", [bound.outTradeNo])).rows[0];
        assert.equal(match.provider_data.fulfillment_match, "pending_order_fallback");
        assert.equal(match.provider_data.supporter_email, "other@icloud.com");
        assert.equal((await fallback(unique)).code, "ALREADY_PAID", "webhook replay grants nothing more");

        // 2. Two people checking out the same product: nobody is credited automatically.
        const t2 = paidAt + 30 * MINUTE;
        await order(1, "cpt_race_a_aaaaaaaaaaaa", t2 - 2 * MINUTE);
        const raceB = await order(2, "cpt_race_b_bbbbbbbbbbbb", t2 - MINUTE);
        const race = await purchase("pi_race", "Payer.B@Example.com", t2);
        assert.equal((await fallback(race)).code, "EMAIL_MISMATCH_MULTIPLE_ORDERS");
        await setReason(race.transactionId, "EMAIL_MISMATCH_MULTIPLE_ORDERS");

        // 3. Nothing in the window: review.
        const lonely = await purchase("pi_lonely", "nobody@example.com", paidAt + 50 * MINUTE);
        assert.equal((await fallback(lonely)).code, "EMAIL_MISMATCH_NO_PENDING_ORDER");
        await setReason(lonely.transactionId, "EMAIL_MISMATCH_NO_PENDING_ORDER");

        // Self-claim by the owner of the order, using the payment email.
        const fulfill = async (parsed, _raw, { user, matchSource }) => {
            const result = await bindBuyMeACoffeeOrder({ parsed: { ...parsed, outTradeNo: undefined }, user, matchSource, clientFactory });
            return result.outTradeNo ? pay(parsed, result.outTradeNo) : result;
        };
        const userB = { id: 2, clerk_user_id: "user_b" };
        const userC = { id: 3, clerk_user_id: "user_c" };
        const claim = (o, user, email) => claimBuyMeACoffeePayment({ order: o, kind: "credit", user, email }, { query, fulfill });
        assert.equal((await claim(raceB, userB, "not-an-email")).code, "INVALID_EMAIL");
        assert.equal((await claim(raceB, userC, "payer.b@example.com")).code, "NOT_FOUND", "only the order owner");
        assert.equal((await claim(raceB, userB, "wrong@example.com")).code, "PAYMENT_NOT_FOUND");
        const claimed = await claim(raceB, userB, "  PAYER.B@example.com ");
        assert.equal(claimed.code, "CLAIMED");
        assert.equal(await points(2), 1200);
        const fresh = await order(3, "cpt_thief_cccccccccccc", t2);
        assert.equal((await claim(fresh, userC, "payer.b@example.com")).code, "PAYMENT_NOT_FOUND", "a payment is claimed once");
        assert.equal(await points(3), 0);

        // An unverified-account payment is not claimable by anyone.
        const unverified = await purchase("pi_unverified", "half@example.com", paidAt + 55 * MINUTE);
        await setReason(unverified.transactionId, "EMAIL_NOT_VERIFIED");
        assert.equal((await claim(fresh, userC, "half@example.com")).code, "PAYMENT_NOT_FOUND");

        // Attempts are limited per order.
        for (let i = 2; i < MAX_CLAIM_ATTEMPTS; i++) await claim(fresh, userC, `guess${i}@example.com`);
        assert.equal((await claim(fresh, userC, "nobody@example.com")).code, "TOO_MANY_ATTEMPTS");
        assert.equal(await points(3), 0);
    } finally { await db.close(); }
});
