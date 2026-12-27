// Offer ends are exclusive; show the last minute it is still valid, local time.
export const formatOfferEnd = (endsAt: number, lang = "en") =>
    new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(endsAt - 60_000);

// What the yearly pass was listed at before the offer, by product. Keep the
// dates true: price rules require a compared price to be stated accurately.
// The crypto pass is left out because it was already sold at the offer price.
const ORIGINAL_YEARLY_PRICES: Record<string, { amountFen: number; from: string; to: string }> = {
    member_yearly: { amountFen: 50000, from: "2026-10-08", to: "2026-12-26" },
    member_yearly_buymeacoffee: { amountFen: 5000, from: "2026-10-05", to: "2026-12-26" },
};

export const originalYearlyPrice = (product: { key: string; offer?: unknown }, lang = "en") => {
    const original = product.offer ? ORIGINAL_YEARLY_PRICES[product.key] : undefined;
    if (!original) return null;
    const day = (value: string) =>
        new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
    return { amountFen: original.amountFen, from: day(original.from), to: day(original.to) };
};
