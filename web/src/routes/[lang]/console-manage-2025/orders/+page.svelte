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

    type CreditOrder = {
        id: number;
        user_id: number;
        clerk_user_id: string;
        provider: string;
        product_key: string;
        points: number;
        amount_fen: number;
        currency: string;
        out_trade_no: string;
        status: string;
        provider_transaction_id: string | null;
        paid_at: number | string | null;
        created_at: number | string;
        updated_at: number | string;
        provider_data?: Record<string, unknown> | null;
        user?: OrderUser;
    };

    let orders: CreditOrder[] = [];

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

    const paymentProgress = (order: CreditOrder) => {
        const data = order.provider_data || {};
        if (order.status === "PAID") return "已付款并入账";
        if (data.bmc_step_help_opened) return "已打开付款帮助";
        if (data.bmc_step_returned) return "已返回本站，尚未入账";
        if (data.bmc_step_checkout_opened) return "已点击站外付款链接";
        if (data.bmc_step_code_copied) return "已复制订单码";
        if (data.bmc_step_code_copy_failed) return "复制失败，可手动复制";
        if (data.bmc_step_order_restored) return "已恢复付款说明";
        return "暂无操作上报";
    };
    let loading = true;
    let error = "";

    let search = "";
    let status = "";
    let provider = "";
    let pageNum = 1;
    let limit = 20;
    let total = 0;
    let pages = 0;

    type PaymentReceipt = {
        transaction_id: string;
        supporter_email: string;
        product_title: string | null;
        amount: string;
        currency: string;
        order_code: string | null;
        review_reason: string | null;
        refunded: boolean;
        first_received_at: number | string;
        credited_order_id: number | null;
        membership_order_id: number | null;
    };
    let receipts: PaymentReceipt[] = [];
    let receiptsError = "";
    let receiptsLoading = false;
    let receiptsPage = 1;
    let receiptsTotal = 0;
    let receiptResolving = false;
    const receiptReason: Record<string, string> = {
        ORDER_CODE_MISSING: "已付款，需要核对账号",
        PAYMENT_EMAIL_MISSING: "付款邮箱缺失或格式错误",
        EMAIL_ACCOUNT_NOT_FOUND: "付款邮箱未匹配到网站账号",
        EMAIL_AMBIGUOUS: "邮箱匹配到多个账号，需要人工确认",
        EMAIL_NOT_VERIFIED: "账号邮箱尚未验证",
        ACCOUNT_DISABLED: "账号已禁用或锁定",
        ACCOUNT_LOOKUP_FAILED: "账号查询暂时失败，等待重试",
        MEMBERSHIP_INCOMPATIBLE: "当前会员权益不兼容，需要人工核对",
        ORDER_PRODUCT_MISMATCH: "付款商品与关联订单不一致",
        BOUND_ACCOUNT_MISMATCH: "付款已关联其他账号",
    };
    async function resolveReceipt(receipt: PaymentReceipt, mode: "grant" | "record_manual") {
        const value = window.prompt("请输入网站用户 ID（可在用户管理页面查询）：");
        if (value === null) return;
        if (!Number.isSafeInteger(Number(value)) || Number(value) <= 0 || !value.trim()) {
            receiptsError = "请输入有效的网站用户 ID。";
            return;
        }
        const amountOverride = receipt.review_reason === "AMOUNT_MISMATCH";
        const message = mode === "grant"
            ? `将付款商品「${receipt.product_title || "未知商品"}」的权益发放给用户 ${value}？仅在尚未人工补发时继续。`
            : `确认用户 ${value} 已经人工收到付款商品「${receipt.product_title || "未知商品"}」的权益？此操作不会增加积分或会员。`;
        const warning = amountOverride ? `\n\n付款金额为 ${receipt.amount} ${receipt.currency}，与商品价格不一致。确认已人工核对并跳过金额校验？` : "";
        if (!window.confirm(message + warning)) return;
        receiptResolving = true;
        receiptsError = "";
        try {
            const res = await fetch(`${currentApiURL()}/user/admin/buymeacoffee-receipts/${encodeURIComponent(receipt.transaction_id)}/resolve`, {
                method: "POST", headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
                body: JSON.stringify({ userId: Number(value), mode, allowAmountMismatch: amountOverride }),
            });
            const data = await res.json();
            if (!res.ok || data.status !== "success") throw new Error(data?.error?.code || "Unable to resolve payment");
            await loadReceipts();
            await loadOrders();
        } catch (e) { receiptsError = e instanceof Error ? e.message : "Unable to resolve payment"; }
        finally { receiptResolving = false; }
    }

    async function loadReceipts(nextPage = receiptsPage) {
        if (receiptsLoading) return;
        receiptsLoading = true;
        receiptsError = "";
        try {
            const res = await fetch(`${currentApiURL()}/user/admin/buymeacoffee-receipts?page=${nextPage}&limit=10`, {
                headers: { Authorization: `Bearer ${getToken()}` },
            });
            const data = await res.json();
            if (!res.ok || data.status !== "success") throw new Error("Unable to load Buy Me a Coffee receipts");
            receipts = data.data.receipts;
            receiptsTotal = data.data.pagination.total;
            receiptsPage = data.data.pagination.page;
        } catch (e) {
            receiptsError = e instanceof Error ? e.message : "Unable to load receipts";
        } finally {
            receiptsLoading = false;
        }
    }

    type SortKey = "created_at" | "paid_at" | "status";
    type SortOrder = "asc" | "desc";

    let sort: SortKey = "created_at";
    let order: SortOrder = "desc";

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
        await loadReceipts();
    });

    function formatDate(ts: number | string | null | undefined) {
        if (ts == null) return "-";
        const raw = typeof ts === "string" ? Number.parseInt(ts, 10) : ts;
        if (!Number.isFinite(raw)) return "-";

        const ms = raw < 1e12 ? raw * 1000 : raw;
        const d = new Date(ms);
        if (Number.isNaN(d.getTime())) return "-";

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }

    const formatAmount = (amountFen: number | null | undefined, currency?: string) => {
        if (amountFen == null || !Number.isFinite(amountFen)) return "-";
        const amount = (amountFen / 100).toFixed(2);
        if (!currency || currency === "CNY") return `¥${amount}`;
        return `${amount} ${currency}`;
    };


    async function loadOrders() {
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
            const normalizedSearch = search.trim();
            if (normalizedSearch) params.set("search", normalizedSearch);
            if (status) params.set("status", status);
            if (provider) params.set("provider", provider);
            params.set("sort", sort);
            params.set("order", order);

            const res = await fetch(
                `${currentApiURL()}/user/admin/orders?${params.toString()}`,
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
                throw new Error(data?.error?.message || "加载失败");
            }

            orders = Array.isArray(data?.data?.orders) ? data.data.orders : [];

            const pagination = data?.data?.pagination || {};
            total = pagination.total ?? 0;
            pages = pagination.pages ?? 0;
            pageNum = pagination.page ?? pageNum;
            limit = pagination.limit ?? limit;
        } catch (e) {
            orders = [];
            error = e instanceof Error ? e.message : "网络错误";
        } finally {
            loading = false;
        }
    }

    async function goToPage(next: number) {
        if (loading) return;
        if (next < 1) return;
        if (pages && next > pages) return;
        pageNum = next;
        await loadOrders();
    }

    async function handleSearch() {
        pageNum = 1;
        await loadOrders();
    }

    async function handleLimitChange(nextLimit: number) {
        limit = nextLimit;
        pageNum = 1;
        await loadOrders();
    }

    async function handleStatusChange(nextStatus: string) {
        status = nextStatus;
        pageNum = 1;
        await loadOrders();
    }

    async function handleProviderChange(nextProvider: string) {
        provider = nextProvider;
        pageNum = 1;
        await loadOrders();
    }

    const getAriaSort = (key: SortKey) => {
        if (sort !== key) return "none";
        return order === "asc" ? "ascending" : "descending";
    };

    const getSortIcon = (key: SortKey) => {
        if (sort !== key) return "⇅";
        return order === "asc" ? "↑" : "↓";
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
        await loadOrders();
    }
