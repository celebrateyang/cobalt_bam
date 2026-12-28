<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { page } from "$app/stores";

    import { currentApiURL } from "$lib/api/api-url";
    import { auth } from "$lib/api/social";
    import { copyText } from "$lib/admin/copy-text";

    type Category = "download_failed" | "repeated_failure" | "paywall";

    type Group = {
        url: string;
        service: string | null;
        attempts: number;
        classes: Record<string, number>;
        succeeded: boolean;
        failed: boolean;
        errorCodes: string[];
        workerStages: string[];
        requestIds: string[];
        lastAt: number;
    };

    type FlaggedUser = {
        userId: number;
        email: string | null;
        registeredAt: number;
        points: number;
        successCount: number;
        category: Category;
        youtube: boolean;
        groups: Group[];
    };

    type Report = {
        id?: number | null;
        windowStart: number;
        windowEnd: number;
        generatedAt: number;
        cohort: {
            registered: number;
            withAttempts: number;
            withSuccess: number;
            download_failed: number;
            repeated_failure: number;
            paywall: number;
        };
        youtube: {
            attempts: number;
            succeeded: number;
            failed: number;
            inProgress: number;
            cancelled: number;
            pointsInsufficient: number;
            tooLong: number;
            invalidLink: number;
            queuedAbandoned?: number;
            guided?: number;
            contentRestricted?: number;
            successRate: number | null;
            topErrors: { code: string; count: number }[];
        };
        users: FlaggedUser[];
    };

    const CATEGORY_LABELS: Record<Category, string> = {
        download_failed: "download failed (no success)",
        repeated_failure: "repeated failure on a link",
        paywall: "blocked by points",
    };

    let loading = true;
    let previewing = false;
    let error = "";
    let reports: Report[] = [];
    let selected: Report | null = null;
    let selectedKey = "";
    let category: "" | Category = "";
    let youtubeOnly = false;
    let copiedKey = "";
    let copiedTimer: ReturnType<typeof setTimeout> | null = null;

    async function copy(key: string, text: string) {
        if (!(await copyText(text))) return;
        copiedKey = key;
        if (copiedTimer) clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copiedKey = ""), 1500);
    }

    $: lang = $page.params.lang;
    $: visibleUsers = (selected?.users ?? []).filter((user) =>
        (!category || user.category === category) && (!youtubeOnly || user.youtube));

    const getToken = () =>
        typeof window !== "undefined" ? window.localStorage.getItem("admin_token") : null;

    onMount(async () => {
        const verified = await auth.verify();
        if (verified.status !== "success") {
            goto(`/${lang}/console-manage-2025`);
            return;
        }
        await loadReports();
    });

    async function request(path: string) {
        const token = getToken();
        if (!token) {
            goto(`/${lang}/console-manage-2025`);
            return null;
        }
        const res = await fetch(`${currentApiURL()}${path}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
            auth.logout();
            goto(`/${lang}/console-manage-2025`);
            return null;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.status !== "success") {
            throw new Error(data?.error?.message || "Request failed");
        }
        return data.data;
    }

    const keyOf = (report: Report) => (report.id != null ? `id:${report.id}` : "preview");

    async function loadReports() {
        loading = true;
        error = "";
        try {
            const data = await request("/user/admin/download-problem-reports?limit=30");
            if (!data) return;
            reports = data.reports ?? [];
            selected = reports[0] ?? null;
            selectedKey = selected ? keyOf(selected) : "";
        } catch (e) {
            error = e instanceof Error ? e.message : "Failed to load reports";
        } finally {
            loading = false;
        }
    }

    async function preview() {
        previewing = true;
        error = "";
        try {
            const data = await request("/user/admin/download-problem-reports/preview");
            if (!data) return;
            const report: Report = { ...data.report, id: null };
            reports = [report, ...reports.filter((item) => item.id != null)];
            selected = report;
            selectedKey = "preview";
        } catch (e) {
            error = e instanceof Error ? e.message : "Failed to build preview";
        } finally {
            previewing = false;
        }
    }

    function selectReport() {
        selected = reports.find((report) => keyOf(report) === selectedKey) ?? null;
    }

    function formatDate(ms: number | null | undefined) {
        if (ms == null || !Number.isFinite(ms)) return "-";
        const d = new Date(ms);
        const pad = (n: number) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    const percent = (value: number | null) => (value == null ? "-" : `${(value * 100).toFixed(1)}%`);

    const classSummary = (classes: Record<string, number>) =>
        Object.entries(classes).map(([name, count]) => `${name} x${count}`).join(", ");

    const downloadsLink = (email: string | null) =>
        `/${lang}/console-manage-2025/downloads${email ? `?search=${encodeURIComponent(email)}` : ""}`;
</script>

<svelte:head>
    <title>Download problems</title>
</svelte:head>

<div class="problems-page">
    <div class="toolbar">
        <h2>Download problems</h2>
        <select bind:value={selectedKey} on:change={selectReport} disabled={!reports.length}>
            {#each reports as report (keyOf(report))}
                <option value={keyOf(report)}>
                    {report.id == null ? "preview (not saved) " : ""}{formatDate(report.generatedAt)}
                </option>
            {/each}
        </select>
        <button type="button" on:click={preview} disabled={previewing}>
            {previewing ? "Building..." : "Preview now"}
        </button>
        <select bind:value={category}>
            <option value="">All categories</option>
            <option value="download_failed">{CATEGORY_LABELS.download_failed}</option>
            <option value="repeated_failure">{CATEGORY_LABELS.repeated_failure}</option>
            <option value="paywall">{CATEGORY_LABELS.paywall}</option>
        </select>
        <label class="check"><input type="checkbox" bind:checked={youtubeOnly} /> YouTube only</label>
    </div>

    {#if error}
        <div class="error">{error}</div>
    {/if}

    {#if loading}
        <div class="muted">Loading...</div>
    {:else if !selected}
        <div class="muted">No reports yet. The daily job runs at 09:00 Beijing time; use "Preview now" to build one.</div>
    {:else}
        <div class="muted">
            Users registered {formatDate(selected.windowStart)} - {formatDate(selected.windowEnd)}
            (generated {formatDate(selected.generatedAt)})
        </div>

        <div class="cards">
            <div class="card">
                <div class="label">New users</div>
                <div class="value">{selected.cohort.registered}</div>
                <div class="sub">with downloads {selected.cohort.withAttempts} / succeeded {selected.cohort.withSuccess}</div>
            </div>
            <div class="card bad">
                <div class="label">Download failed</div>
                <div class="value">{selected.cohort.download_failed}</div>
                <div class="sub">no successful download at all</div>
            </div>
            <div class="card warn">
                <div class="label">Repeated failure</div>
                <div class="value">{selected.cohort.repeated_failure}</div>
                <div class="sub">a link failed 2+ times</div>
            </div>
            <div class="card">
                <div class="label">Blocked by points</div>
                <div class="value">{selected.cohort.paywall}</div>
                <div class="sub">potential payers</div>
            </div>
            <div class="card">
                <div class="label">YouTube success rate</div>
                <div class="value">{percent(selected.youtube.successRate)}</div>
                <div class="sub">
                    {selected.youtube.succeeded} ok / {selected.youtube.failed} failed of {selected.youtube.attempts}
                    (all users in window)
                </div>
            </div>
        </div>

        {#if selected.youtube.topErrors.length}
            <div class="errors-line mono">
                YouTube failures:
                {#each selected.youtube.topErrors as item, index}
                    {index ? ", " : ""}{item.code} x{item.count}
                {/each}
                | points blocked {selected.youtube.pointsInsufficient}, too long {selected.youtube.tooLong},
                invalid link {selected.youtube.invalidLink}, cancelled {selected.youtube.cancelled},
                left while queued {selected.youtube.queuedAbandoned ?? 0},
                guided to another flow {selected.youtube.guided ?? 0},
                restricted content {selected.youtube.contentRestricted ?? 0}
            </div>
        {/if}

        <div class="table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>User</th>
                        <th>Category</th>
                        <th>Problem links</th>
                    </tr>
                </thead>
                <tbody>
                    {#each visibleUsers as user (user.userId)}
                        <tr>
                            <td>
                                <a href={downloadsLink(user.email)}>{user.email || "-"}</a>
                                <div class="sub mono">#{user.userId} / registered {formatDate(user.registeredAt)}</div>
                                <div class="sub mono">points {user.points} / successes {user.successCount}</div>
                            </td>
                            <td>
                                <span class={`badge badge-${user.category}`}>{CATEGORY_LABELS[user.category]}</span>
                                {#if user.youtube}<div class="sub mono">youtube</div>{/if}
                            </td>
                            <td>
                                {#each user.groups.slice(0, 3) as group, groupIndex}
                                    {@const copyKey = `${user.userId}:${groupIndex}`}
                                    <div class="group">
                                        <div class="url-row">
                                            <span class="mono service">{group.service || "-"} /</span>
                                            <a class="mono url" href={group.url} target="_blank" rel="noreferrer noopener nofollow" title={group.url}>{group.url}</a>
                                            <button type="button" class="copy-btn" class:copied={copiedKey === copyKey} title="Copy URL" on:click={() => copy(copyKey, group.url)}>
                                                {copiedKey === copyKey ? "copied" : "copy"}
                                            </button>
                                        </div>
                                        <div class="sub mono">{group.attempts} attempts: {classSummary(group.classes)}</div>
                                        {#if group.errorCodes.length || group.workerStages.length}
                                            <div class="sub mono">{[...group.errorCodes, ...group.workerStages].join(" / ")}</div>
                                        {/if}
                                        <div class="sub mono">last {formatDate(group.lastAt)} / {group.requestIds[0] || "-"}</div>
                                    </div>
                                {/each}
                            </td>
                        </tr>
                    {:else}
                        <tr><td colspan="3" class="muted">No flagged users.</td></tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}
</div>

<style>
    .problems-page { display: flex; flex-direction: column; gap: 14px; padding: 16px; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .toolbar h2 { margin: 0 12px 0 0; font-size: 1.2rem; }
    select, button { font: inherit; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--input-border); background: var(--popup-bg); color: var(--text); }
    button { cursor: pointer; }
    .check { display: inline-flex; align-items: center; gap: 6px; }
    .error { color: #be2d2d; }
    .muted { color: var(--gray); }
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
    .card { border: 1px solid var(--input-border); border-radius: 10px; padding: 12px; background: var(--popup-bg); }
    .card .label { font-size: 0.85rem; color: var(--gray); }
    .card .value { font-size: 1.6rem; font-weight: 700; margin-top: 4px; }
    .card.bad .value { color: #be2d2d; }
    .card.warn .value { color: #8a6500; }
    .errors-line { font-size: 0.85rem; color: var(--gray); }
    .table-wrap { overflow: auto; border: 1px solid var(--input-border); border-radius: 10px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; vertical-align: top; padding: 10px 12px; border-bottom: 1px solid var(--input-border); }
    th { font-size: 0.8rem; text-transform: uppercase; }
    .sub { margin-top: 4px; font-size: 0.8rem; color: var(--gray); }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    td, td * { user-select: text; -webkit-user-select: text; }
    .url-row { display: flex; align-items: center; gap: 6px; max-width: 640px; }
    .service { flex: none; color: var(--gray); }
    .url { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .copy-btn { flex: none; padding: 1px 8px; font-size: 0.75rem; border-radius: 6px; cursor: copy; }
    .copy-btn.copied { color: #12824b; border-color: #12824b; }
    .group + .group { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--input-border); }
    .badge { display: inline-flex; padding: 2px 8px; border-radius: 999px; font-size: 0.8rem; font-weight: 600; }
    .badge-download_failed { background: rgba(190, 45, 45, 0.14); color: #be2d2d; }
    .badge-repeated_failure { background: rgba(170, 120, 0, 0.16); color: #8a6500; }
    .badge-paywall { background: rgba(40, 100, 190, 0.14); color: #2864be; }
</style>
