import { chapterSource } from "../processing/music-timestamps.js";

const publicErrors = new Set(["UNSUPPORTED_SOURCE", "AUDIO_UNAVAILABLE", "TOO_LONG", "DAILY_LIMIT",
    "TRANSCRIPTION_FAILED", "LYRICS_UNAVAILABLE"]);

/** Paid feature: only accounts listed in SONG_RECOGNITION_USERS (Clerk IDs or emails) may use it. */
export const isSongRecognitionUser = (user, clerkId, list = process.env.SONG_RECOGNITION_USERS) => {
    const allowed = String(list || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
    return [clerkId, user?.primary_email].some(value => value && allowed.includes(String(value).toLowerCase()));
};

const view = (job) => ({
    id: job.id, status: job.status, stage: job.stage, progress: job.progress,
    ...(job.status === "done" ? { duration: job.duration, songs: job.songs } : {}),
    ...(job.status === "failed" ? { code: publicErrors.has(job.code) ? job.code : "FAILED" } : {}),
});

export const createSongRecognitionHandlers = ({
    getAuth, ensureUser, jobs, allowed = isSongRecognitionUser,
    configured = () => !!process.env.OPENAI_API_KEY,
}) => {
    const guard = (handle) => async (req, res) => {
        const fail = (status, code) => res.status(status).json({ status: "error", error: { code } });
        res.set("Cache-Control", "private, no-store");
        try {
            const { userId } = getAuth(req);
            if (!userId) return fail(401, "SIGN_IN_REQUIRED");
            const user = await ensureUser(userId);
            if (!user || user.is_disabled) return fail(403, "ACCOUNT_DISABLED");
            return await handle({ req, res, fail, user, enabled: configured() && allowed(user, userId) });
        } catch (error) {
            if (error?.code === "BUSY") return fail(409, "BUSY");
            console.warn("[song-recognition] request failed", error?.name);
            return fail(503, "FAILED");
        }
    };
    return {
        access: guard(({ res, enabled }) => res.json({ status: "success", data: { enabled } })),
        start: guard(({ req, res, fail, user, enabled }) => {
            if (!enabled) return fail(403, "NOT_ENABLED");
            const source = chapterSource(req.body?.url);
            if (!source) return fail(400, "UNSUPPORTED_SOURCE");
            return res.json({ status: "success", data: view(jobs.start(JSON.stringify(source), req.body.url, user.id)) });
        }),
        read: guard(({ req, res, fail, user, enabled }) => {
            if (!enabled) return fail(403, "NOT_ENABLED");
            const job = jobs.get(req.params.id, user.id);
            return job ? res.json({ status: "success", data: view(job) }) : fail(404, "NOT_FOUND");
        }),
    };
};