</script>

<svelte:head>
    <title>积分订单 - 管理后台</title>
</svelte:head>

<div class="admin-container">
    <header class="admin-header">
        <h1>积分订单</h1>
    </header>

    <div class="toolbar">
        <div class="search">
            <input
                type="text"
                placeholder="搜索订单号 / 邮箱 / 姓名"
                bind:value={search}
                on:keydown={(e) => e.key === "Enter" && handleSearch()}
            />
            <button class="btn-primary" on:click={handleSearch}>搜索</button>

            <label class="filter">
                <span>状态</span>
                <select
                    bind:value={status}
                    on:change={() => void handleStatusChange(status)}
                    disabled={loading}
                >
                    <option value="">全部</option>
                    <option value="CREATED">CREATED</option>
                    <option value="PAID">PAID</option>
                    <option value="FAILED">FAILED</option>
                    <option value="CLOSED">CLOSED</option>
                </select>
            </label>

            <label class="filter">
                <span>渠道</span>
                <select
                    bind:value={provider}
                    on:change={() => void handleProviderChange(provider)}
                    disabled={loading}
                >
                    <option value="">全部</option>
                    <option value="wechat">wechat</option>
                </select>
            </label>
        </div>

        <div class="pager">
            <span class="meta">共 {total} 单</span>
            <label class="limit">
                <span>每页</span>
                <select bind:value={limit} on:change={() => handleLimitChange(limit)}>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                </select>
            </label>
            <button
                class="btn-secondary"
                disabled={loading || pageNum <= 1}
                on:click={() => goToPage(pageNum - 1)}
                >上一页</button
            >
            <span class="meta">
                {#if total === 0}
                    0 / 0
                {:else}
                    {pageNum} / {pages}
                {/if}
            </span>
            <button
                class="btn-secondary"
                disabled={loading || (pages ? pageNum >= pages : true)}
                on:click={() => goToPage(pageNum + 1)}
                >下一页</button
            >
        </div>
    </div>

    {#if error}
        <div class="error-message">{error}</div>
    {/if}

    <details>
        <summary>Buy Me a Coffee：待核对付款 / 退款 ({receiptsTotal})</summary>
        <p>这里只显示已收到回调但尚未入账的付款，以及需要核对的退款。CREATED 不等于未付款。此列表不包含未收到回调的历史交易；请同时核对平台账单。</p>
        <button class="btn-secondary" disabled={receiptsLoading} on:click={() => loadReceipts()}>刷新</button>
        {#if receiptsError}<p role="alert" class="error-message">{receiptsError}</p>{/if}
        {#if receipts.length}
            <div class="table-wrap">
                <table>
                    <thead><tr><th>平台交易号</th><th>付款邮箱</th><th>金额</th><th>订单码</th><th>核对原因</th><th>首次回调</th><th>处理</th></tr></thead>
                    <tbody>
                        {#each receipts as receipt (receipt.transaction_id)}
                            <tr>
                                <td class="mono selectable">{receipt.transaction_id}</td>
                                <td class="selectable">{receipt.supporter_email || "-"}</td>
                                <td>{receipt.amount} {receipt.currency}</td>
                                <td class="mono selectable">{receipt.order_code || "未提交"}</td>
                                <td>{receipt.refunded ? `退款待核对${receipt.credited_order_id ? `（积分订单 ${receipt.credited_order_id}）` : receipt.membership_order_id ? `（会员订单 ${receipt.membership_order_id}）` : ""}` : receiptReason[receipt.review_reason || ""] || receipt.review_reason || "已付款，尚未入账或开通"}</td>
                                <td>{formatDate(receipt.first_received_at)}</td>
                                <td>{#if !receipt.refunded}
                                    <button class="btn-secondary" disabled={receiptResolving} on:click={() => resolveReceipt(receipt, "grant")}>补发权益</button>
                                    <button class="btn-secondary" disabled={receiptResolving} on:click={() => resolveReceipt(receipt, "record_manual")}>登记已人工补发</button>
                                {/if}</td>
                            </tr>
                        {/each}
                    </tbody>
                </table>
            </div>
            <button class="btn-secondary" disabled={receiptsLoading || receiptsPage <= 1} on:click={() => loadReceipts(receiptsPage - 1)}>上一页</button>
            <span>{receiptsPage} / {Math.ceil(receiptsTotal / 10)}</span>
            <button class="btn-secondary" disabled={receiptsLoading || receiptsPage * 10 >= receiptsTotal} on:click={() => loadReceipts(receiptsPage + 1)}>下一页</button>
        {:else if !receiptsLoading && !receiptsError}
            <p>暂无待核对的回调付款。</p>
        {/if}
    </details>

    {#if loading}
        <div class="loading">加载中...</div>
    {:else if orders.length === 0}
        <div class="empty">暂无订单</div>
    {:else}
        <div class="table-wrap">
            <table class="orders-table">
                <colgroup>
                    <col class="col-id" />
                    <col class="col-user" />
                    <col class="col-product" />
                    <col class="col-status" />
                    <col class="col-points" />
                    <col class="col-amount" />
                    <col class="col-provider" />
                    <col class="col-order-number" />
                    <col class="col-paid-at" />
                    <col class="col-created-at" />
                </colgroup>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>用户</th>
                        <th>商品</th>
                        <th aria-sort={getAriaSort("status")} class="sortable">
                            <button
                                type="button"
                                class="sort-trigger"
                                aria-label="按状态排序"
                                disabled={loading}
                                on:click={() => handleSort("status")}
                            >
                                状态
                                <span class="sort-indicator" aria-hidden="true"
                                    >{getSortIcon("status")}</span
                                >
                            </button>
                        </th>
                        <th>积分</th>
                        <th>金额</th>
                        <th>渠道</th>
                        <th>订单号</th>
                        <th aria-sort={getAriaSort("paid_at")} class="sortable">
                            <button
                                type="button"
                                class="sort-trigger"
                                aria-label="按支付时间排序"
                                disabled={loading}
                                on:click={() => handleSort("paid_at")}
                            >
                                支付时间
                                <span class="sort-indicator" aria-hidden="true"
                                    >{getSortIcon("paid_at")}</span
                                >
                            </button>
                        </th>
                        <th aria-sort={getAriaSort("created_at")} class="sortable">
                            <button
                                type="button"
                                class="sort-trigger"
                                aria-label="按创建时间排序"
                                disabled={loading}
                                on:click={() => handleSort("created_at")}
                            >
                                创建时间
                                <span class="sort-indicator" aria-hidden="true"
                                    >{getSortIcon("created_at")}</span
                                >
                            </button>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {#each orders as o (o.id)}
                        <tr>
                            <td class="mono">{o.id}</td>
                            <td>
                                <div class="user-cell">
                                    {#if o.user?.avatar_url}
                                        <img
                                            class="avatar"
                                            src={o.user.avatar_url}
                                            alt={o.user?.full_name ||
                                                o.user?.primary_email ||
                                                "用户"}
                                        />
                                    {:else}
                                        <div class="avatar placeholder">
                                            {(o.user?.full_name ||
                                                o.user?.primary_email ||
                                                "U")
                                                ?.charAt(0)
                                                ?.toUpperCase() || "U"}
                                        </div>
                                    {/if}
                                    <div class="user-meta">
                                        <div
                                            class="name email mono selectable"
                                            title={o.user?.primary_email || ""}
                                        >
                                            {o.user?.primary_email || "-"}
                                        </div>
                                        <div class="sub">
                                            <button type="button" class="user-id-copy mono" class:copied={copiedUserIdOrderId === o.id} title="复制用户 ID" on:click={() => handleCopyUserId(o.id, o.user_id)}>{copiedUserIdOrderId === o.id ? "已复制" : `#${o.user_id}`}</button> · {o.user?.full_name || "-"}
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <span
                                    class="mono selectable product-key"
                                    title={o.product_key}>{o.product_key}</span
                                >
                            </td>
                            <td>
                                <span
                                    class={`status-badge status-${String(
                                        o.status || "",
                                    ).toLowerCase()}`}
                                    >{o.status}</span
                                >
                                {#if o.provider === "buymeacoffee"}
                                    <div class="sub" title="浏览器操作记录；点击链接不代表收银台已加载或付款成功。旧订单和上报失败可能没有记录。">
                                        {paymentProgress(o)}
                                    </div>
                                    {#if o.provider_data?.bmc_step_status_check_failed}
                                        <div class="sub">曾发生状态查询失败</div>
                                    {/if}
                                    <BuyMeACoffeeFeedbackSummary feedback={o.provider_data?.bmc_feedback} />
                                {/if}
                            </td>
                            <td class="mono">{o.points}</td>
                            <td class="mono">{formatAmount(o.amount_fen, o.currency)}</td>
                            <td class="mono">{o.provider}{#if o.provider_data?.country}<div style="font-size:.75rem;opacity:.7" title="cf-ipcountry">{o.provider_data.country}</div>{/if}</td>
                            <td>
                                <div class="order-no-cell">
                                     <span
                                         class="mono selectable order-no"
                                         title={o.out_trade_no}
                                         >{o.out_trade_no}</span
                                     >
                                 </div>
                             </td>
                            <td class="mono">{formatDate(o.paid_at)}</td>
                            <td class="mono date-cell">{formatDate(o.created_at)}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}
</div>

<style>
    .admin-container {
        width: 100%;
        max-width: 1400px;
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
    }

    button {
        padding: 10px 14px;
        border: none;
        border-radius: var(--border-radius);
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
    }

    .btn-primary {
        background: var(--accent);
        color: var(--white);
    }

    .btn-primary:hover:not(:disabled) {
        background: var(--accent-hover);
    }

    .btn-secondary {
        background: var(--button);
        color: var(--text);
        box-shadow: var(--button-box-shadow);
    }

    .btn-secondary:hover:not(:disabled) {
        background: var(--button-hover);
    }

    button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--padding);
        flex-wrap: wrap;
        margin-bottom: var(--padding);
    }

    .search {
        display: flex;
        gap: calc(var(--padding) / 2);
        align-items: center;
        flex: 1;
        min-width: 320px;
        flex-wrap: wrap;
    }

    .search input {
        flex: 1;
        min-width: 240px;
        padding: 10px 12px;
        border: none;
        border-radius: var(--border-radius);
        background: var(--button);
        color: var(--text);
        box-shadow: var(--button-box-shadow);
        font-family: "IBM Plex Mono", monospace;
        font-size: 0.9rem;
    }

    .search input:focus {
        outline: none;
        background: var(--button-hover);
        box-shadow: 0 0 0 2px var(--blue) inset;
    }

    .filter {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--subtext);
        font-size: 0.85rem;
        white-space: nowrap;
    }

    .filter select {
        padding: 8px 10px;
        border: none;
        border-radius: var(--border-radius);
        background: var(--button);
        color: var(--text);
        box-shadow: var(--button-box-shadow);
    }

    .pager {
        display: flex;
        align-items: center;
        gap: calc(var(--padding) / 2);
        flex-wrap: wrap;
        justify-content: flex-end;
    }

    .meta {
        color: var(--subtext);
        font-size: 0.85rem;
        white-space: nowrap;
    }

    .limit {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--subtext);
        font-size: 0.85rem;
    }

    .limit select {
        padding: 8px 10px;
        border: none;
        border-radius: var(--border-radius);
        background: var(--button);
        color: var(--text);
        box-shadow: var(--button-box-shadow);
    }

    .error-message {
        background: var(--red);
        color: var(--white);
        padding: var(--padding);
        border-radius: var(--border-radius);
        margin-bottom: var(--padding);
    }

    .loading,
    .empty {
        text-align: center;
        padding: calc(var(--padding) * 3);
        color: var(--subtext);
    }

    .table-wrap {
        overflow-x: auto;
        border-radius: var(--border-radius);
        background: var(--popup-bg);
        box-shadow: 0 0 0 1.5px var(--popup-stroke) inset;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        min-width: 1312px;
    }

    .col-id {
        width: 54px;
    }

    .col-user {
        width: 280px;
    }

    .col-product {
        width: 120px;
    }

    .col-status {
        width: 104px;
    }

    .col-points {
        width: 72px;
    }

    .col-amount {
        width: 80px;
    }

    .col-provider {
        width: 124px;
    }

    .col-order-number {
        width: 180px;
    }

    .col-paid-at {
        width: 126px;
    }

    .col-created-at {
        width: 172px;
    }

    thead th {
        text-align: left;
        font-size: 0.8rem;
        color: var(--subtext);
        font-weight: 700;
        padding: 12px 14px;
        border-bottom: 1px solid var(--popup-stroke);
        background: var(--popup-bg);
        position: sticky;
        top: 0;
        z-index: 1;
    }

    th.sortable {
        white-space: nowrap;
    }

    th[aria-sort="ascending"],
    th[aria-sort="descending"] {
        color: var(--text);
    }

    .sort-trigger {
        all: unset;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        color: inherit;
        font: inherit;
    }

    .sort-trigger:hover:not(:disabled) {
        color: var(--text);
    }

    .sort-trigger:focus-visible {
        outline: 2px solid var(--blue);
        outline-offset: 2px;
        border-radius: 6px;
    }

    .sort-trigger:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }

    .sort-indicator {
        width: 1.2em;
        text-align: center;
        font-size: 0.85em;
        opacity: 0.9;
    }

    th[aria-sort="none"] .sort-indicator {
        opacity: 0.5;
    }

    tbody td {
        padding: 12px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        color: var(--text);
        font-size: 0.9rem;
        vertical-align: middle;
    }

    tbody tr:hover td {
        background: rgba(255, 255, 255, 0.03);
    }

    .mono {
        font-family: "IBM Plex Mono", monospace;
    }

    .selectable {
        user-select: text;
        -webkit-user-select: text;
        cursor: text;
    }

    .user-cell {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
    }

    .avatar {
        width: 34px;
        height: 34px;
        border-radius: 999px;
        object-fit: cover;
        flex: 0 0 auto;
        background: var(--button);
        box-shadow: var(--button-box-shadow);
    }

    .avatar.placeholder {
        display: grid;
        place-items: center;
        font-weight: 800;
        color: var(--text);
    }

    .user-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .name {
        font-weight: 700;
        color: var(--text);
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 360px;
    }

    .sub {
        color: var(--subtext);
        font-size: 0.78rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 360px;
    }

    .status-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 900;
        letter-spacing: 0.2px;
        border: 1px solid rgba(0, 0, 0, 0.08);
        background: rgba(0, 0, 0, 0.06);
        color: var(--white);
        white-space: nowrap;
    }

    .product-key {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .status-created {
        border-color: #1d4ed8;
        background: #2563eb;
    }

    .status-paid {
        border-color: #15803d;
        background: #16a34a;
    }

    .status-failed {
        border-color: #b91c1c;
        background: #dc2626;
    }

    .status-closed {
        border-color: #475569;
        background: #64748b;
    }

    .order-no-cell {
        display: flex;
        align-items: center;
        min-width: 0;
        max-width: 100%;
    }

    .order-no {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .date-cell {
        white-space: nowrap;
    }

    @media screen and (max-width: 768px) {
        .admin-container {
            padding: var(--padding);
        }

        .toolbar {
            align-items: stretch;
        }

        .pager {
            justify-content: flex-start;
        }
    }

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
