// New Year yearly offer. Prices switch by server time, so no deploy is needed
// when it ends. Dates are Beijing time; endsAt is exclusive (Jan 10 included).
export const YEARLY_OFFER = Object.freeze({
    startsAt: Date.parse("2026-12-27T00:00:00+08:00"),
    endsAt: Date.parse("2027-01-11T00:00:00+08:00"),
    amountFen: Object.freeze({ CNY: 16800, USD: 1999 }),
});

// Yearly passes sold from this offer onwards; earlier buyers keep their limits.
export const YEARLY_DOWNLOAD_LIMITS = Object.freeze({
    dailySuccessfulDownloads: 300,
    monthlySuccessfulDownloads: 2000,
});
const YEARLY_PLAN_KEYS = new Set(["member_yearly", "member_yearly_crypto"]);

export const hasYearlyDownloadLimits = (planKey, periodStart) =>
    YEARLY_PLAN_KEYS.has(planKey) && Number(periodStart) >= YEARLY_OFFER.startsAt;

export const isYearlyOfferActive = (now = Date.now()) =>
    now >= YEARLY_OFFER.startsAt && now < YEARLY_OFFER.endsAt;

export const withYearlyOffer = (product, now = Date.now()) => {
    const amountFen = YEARLY_OFFER.amountFen[product?.currency];
    if (product?.durationDays !== 365 || !amountFen || !isYearlyOfferActive(now)) return product;
    return {
        ...product,
        amountFen,
        offer: { endsAt: YEARLY_OFFER.endsAt, regularAmountFen: product.amountFen },
    };
};

// Buy Me a Coffee prices are edited by hand, so its page can lag behind the
// switch. Either yearly price is genuine; anything else still needs review.
export const matchYearlyPaidAmount = (product, paidFen) =>
    product?.durationDays === 365 &&
    [product.amountFen, YEARLY_OFFER.amountFen[product.currency]].includes(paidFen);
