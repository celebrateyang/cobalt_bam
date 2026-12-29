<script lang="ts">
    import { t } from "$lib/i18n/translations";
    import { page } from "$app/stores";
    import { formatFileSize } from "$lib/util";
    import { saveQueueFile } from "$lib/task-manager/save-file";
    import SubtitleDownload from "$components/save/SubtitleDownload.svelte";
    import SupportLink from "$components/save/SupportLink.svelte";
    import { getProgress } from "$lib/task-manager/queue";

    import { removeItem } from "$lib/state/task-manager/queue";
    import { retrySchedulerBusy } from "$lib/task-manager/retry-scheduler";
    import { retryQueueItem } from "$lib/task-manager/retry-queue-item";
    import { queueVisible } from "$lib/state/queue-visibility";
    import { currentTasks } from "$lib/state/task-manager/current-tasks";
    import { hasFetchResumeStateForTask } from "$lib/state/task-manager/fetch-resume";
    import { canRetryOriginalAudio } from "$lib/task-manager/retry-request";
    import { describeRemaining, estimateRemainingMs } from "$lib/task-manager/eta";
    import { slowNetworkItems } from "$lib/task-manager/slow-network";
    import { createDialog } from "$lib/state/dialogs";

    import type { CobaltQueueItem, UUID } from "$lib/types/queue";
    import type { CobaltCurrentTasks } from "$lib/types/task-manager";

    import ProgressBar from "$components/queue/ProgressBar.svelte";

    import IconX from "@tabler/icons-svelte/IconX.svelte";
    import IconCheck from "@tabler/icons-svelte/IconCheck.svelte";
    import IconReload from "@tabler/icons-svelte/IconReload.svelte";
    import IconLoader2 from "@tabler/icons-svelte/IconLoader2.svelte";
    import IconExclamationCircle from "@tabler/icons-svelte/IconExclamationCircle.svelte";
    import IconDownload from "@tabler/icons-svelte/IconDownload.svelte";

    import IconFile from "@tabler/icons-svelte/IconFile.svelte";
    import IconMovie from "@tabler/icons-svelte/IconMovie.svelte";
    import IconMusic from "@tabler/icons-svelte/IconMusic.svelte";
    import IconPhoto from "@tabler/icons-svelte/IconPhoto.svelte";
    import IconDeviceMobile from "@tabler/icons-svelte/IconDeviceMobile.svelte";

    import { goto } from "$app/navigation";
    import { clipboardState } from "$lib/clipboard/clipboard-manager";
    import { get } from "svelte/store";
    import { isSignedIn } from "$lib/state/clerk";

    const itemIcons = {
        file: IconFile,
        video: IconMovie,
        audio: IconMusic,
        image: IconPhoto,
    };

    const getWorkerStatusKey = (worker: string) => (
        worker === "hls-fetch" ? "fetch" : worker
    );

    type Props = {
        id: UUID;
        info: CobaltQueueItem;
    }

    export let id: UUID;
    export let info: CobaltQueueItem;

    let retrying = false;
    let downloading = false;
    let hasResumeSnapshot = false;
    $: hasResumeSnapshot = info.state === "error" && hasFetchResumeStateForTask(id);
    const getWechatBrowserHandoffUrl = (item: CobaltQueueItem) => {
        if (item.state !== "error" || item.errorCode !== "queue.fetch.bad_response") return null;
        try {
            const sourceHost = new URL(item.originalRequest?.url || "").hostname;
            if (sourceHost !== "mp.weixin.qq.com") return null;
        } catch {
            return null;
        }
        const fetchStep = item.pipeline.find((step) => step.worker === "fetch");
        return fetchStep?.worker === "fetch" ? fetchStep.workerArgs.url : null;
    };
    $: browserHandoffUrl = getWechatBrowserHandoffUrl(info);

    const retry = async (info: CobaltQueueItem, originalAudio = false) => {
        if (!info.canRetry || !info.originalRequest) return;
        retrying = true;
        try {
            await retryQueueItem(id, info, originalAudio);
        } finally {
            retrying = false;
        }
    };

    const download = async () => {
        downloading = true;
        try {
            await saveQueueFile(id);
        } finally {
            downloading = false;
        }
    };

    const transfer = async (file: File) => {
        // Add file to clipboard manager state
        const fileToSend = new File([file], info.filename, { type: info.mimeType });
        clipboardState.update(state => ({
            ...state,
            files: [...state.files, fileToSend]
        }));
        // Navigate to clipboard page
        const currentLang = $page.url.pathname.match(/^\/([a-z]{2})/)?.[1] || 'en';
        const target = get(isSignedIn)
            ? `/${currentLang}/clipboard?mode=personal&autostart=1`
            : `/${currentLang}/clipboard`;
        await goto(target);
    };

    type StatusText = {
        info: CobaltQueueItem;
        currentTasks: CobaltCurrentTasks;
        retrying: boolean;
    };

    const generateStatusText = ({ info, retrying, currentTasks }: StatusText) => {
        switch (info.state) {
        case "running":
            const progress = getProgress(info, currentTasks);

            const runningWorkers = info.pipeline.filter(w => w.workerId in currentTasks);
            const running = new Set(runningWorkers.map(task => task.worker));
            const progresses = runningWorkers.map(w => currentTasks[w.workerId])
                                            .map(t => t.progress)
                                            .filter(p => p);

            let totalSize = progresses.reduce((s, p) => s + (p?.size ?? 0), 0);

            // if only fetch workers are running, then we should
            // show the sum of all running & completed fetch workers
            if (running.size === 1 && running.has("fetch")) {
                totalSize += Object.values(info.pipelineResults)
                                   .reduce((s, p) => s + (p?.size ?? 0), 0);
            }

            const runningText = [...running]
                .map(task => $t(`queue.state.running.${getWorkerStatusKey(task)}`))
                .join(", ");

            if (runningWorkers.length && totalSize > 0) {
                const formattedSize = formatFileSize(totalSize);
                if (progresses.some(p => p?.size && p.percentage === undefined)) {
                    return `${runningText}: ${formattedSize}`;
                }
                const remaining = runningWorkers.length === 1
                    ? estimateRemainingMs(
                        runningWorkers[0].workerId,
                        currentTasks[runningWorkers[0].workerId]?.progress?.percentage,
                    )
                    : null;
                const remainingText = remaining === null ? "" : (() => {
                    const label = describeRemaining(remaining);
                    return `, ${$t(label.key, { value: String(label.minutes) })}`;
                })();
                return `${runningText}: ${Math.floor(progress * 100)}%, ${formattedSize}${remainingText}`;
            }

            const firstUnstarted = info.pipeline.find(w => {
                if (info.pipelineResults[w.workerId])
                    return false;

                const task = currentTasks[w.workerId];
                if (!task || !task.progress) {
                    return true;
                }
            });

            if (firstUnstarted) {
                return $t(`queue.state.starting.${getWorkerStatusKey(firstUnstarted.worker)}`);
            }

            return runningText;

        case "done":
            if (info.autoSave?.state === "saving") {
                return $t("queue.state.auto_saving");
            }
            if (info.autoSave?.state === "saved") {
                return $t("queue.state.auto_saved", {
                    value: info.autoSave.directoryName || "",
                });
            }
            if (info.saveOutcome && info.saveOutcome !== "dialog") {
                return `${$t(`save.result.${info.saveOutcome}`)} ${formatFileSize(info.resultFile?.size)}`;
            }
            if (info.autoSave?.state === "error") {
                return $t("queue.state.auto_save_failed");
            }
            return `${$t("save.result.ready")} ${formatFileSize(info.resultFile?.size)}`;

        case "error":
            if (retrying) return $t("queue.state.retrying");
            if (hasResumeSnapshot && info.errorCode === "queue.fetch.stalled") {
                return `${$t(`error.${info.errorCode}`)} ${$t("button.continue")}`;
            }
            return $t(`error.${info.errorCode}`);

        case "waiting":
            return $t("queue.state.waiting");
        }
    };

    const getWorkerProgress = (item: CobaltQueueItem, workerId: UUID): number | undefined => {
        if (item.state === 'running' && item.pipelineResults[workerId]) {
            return 100;
        }

        const workerIndex = item.pipeline.findIndex(w => w.workerId === workerId);
        if (workerIndex === -1) {
            return;
        }

        const worker = item.pipeline[workerIndex];
        const task = $currentTasks[worker.workerId];
        if (task?.progress?.percentage !== undefined) {
            return Math.max(0, Math.min(100, task.progress.percentage));
        }
    }

    /*
        params are passed here because svelte will re-run
        the function every time either of them is changed,
        which is what we want in this case :3
    */
    $: statusText = generateStatusText({
        info,
        retrying,
        currentTasks: $currentTasks
    });

    $: showNetworkStalledNotice =
        info.state === "running" &&
        info.pipeline.some((worker) => (
            worker.worker === "fetch" &&
            $currentTasks[worker.workerId]?.progress?.networkStalled === true
        ));

    $: showConnectionSuspectNotice =
        info.state === "running" &&
        info.pipeline.some((worker) => (
            worker.worker === "fetch" &&
            $currentTasks[worker.workerId]?.progress?.connectionSuspect === true
        ));

    $: slowSpeed = (info.state === "running" || info.state === "error") && !retrying
        ? $slowNetworkItems[id]
        : undefined;
    $: slowSpeedText = slowSpeed === undefined
        ? ""
        : `${Math.max(1, Math.round(slowSpeed / 1024))} KB/s`;

    // Opens in place even when signed out: leaving for the sign-in page could
    // interrupt the download, and the dialog also lists other contact options.
    const reportSlowNetwork = () => createDialog({
        id: "feedback",
        type: "feedback",
        initialVideoUrl: info.originalRequest?.url ?? "",
        initialPhenomenon: $t("queue.slow_network_report", { value: slowSpeedText }),
    });

    $: MediaTypeIcon = itemIcons[info.mediaType];

    const getPointsSummary = (points?: CobaltQueueItem["points"]) => {
        if (points?.status === "held" && Number.isFinite(points.required)) {
            return $t("save.points.held", { value: String(points.required) });
        }
        if (points?.status !== "finalized") return null;
        const charged = points?.charged;
        if (!Number.isFinite(charged)) return null;

        const before = points?.before;
        const after = points?.after;
        if (Number.isFinite(before) && Number.isFinite(after)) {
            return `${$t("save.points.charged", { value: String(charged) })} (${before} -> ${after})`;
        }

        return $t("save.points.charged", { value: String(charged) });
    };

    $: pointsSummary = info.state === "done" ? getPointsSummary(info.points) : null;
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
    class="processing-item"
    class:done={info.state === "done"}
    class:saved={info.saveRequested}
    role="listitem"
    tabindex={$queueVisible ? 0 : -1}
    class:queue-hidden={!$queueVisible}
