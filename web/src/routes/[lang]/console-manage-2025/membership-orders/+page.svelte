<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { page } from "$app/stores";
    import { auth } from "$lib/api/social";
    import { currentApiURL } from "$lib/api/api-url";
    import { copyText } from "$lib/admin/copy-text";
    import BuyMeACoffeeFeedbackSummary from "$lib/payments/BuyMeACoffeeFeedbackSummary.svelte";

    type OrderUser = {
        primary_email: string | null;
        full_name: string | null;
        avatar_url: string | null;
    };

    type MembershipOrder = {
        id: number;
        user_id: number;
        provider: string;
        product_key: string;
        plan_key: string;
        duration_days: number;
        amount_fen: number;
        currency: string;
        out_trade_no: string;
        status: string;
        paid_at: number | string | null;
        created_at: number | string;
        user?: OrderUser;
        provider_data?: Record<string, unknown> | null;
    };

    type SortKey = "created_at" | "paid_at" | "status" | "duration_days";
    type SortOrder = "asc" | "desc";

    let orders: MembershipOrder[] = [];
    let loading = true;
    let error = "";
    let search = "";
    let status = "";
    let provider = "";
    let pageNum = 1;
    let limit = 20;
    let total = 0;
    let pages = 0;
    let sort: SortKey = "created_at";
    let order: SortOrder = "desc";
    let copiedEmailOrderId: number | null = null;
    let copiedEmailTimeout: ReturnType<typeof setTimeout> | null = null;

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
        await loadOrders();
    });

    function formatDate(ts: number | string | null | undefined) {
        if (ts == null) return "-";
        const raw = typeof ts === "string" ? Number.parseInt(ts, 10) : ts;
        if (!Number.isFinite(raw)) return "-";
        const date = new Date(raw < 1e12 ? raw * 1000 : raw);
        if (Number.isNaN(date.getTime())) return "-";
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }

    const formatAmount = (amountFen: number, currency: string) =>
        currency === "CNY" ? `¥${(amountFen / 100).toFixed(2)}` : `${(amountFen / 100).toFixed(2)} ${currency}`;

    const planLabel = (order: MembershipOrder) =>
        order.plan_key === "member_1day"
            ? "1天会员"
            :
        order.plan_key === "member_3day" ||
        order.plan_key === "member_3day_crypto"
            ? "3天会员"
            : order.plan_key === "member_weekly"
            ? "7天会员"
            : order.plan_key === "member_monthly" ||
                order.plan_key === "member_monthly_crypto"
            ? "月会员"
            : order.plan_key === "member_yearly" ||
                order.plan_key === "member_yearly_crypto"
              ? "年会员"
              : order.plan_key;

    let copiedUserIdOrderId: number | null = null;
    let copiedUserIdTimeout: ReturnType<typeof setTimeout> | null = null;

    async function handleCopyUserId(orderId: number, userId: number | string | null | undefined) {
        if (!(await copyText(String(userId ?? "")))) return;
        copiedUserIdOrderId = orderId;
        if (copiedUserIdTimeout) clearTimeout(copiedUserIdTimeout);
        copiedUserIdTimeout = setTimeout(() => {
            copiedUserIdOrderId = null;
            copiedUserIdTimeout = null;
        }, 1500);
    }

    async function handleCopyEmail(orderId: number, email: string | null | undefined) {
        const ok = await copyText(email ?? "");
        if (!ok) return;

        copiedEmailOrderId = orderId;
        if (copiedEmailTimeout) clearTimeout(copiedEmailTimeout);
        copiedEmailTimeout = setTimeout(() => {
            copiedEmailOrderId = null;
            copiedEmailTimeout = null;
        }, 1500);
    }

    async function loadOrders() {
        loading = true;
        error = "";
        try {
            const token = getToken();
            if (!token) {
                goto(`/${lang}/console-manage-2025`);
                return;
            }

            const params = new URLSearchParams({
                page: String(pageNum),
                limit: String(limit),
                sort,
                order,
            });
            if (search.trim()) params.set("search", search.trim());
            if (status) params.set("status", status);
            if (provider) params.set("provider", provider);

            const response = await fetch(
                `${currentApiURL()}/user/admin/membership-orders?${params.toString()}`,
                { headers: { Authorization: `Bearer ${token}` } },
            );
            if (response.status === 401) {
                auth.logout();
                goto(`/${lang}/console-manage-2025`);
                return;
            }
            const data = await response.json().catch(() => ({}));
            if (!response.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "加载失败");
            }
            orders = Array.isArray(data?.data?.orders) ? data.data.orders : [];
            const pagination = data?.data?.pagination || {};
            total = pagination.total ?? 0;
            pages = pagination.pages ?? 0;
            pageNum = pagination.page ?? pageNum;
            limit = pagination.limit ?? limit;
        } catch (cause) {
            orders = [];
            error = cause instanceof Error ? cause.message : "网络错误";
        } finally {
            loading = false;
        }
    }

    async function applyFilters() {
        pageNum = 1;
        await loadOrders();
    }

    async function goToPage(next: number) {
        if (loading || next < 1 || (pages && next > pages)) return;
        pageNum = next;
        await loadOrders();
    }

    const getAriaSort = (key: SortKey) =>
        sort === key ? (order === "asc" ? "ascending" : "descending") : "none";

    const getSortIcon = (key: SortKey) =>
        sort !== key ? "⇅" : order === "asc" ? "↑" : "↓";

    async function handleSort(nextSort: SortKey) {
        if (loading) return;
        if (sort === nextSort) {
            order = order === "asc" ? "desc" : "asc";
        } else {
            sort = nextSort;
            order = nextSort === "status" ? "asc" : "desc";
        }
        pageNum = 1;
        await loadOrders();
    }
