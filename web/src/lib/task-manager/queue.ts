import { get } from "svelte/store";
import { t } from "$lib/i18n/translations";
import { ffmpegMetadataArgs } from "$lib/util";
import { createDialog } from "$lib/state/dialogs";
import { addItem } from "$lib/state/task-manager/queue";
import { openQueuePopover } from "$lib/state/queue-visibility";
import { uuid } from "$lib/util";

import type { CobaltQueueItem } from "$lib/types/queue";
import type { CobaltCurrentTasks } from "$lib/types/task-manager";
import { resultFileTypes, type CobaltPipelineItem, type CobaltPipelineResultFileType } from "$lib/types/workers";
import type { CobaltLocalProcessingResponse, CobaltSaveRequestBody } from "$lib/types/api";

export const getMediaType = (type: string) => {
    const kind = type.split('/')[0] as CobaltPipelineResultFileType;

    if (resultFileTypes.includes(kind)) {
        return kind;
    }
}

export const createRemuxPipeline = (file: File) => {
    const parentId = uuid();
    const mediaType = getMediaType(file.type);

    const pipeline: CobaltPipelineItem[] = [{
        worker: "remux",
        workerId: uuid(),
        parentId,
        workerArgs: {
            files: [file],
            ffargs: [
                "-c", "copy",
                "-map", "0"
            ],
            output: {
                type: file.type,
                format: file.name.split(".").pop(),
            },
        },
    }];

    if (mediaType) {
        addItem({
            id: parentId,
            state: "waiting",
            pipeline,
            filename: file.name,
            mimeType: file.type,
            mediaType,
        });

        openQueuePopover();
    }
}

export const createDirectCdnPipeline = (
    urls: string[],
    filename: string,
    mimeType: string,
    request: CobaltSaveRequestBody,
    oldTaskId?: string,
    options?: { useRangeRequests?: boolean },
) => {
    const candidates = urls.filter((value, index, list) => (
        typeof value === "string" && value.length > 0 && list.indexOf(value) === index
    ));
    if (!candidates.length) {
        return showError("pipeline.missing_response_data");
    }

    const parentId = oldTaskId || uuid();
    const pipeline: CobaltPipelineItem[] = [{
        worker: "fetch",
        workerId: uuid(),
        parentId,
        workerArgs: {
            url: candidates[0],
            urlCandidates: candidates.slice(1),
            tuning: {
                initialChunkBytes: 2 * 1024 * 1024,
                maxChunkBytes: 4 * 1024 * 1024,
                fastChunkMs: 2500,
                slowChunkMs: 8000,
                useRangeRequests: options?.useRangeRequests,
            },
            resume: {
                enabled: true,
                slot: 0,
            },
            validation: {
                expectedContentTypePrefixes: mimeType.startsWith("audio/")
                    ? [
                        "audio/",
                        "application/octet-stream",
                    ]
                    : [
                        "video/",
                        "application/octet-stream",
                    ],
                requireReliableSize: true,
            },
        },
    }];

    addItem({
        id: parentId,
        state: "waiting",
        pipeline,
        canRetry: true,
        originalRequest: request,
        filename,
        mimeType,
        mediaType: getMediaType(mimeType) || "video",
    });
    openQueuePopover();
};

const makeRemuxArgs = (info: CobaltLocalProcessingResponse) => {
    const ffargs = ["-c:v", "copy"];

    if (["merge", "remux"].includes(info.type)) {
        ffargs.push("-c:a", "copy");
    } else if (info.type === "mute") {
        ffargs.push("-an");
    }

    if (info.output.subtitles) {
        ffargs.push(
            "-c:s",
            info.output.filename.endsWith(".mp4") ? "mov_text" : "webvtt"
        );
    }

    if (
        ["weibo", "naver"].includes(info.service || "") &&
        info.source?.kind === "hls" &&
        info.output.filename.endsWith(".mp4")
    ) {
        ffargs.push("-bsf:a", "aac_adtstoasc");
    }

    ffargs.push(
        ...(info.output.metadata ? ffmpegMetadataArgs(info.output.metadata) : [])
    );

    return ffargs;
}

