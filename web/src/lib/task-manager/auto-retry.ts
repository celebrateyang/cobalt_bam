import type { CobaltQueueItem } from "$lib/types/queue";
import type { CobaltFetchFailureDiagnostic } from "$lib/types/workers";

// Tunnel URLs are signed by the node that issued them. When that node restarts,
// its in-flight tunnels answer 401 (new signing salt) or 404 (stream unknown).
// A fresh API request issues new tunnels, and the saved prefix can continue.
const EXPIRED_TUNNEL_STATUSES = new Set([401, 404]);

const autoRetriedTasks = new Set<string>();

export const isExpiredTunnelFailure = (
    error: string,
    diagnostic?: CobaltFetchFailureDiagnostic,
) => error === "queue.fetch.bad_response"
    && diagnostic?.failureKind === "http_status"
    && EXPIRED_TUNNEL_STATUSES.has(Number(diagnostic.httpStatus));

/**
 * Returns true at most once per task, for a failure that a fresh tunnel can fix.
 * Batch items keep their own retry flow.
 */
export const claimExpiredTunnelRetry = (
    id: string,
    item: CobaltQueueItem | undefined,
    error: string,
    diagnostic?: CobaltFetchFailureDiagnostic,
) => {
    if (!isExpiredTunnelFailure(error, diagnostic)) return false;
    if (!item?.canRetry || !item.originalRequest || item.originalRequest.batch) return false;
    if (autoRetriedTasks.has(id)) return false;
    autoRetriedTasks.add(id);
    return true;
};
