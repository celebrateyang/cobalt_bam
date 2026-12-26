<script lang="ts">
    import { page } from "$app/stores";
    import { t } from "$lib/i18n/translations";

    import PageNavTab from "$components/subnav/PageNavTab.svelte";
    import PageNavSection from "$components/subnav/PageNavSection.svelte";

    import IconQrcode from "@tabler/icons-svelte/IconQrcode.svelte";
    import IconTransfer from "@tabler/icons-svelte/IconTransfer.svelte";

    $: basePath = `/${$page.params.lang || "en"}/clipboard`;
</script>

<!-- Same look as the settings menu. PageNav itself is not used because its
     home path shows only the menu on phones, while /clipboard must open the
     transfer page directly for session links. -->
<div class="clipboard-page">
    <div class="clipboard-sidebar">
        <h2 class="clipboard-nav-title">{$t("tabs.clipboard")}</h2>
        <nav aria-label={$t("tabs.clipboard")}>
            <PageNavSection>
                <PageNavTab
                    tabPath={basePath}
                    tabTitle={$t("clipboard.qr_text.nav_transfer")}
                    iconColor="blue"
                >
                    <IconTransfer />
                </PageNavTab>
                <PageNavTab
                    tabPath="{basePath}/text"
                    tabTitle={$t("clipboard.qr_text.nav_text")}
                    iconColor="green"
                >
                    <IconQrcode />
                </PageNavTab>
            </PageNavSection>
        </nav>
    </div>
    <div class="clipboard-page-content">
        <slot></slot>
    </div>
</div>

<style>
    .clipboard-page {
        --subnav-nav-width: 250px;
        --subnav-padding: 30px;
        display: grid;
        width: 100%;
        grid-template-columns: var(--subnav-nav-width) minmax(0, 1fr);
        gap: calc(var(--subnav-padding) / 2);
        padding-left: var(--subnav-padding);
    }

    .clipboard-sidebar {
        position: sticky;
        top: 0;
        align-self: start;
        display: flex;
        flex-direction: column;
        gap: var(--padding);
        padding-top: var(--subnav-padding);
    }

    .clipboard-page-content {
        min-width: 0;
    }

    @media screen and (max-width: 750px) {
        .clipboard-page {
            display: flex;
            flex-direction: column;
            gap: var(--padding);
            padding: 0;
        }

        .clipboard-sidebar {
            position: static;
            align-self: stretch;
            padding: 0;
        }

        .clipboard-nav-title {
            display: none;
        }

        /* Two tabs side by side, so the page content stays near the top. */
        .clipboard-sidebar :global(#subnav-section-categories) {
            flex-direction: row;
        }

        .clipboard-sidebar :global(.subnav-tab) {
            flex: 1 1 0;
            min-width: 0;
            border-radius: var(--border-radius);
            box-shadow: none;
        }

        .clipboard-sidebar :global(.subnav-tab.active) {
            background: var(--secondary);
        }

        .clipboard-sidebar :global(.subnav-tab .subnav-tab-right) {
            display: none;
        }
    }
</style>
