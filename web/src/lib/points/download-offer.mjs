export const SHARE_REWARD_POINTS = 300;

// These intents resolve the same provider and product on the account page.
export const OFFER_PROVIDER = "buymeacoffee";
export const CREDIT_PRODUCT_KEY = "buymeacoffee_usd_199";
export const PASS_PRODUCT_KEY = "member_3day_buymeacoffee";

/**
 * @typedef {Object} OfferProduct
 * @property {string} key
 * @property {number} amountFen
 * @property {string} currency
 * @property {boolean} [enabled]
 * @property {number} [points]
 * @property {number} [durationDays]
 * @property {string} [billingType]
 * @property {string[]} [entitlements]
 * @property {{dailySuccessfulDownloads?: number}} [limits]
 */
/**
 * Passes shorter than a month end before a monthly limit matters.
 * @param {{durationDays?: number, limits?: {monthlySuccessfulDownloads?: number}}} pass
 */
export const hasMonthlyLimit = (pass) => Number(pass.durationDays) >= 30 &&
    Number(pass.limits?.monthlySuccessfulDownloads) > 0;

/** @param {OfferProduct | null | undefined} product @param {string} [currency] */
export const isAvailableOffer = (product, currency = "USD") => Boolean(product &&
    product.enabled === true && product.currency === currency &&
    Number.isSafeInteger(product.amountFen) && product.amountFen > 0);

/** @param {OfferProduct[]} products @param {number} gap */
export const selectCreditOffer = (products, gap) => products.find(product =>
    product.key === CREDIT_PRODUCT_KEY && isAvailableOffer(product) &&
    typeof product.points === "number" && Number.isSafeInteger(product.points) && product.points >= gap);

/** @param {OfferProduct[]} products */
export const selectPassOffer = (products) => products.find(product =>
    product.key === PASS_PRODUCT_KEY && isAvailableOffer(product) &&
    product.billingType === "one_time" && product.durationDays === 3 &&
    product.entitlements?.includes("member_download") &&
    typeof product.limits?.dailySuccessfulDownloads === "number" && Number.isSafeInteger(product.limits.dailySuccessfulDownloads) &&
    product.limits.dailySuccessfulDownloads > 0);

/**
 * Shortest pass first; returning payers see a discounted pass first instead.
 * @template {{durationDays?: number, offer?: unknown}} T
 * @param {T[]} passes @param {boolean} hasPaid
 * @returns {T[]}
 */
export const sortPassOffers = (passes, hasPaid) => [...passes].sort((a, b) =>
    (hasPaid ? Number(Boolean(b.offer)) - Number(Boolean(a.offer)) : 0) ||
    Number(a.durationDays) - Number(b.durationDays));

/** @param {string | undefined} lang */
export const shareWebsiteUrl = (lang) =>
    `https://freesavevideo.online/${encodeURIComponent(lang || "en")}/`;

/** @param {string} contactUrl @param {string} message */
export const whatsappRewardUrl = (contactUrl, message) => {
    const url = new URL(contactUrl);
    url.searchParams.set("text", message);
    return url.toString();
};
