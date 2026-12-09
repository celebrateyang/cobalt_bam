// Remaining-time estimate for one queue worker, from the progress rate
// observed since the worker was first seen with a percentage.

const MIN_ELAPSED_MS = 15_000;
const MIN_PROGRESS_POINTS = 1;
const MAX_TRACKED = 50;

type Sample = { startedAt: number; startPercentage: number };

const samples = new Map<string, Sample>();

export const estimateRemainingMs = (
    key: string,
    percentage: number | undefined,
    now = Date.now(),
): number | null => {
    if (typeof percentage !== "number" || !Number.isFinite(percentage)) return null;

    const sample = samples.get(key);
    if (!sample || percentage < sample.startPercentage) {
        if (!sample && samples.size >= MAX_TRACKED) {
            const oldest = samples.keys().next().value;
            if (oldest !== undefined) samples.delete(oldest);
        }
        samples.set(key, { startedAt: now, startPercentage: percentage });
        return null;
    }

    const elapsed = now - sample.startedAt;
    const progressed = percentage - sample.startPercentage;
    if (elapsed < MIN_ELAPSED_MS || progressed < MIN_PROGRESS_POINTS || percentage >= 100) {
        return null;
    }

    return Math.round(((100 - percentage) * elapsed) / progressed);
};

export const forgetEta = (key: string) => {
    samples.delete(key);
};

// Returns the i18n key and minutes value for a remaining-time label.
export const describeRemaining = (remainingMs: number) => (
    remainingMs < 60_000
        ? { key: "queue.eta.under_minute", minutes: 0 }
        : { key: "queue.eta.minutes", minutes: Math.ceil(remainingMs / 60_000) }
);
