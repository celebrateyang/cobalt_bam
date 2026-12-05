type MePayload = {
    data?: {
        user?: {
            id?: unknown;
            points?: unknown;
            membership?: { plan_key?: unknown } | null;
        };
    };
};

const pointsBucket = (points: number | null) => {
    if (points === null) return "unknown";
    if (points <= 0) return "0";
    if (points < 20) return "1-19";
    if (points < 100) return "20-99";
    return "100+";
};

// Links Clarity recordings to the numeric user ID shown as #id in the admin
// order pages. Only that ID, plan and points are sent: no email or name.
export const identifyClarityUser = (payload: unknown) => {
    if (typeof window === "undefined") return;
    const target = window as Window & { clarity?: (...args: unknown[]) => void };
    if (typeof target.clarity !== "function") return;

    try {
        const user = (payload as MePayload | null)?.data?.user;
        const userId = Number(user?.id);
        if (!Number.isSafeInteger(userId) || userId <= 0) return;
        const id = String(userId);
        const rawPoints = Number(user?.points);
        const points = Number.isFinite(rawPoints) ? rawPoints : null;
        const planKey = user?.membership?.plan_key;
        const plan = typeof planKey === "string" && planKey ? planKey : "free";
        const friendlyName = `#${id} | ${plan} | ${points ?? "?"}pt`;

        target.clarity("identify", id, undefined, undefined, friendlyName);
        target.clarity("set", "user_id", id);
        target.clarity("set", "user_plan", plan);
        target.clarity("set", "user_points", pointsBucket(points));
    } catch {
        // Analytics must never interrupt sign-in.
    }
};
