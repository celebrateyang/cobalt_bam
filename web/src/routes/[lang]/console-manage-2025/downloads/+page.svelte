<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { page } from "$app/stores";

    import { currentApiURL } from "$lib/api/api-url";
    import { auth } from "$lib/api/social";
    import CompactDetail from "$lib/components/admin/CompactDetail.svelte";

    type AttemptUser = {
        primary_email: string | null;
        full_name: string | null;
        avatar_url: string | null;
    };

    type DownloadAttempt = {
        id: number;
        request_id: string;
        user_id: number | null;
        clerk_user_id: string | null;
        email: string | null;
        source_url: string;
        source_host: string | null;
        service: string | null;
        status: "pending" | "success" | "failed" | "exception" | string;
        http_status: number | null;
        body_status: string | null;
        error_code: string | null;
        error_message: string | null;
        points_outcome: string | null;
        points_required: number | null;
        points_before: number | null;
        points_after: number | null;
        hold?: {
            status: "held" | "finalized" | "released" | "expired";
            points: number;
            protected: boolean;
        };
        submitted_at: number | string;
        completed_at: number | string | null;
        elapsed_ms: number | null;
        metadata?: {
            queueId?: string | null;
            isBrowserQueued?: boolean;
            browserOutcome?: {
                state: "processed" | "failed" | "cancelled" | "released" | "superseded" | "expired";
                source?: "hold_release" | "hold_expiry";
                reason?: string | null;
                errorCode?: string | null;
                userAgent?: string | null;
                diagnostic?: { workerStage?: string | null; elapsedMs?: number | null; initializationMs?: number | null; attempt?: number | null; threaded?: boolean | null; errorName?: string | null;
                    storedBytes?: number | null; storageQuotaBytes?: number | null; storageUsageBytes?: number | null; storageFreeBytes?: number | null };
            };
            browserLifecycle?: BrowserLifecycleEntry[];
        };
        user?: AttemptUser;
    };

    type BrowserLifecycleEntry = {
        event: "hidden" | "pagehide" | "visible";
        reportedAt: number;
        persisted?: boolean | null;
        hiddenMs?: number | null;
        queueState?: string | null;
        worker?: string | null;
        step?: number | null;
        steps?: number | null;
        percentage?: number | null;
        networkStalled?: boolean | null;
    };

    // Last page event of a task that never reported an outcome, e.g.
    // "pagehide remux 2/3 41% (stalled)".
    function describeLifecycle(entries: BrowserLifecycleEntry[] | undefined) {
        const last = entries?.at(-1);
        if (!last) return "";
        const parts: string[] = [last.event === "pagehide" && last.persisted === false ? "pagehide (discarded)" : last.event];
        if (last.event === "visible" && last.hiddenMs != null) parts.push(`after ${formatDuration(last.hiddenMs)}`);
        parts.push(last.worker || last.queueState || "-");
        if (last.step != null && last.steps) parts.push(`${last.step}/${last.steps}`);
        if (last.percentage != null) parts.push(`${last.percentage}%`);
        if (last.networkStalled) parts.push("(stalled)");
        return parts.join(" ");
    }

    type SortKey = "submitted_at" | "completed_at" | "status" | "elapsed_ms";
    type SortOrder = "asc" | "desc";

    let attempts: DownloadAttempt[] = [];
    let loading = true;
    let error = "";
    let search = "";
    let host = "";
    let status = "";
    let rangeHours = 48;
    let pageNum = 1;
    let limit = 20;
    let total = 0;
    let pages = 0;
    let sort: SortKey = "submitted_at";
    let order: SortOrder = "desc";
    let mediaUrls: Record<number, string> = {};
    let expandedGroups: Record<string, boolean> = {};
    let mediaLoadingId: number | null = null;
    let mediaErrors: Record<number, string> = {};

    $: lang = $page.params.lang;

    const getToken = () =>
        typeof window !== "undefined"
            ? window.localStorage.getItem("admin_token")
            : null;

    onMount(async () => {
        const verified = await auth.verify();
        if (verified.status !== "success") {
            goto(`/${lang}/console-manage-2025`);
            return;
        }

        search = $page.url.searchParams.get("search") ?? search;
        await loadAttempts();
    });

    type AttemptRow = {
        item: DownloadAttempt;
        groupKey: string;
        groupSize: number;
        nested: boolean;
        previous?: DownloadAttempt;
    };

    // Outcomes that mean the browser handed the task to a later request.
    const REPLACED_OUTCOMES = new Set(["superseded", "released"]);

    function submittedMs(item: DownloadAttempt) {
        const raw = Number(item.submitted_at);
        return Number.isFinite(raw) ? raw : 0;
    }

    // One download can create several API requests that share a queueId,
    // e.g. a YouTube quality switch supersedes the first request. Show the
    // request that carries the final outcome and fold the rest beneath it.
    // Grouping only spans the current page.
    function groupAttempts(list: DownloadAttempt[], expanded: Record<string, boolean>) {
        const groups = new Map<string, DownloadAttempt[]>();
        for (const item of list) {
            const key = item.metadata?.queueId ? `q:${item.metadata.queueId}` : `id:${item.id}`;
            const group = groups.get(key);
            if (group) group.push(item);
            else groups.set(key, [item]);
        }

        const rows: AttemptRow[] = [];
        for (const [groupKey, group] of groups) {
            const byLatest = [...group].sort((a, b) => submittedMs(b) - submittedMs(a));
            const primary = byLatest.find(
                (item) => !REPLACED_OUTCOMES.has(item.metadata?.browserOutcome?.state ?? ""),
            ) ?? byLatest[0];
            rows.push({ item: primary, groupKey, groupSize: group.length, nested: false });
            if (expanded[groupKey]) {
                for (const item of byLatest) {
                    if (item !== primary) {
                        rows.push({ item, groupKey, groupSize: group.length, nested: true });
                    }
                }
            }
        }
        // Compare independent tasks in chronological order, regardless of table sort.
        const latest = new Map<string, DownloadAttempt>();
        const tasks = rows.filter(row => !row.nested).sort((a, b) =>
            submittedMs(a.item) - submittedMs(b.item) || a.item.id - b.item.id);
        for (const row of tasks) {
            const item = row.item;
            const owner = item.user_id ? `user:${item.user_id}` : item.clerk_user_id;
            if (!owner) continue;
            const url = displaySourceUrl(item.source_url);
            // Legacy records without the video identifier cannot establish a match.
            if (url === "#" || /\/view_video\.php$/i.test(url)) continue;
            const key = JSON.stringify([owner, url]);
            row.previous = latest.get(key);
            latest.set(key, item);
        }
        return rows;
    }

    function toggleGroup(groupKey: string) {
        expandedGroups = { ...expandedGroups, [groupKey]: !expandedGroups[groupKey] };
    }

    $: rows = groupAttempts(attempts, expandedGroups);

    function formatDate(ts: number | string | null | undefined) {
        if (ts == null) return "-";
        const raw = typeof ts === "string" ? Number.parseInt(ts, 10) : ts;
        if (!Number.isFinite(raw)) return "-";
        const ms = raw < 1e12 ? raw * 1000 : raw;
        const d = new Date(ms);
        if (Number.isNaN(d.getTime())) return "-";

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
    }

    const formatStorage = (bytes?: number | null) =>
        bytes == null ? "-" : `${Math.round(bytes / (1024 * 1024))} MB`;
    function formatDuration(ms: number | null | undefined) {
        if (ms == null || !Number.isFinite(ms)) return "-";
        if (ms < 1000) return `${ms}ms`;
        return `${(ms / 1000).toFixed(1)}s`;
    }

    function displayEmail(item: DownloadAttempt) {
        return item.email || item.user?.primary_email || "unknown";
    }

    function displayReason(item: DownloadAttempt) {
        const outcome = item.metadata?.browserOutcome;
        if (outcome?.state === "failed") return [outcome.errorCode, outcome.diagnostic?.workerStage, outcome.diagnostic?.errorName].filter(Boolean).join(" / ");
        if (item.status === "success") return "-";
        return item.error_message || item.error_code || item.body_status || "-";
    }

    function cleanUrl(value: string | null | undefined) {
        const trimmed = String(value || "").trim();
        const unquoted = trimmed.replace(/^["']+|["']+$/g, "");
        return unquoted || "#";
    }

    function displaySourceUrl(value: string | null | undefined) {
        const url = cleanUrl(value);

        try {
            const parsed = new URL(url);
            const match = parsed.pathname.match(/^\/_shortLink\/([^/]+)\/?$/);
            if (
                match?.[1] &&
                ["douyin.com", "www.douyin.com"].includes(parsed.hostname)
            ) {
                return `https://v.douyin.com/${encodeURIComponent(decodeURIComponent(match[1]))}/`;
            }
        } catch {
            // Keep the stored source URL when it cannot be parsed.
        }

        return url;
    }

    function rangeStart() {
        return Date.now() - rangeHours * 60 * 60 * 1000;
    }

    function sourceSummary(value: string) {
        try {
            const url = new URL(displaySourceUrl(value));
            const host = url.hostname.replace(/^www\./, "");
            const id = url.searchParams.get("viewkey") || url.searchParams.get("v");
            if (id) return `${host} / ${id}`;
            if (url.pathname === "/view_video.php") return `${host} / ID missing`;
            return host + url.pathname + url.search;
        } catch {
            return displaySourceUrl(value);
        }
    }

    async function loadAttempts() {
        loading = true;
        error = "";

        try {
            const token = getToken();
            if (!token) {
                goto(`/${lang}/console-manage-2025`);
                return;
            }

            const params = new URLSearchParams();
            params.set("page", String(pageNum));
            params.set("limit", String(limit));
            params.set("from", String(rangeStart()));
            params.set("sort", sort);
            params.set("order", order);
            if (status) params.set("status", status);
            if (host.trim()) params.set("host", host.trim());
            if (search.trim()) params.set("search", search.trim());

            const res = await fetch(
                `${currentApiURL()}/user/admin/download-attempts?${params.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                },
            );

            if (res.status === 401) {
                auth.logout();
                goto(`/${lang}/console-manage-2025`);
                return;
            }

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "Failed to load downloads");
            }

            attempts = Array.isArray(data?.data?.attempts)
                ? data.data.attempts
                : [];

            const pagination = data?.data?.pagination || {};
            total = pagination.total ?? 0;
            pages = pagination.pages ?? 0;
            pageNum = pagination.page ?? pageNum;
            limit = pagination.limit ?? limit;
        } catch (e) {
            attempts = [];
            error = e instanceof Error ? e.message : "Network error";
        } finally {
            loading = false;
        }
    }

    async function handleSearch() {
        pageNum = 1;
        await loadAttempts();
    }

    async function handleStatusChange(nextStatus: string) {
        status = nextStatus;
        pageNum = 1;
        await loadAttempts();
    }

    async function handleRangeChange(nextRange: number) {
        rangeHours = Number(nextRange);
        pageNum = 1;
        await loadAttempts();
    }

    async function handleLimitChange(nextLimit: number) {
        limit = Number(nextLimit);
        pageNum = 1;
        await loadAttempts();
    }

    async function goToPage(next: number) {
        if (loading || next < 1 || (pages && next > pages)) return;
        pageNum = next;
        await loadAttempts();
    }

    const getAriaSort = (key: SortKey) => {
        if (sort !== key) return "none";
        return order === "asc" ? "ascending" : "descending";
    };

    const getSortIcon = (key: SortKey) => {
        if (sort !== key) return "sort";
        return order === "asc" ? "asc" : "desc";
    };

    async function handleSort(nextSort: SortKey) {
        if (loading) return;
        if (sort === nextSort) {
            order = order === "asc" ? "desc" : "asc";
        } else {
            sort = nextSort;
            order = nextSort === "status" ? "asc" : "desc";
        }

        pageNum = 1;
        await loadAttempts();
    }

    function canOpenVideo(item: DownloadAttempt) {
        return item.status === "success" && item.service === "weibo";
    }

    async function openVideo(item: DownloadAttempt) {
        if (!canOpenVideo(item) || mediaLoadingId === item.id) return;

        mediaLoadingId = item.id;
        mediaErrors = { ...mediaErrors, [item.id]: "" };

        try {
            const token = getToken();
            if (!token) {
                goto(`/${lang}/console-manage-2025`);
                return;
            }

            const res = await fetch(
                `${currentApiURL()}/user/admin/download-attempts/${item.id}/media-url`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                },
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success" || !data?.data?.url) {
                throw new Error(data?.error?.message || "Failed to refresh video URL");
            }

            const url = cleanUrl(data.data.url);
            mediaUrls = { ...mediaUrls, [item.id]: url };
        } catch (e) {
            mediaErrors = {
                ...mediaErrors,
                [item.id]: e instanceof Error ? e.message : "refresh failed",
            };
        } finally {
            mediaLoadingId = null;
        }
    }
</script>

<svelte:head>
    <title>Downloads - console-manage-2025</title>
</svelte:head>

<div class="admin-container">
    <header class="admin-header">
        <h1>Downloads</h1>
    </header>

    <div class="toolbar">
        <div class="filters">
            <label class="input-filter search-filter">
                <span>Search</span>
                <input
                type="text"
                placeholder="Search email, URL, service, error"
                bind:value={search}
                on:keydown={(e) => e.key === "Enter" && handleSearch()}
                />
            </label>
            <label class="input-filter host-filter">
                <span>Host</span>
                <input
                type="text"
                placeholder="e.g. youtube.com"
                bind:value={host}
                on:keydown={(e) => e.key === "Enter" && handleSearch()}
                />
            </label>
            <button class="btn-primary" type="button" disabled={loading} on:click={handleSearch}>
                Search
            </button>

            <label class="filter">
                <span>Status</span>
                <select
                    bind:value={status}
                    on:change={() => void handleStatusChange(status)}
                    disabled={loading}
                >
                    <option value="">All</option>
                    <option value="pending">pending</option>
                    <option value="success">success</option>
                    <option value="failed">failed</option>
                    <option value="exception">exception</option>
                </select>
            </label>

            <label class="filter">
                <span>Range</span>
                <select
                    bind:value={rangeHours}
                    on:change={() => void handleRangeChange(rangeHours)}
                    disabled={loading}
                >
                    <option value={1}>1h</option>
                    <option value={6}>6h</option>
                    <option value={24}>24h</option>
                    <option value={48}>2d</option>
                </select>
            </label>
        </div>

        <div class="pager">
            <span class="meta">{total} rows</span>
            <label class="filter">
                <span>Per page</span>
                <select
                    bind:value={limit}
                    on:change={() => void handleLimitChange(limit)}
                    disabled={loading}
                >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                </select>
            </label>
            <button
                class="btn-secondary"
                type="button"
                disabled={loading || pageNum <= 1}
                on:click={() => void goToPage(pageNum - 1)}
            >
                Prev
            </button>
            <span class="meta">{total === 0 ? "0 / 0" : `${pageNum} / ${pages}`}</span>
            <button
                class="btn-secondary"
                type="button"
                disabled={loading || (pages ? pageNum >= pages : true)}
                on:click={() => void goToPage(pageNum + 1)}
            >
                Next
            </button>
        </div>
    </div>

    {#if error}
        <div class="error-message">{error}</div>
    {/if}

    {#if loading}
        <div class="loading">Loading...</div>
    {:else if attempts.length === 0}
        <div class="empty">No download attempts in this window.</div>
    {:else}
        <!-- Focusable so keyboard users can scroll the table with arrow keys. -->
        <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
        <div class="table-wrap" tabindex="0" role="region" aria-label="Download attempts, scroll to view more">
            <table class="downloads-table">
                <colgroup>
                    <col style="width: 145px" />
                    <col style="width: 200px" />
                    <col style="width: 190px" />
                    <col style="width: 160px" />
                    <col style="width: 230px" />
                    <col style="width: 90px" />
                    <col style="width: 150px" />
                </colgroup>
                <thead>
                    <tr>
                        <th aria-sort={getAriaSort("submitted_at")} class="sortable">
                            <button
                                type="button"
                                class="sort-trigger"
                                disabled={loading}
                                on:click={() => void handleSort("submitted_at")}
                            >
                                Submitted
                                <span>{getSortIcon("submitted_at")}</span>
                            </button>
                        </th>
                        <th>User</th>
                        <th>URL</th>
                        <th aria-sort={getAriaSort("status")} class="sortable">
                            <button
                                type="button"
                                class="sort-trigger"
                                disabled={loading}
                                on:click={() => void handleSort("status")}
                            >
                                Status
                                <span>{getSortIcon("status")}</span>
                            </button>
                        </th>
                        <th>Reason</th>
                        <th aria-sort={getAriaSort("elapsed_ms")} class="sortable">
                            <button
                                type="button"
                                class="sort-trigger"
                                disabled={loading}
                                on:click={() => void handleSort("elapsed_ms")}
                            >
                                Time
                                <span>{getSortIcon("elapsed_ms")}</span>
                            </button>
                        </th>
                        <th>Points</th>
                    </tr>
                </thead>
                <tbody>
                    {#each rows as { item, groupKey, groupSize, nested, previous } (item.id)}
                        <tr class:nested-row={nested}>
                            <td class="mono">
                                {nested ? "\u21b3 " : ""}{formatDate(item.submitted_at)}
                                {#if groupSize > 1 && !nested}
                                    <div>
                                        <button
                                            type="button"
                                            class="group-toggle"
                                            title="Requests of the same download (same queueId)"
                                            aria-expanded={!!expandedGroups[groupKey]}
                                            on:click={() => toggleGroup(groupKey)}
                                        >
                                            {groupSize} requests {expandedGroups[groupKey] ? "\u25b4" : "\u25be"}
                                        </button>
                                    </div>
                                {/if}
                            </td>
                            <td>
                                <div class="user-cell">
                                    <div class="email mono selectable" title={displayEmail(item)}>
                                        {displayEmail(item)}
                                    </div>
                                    <div class="sub">
                                        {item.user_id ? `#${item.user_id}` : "anonymous"}
                                    </div>
                                </div>
                            </td>
                            <td>
                                <CompactDetail
                                    text={displaySourceUrl(item.source_url)}
                                    summary={sourceSummary(item.source_url)}
                                    label="URL"
                                    href={displaySourceUrl(item.source_url)}
                                />
                                {#if previous}
                                    {@const state = previous.metadata?.browserOutcome?.state}
                                    {@const failed = state === "failed" || ["failed", "exception"].includes(previous.status)}
                                    <div class={failed ? "status-badge status-failed" : "sub"}
                                        title={`Same user and URL on this page. Previous: ${formatDate(previous.submitted_at)} / ${previous.request_id}`}>
                                        Repeat +{formatDuration(submittedMs(item) - submittedMs(previous))}
                                        / prior {state ? `browser: ${state}` : previous.status === "success" ? "browser: unconfirmed" : `API: ${previous.status}`}
                                    </div>
                                {/if}
                                <div class="sub mono truncate" title={`${item.service || item.source_host || "-"} / ${item.request_id}`}>
                                    {item.service || item.source_host || "-"} / {item.request_id}
                                </div>
                                {#if canOpenVideo(item)}
                                    <div class="media-actions">
                                        <button
                                            class="media-trigger"
                                            type="button"
                                            disabled={mediaLoadingId === item.id}
                                            on:click={() => void openVideo(item)}
                                        >
                                            {mediaLoadingId === item.id
                                                ? "Refreshing..."
                                                : mediaUrls[item.id]
                                                  ? "Refresh URL"
                                                  : "Generate video URL"}
                                        </button>
                                        {#if mediaUrls[item.id]}
                                            <a
                                                class="media-url selectable"
                                                href={mediaUrls[item.id]}
                                                target="_blank"
                                                rel="noreferrer"
                                                title={mediaUrls[item.id]}
                                            >
                                                Open video
                                            </a>
                                        {/if}
                                        {#if mediaErrors[item.id]}
                                            <span class="media-error">{mediaErrors[item.id]}</span>
                                        {/if}
                                    </div>
                                {/if}
                            </td>
                            <td>
                                <span class={`status-badge status-${item.status}`}>
                                    API: {item.status}
                                </span>
                                <div class="sub">
                                    {item.http_status ?? "-"} / {item.body_status || "-"}
                                </div>
                                {#if item.metadata?.browserOutcome}
                                    {@const outcome = item.metadata.browserOutcome}
                                    <div class={`status-badge status-${outcome.state === "failed" ? "failed" : outcome.state === "processed" ? "success" : "pending"}`}
                                        title={outcome.userAgent || ""}>
                                        browser: {outcome.state}
                                    </div>
                                    {#if (outcome.source === "hold_release" || outcome.source === "hold_expiry") && outcome.reason}
                                        <div class="sub mono">{outcome.reason}</div>
                                    {/if}
                                {:else if item.body_status === "local-processing" || item.metadata?.isBrowserQueued}
                                    <div class="sub">browser: unconfirmed</div>
                                {/if}
                                {#if item.metadata?.browserLifecycle?.length
                                    && !["processed", "failed"].includes(item.metadata.browserOutcome?.state ?? "")}
                                    <div class="sub mono" title={`${item.metadata.browserLifecycle.length} page events`}>
                                        last: {describeLifecycle(item.metadata.browserLifecycle)}
                                    </div>
                                {/if}
                            </td>
                            <td>
                                {#if displayReason(item) === "-"}
                                    <span>-</span>
                                {:else}
                                    <CompactDetail text={displayReason(item)} label="Reason" />
                                {/if}
                                {#if item.error_code}
                                    <div class="sub mono">{item.error_code}</div>
                                {/if}
                                {#if item.metadata?.browserOutcome?.diagnostic?.workerStage}
                                    {@const diagnostic = item.metadata.browserOutcome.diagnostic}
                                    <div class="sub mono">
                                        {diagnostic.workerStage} / {formatDuration(diagnostic.elapsedMs)}
                                        / init {formatDuration(diagnostic.initializationMs)}
                                        / attempt {diagnostic.attempt ?? "-"}
                                        / {diagnostic.threaded == null ? "unknown" : diagnostic.threaded ? "threads" : "single"}
                                    </div>
                                {/if}
                                {#if item.metadata?.browserOutcome?.errorCode === "queue.storage.quota_exceeded"}
                                    {@const storage = item.metadata.browserOutcome.diagnostic}
                                    <div class="sub mono">
                                        stored {formatStorage(storage?.storedBytes)}
                                        / free {formatStorage(storage?.storageFreeBytes)}
                                        / used {formatStorage(storage?.storageUsageBytes)}
                                        / quota {formatStorage(storage?.storageQuotaBytes)}
                                    </div>
                                {/if}
                            </td>
                            <td class="mono">{formatDuration(item.elapsed_ms)}</td>
                            <td>
                                {#if item.hold}
                                    <div class="mono">
                                        {item.hold.status === "held" ? "held (pending)" : item.hold.status}
                                        {item.hold.points}{item.hold.protected ? " (protected)" : ""}
                                    </div>
                                    <div class="sub mono">admission: {item.points_outcome || "-"}</div>
                                {:else}
                                    <div class="mono">{item.points_outcome === "held" ? "held (reserved)" : item.points_outcome || "-"}</div>
                                {/if}
                                <div class="sub">
                                    {item.points_required ?? "-"} / {item.points_before ?? "-"} -> {item.points_after ?? "-"}
                                </div>
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
        <div class="pager pager-bottom">
            <span class="meta">{total} rows</span>
            <label class="filter">
                <span>Per page</span>
                <select
                    bind:value={limit}
                    on:change={() => void handleLimitChange(limit)}
                    disabled={loading}
                >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                </select>
            </label>
            <button
                class="btn-secondary"
                type="button"
                disabled={loading || pageNum <= 1}
                on:click={() => void goToPage(pageNum - 1)}
            >
                Prev
            </button>
            <span class="meta">{total === 0 ? "0 / 0" : `${pageNum} / ${pages}`}</span>
            <button
                class="btn-secondary"
                type="button"
                disabled={loading || (pages ? pageNum >= pages : true)}
                on:click={() => void goToPage(pageNum + 1)}
            >
                Next
            </button>
        </div>
    {/if}
</div>

<style>
    .admin-container {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        max-width: 1500px;
        margin: 0;
        padding: calc(var(--padding) * 2);
    }

    .admin-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--padding);
        margin-bottom: calc(var(--padding) * 1.5);
    }

    .admin-header h1 {
        font-size: 1.8rem;
        font-weight: 800;
        margin: 0;
        color: var(--text);
        letter-spacing: 0;
    }

    .toolbar {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--padding);
        flex-wrap: wrap;
        margin-bottom: var(--padding);
    }

    .filters,
    .pager {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }

    .filters {
        width: 100%;
        padding: 14px;
        border: 1px solid var(--popup-stroke);
        border-radius: 10px;
        background: var(--popup-bg);
        align-items: flex-end;
    }

    .input-filter { display: grid; gap: 6px; min-width: 0; }
    .input-filter > span { color: var(--text); font-size: 0.85rem; font-weight: 700; }
    .search-filter { flex: 1 1 320px; }
    .host-filter { flex: 0 1 220px; }

    .pager-bottom {
        justify-content: flex-end;
        margin-top: var(--padding);
    }

    input,
    select {
        min-height: 38px;
        border: 1px solid var(--input-border);
        border-radius: 6px;
        background: var(--background);
        color: var(--text);
        padding: 8px 10px;
        font: inherit;
    }

    input {
        width: 100%;
        box-sizing: border-box;
    }

    input::placeholder { color: var(--subtext); opacity: 1; }
    input:hover, select:hover { border-color: var(--accent); }
    input:focus, select:focus, .table-wrap:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }
    select { cursor: pointer; }

    .filter {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--text);
        font-size: 0.9rem;
    }

    .btn-primary,
    .btn-secondary {
        min-height: 38px;
        border: none;
        border-radius: 6px;
        padding: 8px 12px;
        font-weight: 700;
        cursor: pointer;
    }

    .btn-primary {
        background: var(--accent-strong);
        color: var(--white);
    }

    .btn-secondary {
        background: var(--button-hover-transparent);
        color: var(--text);
    }

    .btn-secondary:disabled,
    .btn-primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .table-wrap {
        width: 100%;
        max-height: clamp(260px, calc(100dvh - 280px), 780px);
        overflow: scroll;
        scrollbar-gutter: stable;
        scrollbar-width: auto;
        scrollbar-color: var(--input-border) var(--popup-bg);
        border: 1px solid var(--input-border);
        border-radius: 8px;
    }

    .table-wrap::-webkit-scrollbar { width: 12px; height: 12px; }
    .table-wrap::-webkit-scrollbar-track { background: var(--popup-bg); }
    .table-wrap::-webkit-scrollbar-thumb {
        background: var(--input-border);
        border: 3px solid var(--popup-bg);
        border-radius: 8px;
    }

    .downloads-table {
        width: 100%;
        border-collapse: separate;
        border-spacing: 0;
        table-layout: fixed;
        min-width: 1165px;
        font-size: 0.9rem;
    }

    th,
    td {
        padding: 11px 12px;
        border-bottom: 1px solid var(--popup-stroke);
        text-align: left;
        vertical-align: top;
    }

    th {
        position: sticky;
        top: 0;
        z-index: 1;
        color: var(--text);
        font-size: 0.82rem;
        text-transform: uppercase;
        background: var(--popup-bg);
    }

    tbody tr:hover { background: var(--button-hover-transparent); }
    td { overflow-wrap: anywhere; }

    tr:last-child td {
        border-bottom: none;
    }

    .sort-trigger {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border: none;
        background: transparent;
        color: inherit;
        padding: 0;
        cursor: pointer;
        font: inherit;
        font-weight: 800;
        text-transform: inherit;
    }

    .status-badge {
        display: inline-flex;
        align-items: center;
        min-height: 24px;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 800;
        background: var(--button-hover-transparent);
        color: var(--text);
    }

    .status-success {
        background: rgba(74, 122, 28, 0.15);
        color: #4a7a1c;
    }

    .status-failed,
    .status-exception {
        background: rgba(190, 45, 45, 0.14);
        color: #be2d2d;
    }

    .status-pending {
        background: rgba(170, 120, 0, 0.16);
        color: #8a6500;
    }

    .nested-row td {
        opacity: 0.6;
        background: var(--button-hover-transparent);
    }

    .group-toggle {
        margin-top: 4px;
        padding: 1px 6px;
        border: 1px solid var(--input-border);
        border-radius: 4px;
        background: transparent;
        color: var(--text);
        font-size: 0.75rem;
        cursor: pointer;
    }

    .mono {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }

    .selectable {
        user-select: text;
    }

    .sub {
        margin-top: 4px;
        color: var(--text);
        opacity: 0.68;
        font-size: 0.78rem;
        line-height: 1.35;
    }

    .truncate {
        display: block;
        color: var(--text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .media-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
        font-size: 0.78rem;
    }

    .media-trigger {
        border: none;
        border-radius: 4px;
        background: var(--primary);
        color: var(--button-text);
        padding: 3px 7px;
        cursor: pointer;
        font: inherit;
        font-weight: 700;
    }

    .media-trigger:disabled {
        opacity: 0.5;
        cursor: wait;
    }

    .media-url {
        color: var(--text);
        text-decoration: underline;
        text-underline-offset: 2px;
    }

    .media-error {
        color: var(--red);
    }

    .user-cell {
        min-width: 0;
    }

    .email {
        max-width: 220px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .meta,
    .loading,
    .empty,
    .error-message {
        color: var(--text);
    }

    .error-message {
        margin-bottom: var(--padding);
        color: var(--red);
        font-weight: 700;
    }

    .loading,
    .empty {
        padding: var(--padding);
        border: 1px solid var(--border);
        border-radius: 8px;
    }

    @media screen and (max-width: 750px) {
        .admin-container {
            padding: var(--padding);
        }

        input {
            width: 100%;
        }

        .filters,
        .pager {
            width: 100%;
            align-items: stretch;
        }
    }
</style>
