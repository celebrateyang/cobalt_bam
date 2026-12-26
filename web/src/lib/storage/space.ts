import { OPFSStorage } from "$lib/storage/opfs";

const MB = 1024 * 1024;
// Chromium reserves large files in blocks of this size while they are written.
const RESERVATION_BLOCK_BYTES = 128 * MB;
// In a private window the reservation occupies memory. Do not test for more.
const MAX_PROBE_BYTES = 2048 * MB;
const MEASURE_STEPS_MB = [1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1];
const DIAGNOSTIC_TIMEOUT_MS = 5000;

export type StorageDiagnostic = {
    // Reported by navigator.storage.estimate(). Chromium returns a fixed 10 GB
    // allowance here, even when the real limit is far lower.
    storageQuotaBytes?: number;
    storageUsageBytes?: number;
    // Largest tested reservation that still succeeded.
    storageFreeBytes?: number;
};

// Space for the downloaded tracks plus the merged file written next to them.
export const mergeSpaceBytes = (mediaBytes: number) =>
    mediaBytes + Math.ceil(mediaBytes / RESERVATION_BLOCK_BYTES) * RESERVATION_BLOCK_BYTES;

const isQuotaError = (error: unknown) =>
    typeof error === "object" && error !== null && "name" in error && error.name === "QuotaExceededError";

// Reserving space is the only reliable check: it fails when the real limit or
// the free disk space is lower. Dedicated workers only. Returns null if unknown.
export const canReserveSpace = async (bytes: number): Promise<boolean | null> => {
    let probe: Awaited<ReturnType<typeof OPFSStorage.openProbe>> | undefined;
    try {
        probe = await OPFSStorage.openProbe();
        await probe.reserve(Math.min(bytes, MAX_PROBE_BYTES));
        return true;
    } catch (error) {
        return isQuotaError(error) ? false : null;
    } finally {
        await probe?.remove().catch(() => undefined);
    }
};

const readEstimate = async (): Promise<StorageDiagnostic> => {
    try {
        const { quota, usage } = await navigator.storage.estimate();
        return { storageQuotaBytes: quota, storageUsageBytes: usage };
    } catch { return {}; }
};

const measureFreeSpace = async (): Promise<StorageDiagnostic> => {
    let probe: Awaited<ReturnType<typeof OPFSStorage.openProbe>> | undefined;
    try {
        probe = await OPFSStorage.openProbe();
        for (const size of MEASURE_STEPS_MB) {
            try {
                await probe.reserve(size * MB);
                return { storageFreeBytes: size * MB };
            } catch (error) {
                if (!isQuotaError(error)) return {};
            }
        }
        return { storageFreeBytes: 0 };
    } catch (error) {
        return isQuotaError(error) ? { storageFreeBytes: 0 } : {};
    } finally {
        await probe?.remove().catch(() => undefined);
    }
};

// Describes the storage after a write failed. Never delays the error for long.
export const describeStorage = async (): Promise<StorageDiagnostic> => {
    const result: StorageDiagnostic = {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
        (async () => {
            Object.assign(result, await readEstimate());
            Object.assign(result, await measureFreeSpace());
        })().catch(() => undefined),
        new Promise(resolve => { timer = setTimeout(resolve, DIAGNOSTIC_TIMEOUT_MS); }),
    ]);
    clearTimeout(timer);
    return { ...result };
};