const makeAudioArgs = (info: CobaltLocalProcessingResponse) => {
    if (!info.audio?.format) {
        return;
    }

    const ffargs = [];

    if (info.audio.cover && info.audio.format === "mp3") {
        ffargs.push(
            "-map", "0",
            "-map", "1",
            ...(info.audio.cropCover ? [
                "-c:v", "mjpeg",
                "-vf", "scale=-1:720,crop=720:720",
            ] : [
                "-c:v", "copy",
            ]),
        );
    } else {
        ffargs.push("-vn");
    }

    ffargs.push(
        ...(info.audio.copy ? ["-c:a", "copy"] : ["-b:a", `${info.audio.bitrate}k`]),
        ...(info.output.metadata ? ffmpegMetadataArgs(info.output.metadata) : [])
    );

    if (info.audio.format === "mp3" && info.audio.bitrate === "8") {
        ffargs.push("-ar", "12000");
    }

    if (info.audio.format === "opus") {
        ffargs.push("-vbr", "off")
    }

    const outFormat = info.audio.format === "m4a" ? "ipod" : info.audio.format;

    ffargs.push('-f', outFormat);
    return ffargs;
}

const makeGifArgs = () => {
    return [
        "-vf",
        "scale=-1:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse",
        "-loop", "0",
        "-f", "gif"
    ];
}

const buildFallbackPipeline = (parentId: string, url: string): CobaltPipelineItem[] => ([{
    worker: "fetch",
    workerId: uuid(),
    parentId,
    workerArgs: {
        url,
    },
}]);

const buildFetchValidation = (info: CobaltLocalProcessingResponse) => {
    if (info.service === "bilibili") {
        return {
            expectedContentTypePrefixes: [
                "video/",
                "audio/",
                "application/octet-stream",
            ],
            requireReliableSize: true,
        };
    }

    if (info.service !== "tiktok") return undefined;

    return {
        expectedContentTypePrefixes: ["video/"],
        minBytes: 64 * 1024,
    };
};

const getDirectInputSources = (info: CobaltLocalProcessingResponse) => {
    if (!["hls", "direct"].includes(info.source?.kind || "") || !Array.isArray(info.source?.urls)) {
        return;
    }

    const sources = [...info.source.urls];

    if (info.source.subtitles) {
        sources.push(info.source.subtitles);
    }

    if (info.source.cover) {
        sources.push(info.source.cover);
    }

    return sources.reverse();
};

const getDirectSourceMimeType = (info: CobaltLocalProcessingResponse, source: string) => {
    if (!info.source?.urls?.length) {
        return "video/mp4";
    }

    if (info.type === "audio") {
        return "audio/mp4";
    }

    if (info.type === "mute") {
        return "video/mp4";
    }

    if (info.source.urls.length === 1) {
        return "video/mp4";
    }

    return source === info.source.urls[0] ? "video/mp4" : "audio/mp4";
};

const showError = (errorCode: string) => {
    return createDialog({
        id: "pipeline-error",
        type: "small",
        meowbalt: "error",
        buttons: [
            {
                text: get(t)("button.gotit"),
                main: true,
                action: () => {},
            },
        ],
        bodyText: get(t)(`error.${errorCode}`),
    });
}

