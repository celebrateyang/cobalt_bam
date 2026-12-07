export type SaveOutcome = "dialog" | "download" | "shared" | "copied" | "cancelled" | "failed";
export type SaveContext = {
    source?: "queue" | "bulk" | "dialog" | "download" | "preview";
    repeat?: boolean;
    taskId?: string;
    // Platform id from the API response (e.g. "aparat"); never a URL.
    service?: string;
};

// Do not include filenames, source URLs, account IDs, or error messages.
export const trackSave = (action: string, method: string, context: SaveContext = {}) => {
    if (typeof window === "undefined") return;
    const target = window as Window & {
        clarity?: (...args: unknown[]) => void;
        gtag?: (...args: unknown[]) => void;
    };
    try {
        // Never send `source`/`medium`/`campaign` as event params: GA4 reads
        // them as traffic-source fields and rewrites session attribution.
        target.gtag?.("event", "media_save", {
            action, method, save_source: context.source || "download", repeat: Boolean(context.repeat),
            ...(context.service ? { service: context.service } : {}),
        });
        target.clarity?.("set", "save_method", method);
        target.clarity?.("set", "save_source", context.source || "download");
        target.clarity?.("set", "save_repeat", String(Boolean(context.repeat)));
        if (context.service) target.clarity?.("set", "save_service", context.service);
        target.clarity?.("event", `media_save_${action}`);
    } catch {
        // Analytics must never interrupt saving.
    }
};
