// What the page says about the connection while a clip is being received.
export type ConnectionState = { reconnecting: boolean; stalled: boolean };

// A changed network often stays silent for a long time before it fails.
export const STALL_NOTICE_MS = 5_000;
// A quick reconnect would otherwise be over before anyone can read about it.
export const RECONNECT_NOTICE_MS = 3_000;

export const watchConnection = (onChange: () => void) => {
    const state: ConnectionState = { reconnecting: false, stalled: false };
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    let noticeTimer: ReturnType<typeof setTimeout> | undefined;
    let noticeUntil = 0;
    const stop = () => { clearTimeout(stallTimer); clearTimeout(noticeTimer); noticeTimer = undefined; };

    return {
        state,
        stop,
        received() {
            clearTimeout(stallTimer);
            state.stalled = false;
            stallTimer = setTimeout(() => { state.stalled = true; onChange(); }, STALL_NOTICE_MS);
            if (!state.reconnecting || noticeTimer) return;
            const remaining = noticeUntil - Date.now();
            if (remaining <= 0) { state.reconnecting = false; return; }
            noticeTimer = setTimeout(() => {
                noticeTimer = undefined; state.reconnecting = false; onChange();
            }, remaining);
        },
        lost() {
            stop();
            state.stalled = false;
            state.reconnecting = true;
            noticeUntil = Date.now() + RECONNECT_NOTICE_MS;
        },
    };
};
