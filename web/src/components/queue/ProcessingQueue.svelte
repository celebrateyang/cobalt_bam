<script lang="ts">
    import { t } from "$lib/i18n/translations";
    import { beforeNavigate, onNavigate } from "$app/navigation";

    import { getQueueSaveCandidates, saveQueueFile } from "$lib/task-manager/save-file";
    import { device } from "$lib/device";
    import settings from "$lib/state/settings";
    import { getProgress } from "$lib/task-manager/queue";
    import { pwaInstallBannerHeight } from "$lib/state/pwa-install-banner";
    import { queueVisible } from "$lib/state/queue-visibility";
    import { currentTasks } from "$lib/state/task-manager/current-tasks";
    import {
        clearQueue,
        queue as readableQueue,
    } from "$lib/state/task-manager/queue";

    import SectionHeading from "$components/misc/SectionHeading.svelte";
    import PopoverContainer from "$components/misc/PopoverContainer.svelte";
    import SaveLocationHint from "$components/save/SaveLocationHint.svelte";
    import ProcessingStatus from "$components/queue/ProcessingStatus.svelte";
    import ProcessingQueueItem from "$components/queue/ProcessingQueueItem.svelte";
    import ProcessingQueueStub from "$components/queue/ProcessingQueueStub.svelte";
    import ReferralGiftCard from "$components/points/ReferralGiftCard.svelte";

    import IconDownload from "@tabler/icons-svelte/IconDownload.svelte";
    import IconAlertTriangle from "@tabler/icons-svelte/IconAlertTriangle.svelte";
    import IconX from "@tabler/icons-svelte/IconX.svelte";

    const popoverAction = () => {
        $queueVisible = !$queueVisible;
    };
    let bulkSaving = false;

    $: queue = Object.entries($readableQueue);

    $: latestBatchSummary = (() => {
        type BatchSummary = {
            total: number;
            seen: number;
            completed: number;
            success: number;
        };

        const summaries = new Map<string, BatchSummary>();

        for (const [, item] of queue) {
            if (!item.batchSessionId) continue;

            const summary = summaries.get(item.batchSessionId) || {
                total: 0,
                seen: 0,
                completed: 0,
                success: 0,
            };

            summary.seen += 1;

            const total = item.batchSelectionTotal;
            if (typeof total === "number" && Number.isFinite(total) && total > 0) {
                summary.total = Math.max(summary.total, total);
            }

            if (item.state === "done") {
                const usesAutoSave = item.autoSave?.enabled === true;
                const autoSaveFinished =
                    item.autoSave?.state === "saved" || item.autoSave?.state === "error";
                const succeeded = usesAutoSave
                    ? item.autoSave?.state === "saved"
                    : true;

                if (succeeded) {
                    summary.success += 1;
                }
                if (!usesAutoSave || autoSaveFinished) {
                    summary.completed += 1;
                }
            } else if (item.state === "error") {
                summary.completed += 1;
            }

            summaries.set(item.batchSessionId, summary);
        }

        if (summaries.size === 0) return null;

        const latestSessionId = [...summaries.keys()].at(-1);
        if (!latestSessionId) return null;

        const latest = summaries.get(latestSessionId);
        if (!latest) return null;

        const total = latest.total > 0 ? latest.total : latest.seen;
        const finished = total > 0 && latest.completed >= total;

        return {
            total,
            success: latest.success,
            finished,
        };
    })();

    $: queueNotice = (() => {
        if (latestBatchSummary) {
            if (latestBatchSummary.finished) {
                return {
                    key: "save.queue_finished",
                    count: latestBatchSummary.success,
                };
            }

            return {
                key: "queue.waiting_notice",
                count: latestBatchSummary.total,
            };
        }

        if (queue.length && queue.every(([, item]) => item.state === "done" || item.state === "error")) {
            return {
                key: "save.queue_finished",
                count: queue.filter(([, item]) => item.state === "done").length,
            };
        }
        return {
            key: "queue.waiting_notice",
            count: queue.length,
        };
    })();

    $: totalProgress = queue.length ? queue.map(
        ([, item]) => getProgress(item, $currentTasks) * 100
    ).reduce((a, b) => a + b) / (100 * queue.length) : 0;

    $: indeterminate = queue.length > 0 && totalProgress === 0;
    $: pendingCount = queue.filter(([, item]) => item.state === "waiting" || item.state === "running").length;
    $: autoSaveBatchRunning = queue.some(([, item]) =>
        item.autoSave?.enabled &&
        (item.state === "waiting" || item.state === "running" || item.autoSave.state === "saving")
    );
    $: autoSavedCount = queue.filter(([, item]) => item.autoSave?.state === "saved").length;
    $: manualSaveCount = queue.filter(([, item]) =>
        item.state === "done" &&
        Boolean(item.resultFile) &&
        item.autoSave?.state !== "saved" &&
        item.autoSave?.state !== "saving"
    ).length;
    $: canBulkSave = manualSaveCount > 0 && pendingCount === 0;
    $: saveIndividually = device.is.mobile || !device.supports.directDownload || $settings.save.savingMethod !== "download";

    const saveAllDownloaded = async () => {
        if (bulkSaving || typeof window === "undefined") {
            return;
        }

        const snapshot = getQueueSaveCandidates($readableQueue, saveIndividually);
        if (!snapshot.length) {
            return;
        }

        bulkSaving = true;
        try {
            // A share sheet/dialog needs a fresh tap for each file. Never replace
            // a pending dialog with the next item or claim all files were saved.
            for (const [id] of snapshot) {
                const outcome = await saveQueueFile(id, "bulk");
                if (outcome !== "download") break;
            }
        } finally {
            setTimeout(() => {
                bulkSaving = false;
            }, 1200);
        }
    };

    onNavigate(() => {
        $queueVisible = false;
    });

    // On phones the open popover covers most of the page, so a tap outside it
    // (or Escape) must close it. Dialogs opened from the queue keep it open.
    const closeOnOutsidePointer = (event: PointerEvent) => {
        if (!$queueVisible) return;
        const target = event.target;
        if (!(target instanceof Element) || !target.isConnected) return;
        if (target.closest("#processing-queue, dialog")) return;
        $queueVisible = false;
    };

    const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || !$queueVisible) return;
        if (document.querySelector("dialog[open]")) return;
        $queueVisible = false;
    };

    beforeNavigate((event) => {
        if (event.type === "leave" && (totalProgress > 0 && totalProgress < 1)) {
            event.cancel();
        }
    });
