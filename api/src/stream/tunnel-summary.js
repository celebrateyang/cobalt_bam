// One always-on line per proxied tunnel request. It separates "the browser
// went away" from "the upstream stopped sending", which the debug-only
// [TUNNEL] logs could not show: they count bytes read from upstream, not
// bytes handed to the client socket.

export const classifyTunnelEnd = ({ responseFinished, upstreamError }) => {
    if (responseFinished) return "finish";
    if (upstreamError) return "upstream_error";
    return "client_closed";
};

const ms = (at, startedAt) => (Number.isFinite(at) ? Math.max(0, at - startedAt) : "n/a");

export const formatTunnelSummary = ({
    tunnelId,
    service,
    outcome,
    status,
    range,
    expectedBytes,
    bytesFromUpstream,
    bytesToClient,
    startedAt,
    upstreamHeadersAt,
    firstByteAt,
    lastByteAt,
    endedAt,
    host,
    message,
}) => {
    // Time since the upstream last delivered anything. A client_closed end
    // with a long idle time means the upstream stalled and the browser gave up.
    const lastActivityAt = lastByteAt ?? upstreamHeadersAt ?? startedAt;
    const fields = [
        `id=${tunnelId || "unknown"}`,
        `service=${service || "unknown"}`,
        `outcome=${outcome}`,
        `status=${status ?? "n/a"}`,
        `range=${range || "none"}`,
        `expected_bytes=${expectedBytes ?? "n/a"}`,
        `bytes_from_upstream=${bytesFromUpstream}`,
        `bytes_to_client=${bytesToClient ?? "n/a"}`,
        `upstream_headers_ms=${ms(upstreamHeadersAt, startedAt)}`,
        `first_byte_ms=${ms(firstByteAt, startedAt)}`,
        `last_byte_ms=${ms(lastByteAt, startedAt)}`,
        `upstream_idle_ms=${Math.max(0, endedAt - lastActivityAt)}`,
        `elapsed_ms=${Math.max(0, endedAt - startedAt)}`,
        `host=${host || "n/a"}`,
    ];
    if (message) fields.push(`message=${JSON.stringify(String(message).slice(0, 160))}`);
    return `[TUNNEL END] ${fields.join(" ")}`;
};
