import assert from "node:assert/strict";
import test from "node:test";
import { getMembershipDownloadLimits } from "../db/users.js";
import { BUYMEACOFFEE_MEMBERSHIP_PRODUCTS, listBuyMeACoffeeMembershipProducts, parseBuyMeACoffeePurchaseEvent } from "./buymeacoffee.js";
import { getNowPaymentsMembershipProductByKey, getWechatMembershipProductByKey, listWechatMembershipProducts } from "./membership-products.js";
import { YEARLY_OFFER } from "./yearly-offer.js";

const at = (value) => Date.parse(`${value}+08:00`);
const bmcYearly = (now) => listBuyMeACoffeeMembershipProducts(now).find((p) => p.durationDays === 365);

test("yearly prices switch exactly at Beijing midnight on both ends", () => {
    for (const [time, cny, usd] of [
        ["2026-12-26T23:59:59.999", 50000, 2999],
        ["2026-12-27T00:00:00", 16800, 1999],
        ["2027-01-10T23:59:59.999", 16800, 1999],
        ["2027-01-11T00:00:00", 50000, 2999],
    ]) {
        const now = at(time);
        const wechat = getWechatMembershipProductByKey("member_yearly", now);
        assert.equal(wechat.amountFen, cny, time);
        assert.equal(getNowPaymentsMembershipProductByKey("member_yearly_nowpayments_founder", now).amountFen, usd, time);
        assert.equal(bmcYearly(now).amountFen, usd, time);
        assert.deepEqual(wechat.offer, cny === 16800
            ? { endsAt: YEARLY_OFFER.endsAt, regularAmountFen: 50000 } : undefined);
    }
});

test("only the yearly pass is discounted", () => {
    const others = listWechatMembershipProducts(at("2026-12-30T12:00:00")).filter((p) => p.durationDays !== 365);
    assert.deepEqual(others.map((p) => [p.amountFen, p.offer]), [[600, undefined], [5000, undefined]]);
});

const paid = (productId, amount, time) => parseBuyMeACoffeePurchaseEvent({
    type: "extra_purchase.created", live_mode: true,
    data: { status: "succeeded", amount, currency: "USD", transaction_id: "pi_test", supporter_email: "a@example.com",
        created_at: at(time) / 1000, extras: [{ id: productId, quantity: 1, question_answers: [] }] },
});

test("Buy Me a Coffee accepts either yearly price and matches orders on the paid amount", () => {
    const yearly = BUYMEACOFFEE_MEMBERSHIP_PRODUCTS.find((p) => p.durationDays === 365);
    for (const time of ["2026-12-30T12:00:00", "2027-01-11T00:05:00"]) {
        assert.equal(paid(yearly.productId, 19.99, time).product.amountFen, 1999);
        assert.equal(paid(yearly.productId, 29.99, time).product.amountFen, 2999);
        assert.equal(paid(yearly.productId, 9.99, time).code, "AMOUNT_MISMATCH");
        assert.equal(paid(yearly.productId, 50, time).code, "AMOUNT_MISMATCH");
    }
    const threeDay = BUYMEACOFFEE_MEMBERSHIP_PRODUCTS.find((p) => p.durationDays === 3);
    assert.equal(paid(threeDay.productId, 19.99, "2026-12-30T12:00:00").code, "AMOUNT_MISMATCH");
});

test("the lower monthly limit applies to new yearly passes only", () => {
    const monthly = (plan, start) => getMembershipDownloadLimits(plan, start).monthlySuccessfulDownloads;
    assert.equal(monthly("member_yearly", String(at("2026-12-28T00:00:00"))), 2000);
    assert.equal(monthly("member_yearly_crypto", at("2026-12-28T00:00:00")), 2000);
    assert.equal(monthly("member_yearly", at("2026-10-07T20:27:35")), 5000);
    assert.equal(monthly("member_monthly", at("2026-12-28T00:00:00")), 5000);
});
