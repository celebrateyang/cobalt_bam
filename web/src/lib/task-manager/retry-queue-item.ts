import { uuid } from "$lib/util";
import { savingHandler } from "$lib/api/saving-handler";
import { waitForPointsRelease, waitForQueueItemTerminal } from "$lib/state/task-manager/queue";
import { scheduleQueueRetry } from "$lib/task-manager/retry-scheduler";
import { buildOriginalAudioRetryRequest, buildQueueRetryRequest } from "$lib/task-manager/retry-request";

import type { CobaltQueueItem, UUID } from "$lib/types/queue";

/**
 * Requests fresh media URLs for a failed queue item under the same task id,
 * so a saved fetch prefix can continue instead of restarting.
 */
export const retryQueueItem = async (id: UUID, info: CobaltQueueItem, originalAudio = false) => {
    const originalRequest = info.originalRequest;
    if (!info.canRetry || !originalRequest) return null;

    return await scheduleQueueRetry(id, async () => {
        // Avoid racing a previous attempt's asynchronous hold release.
        const pointsReleased = await waitForPointsRelease(id);
        if (!pointsReleased) return null;
        const response = await savingHandler({
            request: originalAudio
                ? buildOriginalAudioRetryRequest(originalRequest, uuid())
                : buildQueueRetryRequest(originalRequest, id, info.points?.status),
            oldTaskId: id,
            skipPoints: !originalAudio,
            queueMeta: { filenamePrefix: info.filenamePrefix },
        });
        if (response?.status !== "error") {
            await waitForQueueItemTerminal(id);
        }
        return response;
    });
};
