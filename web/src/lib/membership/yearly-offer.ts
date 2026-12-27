// Offer ends are exclusive; show the last minute it is still valid, local time.
export const formatOfferEnd = (endsAt: number, lang = "en") =>
    new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(endsAt - 60_000);
