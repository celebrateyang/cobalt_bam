import assert from "node:assert/strict";
import test from "node:test";

import {
    NOWPAYMENTS_MEMBERSHIP_PRODUCTS,
    WECHAT_MEMBERSHIP_PRODUCTS,
    getMembershipProductDescription,
    getNowPaymentsMembershipProductByKey,
    getWechatMembershipProductByKey,
} from "./membership-products.js";

test("offers three NOWPayments one-time membership passes", () => {
    assert.deepEqual(NOWPAYMENTS_MEMBERSHIP_PRODUCTS, [
        {
            key: "member_monthly_nowpayments",
            planKey: "member_monthly_crypto",
            durationDays: 30,
            amountFen: 499,
            currency: "USD",
            billingType: "one_time",
            entitlements: ["member_download", "video_recording"],
            limits: {
                dailySuccessfulDownloads: 300,
                monthlySuccessfulDownloads: 5000,
            },
        },
        {
            key: "member_3day_nowpayments",
            planKey: "member_3day_crypto",
            durationDays: 3,
            amountFen: 199,
            currency: "USD",
            billingType: "one_time",
            entitlements: ["member_download", "video_recording"],
            limits: {
                dailySuccessfulDownloads: 300,
                monthlySuccessfulDownloads: 5000,
            },
        },
        {
            key: "member_yearly_nowpayments_founder",
            planKey: "member_yearly_crypto",
            durationDays: 365,
            amountFen: 2999,
            currency: "USD",
            billingType: "one_time",
            entitlements: ["member_download", "video_recording"],
            limits: {
                dailySuccessfulDownloads: 300,
                monthlySuccessfulDownloads: 2000,
            },
        },
    ]);
    assert.equal(
        getNowPaymentsMembershipProductByKey("member_3day_nowpayments")?.amountFen,
        199,
    );
    assert.equal(
        getNowPaymentsMembershipProductByKey("member_monthly_nowpayments")?.amountFen,
        499,
    );
    assert.equal(
        getNowPaymentsMembershipProductByKey(
            "member_yearly_nowpayments_founder",
            Date.parse("2027-01-11T00:00:00+08:00"),
        )?.amountFen,
        2999,
    );
    assert.equal(
        getMembershipProductDescription("member_3day_nowpayments"),
        "3-day crypto membership pass",
    );
    assert.equal(
        getMembershipProductDescription("member_monthly_nowpayments"),
        "30-day crypto membership pass",
    );
    assert.equal(
        getMembershipProductDescription(
            "member_yearly_nowpayments_founder",
        ),
        "FreeSaveVideo Founding Annual Pass",
    );
});

test("offers regular membership prices without reselling the legacy 7-day plan", () => {
    assert.deepEqual(WECHAT_MEMBERSHIP_PRODUCTS, [
        {
            key: "member_3day",
            planKey: "member_3day",
            durationDays: 3,
            amountFen: 600,
            currency: "CNY",
        },
        {
            key: "member_monthly",
            planKey: "member_monthly",
            durationDays: 30,
            amountFen: 5000,
            currency: "CNY",
        },
        {
            key: "member_yearly",
            planKey: "member_yearly",
            durationDays: 365,
            amountFen: 50000,
            currency: "CNY",
            limits: { dailySuccessfulDownloads: 300, monthlySuccessfulDownloads: 2000 },
        },
    ]);
    assert.equal(getWechatMembershipProductByKey("member_weekly"), undefined);
});

test("uses a 3-day WeChat Pay description for the new short-term plan", () => {
    assert.equal(
        getMembershipProductDescription("member_3day"),
        "3-day membership",
    );
    assert.throws(
        () => getMembershipProductDescription("member_weekly"),
        /Unsupported membership product description/,
    );
});
