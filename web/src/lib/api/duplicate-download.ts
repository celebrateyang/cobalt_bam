import type { CobaltSaveRequestBody } from "$lib/types/api";
import type { CobaltQueue } from "$lib/types/queue";

// A second submission of a link that is still downloading would start a
// competing task and hold points twice. Only fresh single submissions are
// checked; retries, resumes and batch items carry their own task identity.

export const normalizeDownloadUrl = (value?: string) => {
    const raw = value?.trim();
    if (!raw) return null;
    try {
        const url = new URL(raw);
        url.hash = "";
        url.hostname = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
        return url.toString().replace(/\/$/, "");
    } catch {
        return raw;
    }
};

export const duplicateGuardKey = (args: {
    url?: string;
    request?: CobaltSaveRequestBody;
    oldTaskId?: string;
    response?: unknown;
    queueMeta?: { batchSessionId?: string };
}) => {
    if (args.oldTaskId || args.response || args.request?.queueId || args.request?.batch
        || args.queueMeta?.batchSessionId) return null;
    return normalizeDownloadUrl(args.request?.url ?? args.url);
};

export const findActiveTaskIdForUrl = (queue: CobaltQueue, key: string) => {
    for (const [taskId, item] of Object.entries(queue)) {
        if (item.state !== "waiting" && item.state !== "running") continue;
        if (normalizeDownloadUrl(item.originalRequest?.url) === key) return taskId;
    }
    return null;
};
