import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isAvailableOffer, selectCreditOffer, selectPassOffer, shareWebsiteUrl, sortPassOffers, whatsappRewardUrl } from "../src/lib/points/download-offer.mjs";

test("availability respects the requested payment currency", () => {
    const product = { key: "points_100", points: 100, amountFen: 100, currency: "CNY", enabled: true };
    assert.equal(isAvailableOffer(product, "CNY"), true);
    assert.equal(isAvailableOffer(product), false);
    assert.equal(isAvailableOffer({ ...product, enabled: false }, "CNY"), false);
    assert.equal(isAvailableOffer({ ...product, amountFen: 0 }, "CNY"), false);
});

test("offers only enabled products with enough credit and the advertised pass terms", () => {
    const credit = { key: "buymeacoffee_usd_199", points: 1200, amountFen: 199, currency: "USD", enabled: true };
    assert.equal(selectCreditOffer([credit], 360), credit);
    assert.equal(selectCreditOffer([credit], 1201), undefined);
    assert.equal(selectCreditOffer([{ ...credit, enabled: false }], 1), undefined);
    assert.equal(selectCreditOffer([{ ...credit, enabled: undefined }], 1), undefined);
    assert.equal(selectCreditOffer([{ ...credit, amountFen: -1 }], 1), undefined);
    const pass = { ...credit, key: "member_3day_buymeacoffee", durationDays: 3, billingType: "one_time",
        entitlements: ["member_download"], limits: { dailySuccessfulDownloads: 300 } };
    assert.equal(selectPassOffer([pass]), pass);
    for (const override of [{ enabled: false }, { billingType: "subscription" }, { durationDays: 1 }, { entitlements: [] }, { limits: {} }]) {
        assert.equal(selectPassOffer([{ ...pass, ...override }]), undefined);
    }
});

test("public share URL contains only the locale; private claim message round-trips email and newlines", () => {
    assert.equal(shareWebsiteUrl("ja"), "https://freesavevideo.online/ja/");
    const message = "Claim 300 points\nEmail: a+b@example.com\nProof to follow";
    const url = new URL(whatsappRewardUrl("https://wa.me/66863855255", message));
    assert.equal(url.origin, "https://wa.me");
    assert.equal(url.searchParams.get("text"), message);
    assert.equal(shareWebsiteUrl("en").includes("example.com"), false);
});

test("every locale separates public share instructions from private screenshot claims", () => {
    const readLocale = path => JSON.parse(readFileSync(new URL(`../i18n/${path}`, import.meta.url), "utf8"));
    for (const lang of Object.keys(readLocale("languages.json"))) {
        const dialog = readLocale(`${lang}/dialog.json`);
        for (const key of ["share_allowed", "share_blocked", "share_reviewer", "share_examples", "share_text"]) {
            assert.ok(dialog[`offer.${key}`]?.trim(), `${lang}: ${key}`);
        }
        assert.match(dialog["offer.share_status"], /My Status/, lang);
        assert.match(dialog["offer.share_proof"], /freesavevideo\.online/, lang);
        assert.doesNotMatch(dialog["offer.share_text"], /{{/, lang);
        assert.match(dialog["offer.whatsapp_message"], /{{ value }}/, lang);
        assert.match(dialog["offer.share_step"], /{{ count }}/, lang);
    }
});

test("returning payers see the discounted yearly pass first", () => {
    const passes = [{ durationDays: 365, offer: { endsAt: 1 } }, { durationDays: 3 }, { durationDays: 30 }];
    const days = hasPaid => sortPassOffers(passes, hasPaid).map(p => p.durationDays);
    assert.deepEqual(days(false), [3, 30, 365]);
    assert.deepEqual(days(true), [365, 3, 30]);
    assert.deepEqual(sortPassOffers([{ durationDays: 365 }, { durationDays: 3 }], true).map(p => p.durationDays), [3, 365]);
});
