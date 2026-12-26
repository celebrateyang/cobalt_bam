import LibAVWrapper from "$lib/libav";
import { describeStorage } from "$lib/storage/space";
import type { FileInfo } from "$lib/types/libav";
import { decryptSunoFile } from "$lib/task-manager/suno-decrypt";

const ffmpeg = async (
    variant: string,
    files: File[],
    args: string[],
    output: FileInfo,
    yesthreads: boolean = false,
    sunoEncryption?: { key: string, counter: string },
) => {
    if (!(files && output && args)) {
        self.postMessage({
            cobaltFFmpegWorker: {
                error: "queue.ffmpeg.no_args",
            }
        });
        return;
    }

    const ff = new LibAVWrapper((progress) => {
        self.postMessage({
            cobaltFFmpegWorker: {
                progress: {
                    durationProcessed: progress.out_time_sec,
                    speed: progress.speed,
                    size: progress.total_size,
                    currentFrame: progress.frame,
                    fps: progress.fps,
                }
            }
        })
    });

    const error = async (code: string, cause?: unknown) => {
        const errorName = typeof cause === "object" && cause !== null && "name" in cause
            && typeof cause.name === "string" ? cause.name : undefined;
        const quotaExceeded = errorName === "QuotaExceededError";
        const storage = quotaExceeded
            ? { storedBytes: ff.storedBytes, ...await describeStorage() } : undefined;
        self.postMessage({
            cobaltFFmpegWorker: {
                error: quotaExceeded ? "queue.storage.quota_exceeded" : code,
                errorName,
                storage,
            }
        });
        void ff.terminate().catch(() => undefined);
    }

    try {
        self.postMessage({ cobaltFFmpegWorker: { stage: "initializing" } });
        if (sunoEncryption) {
            try {
                if (files.length !== 1) throw new Error("Invalid audio input");
                files = [await decryptSunoFile(files[0], sunoEncryption)];
            } catch {
                return error("queue.ffmpeg.probe_failed");
            }
        }
        const initializedAt = Date.now();
        try {
            ff.init({ variant, yesthreads, noworker: !yesthreads, debug: true });
            if (!ff.libav) throw new Error("LibAV wasn't initialized");
            await ff.libav;
        } catch (e) {
            return error("queue.generic_error", e);
        }
        self.postMessage({ cobaltFFmpegWorker: {
            stage: "probing",
            initializationMs: Date.now() - initializedAt,
        } });
        // probing just the first file in files array (usually audio) for duration progress
        const probeFile = files[0];
        if (!probeFile) {
            return error("queue.ffmpeg.probe_failed");
        }

        let file_info;

        try {
            file_info = await ff.probe(probeFile);
        } catch (e) {
            console.error("error from ffmpeg worker @ file_info:");
            if (e instanceof Error && e?.message?.toLowerCase().includes("out of memory")) {
                console.error(e);
                await error("queue.ffmpeg.out_of_memory", e);
                return self.close();
            } else {
                console.error(e);
                return error("queue.ffmpeg.probe_failed", e);
            }
        }

        if (!file_info?.format) {
            return error("queue.ffmpeg.no_input_format");
        }

        // handle the edge case when a video doesn't have an audio track
        // but user still tries to extract it
        if (files.length === 1 && file_info.streams?.length === 1) {
            if (output.type?.startsWith("audio") && file_info.streams[0].codec_type !== "audio") {
                return error("queue.ffmpeg.no_audio_channel");
            }
        }

        self.postMessage({
            cobaltFFmpegWorker: {
                progress: {
                    duration: Number(file_info.format.duration),
                }
            }
        });

        for (const file of files) {
            if (!file.type) {
                return error("queue.ffmpeg.no_input_type");
            }
        }

        let render;
        self.postMessage({ cobaltFFmpegWorker: { stage: "encoding" } });

        try {
            render = await ff.render({
                files,
                output,
                args,
            });
        } catch (e) {
            console.error("error from the ffmpeg worker @ render:");
            console.error(e);
            // TODO: more granular error codes
            return error("queue.ffmpeg.crashed", e);
        }

        if (!render) {
            return error("queue.ffmpeg.no_render");
        }

        await ff.terminate();

        self.postMessage({
            cobaltFFmpegWorker: {
                render
            }
        });
    } catch (e) {
        console.error("error from the ffmpeg worker:")
        console.error(e);
        return error("queue.ffmpeg.crashed", e);
    }
}

self.postMessage({ cobaltFFmpegWorker: { stage: "worker" } });

self.onmessage = async (event: MessageEvent) => {
    const ed = event.data.cobaltFFmpegWorker;
    if (ed?.variant && ed?.files && ed?.args && ed?.output) {
        await ffmpeg(ed.variant, ed.files, ed.args, ed.output, ed.yesthreads, ed.sunoEncryption);
    }
}

