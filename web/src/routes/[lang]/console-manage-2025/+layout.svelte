<script lang="ts">
    import { page } from "$app/stores";
    import { goto } from "$app/navigation";
    import { onDestroy, onMount } from "svelte";

    import { auth } from "$lib/api/social";

    import PageNavSection from "$components/subnav/PageNavSection.svelte";
    import PageNavTab from "$components/subnav/PageNavTab.svelte";

    import IconUserCircle from "@tabler/icons-svelte/IconUserCircle.svelte";
    import IconVideo from "@tabler/icons-svelte/IconVideo.svelte";
    import IconUsersGroup from "@tabler/icons-svelte/IconUsersGroup.svelte";
    import IconCoin from "@tabler/icons-svelte/IconCoin.svelte";
    import IconDownload from "@tabler/icons-svelte/IconDownload.svelte";
import IconBug from "@tabler/icons-svelte/IconBug.svelte";
import IconFolder from "@tabler/icons-svelte/IconFolder.svelte";
import IconLogout from "@tabler/icons-svelte/IconLogout.svelte";
import IconServer2 from "@tabler/icons-svelte/IconServer2.svelte";
import IconSpeakerphone from "@tabler/icons-svelte/IconSpeakerphone.svelte";
import IconCat from "@tabler/icons-svelte/IconCat.svelte";
import IconBulb from "@tabler/icons-svelte/IconBulb.svelte";
import IconDatabase from "@tabler/icons-svelte/IconDatabase.svelte";
import IconFlag from "@tabler/icons-svelte/IconFlag.svelte";

    $: lang = $page.params.lang;
    $: pathname = $page.url.pathname;
    $: isLoginPage =
        pathname === `/${lang}/console-manage-2025` ||
        pathname === `/${lang}/console-manage-2025/`;

    let unprocessedFeedback = 0;
    let pendingChatReports = 0;
    let pendingPromotions = false;
    let promotionRequestVersion = 0;
    let feedbackStatsTimer: ReturnType<typeof setInterval> | null = null;

    const loadFeedbackStats = async () => {
        if (isLoginPage || typeof window === "undefined") return;
        const token = window.localStorage.getItem("admin_token");
        if (!token) return;

        try {
            const { currentApiURL } = await import("$lib/api/api-url");
            const res = await fetch(`${currentApiURL()}/user/admin/feedback/stats`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success") return;
            const count = Number(data?.data?.unprocessed);
            unprocessedFeedback =
                Number.isFinite(count) && count > 0 ? count : 0;
            const reportRes = await fetch(`${currentApiURL()}/user/admin/random-chat-reports/stats`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const reportData = await reportRes.json().catch(() => ({}));
            const reportCount = Number(reportData?.data?.pending);
            if (reportRes.ok && reportData?.status === "success") {
                pendingChatReports = Number.isFinite(reportCount) && reportCount > 0 ? reportCount : 0;
            }
        } catch {
            // Keep the last known count during transient failures.
        }
    };

    const handleStatsRefresh = () => void loadFeedbackStats();

    const loadPromotionStats = async () => {
        if (isLoginPage || typeof window === "undefined") return;
        const token = window.localStorage.getItem("admin_token");
        if (!token) { pendingPromotions = false; return; }
        const version = ++promotionRequestVersion;
        try {
            const { currentApiURL } = await import("$lib/api/api-url");
            const res = await fetch(`${currentApiURL()}/user/admin/promotion-submissions?status=PENDING&page=1&limit=1`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json().catch(() => ({}));
            if (version !== promotionRequestVersion || !res.ok || data?.status !== "success") return;
            const total = Number(data?.data?.pagination?.total);
            if (Number.isFinite(total)) pendingPromotions = total > 0;
        } catch {
            // Keep the last known state during transient failures.
        }
    };
    const handlePromotionRefresh = () => void loadPromotionStats();
    $: if (typeof window !== "undefined" && pathname && !isLoginPage) void loadPromotionStats();

    onMount(() => {
        void loadFeedbackStats();
        feedbackStatsTimer = setInterval(loadFeedbackStats, 60_000);
        const promotionTimer = setInterval(loadPromotionStats, 30 * 60_000);
        window.addEventListener("focus", handleStatsRefresh);
        window.addEventListener("focus", handlePromotionRefresh);
        window.addEventListener("admin-promotion-updated", handlePromotionRefresh);
        window.addEventListener("admin-feedback-updated", handleStatsRefresh);
        window.addEventListener("admin-chat-report-updated", handleStatsRefresh);
        return () => clearInterval(promotionTimer);
    });

    onDestroy(() => {
        if (feedbackStatsTimer) clearInterval(feedbackStatsTimer);
        if (typeof window === "undefined") return;
        window.removeEventListener("focus", handleStatsRefresh);
        window.removeEventListener("focus", handlePromotionRefresh);
        window.removeEventListener("admin-promotion-updated", handlePromotionRefresh);
        promotionRequestVersion++;
        window.removeEventListener("admin-feedback-updated", handleStatsRefresh);
        window.removeEventListener("admin-chat-report-updated", handleStatsRefresh);
    });

    const handleLogout = () => {
        promotionRequestVersion++;
        pendingPromotions = false;
        auth.logout();
        goto(`/${lang}/console-manage-2025`);
    };
</script>

{#if isLoginPage}
    <slot />
{:else}
    <div class="admin-shell">
        <aside class="admin-sidebar">
            <div class="admin-sidebar-header">
                <div class="subtext admin-subtitle">console-manage-2025</div>
                <h2 class="admin-title">管理后台</h2>
            </div>

            <nav class="admin-nav">
                <PageNavSection sectionTitle="内容管理">
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/accounts"
                        tabTitle="账号管理"
                        iconColor="green"
                    >
                        <IconUserCircle />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/videos"
                        tabTitle="视频管理"
                        iconColor="blue"
                    >
                        <IconVideo />
                    </PageNavTab>

                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/resources"
                        tabTitle="资源管理"
                        iconColor="blue"
                    >
                        <IconFolder />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/ai-video-storage"
                        tabTitle="AI 视频存储"
                        iconColor="blue"
                    >
                        <IconDatabase />
                    </PageNavTab>
                </PageNavSection>

                <PageNavSection sectionTitle="用户与订单">
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/users"
                        tabTitle="用户管理"
                        iconColor="gray"
                    >
                        <IconUsersGroup />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/orders"
                        tabTitle="积分订单"
                        iconColor="gray"
                    >
                        <IconCoin />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/membership-orders"
                        tabTitle="会员订单"
                        iconColor="green"
                    >
                        <IconCoin />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/downloads"
                        tabTitle="下载管理"
                        iconColor="blue"
                    >
                        <IconDownload />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/download-problems"
                        tabTitle="下载问题"
                        iconColor="blue"
                    >
                        <IconBug />
                    </PageNavTab>
                </PageNavSection>

                <PageNavSection sectionTitle="支持">
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/upstreams"
                        tabTitle="集群监控"
                        iconColor="blue"
                    >
                        <IconServer2 />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/promotion"
                        tabTitle="推广审核"
                        iconColor="gray"
                        badgeDot={pendingPromotions}
                    >
                        <IconSpeakerphone />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/curious-cat"
                        tabTitle="好奇猫活动"
                        iconColor="green"
                    >
                        <IconCat />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/platform-requests"
                        tabTitle="平台愿望单"
                        iconColor="green"
                    >
                        <IconBulb />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/chat-reports"
                        tabTitle="聊天举报"
                        iconColor="gray"
                        badgeCount={pendingChatReports}
                    >
                        <IconFlag />
                    </PageNavTab>
                    <PageNavTab
                        tabPath="/{lang}/console-manage-2025/feedback"
                        tabTitle="问题反馈"
                        iconColor="gray"
                        badgeCount={unprocessedFeedback}
                    >
                        <IconBug />
                    </PageNavTab>
                </PageNavSection>

                <div class="logout-wrap">
                    <button class="logout-button" type="button" on:click={handleLogout}>
                        <span class="logout-icon"><IconLogout /></span>
                        退出登录
                    </button>
                </div>
            </nav>
        </aside>

        <main class="admin-content">
            <slot />
        </main>
    </div>
{/if}

<style>
    .admin-shell {
        --admin-nav-width: 190px;
        --admin-padding: 30px;
        display: grid;
        grid-template-columns: var(--admin-nav-width) 1fr;
        gap: calc(var(--padding) * 1.5);
        width: 100%;
        padding-left: var(--admin-padding);
    }

    .admin-sidebar {
        position: sticky;
        top: 0;
        height: 100vh;
        overflow-y: auto;
        padding-top: var(--admin-padding);
        padding-bottom: var(--admin-padding);
        display: flex;
        flex-direction: column;
        gap: var(--padding);
    }

    .admin-sidebar-header {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .admin-subtitle {
        padding: 0;
        letter-spacing: 0.2px;
        opacity: 0.85;
    }

    .admin-title {
        margin: 0;
        font-size: 1.35rem;
        font-weight: 800;
        color: var(--secondary);
        letter-spacing: -0.3px;
    }

    .admin-nav {
        display: flex;
        flex-direction: column;
        gap: var(--padding);
        padding-bottom: var(--padding);
    }

    .logout-wrap {
        margin-top: auto;
        padding-top: calc(var(--padding) / 2);
    }

    .logout-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px;
        border: none;
        border-radius: var(--border-radius);
        background: var(--primary);
        color: var(--button-text);
        cursor: pointer;
        font-weight: 600;
    }

    .logout-button:hover {
        background: var(--button-hover-transparent);
    }

    .logout-button:active {
        background: var(--button-hover-transparent);
    }

    .logout-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px;
        border-radius: 5px;
        background: var(--red);
        flex: 0 0 auto;
    }

    .logout-icon :global(svg) {
        stroke: var(--white);
        stroke-width: 1.6px;
        height: 20px;
        width: 20px;
    }

    .admin-content {
        min-width: 0;
    }

    @media screen and (max-width: 750px) {
        .admin-shell {
            grid-template-columns: 1fr;
            padding: 0;
        }

        .admin-sidebar {
            position: static;
            height: auto;
            padding: var(--padding);
        }
    }
</style>