>
    <div class="processing-info">
        <div class="file-title">
            <div class="processing-type">
                <MediaTypeIcon />
            </div>
            <span class="filename" title={info.filename}>
                {info.filename}
            </span>
        </div>

        {#if info.state === "running"}
            <div class="progress-holder">
                {#each info.pipeline as task}
                    <ProgressBar
                        percentage={getWorkerProgress(info, task.workerId) || 0}
                        workerId={task.workerId}
                        pipelineResults={info.pipelineResults}
                    />
                {/each}
            </div>
        {/if}

        <div class="file-status {info.state}" class:retrying>
            <div class="status-icon">
                {#if info.state === "done"}
                    <IconCheck />
                {/if}
                {#if info.state === "error" && !retrying}
                    <IconExclamationCircle />
                {/if}
                {#if info.state === "running" || retrying}
                    <div class="status-spinner">
                        <IconLoader2 />
                    </div>
                {/if}
            </div>

            <div class="status-text" role={info.state === "done" ? "status" : undefined} aria-live={info.state === "done" ? "polite" : "off"}>
                {statusText}
            </div>
        </div>
        {#if showConnectionSuspectNotice}
            <div class="network-stalled-notice" role="status" aria-live="polite">
                {$t("queue.connection_suspect")}
            </div>
        {:else if slowSpeedText}
            <div class="network-stalled-notice">
                <span>{$t("queue.slow_network", { value: slowSpeedText })}</span>
                <button class="slow-network-feedback" on:click={reportSlowNetwork}>
                    {$t("queue.slow_network_feedback")}
                </button>
            </div>
        {:else if showNetworkStalledNotice}
            <div class="network-stalled-notice" role="status" aria-live="polite">
                {$t("queue.network_stalled_waiting")}
            </div>
        {/if}
        {#if pointsSummary}
            <div class="points-status">
                {pointsSummary}
            </div>
        {/if}
    </div>

    <div class="file-actions">
        {#if info.state === "done" && info.resultFile}
            {#if info.autoSave?.state !== "saved"}
                <button
                    class="button action-button"
                    class:save-button={info.state === "done"}
                    class:saved={info.saveRequested}
                    aria-label={$t(info.saveRequested ? "save.action.again" : "button.save")}
                    on:click={download}
                    disabled={downloading || info.autoSave?.state === "saving"}
                    class:downloading
                >
                    {#if downloading || info.autoSave?.state === "saving"}
                        <IconLoader2 />
                    {:else if info.saveRequested}
                        <IconDownload />
                        <span>{$t("save.action.again")}</span>
                    {:else}
                        {$t("button.save")}
                    {/if}
                </button>
            {/if}
            {#if info.mediaType === "video" && info.originalRequest?.url && !info.originalRequest.batch}
                {#key info.originalRequest.url}
                    <SubtitleDownload url={info.originalRequest.url} filename={info.filename} inActionBar />
                {/key}
            {/if}
            {#if info.autoSave?.state !== "saved"}
                <button
                    class="button action-button"
                    aria-label="传到其他设备"
                    title="Send to other device"
                    on:click={() => transfer(info.resultFile)}
                >
                    <IconDeviceMobile />
                </button>
            {/if}
        {/if}

        {#if !retrying}
            {#if info.state === "error" && info?.canRetry}
                <button
                    class="button action-button"
                    class:resume-button={hasResumeSnapshot}
                    aria-label={$t(hasResumeSnapshot ? "button.continue" : "button.retry")}
                    title={$t(hasResumeSnapshot ? "button.continue" : "button.retry")}
                    on:click={() => retry(info)}
                    disabled={$retrySchedulerBusy}
                >
                    <IconReload />
                    {#if hasResumeSnapshot}
                        <span>{$t("button.continue")}</span>
                    {/if}
                </button>
            {/if}
            {#if browserHandoffUrl}
                <a
                    class="button action-button"
                    href={browserHandoffUrl}
                    download={info.filename}
                    target="_blank"
                    rel="noreferrer noopener nofollow"
                    aria-label={$t("button.download")}
                    title={$t("button.download")}
                >
                    <IconDownload />
                </a>
            {/if}
            <button
                class="button action-button"
                aria-label={$t(`button.${info.state === "done" ? "delete" : "remove"}`)}
                on:click={() => removeItem(id)}
                disabled={downloading}
            >
                <IconX />
            </button>
        {/if}
    </div>
</div>
{#if info.state === "error" || (info.state === "done" && info.saveOutcome === "failed")}
    <div class="save-feedback">
        {#if !retrying && canRetryOriginalAudio(info)}
            <button
                class="button original-audio-button"
                on:click={() => retry(info, true)}
                disabled={$retrySchedulerBusy}
            >
                <IconMusic />
                <span>{$t("button.download.original_audio")}</span>
            </button>
        {/if}
        <SupportLink />
    </div>
{/if}

<style>
    .save-feedback { margin: 0 0 12px; font-size: 12px; line-height: 1.45; }
    .original-audio-button {
        display: flex;
        gap: 6px;
        max-width: 100%;
        margin: 6px 0;
        font-size: 12px;
        white-space: normal;
        text-align: start;
    }
    .original-audio-button :global(svg) { width: 18px; height: 18px; flex-shrink: 0; }
    .processing-item,
    .file-actions {
        display: flex;
        flex-direction: row;
        justify-content: flex-start;
        align-items: center;
        position: relative;
    }

    .processing-item {
        width: 100%;
        padding: 8px 0;
        gap: 8px;
        border-bottom: 1.5px var(--button-elevated) solid;
        border-radius: 6px;
        box-sizing: border-box;
        transition:
            background-color 0.18s ease,
            border-color 0.18s ease,
            padding 0.18s ease;
    }

    .processing-item.saved {
        padding-left: 8px;
        border-left: 3px solid var(--secondary);
        background-color: color-mix(in srgb, var(--secondary) 10%, transparent);
    }

    .processing-item.done {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: start;
    }

    .processing-item.done .file-actions {
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
    }

    .processing-type {
        display: flex;
    }

    .processing-type :global(svg) {
        width: 18px;
        height: 18px;
        stroke-width: 1.5px;
    }

    .processing-info {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
        font-size: 13px;
        gap: 4px;
        font-weight: 500;
    }

    .progress-holder {
        display: flex;
        flex-direction: row;
        gap: 2px;
    }

    .file-title {
        display: flex;
        flex-direction: row;
        min-width: 0;
        gap: 4px;
        line-break: anywhere;
    }

    .filename {
        display: block;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: pre;
        text-overflow: ellipsis;
    }

    .file-status {
        font-size: 12px;
        color: var(--gray);
        line-break: anywhere;
        display: flex;
        align-items: center;
    }

    .points-status {
        font-size: 12px;
        color: var(--gray);
        line-break: anywhere;
    }

    .network-stalled-notice {
        margin-top: 4px;
        padding: 6px 8px;
        border-left: 3px solid var(--yellow);
        border-radius: 4px;
        background: color-mix(in srgb, var(--yellow) 10%, transparent);
        color: var(--gray);
        font-size: 12px;
        line-height: 1.4;
    }

    .slow-network-feedback {
        display: block;
        margin-top: 4px;
        padding: 4px 0;
        border: none;
        background: none;
        box-shadow: none;
        color: var(--secondary);
        font: inherit;
        font-weight: 600;
        text-align: start;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
    }

    .file-status.error:not(.retrying) {
        color: var(--medium-red);
    }

    .file-status :global(svg) {
        width: 16px;
        height: 16px;
        stroke-width: 2px;
    }

    .status-icon,
    .status-spinner,
    .status-text {
        display: flex;
    }

    .status-text {
        line-break: normal;
        overflow-wrap: anywhere;
        min-width: 0;
    }

    /*
        margin is used instead of gap cuz queued state doesn't have an icon.
        margin is applied only to the visible icon, so there's no awkward gap.
    */
    .status-icon :global(svg) {
        margin-right: 6px;
    }

    :global([dir="rtl"]) .status-icon :global(svg) {
        margin-left: 6px;
        margin-right: 0;
    }

    .file-actions {
        flex-shrink: 0;
        gap: 4px;
    }

    @media (hover: hover) {
        .file-actions {
            position: absolute;
            right: 0;
            background-color: var(--button);
            height: 90%;
            padding-left: 18px;

            transform: translateX(5px);

            opacity: 0;
            transition: opacity 0.15s, transform 0.15s;

            mask-image: linear-gradient(
                90deg,
                rgba(255, 255, 255, 0) 0%,
                rgba(0, 0, 0, 1) 20%
            );
        }

        .queue-hidden .file-actions {
            visibility: hidden;
        }

        :global([dir="rtl"]) .file-actions {
            left: 0;
            right: unset;
            padding-left: 0;
            padding-right: 18px;

            transform: translateX(-5px);

            mask-image: linear-gradient(
                -90deg,
                rgba(255, 255, 255, 0) 0%,
                rgba(0, 0, 0, 1) 20%
            );
        }

        .processing-item:hover .file-actions,
        .processing-item:focus-within .file-actions {
            opacity: 1;
            transform: none;
        }

        .processing-item.done .file-actions {
            position: static;
            right: auto;
            background-color: transparent;
            height: auto;
            padding-left: 0;
            transform: none;
            opacity: 1;
            mask-image: none;
        }

        :global([dir="rtl"]) .processing-item.done .file-actions {
            left: auto;
            right: auto;
            padding-right: 0;
        }
    }

    @media (hover: none) {
        .processing-info {
            overflow: hidden;
            flex: 1;
        }
    }

    .action-button {
        padding: 8px;
        height: auto;
        box-shadow: none;
        transition: opacity 0.2s;
    }

    .action-button.save-button {
        padding: 8px 12px;
        font-size: 12px;
        line-height: 1;
        color: var(--background);
        background-color: var(--secondary);
        box-shadow: 0 0 0 0 color-mix(in srgb, var(--secondary) 42%, transparent);
        animation: save-pulse 1.45s ease-in-out infinite;
        will-change: transform, box-shadow;
    }

    .action-button.save-button.saved {
        gap: 5px;
        color: var(--secondary);
        background-color: color-mix(in srgb, var(--secondary) 13%, var(--button));
        box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--secondary) 45%, transparent);
        animation: none;
        will-change: auto;
    }

    .action-button.save-button:hover,
    .action-button.save-button:focus-visible {
        animation-play-state: paused;
        transform: translateY(-1px);
        box-shadow: 0 0 0 4px color-mix(in srgb, var(--secondary) 18%, transparent);
    }

    .action-button.save-button.saved:hover,
    .action-button.save-button.saved:focus-visible {
        box-shadow:
            inset 0 0 0 1.5px color-mix(in srgb, var(--secondary) 52%, transparent),
            0 0 0 4px color-mix(in srgb, var(--secondary) 16%, transparent);
    }

    .action-button.save-button.downloading,
    .action-button.save-button:disabled {
        animation: none;
        transform: none;
    }

    .action-button :global(svg) {
        width: 18px;
        height: 18px;
        stroke-width: 1.5px;
    }

    .action-button.resume-button {
        gap: 6px;
        padding: 8px 10px;
        line-height: 1;
        font-size: 12px;
    }

    .action-button:disabled {
        cursor: progress;
        opacity: 0.5;
    }

    .status-spinner :global(svg),
    .action-button.downloading :global(svg) {
        animation: spinner 0.7s infinite linear;
        will-change: transform;
    }

    .processing-item:first-child {
        padding-top: 0;
    }

    .processing-item:last-child {
        padding-bottom: 16px;
        border: none;
    }

    @keyframes save-pulse {
        0%,
        100% {
            transform: none;
            box-shadow: 0 0 0 0 color-mix(in srgb, var(--secondary) 36%, transparent);
        }

        48% {
            transform: translateY(-1px);
            box-shadow: 0 0 0 6px color-mix(in srgb, var(--secondary) 0%, transparent);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .action-button.save-button {
            animation: none;
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--secondary) 18%, transparent);
        }
    }
</style>