export const createSavePipeline = (
    info: CobaltLocalProcessingResponse,
    request: CobaltSaveRequestBody,
    oldTaskId?: string
) => {
    // this is a pre-queue part of processing,
    // so errors have to be returned via a regular dialog

    if (!info.output?.filename || !info.output?.type) {
        return showError("pipeline.missing_response_data");
    }

    const parentId = oldTaskId || uuid();
    const pipeline: CobaltPipelineItem[] = [];
    const isBilibili = info.service === "bilibili";
    const isYouTube = info.service === "youtube" || /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(request.url.replace(/^"|"$/g, ""));
    // YouTube and Bilibili tunnels proxy fixed media files and answer within
    // seconds, so a request stuck before its first byte can be retried early.
    const fetchTuning = isYouTube
        ? { failOnUnverifiableResume: true, fastFirstByte: true }
        : isBilibili
        ? {
            initialChunkBytes: 2 * 1024 * 1024,
            maxChunkBytes: 4 * 1024 * 1024,
            fastChunkMs: 2500,
            slowChunkMs: 8000,
            fastFirstByte: true,
        }
        : undefined;
    const fetchValidation = buildFetchValidation(info);

    const directSources = getDirectInputSources(info);

    if (directSources?.length) {
        for (const source of directSources) {
            const isSubtitle = source === info.source?.subtitles;
            const isCover = source === info.source?.cover;

            if (isSubtitle || isCover) {
                pipeline.push({
                    worker: "fetch",
                    workerId: uuid(),
                    parentId,
                    workerArgs: {
                        url: source,
                    },
                });
            } else if (info.source?.kind === "hls") {
                pipeline.push({
                    worker: "hls-fetch",
                    workerId: uuid(),
                    parentId,
                    workerArgs: {
                        url: source,
                        mimeType: getDirectSourceMimeType(info, source),
                    },
                });
            } else {
                pipeline.push({
                    worker: "fetch",
                    workerId: uuid(),
                    parentId,
                    workerArgs: {
                        url: source,
                        // NAVER allows CORS but does not expose Content-Range.
                        // Stream the full MP4 instead of relying on range probes.
                        tuning: { useRangeRequests: false },
                    },
                });
            }
        }
    } else {
        // reverse is needed for audio (second item) to be downloaded first
        const tunnels = [...info.tunnel].reverse();
        // The API appends subtitles and cover after the media tunnels.
        // Reversing puts these auxiliary inputs first; media validation must
        // not reject a JPEG cover or a JSON subtitle as an invalid video.
        const auxiliaryTunnelCount = Number(!!info.output.subtitles)
            + Number(!!info.audio?.cover);

        for (const [index, tunnel] of tunnels.entries()) {
            const fetchSlot = pipeline.length;
            pipeline.push({
                worker: "fetch",
                workerId: uuid(),
                parentId,
                workerArgs: {
                    url: tunnel,
                    tuning: fetchTuning,
                    // YouTube tunnels proxy fixed media files, so a verified
                    // prefix can continue after a stall instead of restarting.
                    resume: isBilibili || isYouTube
                        ? {
                            enabled: true,
                            slot: fetchSlot,
                        }
                        : undefined,
                    validation: index >= auxiliaryTunnelCount ? fetchValidation : undefined,
                },
            });
        }
    }

    // SOOP segments are fragmented MP4 with both tracks, so the joined file is
    // already playable. Skipping ffmpeg avoids its memory limit on phones.
    const isJoinedMp4 = info.service === "sooplive"
        && info.source?.kind === "hls"
        && info.type === "remux";

    if (info.type !== "proxy" && !isJoinedMp4) {
        let ffargs: string[];
        let workerType: 'encode' | 'remux';

        if (["merge", "mute", "remux"].includes(info.type)) {
            workerType = "remux";
            ffargs = makeRemuxArgs(info);
        } else if (info.type === "audio") {
            const args = makeAudioArgs(info);

            if (!args) {
                return showError("pipeline.missing_response_data");
            }

            workerType = "encode";
            ffargs = args;
        } else if (info.type === "gif") {
            workerType = "encode";
            ffargs = makeGifArgs();
        } else {
            console.error("unknown work type: " + info.type);
            return showError("pipeline.missing_response_data");
        }

        pipeline.push({
            worker: workerType,
            workerId: uuid(),
            parentId,
            dependsOn: pipeline.map(w => w.workerId),
            workerArgs: {
                files: [],
                ffargs,
                output: {
                    type: info.output.type,
                    format: info.output.filename.split(".").pop(),
                },
                sunoEncryption: info.source?.sunoEncryption,
            },
        });
    }

    addItem({
        id: parentId,
        state: "waiting",
        pipeline,
        canRetry: true,
        originalRequest: request,
        filename: info.output.filename,
        mimeType: info.output.type,
        mediaType: getMediaType(info.output.type) || "file",
        fallback: info.fallback?.url
            ? {
                pipeline: buildFallbackPipeline(parentId, info.fallback.url),
            }
            : undefined,
    });

    openQueuePopover();
}

export const getProgress = (item: CobaltQueueItem, currentTasks: CobaltCurrentTasks): number => {
    if (item.state === 'done' || item.state === 'error') {
        return 1;
    } else if (item.state === 'waiting') {
        return 0;
    }

    let sum = 0;
    for (const worker of item.pipeline) {
        if (item.pipelineResults[worker.workerId]) {
            sum += 1;
        } else {
            const task = currentTasks[worker.workerId];
            sum += (task?.progress?.percentage || 0) / 100;
        }
    }

    return sum / item.pipeline.length;
}