</script>

<svelte:window on:pointerdown={closeOnOutsidePointer} on:keydown={closeOnEscape} />

<div
    id="processing-queue"
    class:pwa-banner-visible={$pwaInstallBannerHeight > 0}
    style={`--pwa-install-banner-height: ${$pwaInstallBannerHeight}px;`}
>
    <ProcessingStatus
        progress={totalProgress * 100}
        {indeterminate}
        expandAction={popoverAction}
    />

    <PopoverContainer
        id="processing-popover"
        expanded={$queueVisible}
        expandStart="right"
    >
        <div id="processing-header">
            <div class="header-top">
                <div class="header-title">
                    <SectionHeading
                        title={$t("queue.title")}
                        sectionId="queue"
                        nolink
                    />
                    <div class="queue-waiting-notice" aria-live="polite">
                        {$t(queueNotice.key, { count: queueNotice.count })}
                    </div>
                </div>
                <div class="header-buttons">
                    {#if canBulkSave}
                        <button
                            class="save-all-button"
                            on:click={saveAllDownloaded}
                            disabled={bulkSaving}
                            tabindex={!$queueVisible ? -1 : undefined}
                        >
                            <IconDownload />
                            {$t(saveIndividually ? "save.action.next" : "queue.save_all_done")}
                        </button>
                    {/if}
                    {#if queue.length}
                        <button
                            class="clear-button"
                            on:click={clearQueue}
                            tabindex={!$queueVisible ? -1 : undefined}
                        >
                            <IconX />
                            {$t("button.clear")}
                        </button>
                    {/if}
                </div>
            </div>
        </div>

        {#if pendingCount > 0}
            <div class="queue-save-warning queue-awake-warning" role="note">
                <span class="warning-icon" aria-hidden="true">
                    <IconAlertTriangle />
                </span>
                <p>
                    {$t(
                        autoSaveBatchRunning
                            ? "queue.keep_awake_auto_save_warning"
                            : "queue.keep_awake_warning"
                    )}
                </p>
            </div>
        {/if}

        <div id="processing-list" role="list" aria-labelledby="queue-title">
            {#each queue as [id, item] (id)}
                <ProcessingQueueItem {id} info={item} />
            {/each}
            {#if queue.length === 0}
                <ProcessingQueueStub />
            {/if}
            {#if $queueVisible}
                <div role="listitem"><ReferralGiftCard surface="queue" /></div>
            {/if}
        </div>
        {#if manualSaveCount > 1 && saveIndividually}
            <div class="queue-save-warning" role="note">
                <span class="warning-icon" aria-hidden="true">
                    <IconAlertTriangle />
                </span>
                <p>
                    {$t("save.individual")}
                </p>
            </div>
        {/if}
        {#if queue.some(([, item]) => item.state === "done")}
            <SaveLocationHint batch={autoSavedCount > 0} collapsible compact />
        {/if}
    </PopoverContainer>
</div>

<style>
    #processing-queue {
        --holder-padding: 12px;
        position: absolute;
        top: calc(env(safe-area-inset-top, 0px) + var(--holder-padding));
        right: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        justify-content: end;
        z-index: 9;
        pointer-events: none;
        padding: var(--holder-padding);
        width: calc(100% - var(--holder-padding) * 2);
        transition: top 0.2s ease;
    }

    #processing-queue.pwa-banner-visible {
        top: calc(
            env(safe-area-inset-top, 0px)
            + var(--pwa-install-banner-height)
            + var(--holder-padding)
        );
    }

    #processing-queue :global(#processing-popover) {
        gap: 12px;
        padding: 16px;
        padding-bottom: 0;
        width: calc(100% - 16px * 2);
        max-width: 425px;
    }

    #processing-header {
        display: flex;
        flex-direction: column;
        flex-wrap: wrap;
        gap: 3px;
    }

    .header-top {
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
    }

    .header-title {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
    }

    .queue-waiting-notice {
        font-size: 12px;
        line-height: 1.35;
        color: var(--gray);
    }

    .header-buttons {
        display: flex;
        flex-direction: row;
        gap: var(--padding);
    }

    .header-buttons button {
        font-size: 13px;
        font-weight: 500;
        padding: 0;
        background: none;
        box-shadow: none;
        text-align: left;
        border-radius: 3px;
        outline-offset: 5px;
    }

    .header-buttons button :global(svg) {
        height: 16px;
        width: 16px;
    }

    .clear-button {
        color: var(--medium-red);
    }

    .save-all-button {
        color: var(--secondary);
    }

    #processing-list {
        display: flex;
        flex-direction: column;
        max-height: 65vh;
        overflow-y: scroll;
        overflow-x: hidden;
    }

    .queue-save-warning {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        margin: 0 0 14px;
        padding: 10px 12px;
        border: 1px solid color-mix(in srgb, var(--secondary) 32%, transparent);
        border-left: 4px solid var(--secondary);
        border-radius: 8px;
        background:
            linear-gradient(
                90deg,
                color-mix(in srgb, var(--secondary) 12%, transparent),
                color-mix(in srgb, var(--button) 94%, transparent)
            );
        color: color-mix(in srgb, var(--text) 78%, var(--secondary));
        box-shadow: 0 8px 22px color-mix(in srgb, var(--secondary) 10%, transparent);
    }

    .queue-save-warning p {
        margin: 0;
        font-size: 13px;
        line-height: 1.45;
        font-weight: 600;
        letter-spacing: 0;
    }

    .queue-awake-warning {
        margin-bottom: 10px;
    }

    .warning-icon {
        display: flex;
        flex: 0 0 auto;
        justify-content: center;
        align-items: center;
        width: 22px;
        height: 22px;
        margin-top: 1px;
        border-radius: 50%;
        background-color: color-mix(in srgb, var(--secondary) 15%, var(--button));
        color: var(--secondary);
    }

    .warning-icon :global(svg) {
        width: 15px;
        height: 15px;
        stroke-width: 2.2px;
    }

    @media screen and (max-width: 535px) {
        #processing-queue {
            --holder-padding: 8px;
            padding-top: 4px;
            top: calc(env(safe-area-inset-top, 0px) + 4px);
        }

        #processing-queue.pwa-banner-visible {
            top: calc(
                env(safe-area-inset-top, 0px)
                + var(--pwa-install-banner-height)
                + 4px
            );
        }

        .queue-save-warning {
            margin-bottom: 10px;
            padding: 9px 10px;
        }
    }
</style>
