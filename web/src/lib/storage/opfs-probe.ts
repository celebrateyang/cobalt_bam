import { OPFSStorage } from "$lib/storage/opfs";
import { canReserveSpace } from "$lib/storage/space";

// The synchronous access handle is available only inside a dedicated worker.
// Replies { available } first, then { fits } when a size was requested.
self.onmessage = async (event: MessageEvent<number | null>) => {
    try {
        const available = await OPFSStorage.isAvailable();
        self.postMessage({ available });
        if (available && event.data) self.postMessage({ fits: await canReserveSpace(event.data) });
    } catch {
        self.postMessage({ available: false });
    }
};
