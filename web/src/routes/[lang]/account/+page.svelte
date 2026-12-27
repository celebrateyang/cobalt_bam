<script lang="ts">
    import { goto } from "$app/navigation";
    import { onDestroy, onMount, tick } from "svelte";
    import { browser } from "$app/environment";
    import { page } from "$app/stores";

    import { t } from "$lib/i18n/translations";
    import BuyMeACoffeeFeedback from "$lib/payments/BuyMeACoffeeFeedback.svelte";
    import ShareRewardPanel from "$components/points/ShareRewardPanel.svelte";
    import OfferIcon from "$components/points/OfferIcon.svelte";
    import {
        clerkEnabled,
        clerkLoaded,
        clerkUser,
        getClerkToken,
        initClerk,
        openUserProfile,
        signIn,
        signOut,
        signUp,
    } from "$lib/state/clerk";
    import { formatOfferEnd, originalYearlyPrice } from "$lib/membership/yearly-offer";
    import { currentApiURL } from "$lib/api/api-url";
    import { fetchUserPoints } from "$lib/api/user-points";
    import {
        trackCheckoutStarted,
        trackPaymentStep,
        trackCreditProductListViewed,
        trackPurchaseCompleted,
        trackReferralShared,
    } from "$lib/analytics/commerce";
    import { getOrderAttribution } from "$lib/analytics/attribution";
    import {
        readBuyMeACoffeeOrder,
        saveBuyMeACoffeeOrder,
        removeBuyMeACoffeeOrder,
        safeBuyMeACoffeeCheckoutUrl,
    } from "$lib/payments/buymeacoffee-recovery";
    import {
        feedbackUnread,
        markFeedbackNotificationsSeen,
    } from "$lib/state/feedback-notifications";

    import IconUserCircle from "@tabler/icons-svelte/IconUserCircle.svelte";
    import IconLogin from "@tabler/icons-svelte/IconLogin.svelte";
    import IconUserPlus from "@tabler/icons-svelte/IconUserPlus.svelte";
    import IconLogout from "@tabler/icons-svelte/IconLogout.svelte";
    import IconSettings from "@tabler/icons-svelte/IconSettings.svelte";
    import IconSpeakerphone from "@tabler/icons-svelte/IconSpeakerphone.svelte";
    import IconBug from "@tabler/icons-svelte/IconBug.svelte";
    import QRCode from "qrcode";

    type CreditProduct = {
        key: string;
        points: number;
        amountFen: number;
        currency: string;
        unitPriceFen: number;
        enabled?: boolean;
    };

    type CreditOrder = {
        id: number;
        points: number;
        amount_fen: number;
        currency: string;
        status: string;
        out_trade_no: string;
        provider: "wechat" | "nowpayments" | "buymeacoffee";
        provider_data?: Record<string, unknown> | null;
        product_key: string;
    };

    type Membership = {
        active: boolean;
        planKey: string;
        planName?: string;
        entitlements?: string[];
        currentPeriodEnd: number | null;
        limits?: {
            dailySuccessfulDownloads?: number;
            monthlySuccessfulDownloads?: number;
        };
        usage?: {
            dailySuccessfulDownloads?: number;
            monthlySuccessfulDownloads?: number;
        };
    } | null;

    type MembershipLimits = {
        dailySuccessfulDownloads?: number;
        monthlySuccessfulDownloads?: number;
    };

    type MembershipProduct = {
        key: string;
        planKey: string;
        durationDays: number;
        amountFen: number;
        currency: string;
        billingType?: "one_time" | "subscription";
        enabled?: boolean;
        entitlements?: string[];
        limits?: MembershipLimits;
        offer?: { endsAt: number; regularAmountFen: number };
    };

    type MembershipOrder = {
        id: number;
        amount_fen: number;
        currency: string;
        status: string;
        out_trade_no: string;
        provider: "wechat" | "nowpayments" | "buymeacoffee";
        provider_data?: Record<string, unknown> | null;
        product_key: string;
        plan_key: string;
        duration_days: number;
    };

    type ActivePaymentOrder =
        | (CreditOrder & { kind: "credit" })
        | (MembershipOrder & { kind: "membership" });

    type PaymentProvider = "wechat" | "nowpayments" | "buymeacoffee";
    type NowPaymentsInvoice = {
        invoiceId: string;
        invoiceUrl: string;
        priceAmount: string;
        priceCurrency: string;
    };
    type PromotionType = "post" | "video";
    type RecordsTab = "promotion" | "feedback";
    type AccountSection = "membership" | "topup" | "referral" | "promotion" | "contact";
    type MembershipProductTarget = "yearly";
    type PromotionRecord = {
        id: number;
        promotion_type: string;
        access_method: string;
        requested_points: number;
        status: "PENDING" | "APPROVED" | "REJECTED" | string;
        awarded_points: number;
        admin_note: string | null;
        reviewed_at: number | string | null;
        created_at: number | string;
    };
    type FeedbackRecord = {
        id: number;
        video_url: string;
        phenomenon: string;
        suggestion: string | null;
        process_note: string | null;
        processed_at: number | string | null;
        created_at: number | string;
    };

    let autoAuthLaunched = false;
    let topupSectionEl: HTMLElement | null = null;
    let membershipSectionEl: HTMLElement | null = null;
    let referralSectionEl: HTMLElement | null = null;
    let promotionSectionEl: HTMLElement | null = null;
    let contactSectionEl: HTMLElement | null = null;
    let contactAccordionOpen = false;
    let referralAccordionOpen = false;
    let promotionAccordionOpen = false;
    let requestedAccountSection: AccountSection | null = null;
    let requestedMembershipProduct: MembershipProductTarget | null = null;
    let lastFocusedSectionKey = "";
    let paymentResumeTimer: ReturnType<typeof setTimeout> | null = null;
    let lastPaymentResumeKey = "";
    let nowPaymentsReturnHandled = false;

    onMount(() => {
        if (clerkEnabled) {
            initClerk();
        }

        const wantsSignIn = $page.url.searchParams.get("signin") === "1";
        const wantsSignUp = $page.url.searchParams.get("signup") === "1";

        if (!autoAuthLaunched && (wantsSignIn || wantsSignUp)) {
            autoAuthLaunched = true;
            if (wantsSignUp) {
                void signUp(getRedirectForSignUp());
            } else {
                void signIn(getRedirectForSignIn());
            }
        }
    });

    const getSafeRedirectPath = () => {
        const raw = $page.url.searchParams.get("redirect");
        if (!raw) return null;
        if (!raw.startsWith("/") || raw.startsWith("//")) return null;

        try {
            const url = new URL(raw, $page.url.origin);
            if (url.origin !== $page.url.origin) return null;
            return `${url.pathname}${url.search}${url.hash}`;
        } catch {
            return null;
        }
    };

    const getSafeRedirectUrl = () => {
        const redirectPath = getSafeRedirectPath();
        if (!redirectPath) return $page.url.href;

        return new URL(redirectPath, $page.url.origin).toString();
    };

    const getRedirectForSignIn = () => {
        const redirectUrl = getSafeRedirectUrl();
        return {
            fallbackRedirectUrl: redirectUrl,
            signUpFallbackRedirectUrl: redirectUrl,
        };
    };

    const getRedirectForSignUp = () => {
        const redirectUrl = getSafeRedirectUrl();
        return {
            fallbackRedirectUrl: redirectUrl,
            signInFallbackRedirectUrl: redirectUrl,
        };
    };

    const getRequestedAccountSection = (url: URL): AccountSection | null => {
        if (!browser) return null;
        const raw = url.searchParams.get("section");
        if (
            raw === "membership" ||
            raw === "topup" ||
            raw === "referral" ||
            raw === "promotion" ||
            raw === "contact"
        ) {
            return raw;
        }
        return null;
    };

    const getRequestedMembershipProduct = (url: URL): MembershipProductTarget | null => {
        if (!browser) return null;
        return url.searchParams.get("product") === "yearly"
            ? "yearly"
            : null;
    };

    const scrollToRequestedAccountSection = async (
        section: AccountSection,
        product: MembershipProductTarget | null,
    ) => {
        await tick();

        const sectionMap: Record<AccountSection, HTMLElement | null> = {
            membership: membershipSectionEl,
            topup: topupSectionEl,
            referral: referralSectionEl,
            promotion: promotionSectionEl,
            contact: contactSectionEl,
        };

        const target =
            section === "membership" && product === "yearly"
                ? document.getElementById("yearly-membership")
                : sectionMap[section];

        target?.scrollIntoView({
            behavior: "smooth",
            block: product === "yearly" ? "center" : "start",
        });
    };

    let points: number | null = null;
    let membership: Membership = null;
    let pointsErrorKey = "";
    let pointsLoading = false;
    let lastPointsUserId: string | null = null;
    let pointsRequestId = 0;
    let pendingPointsUserId: string | null = null;
    let referralCode: string | null = null;
    let referralLink = "";
    let referralCopyState: "idle" | "copied" | "failed" = "idle";
    let referralCopyTimer: ReturnType<typeof setTimeout> | null = null;
    let nativeShareSupported = false;
    let promotionType: PromotionType = "post";
    let promotionAccessMethod = "";
    let promotionSubmitting = false;
    let promotionSubmitError = "";
    let promotionSubmitSuccess = "";
    let activeRecordsTab: RecordsTab | null = null;
    let recordsLoading = false;
    let recordsError = "";
    let promotionRecords: PromotionRecord[] = [];
    let feedbackRecords: FeedbackRecord[] = [];
    let lastRecordsUserId: string | null = null;

    $: requestedAccountSection = getRequestedAccountSection($page.url);
    $: requestedMembershipProduct = getRequestedMembershipProduct($page.url);

    $: if (requestedAccountSection === "contact") {
        contactAccordionOpen = true;
    }

    $: if (requestedAccountSection === "referral") {
        referralAccordionOpen = true;
    }

    $: if (requestedAccountSection === "promotion") {
        promotionAccordionOpen = true;
    }

    $: {
        const sectionToFocus = requestedAccountSection;
        const productToFocus = requestedMembershipProduct;
        const membershipTargetReady =
            sectionToFocus !== "membership" ||
            membershipProducts.length > 0 ||
            Boolean(membershipProductsErrorKey);
        const focusKey =
            browser && $clerkUser?.id && sectionToFocus && membershipTargetReady
                ? `${$clerkUser.id}:${sectionToFocus}:${productToFocus || "section"}`
                : "";

        if (sectionToFocus && focusKey && focusKey !== lastFocusedSectionKey) {
            lastFocusedSectionKey = focusKey;
            void scrollToRequestedAccountSection(sectionToFocus, productToFocus);
        }
    }

    const fetchPoints = async () => {
        const userId = $clerkUser?.id;
        if (!userId) return;
        if (lastPointsUserId === userId) return;
        if (pendingPointsUserId === userId) return;

        const requestId = ++pointsRequestId;
        pendingPointsUserId = userId;
        const isCurrentRequest = () => requestId === pointsRequestId && userId === $clerkUser?.id;
        pointsLoading = true;
        pointsErrorKey = "";
        try {
            const token = await getClerkToken();
            if (!isCurrentRequest()) return;
            if (!token) throw new Error("missing token");

            const res = await fetchUserPoints(token);
            const data = await res.json().catch(() => ({}));
            if (!isCurrentRequest()) return;
            if (!res.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "failed to load points");
            }

            points = data.data?.user?.points ?? null;
            membership = data.data?.user?.membership ?? null;
            referralCode = data.data?.user?.referral_code ?? null;
            lastPointsUserId = userId;
        } catch (error) {
            if (!isCurrentRequest()) return;
            pointsErrorKey = "auth.points_load_failed";
            console.debug("load points failed", error);
        } finally {
            if (isCurrentRequest()) {
                pointsLoading = false;
                pendingPointsUserId = null;
            }
        }
    };

    $: if (browser && $clerkUser) {
        void fetchPoints();
    } else {
        pointsRequestId += 1;
        pendingPointsUserId = null;
        pointsLoading = false;
        points = null;
        membership = null;
        referralCode = null;
        lastPointsUserId = null;
        contactAccordionOpen = false;
        referralAccordionOpen = false;
        promotionAccordionOpen = false;
        lastFocusedSectionKey = "";
        promotionAccessMethod = "";
        promotionSubmitError = "";
        promotionSubmitSuccess = "";
        promotionRecords = [];
        feedbackRecords = [];
        recordsError = "";
        lastRecordsUserId = null;
    }

    $: referralLink =
        referralCode && $page.params.lang
            ? `${$page.url.origin}/${$page.params.lang}/invite/${encodeURIComponent(referralCode)}`
            : "";
    $: nativeShareSupported = browser && typeof navigator.share === "function";

    const selectReferralLinkOnFocus = (event: FocusEvent) => {
        const input = event.currentTarget as HTMLInputElement | null;
        input?.select();
    };

    const copyReferralLink = async (
        source: "account" | "payment_success" = "account",
    ) => {
        if (!referralLink) return;

        if (referralCopyTimer) {
            clearTimeout(referralCopyTimer);
            referralCopyTimer = null;
        }

        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error("clipboard API unavailable");
            }
            await navigator.clipboard.writeText(`${$t("invite.gift_share_text")}\n${referralLink}`);
            referralCopyState = "copied";
            trackReferralShared(source);
        } catch (error) {
            referralCopyState = "failed";
            console.debug("copy referral link failed", error);
        } finally {
            referralCopyTimer = setTimeout(() => {
                referralCopyState = "idle";
                referralCopyTimer = null;
            }, 1800);
        }
    };

    const requestedPromotionPoints = (type: PromotionType) =>
        type === "video" ? 500 : 300;

    const submitPromotionRequest = async () => {
        if (promotionSubmitting) return;
        if (!$clerkUser) return;

        const accessMethod = promotionAccessMethod.trim();
        if (!accessMethod) {
            promotionSubmitError = $t("auth.promotion_access_required");
            promotionSubmitSuccess = "";
            return;
        }

        promotionSubmitting = true;
        promotionSubmitError = "";
        promotionSubmitSuccess = "";

        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");

            const apiBase = currentApiURL();
            const res = await fetch(`${apiBase}/user/promotion-submissions`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    promotionType,
                    accessMethod,
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "failed to submit promotion request");
            }

            const points = requestedPromotionPoints(promotionType);
            promotionSubmitSuccess = $t("auth.promotion_submitted", { count: points });
            promotionAccessMethod = "";
            promotionType = "post";
            void refreshRecords();
        } catch (error) {
            console.debug("submit promotion request failed", error);
            promotionSubmitError = $t("auth.promotion_failed");
        } finally {
            promotionSubmitting = false;
        }
    };

    const fetchJson = async (url: string, token: string) => {
        const res = await fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.status !== "success") {
            throw new Error(data?.error?.message || "failed to load account records");
        }
        return data;
    };

    const refreshRecords = async () => {
        const userId = $clerkUser?.id;
        if (!userId) return;
        if (recordsLoading) return;

        recordsLoading = true;
        recordsError = "";

        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");

            const apiBase = currentApiURL();
            const [promotionData, feedbackData] = await Promise.all([
                fetchJson(
                    `${apiBase}/user/promotion-submissions/my?page=1&limit=50`,
                    token,
                ),
                fetchJson(`${apiBase}/user/feedback/my?page=1&limit=50`, token),
            ]);

            promotionRecords = Array.isArray(promotionData?.data?.submissions)
                ? promotionData.data.submissions
                : [];
            feedbackRecords = Array.isArray(feedbackData?.data?.feedback)
                ? feedbackData.data.feedback
                : [];
            lastRecordsUserId = userId;
            if (activeRecordsTab === "feedback") {
                const seenThrough = feedbackRecords.reduce((latest, item) => {
                    if (item.processed_at == null) return latest;
                    const value =
                        typeof item.processed_at === "string"
                            ? Number.parseInt(item.processed_at, 10)
                            : item.processed_at;
                    return Number.isFinite(value) ? Math.max(latest, value) : latest;
                }, 0);
                if (seenThrough > 0) {
                    await markFeedbackNotificationsSeen(seenThrough);
                }
            }
        } catch (error) {
            recordsError = $t("auth.records_failed");
            console.debug("load account records failed", error);
        } finally {
            recordsLoading = false;
        }
    };

    $: if (browser && $clerkUser && lastRecordsUserId !== $clerkUser.id) {
        void refreshRecords();
    }

    const goAccountHome = () => {
        activeRecordsTab = null;
    };

    const openRecordsTab = (tab: RecordsTab) => {
        activeRecordsTab = tab;
        void refreshRecords();
    };

    const formatDateTime = (ts: number | string | null | undefined) => {
        if (ts == null) return "-";
        const raw = typeof ts === "string" ? Number.parseInt(ts, 10) : ts;
        if (!Number.isFinite(raw)) return "-";

        const ms = raw < 1e12 ? raw * 1000 : raw;
        const d = new Date(ms);
        if (Number.isNaN(d.getTime())) return "-";

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    };

    const promotionTypeLabel = (value: string) => {
        if (value === "x_follow") return "X Follow";
        if (value === "share") return $t("dialog.offer.share_button");
        if (value === "post") return $t("auth.promotion_post_type");
        if (value === "video") return $t("auth.promotion_video_type");
        return value;
    };

    const promotionStatusLabel = (value: string) => {
        if (value === "PENDING") return $t("auth.promotion_pending");
        if (value === "APPROVED") return $t("auth.promotion_approved");
        if (value === "REJECTED") return $t("auth.promotion_rejected");
        return value;
    };

    const formatAmount = (fen: number, currency: string) => {
        const value = Number(fen) / 100;
        if (currency === "CNY") return `CNY ${value.toFixed(2)}`;
        try {
            return new Intl.NumberFormat(undefined, {
                style: "currency",
                currency,
            }).format(value);
        } catch {
            return `${value.toFixed(2)} ${currency}`;
        }
    };

    const formatUnitPrice = (product: CreditProduct) => {
        if (product.currency === "CNY" && product.unitPriceFen === 2) {
            return t.get("auth.unit_price_2_fen");
        }
        if (product.currency === "CNY" && product.unitPriceFen === 1) {
            return t.get("auth.unit_price_1_fen");
        }
        if (product.currency === "CNY" && product.unitPriceFen === 0.8) {
            return t.get("auth.unit_price_0_8_fen");
        }
        if (product.currency === "CNY" && product.unitPriceFen === 0.625) {
            return `CNY 0.00625 / ${$t("auth.points_label")}`;
        }

        const points = Number(product.points) || 1;
        const unit = Number(product.amountFen) / 100 / points;
        return `${unit.toFixed(4)} ${product.currency} / ${$t("auth.points_label")}`;
    };

    const membershipPlanLabel = (planKey: string | undefined | null) => {
        if (planKey === "member_1day") return $t("auth.membership_1day");
        if (planKey === "member_3day" || planKey === "member_3day_crypto") {
            return $t("auth.membership_3day");
        }
        if (planKey === "member_weekly") return $t("auth.membership_weekly");
        if (planKey === "member_yearly" || planKey === "member_yearly_crypto") {
            return $t("auth.membership_yearly");
        }
        return $t("auth.membership_monthly");
    };

    const formatMembershipPeriod = (value: number | null | undefined) => {
        if (!value) return "--";
        return formatDateTime(value);
    };

    const formatMembershipProductSubtitle = (product: MembershipProduct) => {
        if (product.key === "member_1day_buymeacoffee") {
            return $t("auth.membership_1day_subtitle");
        }
        if (
            product.key === "member_3day" ||
            product.key === "member_3day_nowpayments" || product.key === "member_3day_buymeacoffee"
        ) {
            return $t("auth.membership_3day_subtitle");
        }
        if (product.key === "member_weekly") {
            return $t("auth.membership_weekly_subtitle");
        }
        if (product.key === "member_monthly_recurring") {
            return $t("auth.membership_monthly_recurring_subtitle");
        }
        if (product.key === "member_yearly_recurring") {
            return $t("auth.membership_yearly_recurring_subtitle");
        }
        if (product.key === "member_monthly_onetime") {
            return $t("auth.membership_monthly_onetime_subtitle");
        }
        if (product.durationDays === 365) {
            const perMonth = `${formatAmount(Math.round(product.amountFen / 12), product.currency)} / ${$t("auth.membership_month_short")}`;
            return $t(product.offer ? "auth.membership_yearly_promo_subtitle" : "auth.membership_yearly_subtitle", { price: perMonth });
        }
        const perMonth =
            product.key === "member_yearly"
                ? `${formatAmount(Math.round(product.amountFen / 12), product.currency)} / ${$t("auth.membership_month_short")}`
                : `${formatAmount(product.amountFen, product.currency)} / ${$t("auth.membership_month_short")}`;
        return product.key === "member_yearly"
            ? $t("auth.membership_yearly_subtitle", { price: perMonth })
            : $t("auth.membership_monthly_subtitle");
    };

    const offerUntilText = (product: MembershipProduct) => product.offer
        ? $t("auth.membership_offer_until", {
            date: formatOfferEnd(product.offer.endsAt, $page.params.lang),
            price: formatAmount(product.offer.regularAmountFen, product.currency),
        })
        : "";

    const membershipProductHasEntitlement = (
        product: MembershipProduct,
        entitlement: string,
    ) =>
        !Array.isArray(product.entitlements) ||
        product.entitlements.includes(entitlement);

    let creditProducts: CreditProduct[] = [];
    let displayedCreditProducts: CreditProduct[] = [];
    let membershipProducts: MembershipProduct[] = [];
    let publicMembershipLimits: MembershipLimits | null = null;
    $: yearlyOfferProduct = membershipProducts.find((product) => product.offer && product.enabled !== false) ?? null;
    let creditProductsLoading = false;
    let membershipProductsLoading = false;
    let creditProductsErrorKey = "";
    let membershipProductsErrorKey = "";
    let selectedPaymentProvider: PaymentProvider = "wechat";
    let creditProductsRequestVersion = 0;
    let membershipProductsRequestVersion = 0;
    let bestValueProductKey: string | null = null;
    let recommendedValueProductKey: string | null = null;
    let purchaseLoading = false;
    let purchaseErrorKey = "";
    let purchaseNoticeKey = "";
    let activeOrder: ActivePaymentOrder | null = null;
    let codeUrl = "";
    let qrDataUrl = "";
    let buyMeACoffeeCheckoutUrl = "";
    let buyMeACoffeeRecoveryUserId = "";
    let buyMeACoffeeCheckoutOpened = false;
    let buyMeACoffeeLastReturnCheck = 0;
    let buyMeACoffeeSavedOrderId = 0;
    let buyMeACoffeeSavedKind: "credit" | "membership" = "credit";
    let showMoreCreditPackages = false;
    let buyMeACoffeeStatusError = false;
    let buyMeACoffeeStatusErrorTracked = false;
    let orderStatusLoading = false;
    let paymentViewVersion = 0;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let checkoutIntentHandled = false;
    $: membershipDailyLimit = Number(
        membership?.limits?.dailySuccessfulDownloads ??
            publicMembershipLimits?.dailySuccessfulDownloads ??
            0,
    );
    $: membershipMonthlyLimit = Number(
        membership?.limits?.monthlySuccessfulDownloads ??
            publicMembershipLimits?.monthlySuccessfulDownloads ??
            0,
    );
    $: isChinese = $page.params.lang === "zh";
    $: bmcPassPurchaseBlocked = Boolean(membership?.active && membershipProducts.length && membershipProducts.every(
        (product) => membership?.entitlements?.some((key) => !membershipProductHasEntitlement(product, key)),
    ));
    $: if (
        !isChinese &&
        !["buymeacoffee", "nowpayments"].includes(selectedPaymentProvider)
    ) {
        selectedPaymentProvider = "buymeacoffee";
        clearActiveOrder();
    }
    $: if (isChinese && selectedPaymentProvider !== "wechat") {
        selectedPaymentProvider = "wechat";
        clearActiveOrder();
    }
    $: topupSubtitleKey =
        selectedPaymentProvider === "buymeacoffee"
            ? "auth.topup_subtitle_buymeacoffee"
            : selectedPaymentProvider === "nowpayments"
            ? "auth.topup_subtitle_nowpayments"
            : "auth.topup_subtitle_wechat";

    const NOWPAYMENTS_BEST_VALUE_PRODUCT_KEY = "nowpayments_usd_999";
    const NOWPAYMENTS_RECOMMENDED_PRODUCT_KEY = "nowpayments_usd_499";
    const BUYMEACOFFEE_BEST_VALUE_PRODUCT_KEY = "buymeacoffee_usd_4999";
    const BUYMEACOFFEE_RECOMMENDED_PRODUCT_KEY = "buymeacoffee_usd_499";
    const WECHAT_RECOMMENDED_PRODUCT_KEY = "points_1000";

    const sortCreditProductsForDisplay = (
        products: CreditProduct[],
        recommendedKey: string | null,
    ) =>
        [...products].sort((a, b) => {
            if (a.enabled !== b.enabled) return a.enabled === false ? 1 : -1;
            if (a.key === recommendedKey) return -1;
            if (b.key === recommendedKey) return 1;
            return 0;
        });

    const unitPriceFenPerPoint = (product: CreditProduct) => {
        const points = Number(product.points);
        const amountFen = Number(product.amountFen);
        if (!Number.isFinite(points) || points <= 0) {
            return Number.POSITIVE_INFINITY;
        }
        if (!Number.isFinite(amountFen) || amountFen < 0) {
            return Number.POSITIVE_INFINITY;
        }
        return amountFen / points;
    };

    $: {
        const ranked = [...creditProducts]
            .filter(
                (product) =>
                    !product.key.startsWith("points_test_") &&
                    product.enabled !== false,
            )
            .sort((a, b) => {
                const unitDiff =
                    unitPriceFenPerPoint(a) - unitPriceFenPerPoint(b);
                if (Math.abs(unitDiff) > 1e-9) return unitDiff;
                return Number(b.points) - Number(a.points);
            });

        if (
            selectedPaymentProvider === "nowpayments" ||
            selectedPaymentProvider === "buymeacoffee"
        ) {
            const preferredBest =
                selectedPaymentProvider === "nowpayments"
                    ? NOWPAYMENTS_BEST_VALUE_PRODUCT_KEY
                    : selectedPaymentProvider === "buymeacoffee"
                      ? BUYMEACOFFEE_BEST_VALUE_PRODUCT_KEY
                      : null;
            const preferredRecommended =
                selectedPaymentProvider === "nowpayments"
                    ? NOWPAYMENTS_RECOMMENDED_PRODUCT_KEY
                    : selectedPaymentProvider === "buymeacoffee"
                      ? BUYMEACOFFEE_RECOMMENDED_PRODUCT_KEY
                      : null;
            const fallbackBest = ranked[0]?.key ?? null;
            const fallbackRecommended =
                ranked.find((product) => product.key !== fallbackBest)?.key ?? null;

            bestValueProductKey =
                ranked.some((product) => product.key === preferredBest)
                    ? preferredBest
                    : fallbackBest;

            recommendedValueProductKey =
                ranked.some(
                    (product) =>
                        product.key === preferredRecommended &&
                        product.key !== bestValueProductKey,
                )
                    ? preferredRecommended
                    : fallbackRecommended;
        } else {
            bestValueProductKey = ranked[0]?.key ?? null;
            recommendedValueProductKey = ranked.some(
                (product) => product.key === WECHAT_RECOMMENDED_PRODUCT_KEY,
            )
                ? WECHAT_RECOMMENDED_PRODUCT_KEY
                : (ranked[1]?.key ?? null);
        }
    }

    $: displayedCreditProducts = sortCreditProductsForDisplay(
        creditProducts,
        recommendedValueProductKey,
    );

    // credit_products_viewed must mean the packs were on screen, not just that
    // the account page loaded them, so it waits for the grid to be visible.
    let pendingCreditProductsView: {
        provider: string;
        products: Parameters<typeof trackCreditProductListViewed>[1];
    } | null = null;
    let creditProductsGridVisible = false;

    const watchCreditProductsGrid = (node: HTMLElement) => {
        if (typeof IntersectionObserver === "undefined") {
            creditProductsGridVisible = true;
            return {};
        }
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                creditProductsGridVisible = true;
            }
        }, { threshold: 0.2 });
        observer.observe(node);
        return {
            destroy() {
                observer.disconnect();
                creditProductsGridVisible = false;
            },
        };
    };

    $: if (creditProductsGridVisible && pendingCreditProductsView) {
        const { provider, products } = pendingCreditProductsView;
        pendingCreditProductsView = null;
        if (provider === selectedPaymentProvider) {
            trackCreditProductListViewed(provider, products);
        }
    }

    const fetchCreditProducts = async () => {
        const provider = selectedPaymentProvider;
        if (!provider) return;
        const requestVersion = ++creditProductsRequestVersion;
        creditProductsLoading = true;
        creditProductsErrorKey = "";

        try {
            const apiBase = currentApiURL();
            const query = new URLSearchParams({ provider });
            const res = await fetch(`${apiBase}/payments/credits/products?${query}`);
            const data = await res.json().catch(() => ({}));

            if (!res.ok || data?.status !== "success") {
                throw new Error(
                    data?.error?.message || "failed to load credit products",
                );
            }

            if (
                requestVersion !== creditProductsRequestVersion ||
                selectedPaymentProvider !== provider
            ) {
                return;
            }

            creditProducts = Array.isArray(data?.data?.products)
                ? data.data.products
                : [];
            const trackedProducts = sortCreditProductsForDisplay(
                creditProducts,
                provider === "wechat"
                    ? WECHAT_RECOMMENDED_PRODUCT_KEY
                    : provider === "nowpayments"
                      ? NOWPAYMENTS_RECOMMENDED_PRODUCT_KEY
                      : BUYMEACOFFEE_RECOMMENDED_PRODUCT_KEY,
            );
            pendingCreditProductsView = { provider, products: trackedProducts };
        } catch (error) {
            if (
                requestVersion === creditProductsRequestVersion &&
                selectedPaymentProvider === provider
            ) {
                creditProductsErrorKey = "auth.credit_products_load_failed";
            }
            console.debug("load credit products failed", error);
        } finally {
            if (requestVersion === creditProductsRequestVersion) {
                creditProductsLoading = false;
            }
        }
    };

    const fetchMembershipProducts = async () => {
        const provider = selectedPaymentProvider;
        const requestVersion = ++membershipProductsRequestVersion;
        membershipProductsLoading = true;
        membershipProductsErrorKey = "";

        try {
            const apiBase = currentApiURL();
            const query = new URLSearchParams({ provider });
            const res = await fetch(
                `${apiBase}/payments/memberships/products?${query}`,
            );
            const data = await res.json().catch(() => ({}));

            if (!res.ok || data?.status !== "success") {
                throw new Error(
                    data?.error?.message || "failed to load membership products",
                );
            }

            if (
                requestVersion !== membershipProductsRequestVersion ||
                selectedPaymentProvider !== provider
            ) {
                return;
            }

            membershipProducts = Array.isArray(data?.data?.products)
                ? data.data.products
                : [];
            publicMembershipLimits = data?.data?.limits ?? null;
        } catch (error) {
            if (
                requestVersion === membershipProductsRequestVersion &&
                selectedPaymentProvider === provider
            ) {
                membershipProductsErrorKey = "auth.membership_products_load_failed";
            }
            console.debug("load membership products failed", error);
        } finally {
            if (requestVersion === membershipProductsRequestVersion) {
                membershipProductsLoading = false;
            }
        }
    };

    $: if (browser && selectedPaymentProvider) {
        void fetchCreditProducts();
        void fetchMembershipProducts();
    }

    const stopPolling = () => {
        if (!pollTimer) return;
        clearInterval(pollTimer);
        pollTimer = null;
    };

    const clearActiveOrder = () => {
        paymentViewVersion += 1;
        buyMeACoffeeEmailCopyState = "idle";
        buyMeACoffeeFeedbackReturn = 0;
        buyMeACoffeeReturnPending = false;
        stopPolling();
        activeOrder = null;
        codeUrl = "";
        qrDataUrl = "";
        buyMeACoffeeCheckoutUrl = "";
        orderStatusLoading = false;
    };

    const rememberBuyMeACoffeeOrder = (id: number, kind: "credit" | "membership") => {
        if (!$clerkUser) return;
        try { saveBuyMeACoffeeOrder(window.localStorage, $clerkUser.id, id, kind); } catch { /* Storage may be disabled. */ }
    };

    const recordedBuyMeACoffeeSteps = new Set<string>();
    const trackBuyMeACoffeeStep = (
        step: Parameters<typeof trackPaymentStep>[0],
        orderId: number,
        kind: "credit" | "membership" = "credit",
    ) => {
        trackPaymentStep(step, orderId, kind);
        const userId = $clerkUser?.id;
        const key = `${userId}:${kind}:${orderId}:${step}`;
        if (!userId || recordedBuyMeACoffeeSteps.has(key)) return;
        recordedBuyMeACoffeeSteps.add(key);
        // Independent from GA/Clarity and never awaited by checkout navigation.
        void (async () => {
            try {
                const token = await getClerkToken();
                if (!token || $clerkUser?.id !== userId) { recordedBuyMeACoffeeSteps.delete(key); return; }
                const res = await fetch(`${currentApiURL()}/payments/${kind === "membership" ? "memberships" : "credits"}/orders/${orderId}/payment-step`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ step }),
                    signal: AbortSignal.timeout(5000),
                });
                if (!res.ok) recordedBuyMeACoffeeSteps.delete(key);
            } catch { recordedBuyMeACoffeeSteps.delete(key); }
        })();
    };

    const forgetBuyMeACoffeeOrder = () => {
        buyMeACoffeeSavedOrderId = 0;
        buyMeACoffeeCheckoutOpened = false;
        if ($clerkUser) {
            try { removeBuyMeACoffeeOrder(window.localStorage, $clerkUser.id); } catch { /* Storage may be disabled. */ }
        }
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("bmc_order");
        cleanUrl.searchParams.delete("bmc_kind");
        window.history.replaceState({}, "", cleanUrl.toString());
        stopPolling();
    };

    onDestroy(() => {
        pointsRequestId += 1;
        stopPolling();
        if (referralCopyTimer) {
            clearTimeout(referralCopyTimer);
        }
        if (paymentResumeTimer) {
            clearTimeout(paymentResumeTimer);
        }
    });

    const maybeResumeAfterPayment = (orderId: number) => {
        const redirectPath = getSafeRedirectPath();
        if (!redirectPath) return false;

        const currentPath = `${$page.url.pathname}${$page.url.search}${$page.url.hash}`;
        if (redirectPath === currentPath) return false;

        const resumeKey = `${orderId}:${redirectPath}`;
        if (resumeKey === lastPaymentResumeKey) {
            return true;
        }

        lastPaymentResumeKey = resumeKey;
        if (paymentResumeTimer) {
            clearTimeout(paymentResumeTimer);
        }

        paymentResumeTimer = setTimeout(() => {
            paymentResumeTimer = null;
            void goto(redirectPath);
        }, 700);

        return true;
    };

    const fetchOrderStatus = async (
        orderId: number,
        sync = false,
        showWechatModal = true,
    ): Promise<CreditOrder | null> => {
        if (!orderId) return null;

        const requestViewVersion = paymentViewVersion;
        orderStatusLoading = true;
        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");

            const apiBase = currentApiURL();
            const url = new URL(
                `${apiBase}/payments/credits/orders/${orderId}`,
                window.location.origin,
            );
            if (sync) {
                url.searchParams.set("sync", "1");
            }
            const res = await fetch(url.toString(), {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await res.json().catch(() => ({}));
            if (requestViewVersion !== paymentViewVersion) return null;
            if (!res.ok || data?.status !== "success") {
                throw new Error(
                    data?.error?.message || "failed to load order status",
                );
            }

            const order = data?.data?.order as CreditOrder | undefined;
            if (order) {
                if (order.provider === "buymeacoffee") {
                    buyMeACoffeeStatusError = false;
                    buyMeACoffeeCheckoutUrl = safeBuyMeACoffeeCheckoutUrl(order.provider_data?.checkout_url);
                    if (order.status !== "CREATED" && buyMeACoffeeSavedOrderId === order.id && buyMeACoffeeSavedKind === "credit") {
                        forgetBuyMeACoffeeOrder();
                    }
                }
                if (
                    showWechatModal &&
                    ["wechat", "nowpayments", "buymeacoffee"].includes(order.provider)
                ) {
                    activeOrder = { ...order, kind: "credit" };
                }
                if (order.status === "PAID") {
                    stopPolling();
                    purchaseNoticeKey = "auth.payment_success";
                    trackPurchaseCompleted(order.out_trade_no, {
                        id: `credits-${order.points}`,
                        name: `${order.points} credits`,
                        value: order.amount_fen / 100,
                        currency: order.currency,
                        provider: order.provider,
                        kind: "credit",
                    });
                    lastPointsUserId = null;
                    void fetchPoints();
                    maybeResumeAfterPayment(order.id);
                }
                return order;
            }
        } catch (error) {
            if (requestViewVersion !== paymentViewVersion) return null;
            if (activeOrder?.provider === "buymeacoffee" || buyMeACoffeeSavedOrderId === orderId) {
                buyMeACoffeeStatusError = true;
                if (!buyMeACoffeeStatusErrorTracked) {
                    trackBuyMeACoffeeStep("status_check_failed", orderId, "credit");
                    buyMeACoffeeStatusErrorTracked = true;
                }
            }
            console.debug("load order status failed", error);
        } finally {
            if (requestViewVersion === paymentViewVersion) orderStatusLoading = false;
            if (buyMeACoffeeReturnPending && requestViewVersion === paymentViewVersion) {
                buyMeACoffeeReturnPending = false;
                void refreshBuyMeACoffeeOnReturn();
            }
        }

        return null;
    };

    const fetchMembershipOrderStatus = async (
        orderId: number,
        sync = false,
        showPaymentModal = true,
    ): Promise<MembershipOrder | null> => {
        if (!orderId) return null;

        const requestViewVersion = paymentViewVersion;
        orderStatusLoading = true;
        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");

            const apiBase = currentApiURL();
            const url = new URL(
                `${apiBase}/payments/memberships/orders/${orderId}`,
                window.location.origin,
            );
            if (sync) {
                url.searchParams.set("sync", "1");
            }
            const res = await fetch(url.toString(), {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await res.json().catch(() => ({}));
            if (requestViewVersion !== paymentViewVersion) return null;
            if (!res.ok || data?.status !== "success") {
                throw new Error(
                    data?.error?.message ||
                        "failed to load membership order status",
                );
            }

            const order = data?.data?.order as MembershipOrder | undefined;
            if (order) {
                if (order.provider === "buymeacoffee") {
                    buyMeACoffeeStatusError = false;
                    buyMeACoffeeCheckoutUrl = safeBuyMeACoffeeCheckoutUrl(order.provider_data?.checkout_url);
                    if (order.status !== "CREATED" && buyMeACoffeeSavedOrderId === order.id && buyMeACoffeeSavedKind === "membership") {
                        forgetBuyMeACoffeeOrder();
                    }
                }

                if (showPaymentModal) {
                    activeOrder = { ...order, kind: "membership" };
                }
                if (order.status === "PAID") {
                    stopPolling();
                    purchaseNoticeKey = "auth.membership_payment_success";
                    trackPurchaseCompleted(order.out_trade_no, {
                        id: order.product_key,
                        name: order.plan_key,
                        value: order.amount_fen / 100,
                        currency: order.currency,
                        provider: order.provider,
                        kind: "membership",
                    });
                    lastPointsUserId = null;
                    void fetchPoints();
                }
                return order;
            }
        } catch (error) {
            if (requestViewVersion !== paymentViewVersion) return null;
            if (activeOrder?.provider === "buymeacoffee" || buyMeACoffeeSavedOrderId === orderId) {
                buyMeACoffeeStatusError = true;
                if (!buyMeACoffeeStatusErrorTracked) {
                    trackBuyMeACoffeeStep("status_check_failed", orderId, "membership");
                    buyMeACoffeeStatusErrorTracked = true;
                }
            }
            console.debug("load membership order status failed", error);
        } finally {
            if (requestViewVersion === paymentViewVersion) orderStatusLoading = false;
            if (buyMeACoffeeReturnPending && requestViewVersion === paymentViewVersion) {
                buyMeACoffeeReturnPending = false;
                void refreshBuyMeACoffeeOnReturn();
            }
        }

        return null;
    };

    const checkActiveOrderStatus = (order: ActivePaymentOrder) => {
        if (order.provider === "buymeacoffee") trackBuyMeACoffeeStep("status_checked", order.id, order.kind);
        if (order.kind === "membership") {
            void fetchMembershipOrderStatus(order.id, true);
            return;
        }

        void fetchOrderStatus(order.id, true);
    };

    const startPolling = (
        orderId: number,
        kind: "credit" | "membership" = activeOrder?.kind || "credit",
        showPaymentModal = true,
    ) => {
        stopPolling();
        pollTimer = setInterval(() => {
            if (orderStatusLoading || document.hidden) return;
            if (kind === "membership") {
                void fetchMembershipOrderStatus(
                    orderId,
                    false,
                    showPaymentModal,
                );
            } else {
                void fetchOrderStatus(orderId, false, showPaymentModal);
            }
        }, 2000);
    };

    const startWechatPay = async (productKey: string) => {
        if (purchaseLoading) return;
        if (!$clerkUser) return;
        if (activeOrder?.status === "CREATED") return;

        purchaseLoading = true;
        purchaseErrorKey = "";
        purchaseNoticeKey = "";
        lastPaymentResumeKey = "";

        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");

            const apiBase = currentApiURL();
            const res = await fetch(`${apiBase}/payments/credits/wechat/native`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    productKey,
                    attribution: getOrderAttribution(),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "failed to create order");
            }

            const order = data?.data?.order as CreditOrder | undefined;
            const receivedCodeUrl = data?.data?.wechat?.codeUrl as string | undefined;
            if (!order?.id || !receivedCodeUrl) {
                throw new Error("invalid create order response");
            }

            trackCheckoutStarted({
                id: productKey,
                name: `${order.points} credits`,
                value: order.amount_fen / 100,
                currency: order.currency,
                provider: order.provider,
                kind: "credit",
            });

            activeOrder = { ...order, kind: "credit" };
            codeUrl = receivedCodeUrl;
            qrDataUrl = await QRCode.toDataURL(receivedCodeUrl, {
                width: 220,
                margin: 1,
                color: { dark: "#000000", light: "#ffffff" },
            });

            startPolling(order.id);
        } catch (error) {
            purchaseErrorKey = "auth.payment_create_failed";
            console.debug("create wechat pay order failed", error);
        } finally {
            purchaseLoading = false;
        }
    };

    let buyMeACoffeeEmailCopyState: "idle" | "copying" | "copied" | "failed" = "idle";
    const copyBuyMeACoffeeEmail = async () => {
        const email = $clerkUser?.primaryEmailAddress?.emailAddress;
        if (!email || buyMeACoffeeEmailCopyState === "copying") return;
        const version = paymentViewVersion;
        buyMeACoffeeEmailCopyState = "copying";
        try {
            await navigator.clipboard.writeText(email);
            if (version === paymentViewVersion) buyMeACoffeeEmailCopyState = "copied";
        } catch {
            if (version === paymentViewVersion) buyMeACoffeeEmailCopyState = "failed";
        }
    };

    const openBuyMeACoffeeCheckout = () => {
        if (!activeOrder || !buyMeACoffeeCheckoutUrl) return;
        buyMeACoffeeCheckoutOpened = true;
        trackBuyMeACoffeeStep("checkout_opened", activeOrder.id, activeOrder.kind);
    };

    const startBuyMeACoffeePay = async (productKey: string, kind: "credit" | "membership" = "credit") => {
        if (purchaseLoading || !$clerkUser) return;
        if (activeOrder?.status === "CREATED" && activeOrder.provider !== "buymeacoffee") return;
        if (activeOrder?.status === "CREATED" && activeOrder.product_key === productKey && activeOrder.kind === kind) return;

        // A saved BMC order is optional recovery, not a lock on later purchases.
        // Keep the server order payable; only replace the current payment view.
        clearActiveOrder();
        const checkoutViewVersion = paymentViewVersion;
        const checkoutUserId = $clerkUser.id;

        purchaseLoading = true;
        purchaseErrorKey = "";
        purchaseNoticeKey = "";
        lastPaymentResumeKey = "";
        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");
            const res = await fetch(`${currentApiURL()}/payments/${kind === "membership" ? "memberships" : "credits"}/buymeacoffee`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    productKey,
                    attribution: getOrderAttribution(),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (checkoutViewVersion !== paymentViewVersion || $clerkUser?.id !== checkoutUserId) return;
            if (data?.error?.code === "MEMBERSHIP_INCOMPATIBLE") { purchaseErrorKey = "auth.bmc_membership_incompatible"; return; }
            if (!res.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "failed to create order");
            }
            const order = data?.data?.order as CreditOrder | MembershipOrder | undefined;
            const checkoutUrl = safeBuyMeACoffeeCheckoutUrl(data?.data?.buymeacoffee?.checkoutUrl);
            if (!order?.id || !checkoutUrl) {
                throw new Error("invalid create order response");
            }

            trackCheckoutStarted({
                id: productKey,
                name: kind === "membership" ? (order as MembershipOrder).plan_key : `${(order as CreditOrder).points} credits`,
                value: order.amount_fen / 100,
                currency: order.currency,
                provider: order.provider,
                kind,
            });
            activeOrder = kind === "membership" ? { ...(order as MembershipOrder), kind } : { ...(order as CreditOrder), kind };
            buyMeACoffeeCheckoutUrl = checkoutUrl;
            buyMeACoffeeStatusError = false;
            buyMeACoffeeStatusErrorTracked = false;
            buyMeACoffeeCheckoutOpened = false;
            buyMeACoffeeSavedOrderId = order.id;
            buyMeACoffeeSavedKind = kind;
            rememberBuyMeACoffeeOrder(order.id, kind);
            const returnUrl = new URL(window.location.href);
            returnUrl.searchParams.set("bmc_order", String(order.id));
            returnUrl.searchParams.set("bmc_kind", kind);
            window.history.replaceState({}, "", returnUrl.toString());
            startPolling(order.id, kind);
        } catch (error) {
            if (checkoutViewVersion !== paymentViewVersion || $clerkUser?.id !== checkoutUserId) return;
            purchaseErrorKey = "auth.payment_create_failed";
            console.debug("create Buy Me a Coffee order failed", error);
        } finally {
            purchaseLoading = false;
        }
    };

    const startNowPaymentsPay = async (
        productKey: string,
        kind: "credit" | "membership" = "credit",
    ) => {
        if (purchaseLoading || !$clerkUser) return;
        if (activeOrder?.status === "CREATED") return;

        purchaseLoading = true;
        purchaseErrorKey = "";
        purchaseNoticeKey = "";
        lastPaymentResumeKey = "";

        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");
            const returnUrl = new URL(window.location.href);
            returnUrl.searchParams.set(
                "section",
                kind === "membership" ? "membership" : "topup",
            );
            returnUrl.searchParams.delete("nowpayments");
            returnUrl.searchParams.delete("nowpayments_order");
            returnUrl.searchParams.delete("nowpayments_kind");

            const res = await fetch(
                `${currentApiURL()}/payments/${
                    kind === "membership" ? "memberships" : "credits"
                }/nowpayments`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        productKey,
                        returnUrl: returnUrl.toString(),
                        attribution: getOrderAttribution(),
                    }),
                },
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success") {
                throw new Error(data?.error?.message || "failed to create order");
            }

            const order = data?.data?.order as
                | CreditOrder
                | MembershipOrder
                | undefined;
            const invoice = data?.data?.nowpayments as
                | NowPaymentsInvoice
                | undefined;
            if (!order?.id || !invoice?.invoiceId || !invoice?.invoiceUrl) {
                throw new Error("invalid create order response");
            }

            trackCheckoutStarted({
                id: productKey,
                name:
                    kind === "membership"
                        ? (order as MembershipOrder).plan_key
                        : `${(order as CreditOrder).points} credits`,
                value: order.amount_fen / 100,
                currency: order.currency,
                provider: order.provider,
                kind,
            });

            window.location.assign(invoice.invoiceUrl);
        } catch (error) {
            purchaseErrorKey = "auth.payment_create_failed";
            console.debug("create NOWPayments order failed", error);
        } finally {
            purchaseLoading = false;
        }
    };

    const restoreBuyMeACoffeeOrder = async () => {
        if (!buyMeACoffeeSavedOrderId || orderStatusLoading) return;
        const kind = buyMeACoffeeSavedKind;
        const order = await (kind === "membership" ? fetchMembershipOrderStatus : fetchOrderStatus)(buyMeACoffeeSavedOrderId, false, false);
        if (order?.provider !== "buymeacoffee") return;
        activeOrder = kind === "membership" ? { ...(order as MembershipOrder), kind } : { ...(order as CreditOrder), kind };
        if (order.status === "CREATED") {
            rememberBuyMeACoffeeOrder(order.id, kind);
            trackBuyMeACoffeeStep("order_restored", order.id, kind);
            startPolling(order.id, kind);
        }
    };

    let buyMeACoffeeFeedbackReturn = 0;
    $: buyMeACoffeeReturnView = activeOrder?.provider === "buymeacoffee" && activeOrder.status === "CREATED"
        && buyMeACoffeeFeedbackReturn > 0;
    let buyMeACoffeeReturnPending = false;
    const recheckBuyMeACoffeeFeedback = async () => {
        if (!activeOrder) return null;
        const version = paymentViewVersion;
        const deadline = Date.now() + 10000;
        if (orderStatusLoading) {
            while (orderStatusLoading && version === paymentViewVersion && Date.now() < deadline) {
                await new Promise(resolve => setTimeout(resolve, 50));
            }
            return version === paymentViewVersion && !orderStatusLoading ? activeOrder : null;
        }
        return activeOrder.kind === "membership"
            ? fetchMembershipOrderStatus(activeOrder.id)
            : fetchOrderStatus(activeOrder.id);
    };

    const refreshBuyMeACoffeeOnReturn = async () => {
        if (!buyMeACoffeeCheckoutOpened || document.hidden ||
            activeOrder?.provider !== "buymeacoffee" || activeOrder.status !== "CREATED") return;
        if (orderStatusLoading) { buyMeACoffeeReturnPending = true; return; }
        const now = Date.now();
        if (now - buyMeACoffeeLastReturnCheck < 1500) return;
        buyMeACoffeeLastReturnCheck = now;
        trackBuyMeACoffeeStep("returned", activeOrder.id, activeOrder.kind);
        const view = paymentViewVersion;
        const userId = $clerkUser?.id;
        const order = await recheckBuyMeACoffeeFeedback();
        if (view === paymentViewVersion && userId === $clerkUser?.id && order?.status === "CREATED") {
            buyMeACoffeeFeedbackReturn += 1;
        }
    };

    const resumeNowPaymentsCheckout = async () => {
        if (!browser || nowPaymentsReturnHandled || !$clerkUser) return;
        const result = $page.url.searchParams.get("nowpayments");
        if (result !== "return" && result !== "cancel") return;

        nowPaymentsReturnHandled = true;
        const orderId = Number.parseInt(
            $page.url.searchParams.get("nowpayments_order") || "",
            10,
        );
        const kind =
            $page.url.searchParams.get("nowpayments_kind") === "membership"
                ? "membership"
                : "credit";

        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("nowpayments");
        cleanUrl.searchParams.delete("nowpayments_order");
        cleanUrl.searchParams.delete("nowpayments_kind");
        window.history.replaceState({}, "", cleanUrl.toString());

        if (!Number.isSafeInteger(orderId) || orderId <= 0) return;
        const order =
            kind === "membership"
                ? await fetchMembershipOrderStatus(orderId, true, false)
                : await fetchOrderStatus(orderId, true, false);
        if (!order) return;
        if (result === "return" && order.status === "CREATED") {
            purchaseNoticeKey = "auth.payment_waiting";
            startPolling(orderId, kind, false);
        }
    };

    const startMembershipWechatPay = async (productKey: string) => {
        if (purchaseLoading) return;
        if (!$clerkUser) return;
        if (activeOrder?.status === "CREATED") return;

        purchaseLoading = true;
        purchaseErrorKey = "";
        purchaseNoticeKey = "";
        lastPaymentResumeKey = "";

        try {
            const token = await getClerkToken();
            if (!token) throw new Error("missing token");

            const apiBase = currentApiURL();
            const res = await fetch(`${apiBase}/payments/memberships/wechat/native`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    productKey,
                    attribution: getOrderAttribution(),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.status !== "success") {
                throw new Error(
                    data?.error?.message || "failed to create membership order",
                );
            }

            const order = data?.data?.order as MembershipOrder | undefined;
            const receivedCodeUrl = data?.data?.wechat?.codeUrl as string | undefined;
            if (!order?.id || !receivedCodeUrl) {
                throw new Error("invalid create membership order response");
            }

            trackCheckoutStarted({
                id: order.product_key,
                name: order.plan_key,
                value: order.amount_fen / 100,
                currency: order.currency,
                provider: order.provider,
                kind: "membership",
            });

            activeOrder = { ...order, kind: "membership" };
            codeUrl = receivedCodeUrl;
            qrDataUrl = await QRCode.toDataURL(receivedCodeUrl, {
                width: 220,
                margin: 1,
                color: { dark: "#000000", light: "#ffffff" },
            });

            startPolling(order.id);
        } catch (error) {
            purchaseErrorKey = "auth.payment_create_failed";
            console.debug("create membership wechat pay order failed", error);
        } finally {
            purchaseLoading = false;
        }
    };

    const shareReferralLink = async (
        source: "account" | "payment_success" = "account",
    ) => {
        if (!referralLink) return;
        if (!navigator.share) {
            await copyReferralLink(source);
            return;
        }

        try {
            await navigator.share({
                title: $t("auth.referral_title"),
                text: $t("invite.gift_share_text"),
                url: referralLink,
            });
            trackReferralShared(source);
        } catch (error) {
            if ((error as Error)?.name !== "AbortError") {
                console.debug("share referral link failed", error);
            }
        }
    };

    const consumeRecommendedCheckoutIntent = () => {
        if ($page.url.searchParams.has("bmc_order")) return;
        if (!browser || checkoutIntentHandled || !$clerkUser) return;
        const checkoutIntent = $page.url.searchParams.get("checkout");
        const requestedProduct = $page.url.searchParams.get("checkout_product");
        const requestedKind = $page.url.searchParams.get("checkout_kind");
        if (requestedProduct && (requestedKind === "credit" || requestedKind === "membership") && isChinese && $page.url.searchParams.get("provider") === "wechat") {
            if (selectedPaymentProvider !== "wechat" || (requestedKind === "credit" ? creditProductsLoading : membershipProductsLoading)) return;
            const product = (requestedKind === "credit" ? creditProducts : membershipProducts).find((p) => p.key === requestedProduct && p.enabled === true && p.currency === "CNY" && !p.key.startsWith("points_test_"));
            if (!product || purchaseLoading || activeOrder?.status === "CREATED") return;
            checkoutIntentHandled = true;
            const url = new URL(window.location.href);
            url.searchParams.delete("checkout_product");
            url.searchParams.delete("checkout_kind");
            window.history.replaceState({}, "", url.toString());
            if (requestedKind === "membership") void startMembershipWechatPay(product.key);
            else void startWechatPay(product.key);
            return;
        }
        if (requestedProduct && (requestedKind === "credit" || requestedKind === "membership") && $page.url.searchParams.get("provider") === "buymeacoffee") {
            if (selectedPaymentProvider !== "buymeacoffee" && !isChinese) {
                selectPaymentProvider("buymeacoffee");
                return;
            }
            if (selectedPaymentProvider !== "buymeacoffee" || (requestedKind === "credit" ? creditProductsLoading : membershipProductsLoading)) return;
            const product = (requestedKind === "credit" ? creditProducts : membershipProducts).find((p) => p.key === requestedProduct && p.enabled === true);
            if (!product) return;
            checkoutIntentHandled = true;
            const url = new URL(window.location.href);
            url.searchParams.delete("checkout_product");
            url.searchParams.delete("checkout_kind");
            window.history.replaceState({}, "", url.toString());
            void startBuyMeACoffeePay(requestedProduct, requestedKind);
            return;
        }
        // A quoted offer must resolve to the same provider at checkout.
        if (checkoutIntent && $page.url.searchParams.get("provider") === "buymeacoffee" &&
            selectedPaymentProvider !== "buymeacoffee" && !isChinese) {
            selectPaymentProvider("buymeacoffee");
            return;
        }

        if (
            checkoutIntent === "membership_3day" ||
            checkoutIntent === "membership_weekly" ||
            checkoutIntent === "membership_monthly"
        ) {
            if (membershipProductsLoading) return;
            const wantsShortPass =
                checkoutIntent === "membership_3day" ||
                checkoutIntent === "membership_weekly";
            const productKey =
                selectedPaymentProvider === "buymeacoffee"
                      ? wantsShortPass ? "member_3day_buymeacoffee" : "member_monthly_buymeacoffee"
                      : selectedPaymentProvider === "nowpayments"
                      ? wantsShortPass
                          ? "member_3day_nowpayments"
                          : "member_monthly_nowpayments"
                      : wantsShortPass
                        ? "member_3day"
                        : "member_monthly";
            const membershipProduct = membershipProducts.find(
                (candidate) =>
                    candidate.key === productKey &&
                    candidate.enabled !== false,
            );
            if (!membershipProduct) return;

            checkoutIntentHandled = true;
            try {
                const url = new URL(window.location.href);
                url.searchParams.delete("checkout");
                window.history.replaceState({}, "", url.toString());
            } catch {}

            if (selectedPaymentProvider === "wechat") {
                void startMembershipWechatPay(membershipProduct.key);
            } else if (selectedPaymentProvider === "nowpayments") {
                void startNowPaymentsPay(membershipProduct.key, "membership");
            } else if (selectedPaymentProvider === "buymeacoffee") {
                void startBuyMeACoffeePay(membershipProduct.key, "membership");
            }
            return;
        }

        if (
            checkoutIntent !== "recommended" &&
            checkoutIntent !== "starter" &&
            checkoutIntent !== "credit_199"
        )
            return;
        if (creditProductsLoading || !recommendedValueProductKey) return;

        const enabledProducts = creditProducts.filter(
            (candidate) =>
                !candidate.key.startsWith("points_test_") &&
                candidate.enabled !== false,
        );
        const pointsNeeded = Math.max(
            1,
            Number.parseInt($page.url.searchParams.get("needed") || "1", 10) || 1,
        );
        const product =
            checkoutIntent === "credit_199"
                ? enabledProducts.find((candidate) => candidate.key === "buymeacoffee_usd_199")
                : checkoutIntent === "starter"
                ? [...enabledProducts].sort(
                      (a, b) => Number(a.points) - Number(b.points),
                  ).find((candidate) => Number(candidate.points) >= pointsNeeded) ??
                  [...enabledProducts].sort(
                      (a, b) => Number(b.points) - Number(a.points),
                  )[0]
                : enabledProducts.find(
                      (candidate) => candidate.key === recommendedValueProductKey,
                  );
        if (!product) return;

        checkoutIntentHandled = true;
        try {
            const url = new URL(window.location.href);
            url.searchParams.delete("checkout");
            url.searchParams.delete("needed");
            window.history.replaceState({}, "", url.toString());
        } catch {}

        if (selectedPaymentProvider === "nowpayments") {
            void startNowPaymentsPay(product.key);
        } else if (selectedPaymentProvider === "wechat") {
            void startWechatPay(product.key);
        } else {
            void startBuyMeACoffeePay(product.key);
        }
    };

    $: if (
        browser &&
        $clerkUser &&
        !creditProductsLoading && !membershipProductsLoading &&
        ((creditProducts.length > 0 && recommendedValueProductKey) ||
            membershipProducts.length > 0)
    ) {
        consumeRecommendedCheckoutIntent();
    }

    $: if (browser && $clerkUser && !nowPaymentsReturnHandled) {
        void resumeNowPaymentsCheckout();
    }

    $: if (browser && ($clerkUser?.id || "") !== buyMeACoffeeRecoveryUserId) {
        if (buyMeACoffeeRecoveryUserId) clearActiveOrder();
        buyMeACoffeeRecoveryUserId = $clerkUser?.id || "";
        buyMeACoffeeSavedOrderId = 0;
        buyMeACoffeeCheckoutOpened = false;
        buyMeACoffeeStatusError = false;
        buyMeACoffeeStatusErrorTracked = false;
        if ($clerkUser) recoverBuyMeACoffeeOrder();
    }

    const recoverBuyMeACoffeeOrder = () => {
        const orderId = Number($page.url.searchParams.get("bmc_order"));
        if (Number.isSafeInteger(orderId) && orderId > 0) {
            buyMeACoffeeSavedOrderId = orderId;
            buyMeACoffeeSavedKind = $page.url.searchParams.get("bmc_kind") === "membership" ? "membership" : "credit";
            void restoreBuyMeACoffeeOrder();
            return;
        }
        try {
            const saved = readBuyMeACoffeeOrder(window.localStorage, $clerkUser!.id);
            if (!saved) return;
            buyMeACoffeeSavedOrderId = saved.id;
            buyMeACoffeeSavedKind = saved.kind;
            // Show recovery inline instead of interrupting a fresh visit.
            void (saved.kind === "membership" ? fetchMembershipOrderStatus : fetchOrderStatus)(saved.id, false, false);
        } catch { /* URL recovery still works with storage disabled. */ }
    };

    const selectPaymentProvider = (provider: PaymentProvider) => {
        if (isChinese && provider !== "wechat") return;
        if (!isChinese && !["buymeacoffee", "nowpayments"].includes(provider)) return;
        if (provider === selectedPaymentProvider) return;

        selectedPaymentProvider = provider;
        creditProducts = [];
        membershipProducts = [];
        creditProductsErrorKey = "";
        membershipProductsErrorKey = "";
        purchaseErrorKey = "";
        purchaseNoticeKey = "";
        clearActiveOrder();
    };

    // BMC only accepts cards and card wallets; crypto is the fallback for users without one.
    const switchToCrypto = async (kind: "credit" | "membership" = "credit") => {
        clearActiveOrder();
        selectPaymentProvider("nowpayments");
        await tick();
        (kind === "membership" ? membershipSectionEl : topupSectionEl)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

</script>

<svelte:window on:focus={refreshBuyMeACoffeeOnReturn} />
<svelte:document on:visibilitychange={refreshBuyMeACoffeeOnReturn} />

<svelte:head>
    <title>{$t("auth.title")} - FreeSaveVideo</title>
    <meta name="description" content={$t("auth.subtitle")} />
</svelte:head>

<div class="account-container">
    <header class="header">
        <h1 class="title">
            <IconUserCircle size={30} />
            <span>{$t("auth.title")}</span>
        </h1>
        <div class="subtext subtitle">{$t("auth.subtitle")}</div>
        <a href={`/${$page.params.lang}/account/agents`}>
            {$t("auth.agent_access")}
        </a>
    </header>

    {#if !clerkEnabled}
        <section class="card">
            <h2 class="card-title">{$t("auth.not_configured")}</h2>
            <div class="subtext card-subtitle">
                {$t("auth.not_configured_hint")}
            </div>
        </section>
    {:else if !$clerkLoaded}
        <section class="card">
            <div class="skeleton-line"></div>
            <div class="skeleton-line short"></div>
        </section>
    {:else if $clerkUser}
        <div class="account-shell">
            <aside class="records-sidebar">
                <div class="records-sidebar-header">
                    <div class="subtext records-subtitle">{$t("auth.title")}</div>
                    <h2 class="records-title">{$t("auth.records_title")}</h2>
                </div>

                <nav class="records-nav">
                    <div class="records-nav-title">{$t("auth.records_support")}</div>
                    <button
                        type="button"
                        class="records-menu-item"
                        class:active={activeRecordsTab === null}
                        on:click={goAccountHome}
                    >
                        <span class="records-menu-left">
                            <span class="records-menu-icon">
                                <IconUserCircle />
                            </span>
                            <span>{$t("auth.account_home")}</span>
                        </span>
                    </button>
                    <button
                        type="button"
                        class="records-menu-item"
                        class:active={activeRecordsTab === "promotion"}
                        on:click={() => openRecordsTab("promotion")}
                    >
                        <span class="records-menu-left">
                            <span class="records-menu-icon">
                                <IconSpeakerphone />
                            </span>
                            <span>{$t("auth.promotion_records")}</span>
                        </span>
                    </button>
                    <button
                        type="button"
                        class="records-menu-item"
                        class:active={activeRecordsTab === "feedback"}
                        on:click={() => openRecordsTab("feedback")}
                    >
                        <span class="records-menu-left">
                            <span class="records-menu-icon">
                                <IconBug />
                            </span>
                            <span>{$t("auth.feedback_records")}</span>
                        </span>
                        {#if $feedbackUnread > 0}
                            <span
                                class="records-notification-badge"
                                aria-label={$t("auth.records_unread", { count: $feedbackUnread })}
                            >
                                {$feedbackUnread > 99 ? "99+" : $feedbackUnread}
                            </span>
                        {/if}
                    </button>
                </nav>
            </aside>

            <div class="account-main">
                {#if activeRecordsTab !== null}
                    <section class="card records-content">
                        {#if recordsLoading}
                            <div class="subtext">{$t("auth.records_loading")}</div>
                        {:else if recordsError}
                            <div class="subtext error">{recordsError}</div>
                        {:else if activeRecordsTab === "promotion"}
                            {#if promotionRecords.length === 0}
                                <div class="subtext">
                                    {$t("auth.promotion_empty")}
                                </div>
                            {:else}
                                <div class="records-table-wrap">
                                    <table class="records-table">
                                        <thead>
                                            <tr>
                                                <th class="col-time">{$t("auth.records_submitted_at")}</th>
                                                <th>{$t("auth.records_type")}</th>
                                                <th>{$t("auth.records_access")}</th>
                                                <th>{$t("auth.records_review_status")}</th>
                                                <th>{$t("auth.records_admin_note")}</th>
                                                <th>{$t("auth.records_reviewed_at")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {#each promotionRecords as item (item.id)}
                                                <tr>
                                                    <td class="mono col-time">{formatDateTime(item.created_at)}</td>
                                                    <td>{promotionTypeLabel(item.promotion_type)}</td>
                                                    <td>
                                                        <div class="records-text">{item.promotion_type === "share" ? "WhatsApp" : item.access_method}</div>
                                                    </td>
                                                    <td>
                                                        <span class={`record-status ${item.status.toLowerCase()}`}>
                                                            {promotionStatusLabel(item.status)}
                                                        </span>
                                                        {#if item.status === "APPROVED"}
                                                            <div class="subtext records-mini">
                                                                +{item.awarded_points || item.requested_points} {$t("auth.points_label")}
                                                            </div>
                                                        {/if}
                                                    </td>
                                                    <td>{item.admin_note || "-"}</td>
                                                    <td class="mono">{formatDateTime(item.reviewed_at)}</td>
                                                </tr>
                                            {/each}
                                        </tbody>
                                    </table>
                                </div>
                            {/if}
                        {:else}
                            {#if feedbackRecords.length === 0}
                                <div class="subtext">
                                    {$t("auth.feedback_empty")}
                                </div>
                            {:else}
                                <div class="records-table-wrap">
                                    <table class="records-table">
                                        <thead>
                                            <tr>
                                                <th class="col-time">{$t("auth.records_submitted_at")}</th>
                                                <th class="col-url">{$t("auth.records_video_url")}</th>
                                                <th>{$t("auth.records_issue")}</th>
                                                <th>{$t("auth.records_suggestion")}</th>
                                                <th>{$t("auth.records_response")}</th>
                                                <th>{$t("auth.records_processed_at")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {#each feedbackRecords as item (item.id)}
                                                <tr>
                                                    <td class="mono col-time">{formatDateTime(item.created_at)}</td>
                                                    <td class="records-url-cell col-url">
                                                        <a
                                                            href={item.video_url}
                                                            title={item.video_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            {item.video_url}
                                                        </a>
                                                    </td>
                                                    <td><div class="records-text">{item.phenomenon}</div></td>
                                                    <td><div class="records-text">{item.suggestion || "-"}</div></td>
                                                    <td><div class="records-text">{item.process_note || "-"}</div></td>
                                                    <td class="mono">{formatDateTime(item.processed_at)}</td>
                                                </tr>
                                            {/each}
                                        </tbody>
                                    </table>
                                </div>
                            {/if}
                        {/if}
                    </section>
                {:else}
                    <section class="card user-card">
                        <div class="account-summary">
                            <div class="user-row">
                                {#if $clerkUser.imageUrl}
                                    <img
                                        class="avatar"
                                        src={$clerkUser.imageUrl}
                                        alt=""
                                        referrerpolicy="no-referrer"
                                    />
                                {:else}
                                    <div class="avatar fallback" aria-hidden="true">
                                        <IconUserCircle size={28} />
                                    </div>
                                {/if}

                                <div class="user-meta">
                                    <div class="user-label">{$t("auth.signed_in_as")}</div>
                                    <div class="user-value">
                                        {$clerkUser.fullName ||
                                            $clerkUser.username ||
                                            $clerkUser.primaryEmailAddress?.emailAddress ||
                                            $clerkUser.id}
                                    </div>
                                </div>
                            </div>

                            <div class="account-metrics">
                                <div class="points-card">
                                    <div class="points-label">
                                        {$t("auth.points_label")}
                                    </div>
                                    {#if pointsLoading}
                                        <div class="points-value loading">...</div>
                                    {:else if pointsErrorKey}
                                        <div class="points-value error">{$t(pointsErrorKey)}</div>
                                        <button class="button elevated" on:click={() => fetchPoints()}>
                                            {$t("button.retry")}
                                        </button>
                                    {:else if points !== null}
                                        <div class="points-value">{points}</div>
                                    {:else}
                                        <div class="points-value muted">--</div>
                                    {/if}
                                </div>

                                <div class="points-card membership-status-card">
                                    <div class="points-label">{$t("auth.membership_label")}</div>
                                    {#if pointsLoading}
                                        <div class="points-value loading">...</div>
                                    {:else if pointsErrorKey}
                                        <div class="points-value error">{$t(pointsErrorKey)}</div>
                                    {:else if membership?.active}
                                        <div class="points-value membership-active">
                                            {membershipPlanLabel(membership.planKey)}
                                        </div>
                                        <div class="subtext membership-status-subtitle">
                                            {$t("auth.membership_valid_until", {
                                                date: formatMembershipPeriod(
                                                    membership.currentPeriodEnd,
                                                ),
                                            })}
                                        </div>
                                    {:else}
                                        <div class="points-value muted">
                                            {$t("auth.membership_inactive")}
                                        </div>
                                    {/if}
                                </div>
                            </div>
                        </div>

                        <div class="actions">
                            <button
                                class="button elevated"
                                on:click={() => openUserProfile()}
                            >
                                <IconSettings size={18} />
                                {$t("auth.manage")}
                            </button>
                            <button class="button elevated" on:click={signOut}>
                                <IconLogout size={18} />
                                {$t("auth.sign_out")}
                            </button>
                        </div>
                    </section>



                    <section class="card x-follow-card" aria-labelledby="account-x-follow-title">
                        <div>
                            <div class="card-title" id="account-x-follow-title">{isChinese ? "关注 X 账号领取 100 积分" : "Follow us on X for 100 points"}</div>
                            <div class="subtext card-subtitle">{isChinese ? "关注后提交用户名和截图，审核通过即可领取。" : "Follow our account and submit your username and screenshot for review."}</div>
                        </div>
                        <a class="x-follow-action" href={`/${$page.params.lang}/free-points#x-follow-title`}>{isChinese ? "前往申请" : "Apply for 100 points"} <span aria-hidden="true">&rarr;</span></a>
                    </section>

                    <section class="card contact-card" bind:this={contactSectionEl}>
                        <details class="accordion" bind:open={contactAccordionOpen}>
                            <summary class="accordion-summary">
                                <div>
                                    <div class="card-title">{$t("auth.contact_points_title")}</div>
                                    <div class="subtext card-subtitle">
                                        {$t("auth.contact_points_subtitle")}
                                    </div>
                                </div>
                            </summary>

                            <div class="accordion-body">
                                <div class="contact-grid">
                                    {#if isChinese}
                                        <div class="contact-item">
                                            <div class="contact-label">
                                                {$t("auth.contact_points_wechat")}
                                            </div>
                                            <img
                                                class="contact-qr"
                                                src="/account/wechat.png"
                                                alt={$t("auth.contact_points_wechat_alt")}
                                            />
                                        </div>
                                    {:else}
                                        <div class="contact-item">
                                            <div class="contact-label">
                                                {$t("auth.contact_points_line")}
                                            </div>
                                            <img
                                                class="contact-qr"
                                                src="/account/line.png"
                                                alt={$t("auth.contact_points_line_alt")}
                                            />
                                        </div>
                                        <div class="contact-item">
                                            <div class="contact-label">
                                                {$t("auth.contact_points_whatsapp")}
                                            </div>
                                            <img
                                                class="contact-qr"
                                                src="/account/whatsapp.png"
                                                alt={$t("auth.contact_points_whatsapp_alt")}
                                            />
                                        </div>
                                    {/if}
                                </div>

                                <div class="subtext contact-note">
                                    {$t("auth.contact_points_note")}
                                </div>
                            </div>
                        </details>
                    </section>

                    <section class="card referral-card" bind:this={referralSectionEl}>
                        <details class="accordion" bind:open={referralAccordionOpen}>
                            <summary class="accordion-summary">
                                <div>
                                    <div class="card-title">{$t("auth.referral_title")}</div>
                                    <div class="subtext card-subtitle">
                                        {$t("auth.referral_subtitle")}
                                    </div>
                                </div>
                            </summary>

                            <div class="accordion-body">
                                <div class="referral-link-row">
                                    <div class="referral-link-label">
                                        {$t("auth.referral_link_label")}
                                    </div>
                                    {#if referralLink}
                                        <div class="referral-link-controls">
                                            <input
                                                class="referral-link-input"
                                                readonly
                                                value={referralLink}
                                                on:focus={selectReferralLinkOnFocus}
                                            />
                                            {#if nativeShareSupported}
                                                <button
                                                    class="button elevated active"
                                                    on:click={() => void shareReferralLink()}
                                                >
                                                    {$t("button.share")}
                                                </button>
                                            {/if}
                                            <button
                                                class="button elevated"
                                                on:click={() => void copyReferralLink()}
                                                disabled={!referralLink}
                                            >
                                                {#if referralCopyState === "copied"}
                                                    {$t("auth.referral_copied")}
                                                {:else if referralCopyState === "failed"}
                                                    {$t("auth.referral_copy_failed")}
                                                {:else}
                                                    {$t("auth.referral_copy")}
                                                {/if}
                                            </button>
                                        </div>
                                    {:else}
                                        <div class="subtext">{$t("auth.loading")}</div>
                                    {/if}
                                </div>

                                <div class="subtext referral-rules">
                                    <div class="rules-title">{$t("auth.referral_rules_title")}</div>
                                    <div class="rules-list">
                                        <div>{$t("auth.referral_rule_1")}</div>
                                        <div>{$t("auth.referral_rule_2")}</div>
                                        <div>{$t("auth.referral_rule_3")}</div>
                                    </div>
                                </div>
                            </div>
                        </details>
                    </section>

                    <section class="card promotion-card" bind:this={promotionSectionEl}>
                        <details class="accordion" bind:open={promotionAccordionOpen}>
                            <summary class="accordion-summary">
                                <div>
                                    <div class="card-title">
                                        {isChinese ? $t("auth.promotion_title") : $t("dialog.offer.share_title", { count: 300 })}
                                    </div>
                                    <div class="subtext card-subtitle">
                                        {isChinese ? $t("auth.promotion_subtitle") : $t("dialog.offer.share_summary")}
                                    </div>
                                </div>
                            </summary>

                            <div class="accordion-body">
                                {#if !isChinese}
                                    <ShareRewardPanel source="account" />
                                {:else}
                                <div class="subtext promotion-rules-title">
                                    {$t("auth.promotion_rules")}
                                </div>
                                <div class="promotion-rules-list">
                                    <div>
                                        {$t("auth.promotion_post_rule")}
                                    </div>
                                    <div>
                                        {$t("auth.promotion_video_rule")}
                                    </div>
                                    <div>
                                        {$t("auth.promotion_submit_rule")}
                                    </div>
                                </div>

                                <div class="promotion-form">
                                    <label class="promotion-label" for="promotion-type">
                                        {$t("auth.promotion_task_type")}
                                    </label>
                                    <select id="promotion-type" bind:value={promotionType}>
                                        <option value="post">
                                            {$t("auth.promotion_post_option")}
                                        </option>
                                        <option value="video">
                                            {$t("auth.promotion_video_option")}
                                        </option>
                                    </select>

                                    <label class="promotion-label" for="promotion-access-method">
                                        {$t("auth.promotion_access_label")}
                                    </label>
                                    <textarea
                                        id="promotion-access-method"
                                        rows="3"
                                        bind:value={promotionAccessMethod}
                                        placeholder={$t("auth.promotion_access_placeholder")}
                                    ></textarea>

                                    <button
                                        class="button elevated active"
                                        on:click={() => void submitPromotionRequest()}
                                        disabled={promotionSubmitting}
                                    >
                                        {#if promotionSubmitting}
                                            {$t("auth.promotion_submitting")}
                                        {:else}
                                            {$t("auth.promotion_submit")}
                                        {/if}
                                    </button>

                                    {#if promotionSubmitError}
                                        <div class="subtext error">{promotionSubmitError}</div>
                                    {/if}
                                    {#if promotionSubmitSuccess}
                                        <div class="subtext notice">{promotionSubmitSuccess}</div>
                                    {/if}
                                </div>
                                {/if}
                            </div>
                        </details>
                    </section>

                    {#if yearlyOfferProduct}
                        <button type="button" class="yearly-offer-banner" on:click={() => scrollToRequestedAccountSection("membership", "yearly")}>
                            <strong>{$t("auth.membership_new_year_offer")}: {$t("auth.membership_yearly")} {formatAmount(yearlyOfferProduct.amountFen, yearlyOfferProduct.currency)}</strong>
                            <span>{offerUntilText(yearlyOfferProduct)}</span>
                        </button>
                    {/if}

                    <section class="card topup-card" bind:this={topupSectionEl}>
                        <div class="topup-header">
                            <div class="topup-title">
                                {$t("auth.topup_title")}
                            </div>
                            <div class="subtext topup-subtitle">
                                {$t(topupSubtitleKey)}
                            </div>
                        </div>

                        {#if !isChinese}
                            <div class="provider-switch" role="tablist">
                                <button
                                        type="button"
                                        class="provider-option provider-option-with-avatar"
                                        class:active={selectedPaymentProvider === "buymeacoffee"}
                                        on:click={() => selectPaymentProvider("buymeacoffee")}
                                    >
                                        <img
                                            class="provider-avatar"
                                            src="/account/bambooyang-buymeacoffee.png"
                                            alt="Bamboo Yang"
                                        />
                                        <span>Buy Me a Coffee</span>
                                </button>
                                <button
                                        type="button"
                                        class="provider-option"
                                        class:active={selectedPaymentProvider === "nowpayments"}
                                        on:click={() => selectPaymentProvider("nowpayments")}
                                    >
                                        Crypto
                                </button>
                            </div>
                        {/if}

                        {#if creditProductsLoading}
                            <div class="subtext">{$t("auth.loading")}</div>
                        {:else if creditProductsErrorKey}
                            <div class="subtext error">{$t(creditProductsErrorKey)}</div>
                        {:else}
                            <div class="products-grid" use:watchCreditProductsGrid>
                                {#each displayedCreditProducts.filter((product) => selectedPaymentProvider !== "buymeacoffee" || showMoreCreditPackages || product.points < 35000) as product (product.key)}
                                    {@const isTest = product.key.startsWith("points_test_")}
                                    {@const isBest = !isTest && product.key === bestValueProductKey}
                                    {@const isRecommended =
                                        !isTest &&
                                        !isBest &&
                                        product.key === recommendedValueProductKey}

                                    <div
                                        class="product-card"
                                        class:recommended-product={isRecommended}
                                    >
                                        <div class="product-main">
                                            <div class="product-left">
                                                <div class="product-points">
                                                    {product.points} {$t("auth.points_label")}
                                                </div>
                                                <div class="subtext product-subtitle">
                                                    {formatUnitPrice(product)}
                                                </div>
                                            </div>
                                            <div class="product-right">
                                                {#if isTest}
                                                    <span class="badge test">{$t("auth.badge_test")}</span>
                                                {:else if isBest}
                                                    <span class="badge best">{$t("auth.badge_best")}</span>
                                                {:else if isRecommended}
                                                    <span class="badge rec">{$t("auth.badge_recommended")}</span>
                                                {/if}
                                                <div class="product-price">
                                                    {formatAmount(product.amountFen, product.currency)}
                                                </div>
                                            </div>
                                        </div>

                                        <div class="product-actions">
                                            {#if selectedPaymentProvider === "wechat"}
                                                <button
                                                    class="button elevated active"
                                                    disabled={purchaseLoading ||
                                                        activeOrder?.status === "CREATED"}
                                                    on:click={() => startWechatPay(product.key)}
                                                >
                                                    {$t("auth.wechat_pay")}
                                                </button>
                                            {:else if selectedPaymentProvider === "buymeacoffee"}
                                                <button
                                                    class="button elevated active"
                                                    disabled={purchaseLoading ||
                                                        product.enabled === false}
                                                    on:click={() =>
                                                        startBuyMeACoffeePay(product.key)}
                                                >
                                                    {$t("auth.bmc_buy", { count: product.points, price: formatAmount(product.amountFen, product.currency) })}
                                                </button>
                                            {:else if selectedPaymentProvider === "nowpayments"}
                                                <button
                                                    class="button elevated active"
                                                    disabled={purchaseLoading ||
                                                        activeOrder?.status === "CREATED" ||
                                                        product.enabled === false}
                                                    on:click={() =>
                                                        startNowPaymentsPay(product.key)}
                                                >
                                                    {$t("auth.nowpayments_pay")}
                                                </button>
                                            {/if}
                                        </div>
                                    </div>
                                {/each}
                            </div>
                        {/if}

                        {#if purchaseErrorKey}
                            <div class="subtext error">{$t(purchaseErrorKey)}</div>
                        {/if}
                        {#if purchaseNoticeKey}
                            <div class="subtext notice">{$t(purchaseNoticeKey)}</div>
                        {/if}
                        {#if selectedPaymentProvider === "buymeacoffee" && creditProducts.some((product) => product.points >= 35000)}
                            <button class="button elevated" aria-expanded={showMoreCreditPackages} on:click={() => showMoreCreditPackages = !showMoreCreditPackages}>{$t(showMoreCreditPackages ? "auth.fewer_packages" : "auth.more_packages")}</button>
                        {/if}

                        <div class="topup-notes">
                            {#if selectedPaymentProvider === "buymeacoffee"}
                                <div class="bmc-seller-card">
                                    <img
                                        src="/account/bambooyang-buymeacoffee.png"
                                        alt="Bamboo Yang"
                                        width="80"
                                        height="80"
                                    />
                                    <div class="bmc-seller-copy">
                                        <strong>Bamboo Yang</strong>
                                        <span class="subtext">FreeSaveVideo · Buy Me a Coffee</span>
                                        <p class="subtext">{$t("auth.bmc_payment_destination")}</p>
                                    </div>
                                </div>
                                <p class="subtext">{$t("auth.bmc_checkout_notice")}</p>
                                <p class="subtext bmc-methods-note">
                                    {$t("auth.bmc_payment_methods")}
                                    <button type="button" class="link-button" on:click={() => switchToCrypto("credit")}>{$t("auth.bmc_use_crypto")}</button>
                                </p>
                                <p class="subtext">{$t("auth.bmc_terms")}</p>
                                <p class="subtext">{$t("auth.bmc_usage_example")}</p>
                            {/if}
                            <p class="purchase-policy-notice">
                                {#if isChinese}
                                    购买即表示你同意<a href={`/${$page.params.lang}/about/terms`}>服务条款</a>和<a href={`/${$page.params.lang}/about/refund`}>退款政策</a>。积分购买及已生效会员不退款；订阅可随时取消，并从下一计费周期停止续费。
                                {:else}
                                    By purchasing, you agree to the <a href={`/${$page.params.lang}/about/terms`}>Terms of Service</a> and <a href={`/${$page.params.lang}/about/refund`}>Refund Policy</a>. Credit purchases and activated memberships are non-refundable. Subscriptions may be canceled for future billing.
                                {/if}
                            </p>
                        </div>
                    </section>

                    <section class="card membership-card" bind:this={membershipSectionEl}>
                            <div class="topup-header">
                                <div class="topup-title">
                                    {$t("auth.membership_title")}
                                </div>
                                <div class="subtext topup-subtitle">
                                    {$t(selectedPaymentProvider === "nowpayments" ? "auth.download_pass_subtitle" : "auth.membership_subtitle")}
                                </div>
                            </div>

                            {#if selectedPaymentProvider === "buymeacoffee"}
                                <p class="subtext bmc-methods-note">
                                    {$t("auth.bmc_payment_methods")}
                                    <button type="button" class="link-button" on:click={() => switchToCrypto("membership")}>{$t("auth.bmc_use_crypto")}</button>
                                </p>
                            {/if}

                            {#if membershipDailyLimit > 0 || membershipMonthlyLimit > 0}
                                <div class="membership-limit-summary">
                                    {#if membershipDailyLimit > 0}
                                        <span>
                                            {$t("auth.membership_daily_limit", {
                                                limit: membershipDailyLimit,
                                            })}
                                        </span>
                                    {/if}
                                    {#if membershipMonthlyLimit > 0}
                                        <span>
                                            {$t("auth.membership_monthly_limit", {
                                                limit: membershipMonthlyLimit,
                                            })}
                                        </span>
                                    {/if}
                                </div>
                            {/if}

                            {#if membership?.active}
                                <div class="membership-current">
                                    <div>
                                        <div class="membership-current-title">
                                            {$t("auth.membership_current", {
                                                plan: membershipPlanLabel(membership.planKey),
                                            })}
                                        </div>
                                        <div class="subtext membership-current-subtitle">
                                            {$t("auth.membership_valid_until", {
                                                date: formatMembershipPeriod(
                                                    membership.currentPeriodEnd,
                                                ),
                                            })}
                                        </div>
                                    </div>
                                    <div class="membership-usage">
                                        <span>
                                            {$t("auth.membership_daily_usage", {
                                                used:
                                                    membership.usage
                                                        ?.dailySuccessfulDownloads ?? 0,
                                                limit:
                                                    membershipDailyLimit,
                                            })}
                                        </span>
                                        <span>
                                            {$t("auth.membership_monthly_usage", {
                                                used:
                                                    membership.usage
                                                        ?.monthlySuccessfulDownloads ?? 0,
                                                limit:
                                                    membershipMonthlyLimit,
                                            })}
                                        </span>
                                    </div>
                                </div>
                            {/if}

                            {#if membershipProductsLoading}
                                <div class="subtext">{$t("auth.loading")}</div>
                            {:else if membershipProductsErrorKey}
                                <div class="subtext error">
                                    {$t(membershipProductsErrorKey)}
                                </div>
                            {:else}
                                <div class="products-grid membership-products-grid">
                                    {#each membershipProducts as product (product.key)}
                                        {@const originalPrice = originalYearlyPrice(product, $page.params.lang)}
                                        {@const isYearlyProduct = product.key === "member_yearly" || product.key === "member_yearly_recurring" || product.key === "member_yearly_nowpayments_founder" || product.key === "member_yearly_buymeacoffee"}
                                        <div
                                            id={isYearlyProduct ? "yearly-membership" : undefined}
                                            class="product-card membership-product-card"
                                            class:requested-product={requestedMembershipProduct === "yearly" && isYearlyProduct}
                                        >
                                            <div class="product-main">
                                                <div class="product-left">
                                                    <div class="product-points">
                                                        {membershipPlanLabel(product.planKey)}
                                                    </div>
                                                    <div class="subtext product-subtitle">
                                                        {formatMembershipProductSubtitle(product)}
                                                    </div>
                                                </div>
                                                <div class="product-right">
                                                    {#if product.key === "member_yearly" || product.key === "member_yearly_recurring" || product.key === "member_yearly_nowpayments_founder" || product.key === "member_yearly_buymeacoffee"}
                                                        <span class="badge best">
                                                            {$t("auth.badge_best")}
                                                        </span>
                                                    {:else if product.key === "member_3day" || product.key === "member_monthly_recurring" || product.key === "member_monthly_nowpayments" || product.key === "member_monthly_buymeacoffee"}
                                                        <span class="badge rec">
                                                            {$t("auth.badge_recommended")}
                                                        </span>
                                                    {/if}
                                                    {#if product.offer}
                                                        <span class="membership-promotion-label">
                                                            {$t("auth.membership_new_year_offer")}
                                                        </span>
                                                    {/if}
                                                    {#if originalPrice}
                                                        <s class="product-original-price">{formatAmount(originalPrice.amountFen, product.currency)}</s>
                                                    {/if}
                                                    <div class="product-price">
                                                        {formatAmount(
                                                            product.amountFen,
                                                            product.currency,
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {#if product.offer}
                                                <p class="subtext membership-offer-until">{offerUntilText(product)}</p>
                                                {#if originalPrice}
                                                    <p class="subtext membership-offer-until">{$t("auth.membership_original_price", { price: formatAmount(originalPrice.amountFen, product.currency), from: originalPrice.from, to: originalPrice.to })}</p>
                                                {/if}
                                            {/if}

                                            <div class="membership-benefits">
                                                <span>{$t("auth.membership_benefit_no_points")}</span>
                                                {#if isYearlyProduct && product.limits?.monthlySuccessfulDownloads}
                                                    <span>{$t("auth.membership_monthly_limit", { limit: product.limits.monthlySuccessfulDownloads })}</span>
                                                {/if}
                                                {#if membershipProductHasEntitlement(product, "ai_video_studio")}
                                                    <span>{$t("auth.membership_benefit_ai_video")}</span>
                                                {/if}
                                                {#if membershipProductHasEntitlement(product, "video_recording")}
                                                    <span>{$t("auth.membership_benefit_video_recording")}</span>
                                                {/if}
                                                {#if membershipProductHasEntitlement(product, "random_chat")}
                                                    <span>{$t("auth.membership_benefit_random_chat")}</span>
                                                {/if}
                                            </div>

                                            <div class="product-actions">
                                                {#if selectedPaymentProvider === "buymeacoffee"}
                                                    <button class="button elevated active" disabled={purchaseLoading || product.enabled === false || bmcPassPurchaseBlocked} on:click={() => startBuyMeACoffeePay(product.key, "membership")}>
                                                        {$t("auth.download_pass_buy", { days: product.durationDays, price: formatAmount(product.amountFen, product.currency) })}
                                                    </button>
                                                    {#if bmcPassPurchaseBlocked}<p class="subtext">{$t("auth.bmc_membership_incompatible")}</p>{/if}
                                                {:else if selectedPaymentProvider === "wechat"}
                                                    <button
                                                        class="button elevated active"
                                                        disabled={purchaseLoading ||
                                                            activeOrder?.status === "CREATED" ||
                                                            product.enabled === false}
                                                        on:click={() =>
                                                            startMembershipWechatPay(
                                                                product.key,
                                                            )}
                                                    >
                                                        {$t("auth.wechat_pay")}
                                                    </button>
                                                {:else if selectedPaymentProvider === "nowpayments"}
                                                    <button
                                                        class="button elevated active"
                                                        disabled={purchaseLoading ||
                                                            activeOrder?.status === "CREATED" ||
                                                            product.enabled === false}
                                                        on:click={() =>
                                                            startNowPaymentsPay(
                                                                product.key,
                                                                "membership",
                                                            )}
                                                    >
                                                        {$t("auth.nowpayments_pay")}
                                                    </button>
                                                {/if}
                                            </div>
                                        </div>
                                    {/each}
                                </div>
                            {/if}

                            {#if purchaseErrorKey}
                                <div class="subtext error">{$t(purchaseErrorKey)}</div>
                            {/if}
                            {#if purchaseNoticeKey}
                                <div class="subtext notice">{$t(purchaseNoticeKey)}</div>
                            {/if}
                    </section>
                {/if}
            </div>
        </div>

        {#if activeOrder && ["wechat", "buymeacoffee"].includes(activeOrder.provider)}
            <div
                class="payment-overlay"
                class:bmc-overlay={activeOrder.provider === "buymeacoffee"}
                role="presentation"
                on:click={clearActiveOrder}
            >
                <div class="payment-modal" class:bmc-modal={activeOrder.provider === "buymeacoffee"} class:return-view={buyMeACoffeeReturnView} on:click|stopPropagation>
                    <div class="payment-header">
                        <div class="payment-title">
                            {#if activeOrder.provider === "buymeacoffee"}
                                <span class="bmc-creator-identity">
                                    <img
                                        src="/account/bambooyang-buymeacoffee.png"
                                        alt="Bamboo Yang"
                                    />
                                    <span>
                                        <strong>FreeSaveVideo</strong>
                                        <small>Bamboo Yang · Buy Me a Coffee</small>
                                    </span>
                                </span>
                            {:else}
                                {$t("auth.wechat_qr_pay_title")}
                            {/if}
                        </div>
                        <button class={activeOrder.provider === "buymeacoffee" ? "bmc-close" : "button elevated"} type="button" aria-label={$t("auth.close")} on:click={clearActiveOrder}>
                            {#if activeOrder.provider === "buymeacoffee"}
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
                            {:else}{$t("auth.close")}{/if}
                        </button>
                    </div>

                    {#if buyMeACoffeeReturnView && activeOrder && $clerkUser}
                        <div class="payment-return-content">
                            {#key `${$clerkUser.id}:${activeOrder.kind}:${activeOrder.id}`}
                                <BuyMeACoffeeFeedback
                                    userId={$clerkUser.id} orderId={activeOrder.id} kind={activeOrder.kind}
                                    summary={$t(activeOrder.kind === "credit" ? "auth.bmc_credit_order_summary" : "auth.bmc_member_order_summary", {
                                        count: activeOrder.kind === "credit" ? activeOrder.points : 0,
                                        days: activeOrder.kind === "membership" ? activeOrder.duration_days : 0,
                                        price: formatAmount(activeOrder.amount_fen, activeOrder.currency),
                                    })}
                                    accountEmail={$clerkUser.primaryEmailAddress?.emailAddress || ""}
                                    checkoutUrl={buyMeACoffeeCheckoutUrl} statusError={buyMeACoffeeStatusError}
                                    savedFeedback={activeOrder.provider_data?.bmc_feedback}
                                    recheck={recheckBuyMeACoffeeFeedback} onCheckout={openBuyMeACoffeeCheckout} onClose={clearActiveOrder}
                                    onUseCrypto={isChinese ? null : () => switchToCrypto(activeOrder?.kind)}
                                />
                            {/key}
                        </div>
                    {:else}
                    <div class="subtext payment-subtitle" class:bmc-order-overview={activeOrder.provider === "buymeacoffee"}>
                        {#if activeOrder.provider === "buymeacoffee"}
                            <div class="bmc-order-heading">
                                <strong>{activeOrder.kind === "credit" ? `${activeOrder.points} ${$t("auth.points_label")}` : membershipPlanLabel(activeOrder.plan_key)}</strong>
                                <strong class="bmc-order-price">{formatAmount(activeOrder.amount_fen, activeOrder.currency)}</strong>
                            </div>
                            <p>{$t(activeOrder.kind === "membership" ? "auth.download_pass_terms" : "auth.bmc_terms", { days: activeOrder.kind === "membership" ? activeOrder.duration_days : 0 })}</p>
                            {#if activeOrder.kind === "membership"}
                                <p>{$t("auth.bmc_member_benefits")}</p>
                            {/if}
                        {:else}
                            {$t("auth.order_total")}: {formatAmount(activeOrder.amount_fen, activeOrder.currency)}
                            {#if activeOrder.kind === "credit"}
                                - {activeOrder.points} {$t("auth.points_label")}
                            {:else}
                                - {membershipPlanLabel(activeOrder.plan_key)}
                            {/if}
                        {/if}
                    </div>

                    {#if activeOrder.provider === "buymeacoffee" && activeOrder.status !== "PAID"}
                        <div class="bmc-payment-summary">
                            <p class="subtext">{$t("auth.bmc_payment_destination")}</p>
                        </div>
                    {/if}

                    <div class="payment-body">
                        <div class="payment-qr">
                            {#if activeOrder.status === "PAID"}
                                <div class="payment-success">
                                    {$t(
                                        activeOrder.kind === "membership"
                                            ? "auth.membership_payment_success"
                                            : "auth.payment_success",
                                    )}
                                </div>
                            {:else if activeOrder.provider === "buymeacoffee"}
                                <div class="bmc-payment-code">
                                    <strong class="bmc-email-title">{$t("auth.bmc_email_checkout_hint")}</strong>
                                    <div class="bmc-email-row">
                                        <span class="bmc-account-email">{$clerkUser?.primaryEmailAddress?.emailAddress || ""}</span>
                                        <button type="button" class="bmc-copy-button" class:copied={buyMeACoffeeEmailCopyState === "copied"} on:click={copyBuyMeACoffeeEmail}
                                            disabled={buyMeACoffeeEmailCopyState === "copying" || !$clerkUser?.primaryEmailAddress?.emailAddress}>
                                            <span class="bmc-icon"><OfferIcon name={buyMeACoffeeEmailCopyState === "copied" ? "check" : "copy"} /></span>
                                            <span aria-live="polite">{$t(buyMeACoffeeEmailCopyState === "copied" ? "auth.bmc_email_copied" : "auth.bmc_email_copy")}</span>
                                        </button>
                                    </div>
                                    <p class="subtext bmc-email-hint">{$t(activeOrder.kind === "membership" ? "auth.bmc_email_member_hint" : "auth.bmc_email_credit_hint")}</p>
                                    {#if buyMeACoffeeEmailCopyState === "failed"}
                                        <span class="subtext bmc-email-copy-status" role="alert">{$t("auth.bmc_email_copy_failed")}</span>
                                    {/if}
                                    {#if buyMeACoffeeCheckoutUrl}
                                        <a
                                            class="bmc-pay-button"
                                            href={buyMeACoffeeCheckoutUrl}
                                            target="_blank"
                                            rel="noreferrer noopener nofollow"
                                            on:click={openBuyMeACoffeeCheckout}
                                        >
                                            <span>{$t("auth.bmc_step_pay")}</span>
                                            <span class="bmc-icon"><OfferIcon name="arrow" /></span>
                                        </a>
                                    {/if}
                                    <p class="bmc-delivery-note"><span class="bmc-icon"><OfferIcon name="check" /></span><span>{$t(activeOrder.kind === "membership" ? "auth.bmc_member_checkout_notice" : "auth.bmc_checkout_notice")}</span></p>
                                    {#if !isChinese}
                                        <p class="subtext bmc-methods-note">
                                            {$t("auth.bmc_payment_methods")}
                                            <button type="button" class="link-button" on:click={() => switchToCrypto(activeOrder?.kind)}>{$t("auth.bmc_use_crypto")}</button>
                                        </p>
                                    {/if}
                                </div>
                            {:else if qrDataUrl}
                                <img
                                    class="payment-qr-image"
                                    src={qrDataUrl}
                                    alt={$t("auth.wechat_qr_alt")}
                                />
                            {:else}
                                <div class="payment-qr-placeholder">
                                    {$t("auth.qr_generating")}
                                </div>
                            {/if}

                        </div>

                        <div class="payment-status" class:bmc-pending-status={activeOrder.provider === "buymeacoffee" && activeOrder.status !== "PAID"}>
                            {#if activeOrder.status === "PAID"}
                                <div class="subtext payment-hint">
                                    {$t("auth.payment_paid_hint")}
                                </div>
                                {#if referralLink}
                                    <div class="payment-referral-cta">
                                        <div class="payment-referral-copy">
                                            <strong>{$t("auth.referral_title")}</strong>
                                            <span>{$t("auth.referral_subtitle")}</span>
                                        </div>
                                        <button
                                            class="button elevated payment-referral-button"
                                            on:click={() =>
                                                nativeShareSupported
                                                    ? shareReferralLink("payment_success")
                                                    : copyReferralLink("payment_success")}
                                        >
                                            {#if nativeShareSupported}
                                                {$t("button.share")}
                                            {:else if referralCopyState === "copied"}
                                                {$t("auth.referral_copied")}
                                            {:else if referralCopyState === "failed"}
                                                {$t("auth.referral_copy_failed")}
                                            {:else}
                                                {$t("auth.referral_copy")}
                                            {/if}
                                        </button>
                                    </div>
                                {/if}
                            {:else}
                                <div class="payment-wait">{$t("auth.payment_waiting")}</div>
                                <div class="subtext payment-hint">
                                    {#if activeOrder.provider === "buymeacoffee"}
                                        <a
                                            class="bmc-help-link"
                                            href={`mailto:celebrateyang@gmail.com?subject=${encodeURIComponent(`FreeSaveVideo payment help: order ${activeOrder.id}`)}&body=${encodeURIComponent(`Account email: ${$clerkUser?.primaryEmailAddress?.emailAddress || ""}\nOrder: ${activeOrder.id}\nPlease attach your Buy Me a Coffee receipt. Do not include card details.`)}`}
                                            on:click={() => activeOrder && trackBuyMeACoffeeStep("help_opened", activeOrder.id, activeOrder.kind)}
                                        >{$t(activeOrder.kind === "membership" ? "auth.bmc_member_help" : "auth.bmc_help")}</a>
                                        {#if buyMeACoffeeStatusError}
                                            <p role="alert">{$t("auth.bmc_status_error")}</p>
                                        {/if}
                                    {:else}
                                        {$t("auth.payment_waiting_hint")}
                                    {/if}
                                </div>
                            {/if}

                            {#if activeOrder.provider === "buymeacoffee"}
                                {#if activeOrder.status !== "PAID" && (buyMeACoffeeCheckoutOpened || buyMeACoffeeStatusError)}
                                    <button
                                        type="button"
                                        class="bmc-status-check"
                                        on:click={() => {
                                            if (activeOrder) checkActiveOrderStatus(activeOrder);
                                        }}
                                        disabled={orderStatusLoading}
                                    >{$t("auth.check_status")}</button>
                                {/if}
                            {:else}
                                <div class="payment-actions">
                                    {#if activeOrder.status !== "PAID"}
                                        <button
                                            class="button elevated"
                                            on:click={() => {
                                                if (activeOrder) checkActiveOrderStatus(activeOrder);
                                            }}
                                            disabled={orderStatusLoading}
                                        >
                                            {$t("auth.check_status")}
                                        </button>
                                    {/if}
                                    <button class="button elevated" on:click={clearActiveOrder}>
                                        {$t(activeOrder.status === "PAID" ? "auth.done" : "auth.cancel")}
                                    </button>
                                </div>
                            {/if}
                        </div>
                    </div>
                    {/if}
                </div>
            </div>
        {/if}
        {#if buyMeACoffeeSavedOrderId && !activeOrder}
            <div class="card">
                <p>{$t("auth.bmc_pending")}</p>
                <button class="button elevated" on:click={restoreBuyMeACoffeeOrder} disabled={orderStatusLoading}>{$t("auth.bmc_reopen")}</button>
                {#if buyMeACoffeeStatusError}<p role="alert">{$t("auth.bmc_status_error")}</p>{/if}
            </div>
        {/if}

    {:else}
        <section class="card">
            <div class="actions">
                <button
                    class="button elevated"
                    on:click={() => signIn(getRedirectForSignIn())}
                >
                    <IconLogin size={18} />
                    {$t("auth.sign_in")}
                </button>
                <button
                    class="button elevated active"
                    on:click={() => signUp(getRedirectForSignUp())}
                >
                    <IconUserPlus size={18} />
                    {$t("auth.sign_up")}
                </button>
            </div>
        </section>
    {/if}
</div>

<style>
    .bmc-methods-note { margin: 0; line-height: 1.5; }
    .link-button {
        display: inline;
        padding: 0;
        border: 0;
        background: none;
        color: var(--text);
        font: inherit;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
    }
    .account-container {
        max-width: 720px;
        margin: 0 auto;
        padding: 2rem 1rem;
        width: 100%;
    }

    .header {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 18px;
    }

    .title {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0;
        font-size: 1.6rem;
        letter-spacing: -0.5px;
        color: var(--text);
    }

    .subtitle {
        padding: 0;
        color: var(--subtext);
    }

    .card {
        background: var(--surface-1);
        border: 1px solid var(--surface-2);
        border-radius: calc(var(--border-radius) + 6px);
        padding: 18px;
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .card-title {
        margin: 0;
        font-size: 1rem;
        color: var(--text);
    }

    .card-subtitle {
        padding: 0;
    }

    .user-row {
        display: flex;
        align-items: center;
        gap: 14px;
    }

    .avatar {
        width: 44px;
        height: 44px;
        border-radius: 999px;
        object-fit: cover;
        background: var(--button);
        box-shadow: var(--button-box-shadow);
    }

    .avatar.fallback {
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text);
    }

    .user-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .user-label {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--subtext);
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }

    .user-value {
        font-weight: 600;
        color: var(--text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
    }

    .actions :global(button) {
        height: 42px;
        padding: 0 14px;
        gap: 8px;
    }

    .user-card,
    .topup-card {
        gap: 18px;
        overflow: hidden;
    }

    .referral-card {
        gap: 14px;
    }

    .accordion {
        border: 0;
        padding: 0;
        margin: 0;
    }

    .accordion-summary {
        list-style: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    }

    .accordion-summary::-webkit-details-marker {
        display: none;
    }

    .accordion-summary::after {
        content: "+";
        width: 28px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 999px;
        border: 1px solid var(--surface-2);
        color: var(--text);
        font-weight: 800;
        flex: 0 0 auto;
    }

    .accordion[open] > .accordion-summary::after {
        content: "–";
    }

    .accordion-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 12px;
    }

    .contact-card {
        gap: 12px;
    }

    .x-follow-card { gap: 12px; }
    .x-follow-action { align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 9px; color: var(--accent-strong); background: var(--accent-background); text-decoration: none; font-weight: 600; }
    .x-follow-action:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

    .contact-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: 12px;
    }

    .contact-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 12px;
        border-radius: 16px;
        border: 1px solid var(--surface-2);
        background: var(--surface-1);
    }

    .contact-label {
        font-size: 12px;
        font-weight: 800;
        color: var(--text);
        letter-spacing: 0.04em;
        text-transform: uppercase;
    }

    .contact-qr {
        width: 160px;
        height: 160px;
        object-fit: contain;
        background: #ffffff;
        border-radius: 12px;
        box-shadow: 0 0 0 1px var(--surface-2) inset;
    }

    .contact-note {
        padding: 0;
    }

    .referral-link-row {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .referral-link-label {
        font-size: 12.5px;
        font-weight: 700;
        color: var(--subtext);
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }

    .referral-link-controls {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 10px;
        align-items: center;
    }

    .referral-link-input {
        height: 42px;
        border-radius: 14px;
        border: 1px solid var(--surface-2);
        background: var(--surface-0);
        color: var(--text);
        padding: 0 12px;
        font-weight: 600;
        width: 100%;
        min-width: 0;
    }

    .referral-rules {
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .rules-title {
        font-weight: 800;
        color: var(--text);
        letter-spacing: -0.01em;
    }

    .rules-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
        color: var(--subtext);
        line-height: 1.5;
    }

    .promotion-card {
        gap: 14px;
    }

    .promotion-rules-title {
        padding: 0;
        font-weight: 800;
        color: var(--text);
    }

    .promotion-rules-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        color: var(--subtext);
        line-height: 1.5;
    }

    .promotion-form {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .promotion-label {
        font-size: 12.5px;
        font-weight: 700;
        color: var(--subtext);
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }

    .promotion-form select,
    .promotion-form textarea {
        border-radius: 14px;
        border: 1.5px solid var(--input-border);
        background-color: var(--background);
        color: var(--text);
        padding: 10px 12px;
        width: 100%;
        font: inherit;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.04) inset;
        transition:
            border-color 120ms ease,
            box-shadow 120ms ease,
            background-color 120ms ease;
    }

    .promotion-form select:hover,
    .promotion-form textarea:hover {
        border-color: var(--muted-strong);
    }

    .promotion-form select:focus,
    .promotion-form textarea:focus {
        border-color: var(--blue);
        box-shadow: 0 0 0 2px var(--blue) inset;
        outline: none;
    }

    .promotion-form textarea::placeholder {
        color: var(--subtext);
    }

    .promotion-form textarea {
        resize: vertical;
        min-height: 86px;
        line-height: 1.45;
    }

    .account-shell {
        --records-nav-width: 190px;
        --records-padding: 30px;
        display: grid;
        grid-template-columns: var(--records-nav-width) 1fr;
        gap: calc(var(--padding) * 1.5);
        align-items: start;
        width: min(1380px, calc(100vw - 90px));
        margin-left: 0;
        transform: none;
        position: relative;
        left: calc(50% - 50vw + 72px);
        padding-left: var(--records-padding);
    }

    .account-main {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .records-sidebar {
        position: sticky;
        top: 0;
        height: 100vh;
        overflow-y: auto;
        padding-top: 0;
        padding-bottom: var(--records-padding);
        display: flex;
        flex-direction: column;
        gap: var(--padding);
    }

    .records-sidebar-header {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .records-subtitle {
        padding: 0;
        letter-spacing: 0.2px;
        opacity: 0.85;
    }

    .records-title {
        margin: 0;
        font-size: 1.35rem;
        font-weight: 800;
        color: var(--secondary);
        letter-spacing: -0.3px;
    }

    .records-nav {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding-bottom: var(--padding);
    }

    .records-nav-title {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--gray);
        padding-left: 8px;
    }

    .records-menu-item {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 10px;
        width: 100%;
        min-height: 40px;
        border-radius: var(--border-radius);
        border: 1px solid transparent;
        background: transparent;
        color: var(--subtext);
        font-weight: 600;
        text-align: left;
        padding: 8px 10px;
        cursor: pointer;
        transition: background-color 120ms ease, color 120ms ease;
    }

    .records-menu-left {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1;
        min-width: 0;
        text-align: left;
    }

    .records-menu-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px;
        border-radius: 5px;
        background: var(--gray);
        color: var(--white);
        flex: 0 0 auto;
    }

    .records-menu-icon :global(svg) {
        stroke-width: 1.6px;
        width: 18px;
        height: 18px;
    }

    .records-menu-item:hover {
        background: var(--button-hover-transparent);
    }

    .records-menu-item.active {
        background: var(--primary);
        border-color: var(--primary);
        color: var(--button-text);
        box-shadow: var(--button-box-shadow);
    }

    .records-menu-item.active .records-menu-icon {
        background: var(--green);
    }

    .records-notification-badge {
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 999px;
        background: #ef233c;
        color: white;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
    }

    .records-content {
        min-width: 0;
        border: 1px solid var(--surface-2);
        border-radius: calc(var(--border-radius) + 6px);
        background: var(--surface-1);
        padding: 16px;
        margin-top: 0;
        margin-bottom: 0;
    }

    .records-table-wrap {
        overflow: auto;
        border-radius: 12px;
        border: 1px solid var(--surface-2);
        background: var(--surface-0);
    }

    .records-table {
        width: 100%;
        border-collapse: collapse;
        min-width: 880px;
        table-layout: fixed;
    }

    .records-table .col-time,
    .records-table .col-url {
        width: 170px;
    }

    .records-table th,
    .records-table td {
        border-bottom: 1px solid var(--surface-2);
        padding: 9px 10px;
        vertical-align: top;
    }

    .records-table th {
        text-align: left;
        font-size: 12px;
        color: var(--subtext);
        font-weight: 700;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        position: sticky;
        top: 0;
        background: var(--surface-1);
        z-index: 1;
    }

    .mono {
        font-family: var(--monospace);
    }

    .records-text {
        white-space: pre-wrap;
        line-height: 1.4;
        max-height: 130px;
        overflow: auto;
    }

    .records-url-cell a {
        color: var(--blue);
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .records-url-cell {
        min-width: 0;
    }

    .record-status {
        display: inline-flex;
        border-radius: 999px;
        padding: 2px 10px;
        font-size: 12px;
        font-weight: 700;
        border: 1px solid var(--surface-2);
        color: var(--subtext);
    }

    .record-status.pending {
        border-color: var(--yellow);
        color: var(--yellow);
    }

    .record-status.approved {
        border-color: var(--green);
        color: var(--green);
    }

    .record-status.rejected {
        border-color: var(--red);
        color: var(--red);
    }

    .records-mini {
        padding: 0;
        margin-top: 4px;
    }

    .account-summary {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: center;
        gap: 14px;
    }

    .account-metrics {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
    }

    .points-card {
        min-width: 120px;
        padding: 12px 14px;
        border-radius: 16px;
        border: 1px solid var(--surface-2);
        background: radial-gradient(
                120px 80px at top right,
                rgba(0, 0, 0, 0.08),
                transparent
            ),
            var(--surface-1);
        display: flex;
        flex-direction: column;
        gap: 2px;
        align-items: flex-end;
        text-align: right;
    }

    .membership-status-card {
        min-width: 190px;
    }

    .points-label {
        color: var(--subtext);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
    }

    .points-value {
        color: var(--secondary);
        font-size: 20px;
        font-weight: 900;
        letter-spacing: -0.02em;
        line-height: 1.1;
    }

    .points-value.muted {
        color: var(--gray);
    }

    .points-value.error {
        color: var(--red);
        font-size: 14px;
        font-weight: 700;
    }

    .points-value.membership-active {
        color: var(--green);
        font-size: 18px;
    }

    .membership-status-subtitle {
        padding: 0;
        font-size: 12px;
    }

    .membership-current {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 14px;
        border-radius: 18px;
        border: 1px solid var(--surface-2);
        background: var(--surface-1);
    }

    .membership-current-title {
        color: var(--text);
        font-weight: 900;
    }

    .membership-current-subtitle {
        padding: 0;
        margin-top: 4px;
    }

    .membership-usage {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        color: var(--subtext);
        font-size: 13px;
        font-weight: 700;
        white-space: nowrap;
    }

    .membership-products-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .membership-product-card {
        min-height: 178px;
    }

    .membership-benefits {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
    }

    .membership-benefits span {
        display: inline-flex;
        align-items: center;
        min-height: 24px;
        padding: 0 10px;
        border-radius: 999px;
        background: var(--surface-2);
        color: var(--subtext);
        font-size: 12px;
        font-weight: 800;
    }

    .topup-title {
        font-weight: 900;
        font-size: 16px;
        color: var(--text);
        letter-spacing: -0.01em;
    }

    .topup-subtitle {
        padding: 0;
    }

    .provider-switch {
        display: inline-flex;
        gap: 8px;
        padding: 6px;
        border-radius: 999px;
        border: 1px solid var(--surface-2);
        background: var(--surface-1);
        width: fit-content;
    }

    .provider-option {
        height: 34px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--subtext);
        font-weight: 800;
        cursor: pointer;
    }

    .provider-option.active {
        color: var(--text);
        border-color: var(--surface-2);
        background: var(--surface-1);
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.16);
    }

    .provider-option-with-avatar {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding-left: 6px;
    }

    .provider-avatar {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        object-fit: cover;
        box-shadow: 0 0 0 2px var(--surface-2);
    }

    .products-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
    }

    .product-card {
        padding: 14px;
        border-radius: 18px;
        border: 1px solid var(--surface-2);
        background: radial-gradient(
                120px 80px at top right,
                rgba(0, 0, 0, 0.06),
                transparent
            ),
            var(--surface-1);
        display: flex;
        flex-direction: column;
        gap: 10px;
        transition:
            transform 0.2s ease,
            border-color 0.2s ease;
    }

    .product-card:hover {
        border-color: var(--popup-stroke);
        transform: translateY(-1px);
    }

    .membership-subscription-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin: 0.85rem 0;
        padding: 0.8rem 0.9rem;
        border: 1px solid var(--border);
        border-radius: 0.8rem;
    }

    .membership-limit-summary {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 12px;
    }

    .membership-limit-summary span {
        padding: 7px 11px;
        border: 1px solid color-mix(in srgb, var(--green) 30%, var(--surface-2));
        border-radius: 999px;
        background: color-mix(in srgb, var(--green) 8%, var(--surface-1));
        color: var(--text);
        font-size: 13px;
        font-weight: 800;
    }

    .purchase-policy-notice {
        margin: 0;
        color: var(--subtext);
        font-size: 0.8rem;
        line-height: 1.5;
    }

    .purchase-policy-notice a {
        color: var(--text);
        font-weight: 700;
        text-underline-offset: 2px;
    }

    .product-card.recommended-product {
        border-color: var(--blue);
        box-shadow: 0 10px 24px rgba(32, 120, 255, 0.16);
    }

    .product-card.requested-product {
        position: relative;
        border-color: var(--blue);
        box-shadow: 0 10px 24px rgba(32, 120, 255, 0.16);
        scroll-margin: 24px;
    }

    .product-card.requested-product::before {
        content: "\1F449";
        position: absolute;
        top: 50%;
        left: -52px;
        z-index: 2;
        font-size: 34px;
        line-height: 1;
        filter: drop-shadow(0 4px 5px rgba(0, 0, 0, 0.18));
        pointer-events: none;
        animation: point-at-requested-product 0.9s ease-in-out infinite;
    }

    @keyframes point-at-requested-product {
        0%,
        100% {
            transform: translate(-5px, -50%);
        }
        50% {
            transform: translate(3px, -50%);
        }
    }

    .product-main {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 12px;
        align-items: start;
    }

    .product-points {
        font-weight: 900;
        color: var(--text);
        letter-spacing: -0.01em;
    }

    .product-price {
        font-weight: 900;
        color: var(--secondary);
        letter-spacing: -0.02em;
    }

    .product-original-price {
        color: var(--subtext);
        font-size: 13px;
        font-weight: 700;
    }

    .membership-promotion-label {
        color: var(--red);
        font-size: 12px;
        font-weight: 800;
        line-height: 1.2;
        text-align: right;
    }

    .membership-offer-until {
        padding: 0;
        font-weight: 700;
    }

    .yearly-offer-banner {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        width: 100%;
        padding: 14px 16px;
        border: 1px solid var(--red);
        border-radius: 14px;
        background: color-mix(in srgb, var(--red) 8%, var(--button));
        color: var(--text);
        text-align: left;
        cursor: pointer;
    }

    .yearly-offer-banner strong {
        font-size: 16px;
    }

    .yearly-offer-banner span {
        color: var(--subtext);
        font-size: 13px;
        line-height: 1.4;
    }

    .product-subtitle {
        padding: 0;
        opacity: 0.85;
    }


    .product-left {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .product-right {
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: flex-end;
    }

    .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 20px;
        padding: 0 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.02em;
        border: 1px solid var(--surface-2);
        background: var(--surface-1);
        color: var(--subtext);
    }

    .badge.test {
        border-color: var(--yellow);
        color: var(--yellow);
    }

    .badge.best {
        border-color: var(--green);
        color: var(--green);
    }

    .badge.rec {
        border-color: var(--blue);
        color: var(--blue);
    }

    .product-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
    }

    .product-actions :global(button) {
        height: 40px;
        padding: 0 14px;
        flex: 1;
        min-width: 120px;
        justify-content: center;
    }

    .product-actions :global(button.ghost) {
        background: transparent !important;
        box-shadow: none !important;
        border: 1px solid var(--surface-2) !important;
        color: var(--subtext) !important;
    }

    .notice {
        color: var(--green);
    }

    .payment-overlay {
        position: fixed;
        inset: 0;
        z-index: 120;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--padding);
        background: rgba(0, 0, 0, 0.4);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    }

    .payment-modal {
        box-sizing: border-box;
        max-height: calc(100dvh - var(--padding) * 2);
        overflow-y: auto;
        width: min(720px, calc(100% - var(--padding) * 2));
        border-radius: 24px;
        background: var(--popup-bg);
        box-shadow:
            0 0 0 2px var(--popup-stroke) inset,
            0 28px 80px rgba(0, 0, 0, 0.55);
        padding: 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .payment-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    }

    .payment-title {
        font-weight: 900;
        color: var(--text);
        letter-spacing: -0.02em;
        font-size: 16px;
    }

    .payment-modal.return-view { width: min(520px, calc(100% - var(--padding) * 2)); overflow: hidden; }
    .payment-return-content { overflow-y: auto; min-height: 0; padding: 8px 2px 4px; scrollbar-gutter: stable; }

    .payment-overlay.bmc-overlay {
        background: color-mix(in srgb, var(--text) 26%, transparent);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
    }

    .payment-modal.bmc-modal {
        width: min(560px, 100%);
        padding: 26px;
        gap: 20px;
        border: 1px solid var(--popup-stroke);
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.24);
        font-family: Arial, "Noto Sans", sans-serif;
        line-height: 1.5;
    }

    .bmc-modal .payment-title { font-size: 18px; font-weight: 700; }
    .bmc-modal :global(*) { font-family: inherit; }
    .bmc-modal .payment-body { grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .bmc-modal .payment-qr { min-width: 0; }

    .bmc-close {
        display: grid;
        place-items: center;
        flex: 0 0 36px;
        height: 36px;
        padding: 0;
        border: 1px solid var(--popup-stroke);
        border-radius: 50%;
        color: var(--subtext);
        background: transparent;
        cursor: pointer;
        transition: background 160ms ease, color 160ms ease;
    }

    .bmc-close:hover { background: var(--button-elevated-hover); color: var(--text); }

    .payment-modal.bmc-modal > .bmc-order-overview {
        display: grid;
        gap: 8px;
        padding: 18px;
        border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--popup-stroke));
        border-radius: 16px;
        background: color-mix(in srgb, var(--accent) 6%, var(--popup-bg));
    }

    .bmc-order-heading { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 6px 16px; color: var(--text); }
    .bmc-order-heading > strong { font-size: 18px; font-weight: 700; }
    .bmc-order-heading > .bmc-order-price { font-size: 26px; letter-spacing: -0.04em; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .bmc-order-overview p { margin: 0; padding: 0; font-size: 12px; line-height: 1.55; color: var(--muted-strong, var(--subtext)); }

    .bmc-creator-identity {
        display: inline-flex;
        align-items: center;
        gap: 10px;
    }

    .topup-notes {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 8px;
    }

    .bmc-seller-card {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 16px;
        border: 1px solid var(--surface-2);
        border-radius: var(--border-radius);
        background: var(--surface-1);
    }

    .bmc-seller-card > img {
        width: 80px;
        height: 80px;
        flex: 0 0 auto;
        border-radius: 50%;
        object-fit: cover;
    }

    .bmc-seller-copy {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
    }

    .bmc-seller-copy > strong {
        font-size: 1.1rem;
    }

    .bmc-seller-copy .subtext {
        margin: 0;
        padding: 0;
    }

    .bmc-creator-identity > img {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        object-fit: cover;
        box-shadow: 0 0 0 2px var(--surface-2);
    }

    .bmc-creator-identity > span {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .bmc-creator-identity small {
        color: var(--subtext);
        font-size: 12px;
        font-weight: 600;
    }

    .payment-subtitle {
        padding: 0;
    }

    .payment-body {
        display: grid;
        grid-template-columns: 260px 1fr;
        gap: 16px;
        align-items: stretch;
    }

    .payment-qr {
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: center;
    }

    .payment-qr-image {
        width: 240px;
        height: 240px;
        padding: 12px;
        background: #ffffff;
        border-radius: 18px;
        box-shadow: 0 0 0 1px var(--surface-2) inset;
    }

    .payment-qr-placeholder {
        width: 240px;
        height: 240px;
        border-radius: 18px;
        border: 1px dashed var(--surface-2);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--subtext);
        font-weight: 700;
    }

    .bmc-payment-code {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
    }

    .bmc-email-title {
        color: var(--text);
        font-size: 15px;
        font-weight: 600;
    }

    .bmc-account-email {
        display: block;
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        color: var(--text);
        user-select: all;
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.5;
        font-size: 14px;
        font-family: var(--monospace, monospace);
    }

    .payment-modal > .payment-subtitle { margin: 0; padding: 0; }
    .bmc-payment-summary { display: grid; gap: 8px; }
    .bmc-payment-summary p { margin: 0; padding: 0; font-size: 12px; line-height: 1.6; }
    .bmc-email-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 10px;
        padding: 8px 8px 8px 14px;
        border: 1px solid var(--input-border);
        border-radius: 12px;
        background: var(--button);
    }
    .bmc-copy-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        max-width: 100%;
        padding: 10px;
        min-height: 40px;
        border: 1px solid var(--button-stroke);
        border-radius: 8px;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        color: var(--text);
        background: var(--button-elevated);
        cursor: pointer;
        transition: background 160ms ease, color 160ms ease;
    }
    .bmc-copy-button:hover:not(:disabled) { background: var(--button-elevated-hover); }
    .bmc-copy-button.copied { color: var(--accent-strong); background: var(--accent-background); }
    .bmc-copy-button:disabled { opacity: .55; cursor: wait; }
    .bmc-icon { display: inline-flex; width: 18px; height: 18px; flex: 0 0 18px; }
    .bmc-icon :global(svg) { width: 100%; height: 100%; }
    .bmc-payment-code .bmc-email-hint { margin: -4px 0 4px; padding: 0; font-size: 12px; line-height: 1.5; }
    .bmc-email-copy-status { color: var(--red); font-size: 12px; }

    .bmc-pay-button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        min-height: 50px;
        padding: 12px 18px;
        box-sizing: border-box;
        border-radius: 12px;
        background: var(--button-active-bg);
        color: var(--button-active-text);
        text-decoration: none;
        font-size: 15px;
        font-weight: 700;
        box-shadow: 0 3px 8px color-mix(in srgb, var(--button-active-bg) 20%, transparent);
        transition: transform 160ms ease, box-shadow 160ms ease, filter 160ms ease;
    }
    .bmc-pay-button:hover { transform: translateY(-1px); filter: brightness(1.08); box-shadow: 0 6px 14px color-mix(in srgb, var(--button-active-bg) 26%, transparent); }
    .bmc-pay-button:active { transform: translateY(0); box-shadow: none; }
    .bmc-close:focus-visible, .bmc-copy-button:focus-visible, .bmc-pay-button:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 3px; }

    .bmc-delivery-note {
        display: flex;
        align-items: flex-start;
        justify-content: center;
        gap: 6px;
        margin: 0;
        padding: 0;
        color: var(--muted-strong, var(--subtext));
        font-size: 12px;
        line-height: 1.5;
    }
    .bmc-delivery-note .bmc-icon { color: var(--accent-strong); }

    .bmc-help-link {
        color: var(--green);
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    .payment-status {
        display: flex;
        flex-direction: column;
        gap: 10px;
        justify-content: space-between;
    }

    .payment-status.bmc-pending-status {
        display: flex;
        flex-flow: row wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 16px;
        padding-top: 16px;
        border-top: 1px solid var(--popup-stroke);
    }

    .bmc-pending-status .payment-wait { display: flex; align-items: center; gap: 8px; color: var(--subtext); font-size: 12px; font-weight: 400; }
    .bmc-pending-status .payment-wait::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); flex-shrink: 0; }
    .bmc-pending-status .bmc-help-link { color: var(--muted-strong, var(--subtext)); font-size: 12px; }
    .bmc-pending-status .bmc-help-link:hover { color: var(--accent-strong); }

    .bmc-status-check {
        align-self: flex-start;
        padding: 8px 0;
        border: 0;
        background: transparent;
        color: var(--muted-strong, var(--subtext));
        font: inherit;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
    }

    .bmc-status-check:hover:not(:disabled) {
        color: var(--green);
    }

    .bmc-status-check:focus-visible {
        outline: 2px solid var(--green);
        outline-offset: 3px;
        border-radius: 4px;
    }

    .bmc-status-check:disabled {
        opacity: 0.5;
        cursor: wait;
    }

    @media (prefers-reduced-motion: reduce) {
        .bmc-pay-button, .bmc-close, .bmc-copy-button { transition: none; }
        .bmc-pay-button:hover { transform: none; }
    }

    :global([data-reduce-motion="true"]) .bmc-pay-button,
    :global([data-reduce-motion="true"]) .bmc-close,
    :global([data-reduce-motion="true"]) .bmc-copy-button { transition: none; }
    :global([data-reduce-motion="true"]) .bmc-pay-button:hover { transform: none; }

    @media (max-width: 480px) {
        .payment-modal.bmc-modal { padding: 20px; gap: 16px; border-radius: 20px; }
        .bmc-creator-identity { gap: 8px; }
        .bmc-creator-identity small { font-size: 11px; }
        .bmc-email-row { grid-template-columns: minmax(0, 1fr); padding: 12px; }
        .bmc-copy-button { justify-self: start; }
        .bmc-order-heading > .bmc-order-price { font-size: 24px; }
    }

    .payment-success {
        color: var(--green);
        font-weight: 900;
        font-size: 15px;
    }

    .payment-referral-cta {
        display: grid;
        gap: 0.7rem;
        width: min(100%, 25rem);
        padding: 0.85rem;
        border: 1px solid var(--accent);
        border-radius: 0.85rem;
        background: color-mix(in srgb, var(--accent) 9%, transparent);
    }

    .payment-referral-copy {
        display: grid;
        gap: 0.3rem;
        line-height: 1.4;
    }

    .payment-referral-copy span {
        color: var(--text-secondary);
        font-size: 0.88rem;
    }

    .payment-referral-button {
        width: 100%;
    }

    .payment-wait {
        color: var(--secondary);
        font-weight: 900;
        font-size: 15px;
    }

    .payment-hint {
        padding: 0;
    }

    .payment-actions {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
    }

    .payment-actions :global(button) {
        height: 40px;
        padding: 0 14px;
        flex: 1;
        justify-content: center;
        min-width: 120px;
    }

    .skeleton-line {
        height: 14px;
        border-radius: 999px;
        background: var(--skeleton-gradient);
        animation: shimmer 1.2s linear infinite;
        background-size: 200% 100%;
    }

    .skeleton-line.short {
        width: 60%;
    }

    @keyframes shimmer {
        0% {
            background-position: 200% 0;
        }
        100% {
            background-position: -200% 0;
        }
    }

    @media screen and (max-width: 750px) {
        .account-shell {
            grid-template-columns: 1fr;
            padding-left: 0;
            width: 100%;
            margin-left: 0;
            transform: none;
            position: static;
            left: 0;
        }

        .account-main {
            gap: 10px;
        }

        .records-sidebar {
            position: static;
            height: auto;
            padding: var(--padding);
            border: 1px solid var(--surface-2);
            border-radius: calc(var(--border-radius) + 6px);
            background: var(--surface-1);
            margin-bottom: 10px;
        }

        .records-content {
            margin-top: 0;
            margin-bottom: 0;
        }
    }

    @media screen and (max-width: 535px) {
        .account-container {
            padding: 1.2rem 0;
        }

        .title {
            font-size: 1.35rem;
        }

        .account-summary {
            grid-template-columns: 1fr;
        }

        .account-metrics,
        .membership-current,
        .membership-usage {
            align-items: stretch;
            text-align: left;
        }

        .account-metrics,
        .membership-current {
            flex-direction: column;
        }

        .points-card {
            width: 100%;
            align-items: flex-start;
            text-align: left;
        }

        .products-grid {
            grid-template-columns: 1fr;
        }

        .product-card.requested-product {
            margin-top: 30px;
        }

        .product-card.requested-product::before {
            content: "\1F447";
            top: -42px;
            left: 18px;
            animation-name: point-down-at-requested-product;
        }

        @keyframes point-down-at-requested-product {
            0%,
            100% {
                transform: translateY(-4px);
            }
            50% {
                transform: translateY(3px);
            }
        }

        .payment-modal {
            padding: 14px;
            width: calc(100% - var(--padding) * 2);
        }

        .payment-body {
            grid-template-columns: 1fr;
        }

        .payment-qr-image,
        .payment-qr-placeholder {
            width: 220px;
            height: 220px;
        }

        .actions :global(button) {
            flex: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .product-card.requested-product::before {
            animation: none;
            transform: translate(-1px, -50%);
        }
    }

    @media screen and (max-width: 535px) and (prefers-reduced-motion: reduce) {
        .product-card.requested-product::before {
            transform: none;
        }
    }
</style>
