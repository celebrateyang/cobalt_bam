type DownloadEvent =
    | "click" | "paste" | "clipboard_denied" | "clipboard_unavailable" | "clipboard_no_link"
    | "busy" | "dialog_open" | "invalid_link" | "batch_limit" | "bot_check"
    | "auth_check" | "auth_ok" | "auth_prompt" | "auth_cancel" | "auth_error"
    | "points_error" | "submit_error" | "api_unavailable" | "api_auth_error"
    | "api_start" | "api_timeout" | "api_network_error" | "api_invalid_response"
    | "api_error" | "api_ok";

// Fixed event names only. Never forward input, URLs, identifiers or exception text.
export const trackDownload = (event: DownloadEvent) => {
    if (typeof window === "undefined") return;
    try {
        const client = window as Window & { clarity?: (...args: string[]) => void };
        client.clarity?.("event", "dl_" + event);
    } catch {
        // Analytics must never interrupt a download.
    }
};