</script>

<svelte:head>
    <title>会员订单 - 管理后台</title>
</svelte:head>

<div class="admin-container">
    <header class="admin-header">
        <h1>会员订单</h1>
    </header>

    <div class="toolbar">
        <div class="search">
            <input
                type="text"
                placeholder="搜索订单号 / 邮箱 / 姓名 / 套餐"
                bind:value={search}
                on:keydown={(event) => event.key === "Enter" && applyFilters()}
            />
            <button class="btn-primary" on:click={applyFilters}>搜索</button>
            <label class="filter">
                <span>状态</span>
                <select bind:value={status} on:change={applyFilters} disabled={loading}>
                    <option value="">全部</option>
                    <option value="CREATED">CREATED</option>
                    <option value="PAID">PAID</option>
                    <option value="FAILED">FAILED</option>
                    <option value="REFUNDED">REFUNDED</option>
                    <option value="CLOSED">CLOSED</option>
                </select>
            </label>
            <label class="filter">
                <span>渠道</span>
                <select bind:value={provider} on:change={applyFilters} disabled={loading}>
                    <option value="">全部</option>
                    <option value="wechat">wechat</option>
                    <option value="nowpayments">nowpayments</option>
                </select>
            </label>
        </div>

        <div class="pager">
            <span class="meta">共 {total} 单</span>
            <label class="filter">
                <span>每页</span>
                <select bind:value={limit} on:change={applyFilters} disabled={loading}>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                </select>
            </label>
            <button class="btn-secondary" disabled={loading || pageNum <= 1} on:click={() => goToPage(pageNum - 1)}>上一页</button>
            <span class="meta">{total === 0 ? "0 / 0" : `${pageNum} / ${pages}`}</span>
            <button class="btn-secondary" disabled={loading || !pages || pageNum >= pages} on:click={() => goToPage(pageNum + 1)}>下一页</button>
        </div>
    </div>

    {#if error}
        <div class="error-message">{error}</div>
    {:else if loading}
        <div class="loading">加载中...</div>
    {:else if orders.length === 0}
        <div class="empty">暂无会员订单</div>
    {:else}
        <div class="table-wrap">
            <table>
                <colgroup>
                    <col class="id-col" />
                    <col class="user-col" />
                    <col class="plan-col" />
                    <col class="duration-col" />
                    <col class="status-col" />
                    <col class="amount-col" />
                    <col class="provider-col" />
                    <col class="order-col" />
                    <col class="time-col" />
                    <col class="time-col" />
                </colgroup>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th class="user-column">用户</th>
                        <th>套餐</th>
                        <th aria-sort={getAriaSort("duration_days")} class="sortable"><button class="sort-trigger" on:click={() => handleSort("duration_days")}>期限 <span class="sort-indicator">{getSortIcon("duration_days")}</span></button></th>
                        <th aria-sort={getAriaSort("status")} class="sortable"><button class="sort-trigger" on:click={() => handleSort("status")}>状态 <span class="sort-indicator">{getSortIcon("status")}</span></button></th>
                        <th>金额</th>
                        <th>渠道</th>
                        <th>订单号</th>
                        <th aria-sort={getAriaSort("paid_at")} class="sortable"><button class="sort-trigger" on:click={() => handleSort("paid_at")}>支付时间 <span class="sort-indicator">{getSortIcon("paid_at")}</span></button></th>
                        <th aria-sort={getAriaSort("created_at")} class="sortable"><button class="sort-trigger" on:click={() => handleSort("created_at")}>创建时间 <span class="sort-indicator">{getSortIcon("created_at")}</span></button></th>
                    </tr>
                </thead>
                <tbody>
                    {#each orders as item (item.id)}
                        <tr>
                            <td class="mono">{item.id}</td>
                            <td class="user-column">
                                {#if item.user?.primary_email}
                                    <div class="email-cell">
                                        <span
                                            class="user-email mono selectable"
                                            title={item.user.primary_email}
                                        >
                                            {item.user.primary_email}
                                        </span>
                                        <button
                                            class="btn-secondary btn-copy"
                                            class:copied={copiedEmailOrderId === item.id}
                                            type="button"
                                            title="Copy email"
                                            aria-label="Copy email"
                                            on:click={() =>
                                                handleCopyEmail(
                                                    item.id,
                                                    item.user?.primary_email,
                                                )}
                                        >
                                            {copiedEmailOrderId === item.id ? "Copied" : "Copy"}
                                        </button>
                                    </div>
                                {:else}
                                    <div class="user-email mono">-</div>
                                {/if}
                                <div class="sub user-details" title={item.user?.full_name || ""}><button type="button" class="user-id-copy mono" class:copied={copiedUserIdOrderId === item.id} title="复制用户 ID" on:click={() => handleCopyUserId(item.id, item.user_id)}>{copiedUserIdOrderId === item.id ? "已复制" : `#${item.user_id}`}</button> · {item.user?.full_name || "-"}</div>
                            </td>
                            <td>{planLabel(item)}</td>
                            <td class="mono">{item.duration_days} 天</td>
                            <td>
                                <div class="status-content">
                                <span class={`status status-${item.status.toLowerCase()}`}>{item.status}</span>
                                {#if item.provider === "buymeacoffee"}
                                    <BuyMeACoffeeFeedbackSummary feedback={item.provider_data?.bmc_feedback} />
                                {/if}
                                </div>
                            </td>
                            <td class="mono">{formatAmount(item.amount_fen, item.currency)}</td>
                            <td class="mono">{item.provider}{#if item.provider_data?.country}<div style="font-size:.75rem;opacity:.7" title="cf-ipcountry">{item.provider_data.country}</div>{/if}</td>
                            <td class="mono selectable"><span class="order-number" title={item.out_trade_no}>{item.out_trade_no}</span></td>
                            <td class="mono">{formatDate(item.paid_at)}</td>
                            <td class="mono">{formatDate(item.created_at)}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}
</div>

<style>
    .admin-container { width: 100%; max-width: 1500px; margin: 0; padding: calc(var(--padding) * 2); }
    .admin-header { margin-bottom: calc(var(--padding) * 1.5); }
    .admin-header h1 { margin: 0; color: var(--text); font-size: 1.8rem; font-weight: 800; }
    button { padding: 10px 14px; border: none; border-radius: var(--border-radius); font-size: 0.85rem; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-primary { background: var(--accent); color: var(--white); }
    .btn-primary:hover:not(:disabled) { background: var(--accent-hover); }
    .btn-secondary { background: var(--button); color: var(--text); box-shadow: var(--button-box-shadow); }
    .btn-secondary:hover:not(:disabled) { background: var(--button-hover); }
    .toolbar { display: flex; justify-content: space-between; align-items: center; gap: var(--padding); flex-wrap: wrap; margin-bottom: var(--padding); }
    .search { display: flex; align-items: center; gap: calc(var(--padding) / 2); flex: 1; min-width: 320px; flex-wrap: wrap; }
    .pager { display: flex; align-items: center; gap: calc(var(--padding) / 2); flex-wrap: wrap; justify-content: flex-end; }
    input { min-width: 270px; flex: 1; padding: 10px 12px; border: none; border-radius: var(--border-radius); background: var(--button); color: var(--text); box-shadow: var(--button-box-shadow); font-family: "IBM Plex Mono", monospace; }
    input:focus { outline: none; background: var(--button-hover); box-shadow: 0 0 0 2px var(--blue) inset; }
    .filter { display: inline-flex; align-items: center; gap: 6px; color: var(--subtext); font-size: 0.85rem; white-space: nowrap; }
    .filter select { padding: 8px 10px; border: none; border-radius: var(--border-radius); background: var(--button); color: var(--text); box-shadow: var(--button-box-shadow); }
    .meta, .sub { color: var(--subtext); font-size: 0.85rem; }
    .table-wrap { overflow-x: auto; border-radius: var(--border-radius); background: var(--popup-bg); box-shadow: 0 0 0 1.5px var(--popup-stroke) inset; }
    table { width: 100%; min-width: 1360px; border-collapse: collapse; table-layout: fixed; }
    .id-col { width: 52px; }
    .user-col { width: 248px; }
    .plan-col { width: 80px; }
    .duration-col { width: 80px; }
    .status-col { width: 132px; }
    .amount-col { width: 96px; }
    .provider-col { width: 126px; }
    .order-col { width: 132px; }
    .time-col { width: 165px; }
    .status-content { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
    .status-content :global(summary) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .status-content :global(details[open] summary) { white-space: normal; }
    .order-number { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    thead th { padding: 12px 14px; border-bottom: 1px solid var(--popup-stroke); text-align: left; color: var(--subtext); font-size: 0.8rem; font-weight: 700; white-space: nowrap; }
    tbody td { padding: 12px 14px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); text-align: left; color: var(--text); font-size: 0.9rem; white-space: nowrap; }
    tbody tr:hover td { background: rgba(255, 255, 255, 0.03); }
    .sort-trigger { all: unset; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: inherit; font: inherit; }
    .sort-trigger:hover { color: var(--text); }
    .sort-indicator { width: 1.2em; text-align: center; font-size: 0.85em; opacity: 0.9; }
    th[aria-sort="none"] .sort-indicator { opacity: 0.5; }
    .mono { font-family: "IBM Plex Mono", monospace; }
    .selectable { user-select: text; -webkit-user-select: text; cursor: text; }
    .user-column { width: 220px; min-width: 220px; max-width: 220px; }
    .email-cell { display: flex; width: 220px; align-items: center; gap: 8px; margin-bottom: 0.2rem; }
    .user-email { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .email-cell .user-email { flex: 1; }
    .user-details { width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .btn-copy { flex-shrink: 0; padding: 5px 8px; border-radius: 6px; font-size: 0.72rem; line-height: 1; }
    .btn-copy.copied { color: #12824b; background: rgba(18, 130, 75, 0.14); }
    .status { display: inline-flex; padding: 0.2rem 0.5rem; border-radius: 999px; font-weight: 600; font-size: 0.78rem; }
    .status-paid { color: #12824b; background: rgba(18, 130, 75, 0.14); }
    .status-created { color: #9a6600; background: rgba(188, 129, 0, 0.14); }
    .status-failed, .status-refunded, .status-closed { color: #b23b3b; background: rgba(178, 59, 59, 0.14); }
    .loading, .empty { padding: calc(var(--padding) * 3); text-align: center; color: var(--subtext); }
    .error-message { padding: var(--padding); margin-bottom: var(--padding); border-radius: var(--border-radius); background: var(--red); color: var(--white); }
    @media (max-width: 800px) { .admin-container { padding: var(--padding); } input { min-width: 100%; } }

    .user-id-copy {
        font: inherit;
        color: inherit;
        background: none;
        border: 0;
        padding: 0 0.15rem;
        border-radius: 4px;
        cursor: copy;
        user-select: text;
        -webkit-user-select: text;
    }
    .user-id-copy:hover { background: rgba(130, 181, 45, 0.16); }
    .user-id-copy.copied { color: #12824b; }
</style>
