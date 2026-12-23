import { isSongRecognitionUser } from "./song-recognition.js";
import { chapterSource, readMusicTimestamps } from "../processing/music-timestamps.js";

export const createMusicTimestampsHandler = ({ getAuth, ensureUser, eligibility, read = readMusicTimestamps }) =>
    async (req, res) => {
        const fail = (status, code) => res.status(status).json({ status: "error", error: { code } });
        res.set("Cache-Control", "private, no-store");
        try {
            const { userId } = getAuth(req);
            if (!userId) return fail(401, "SIGN_IN_REQUIRED");
            const user = await ensureUser(userId);
            if (!user || user.is_disabled) return fail(403, "ACCOUNT_DISABLED");
            const access = await eligibility(user.id, "music_timestamp");
            if (!access.eligible && !isSongRecognitionUser(user, userId)) return fail(403, "MEMBERSHIP_REQUIRED");
            const source = chapterSource(req.body?.url);
            if (!source) return fail(400, "UNSUPPORTED_SOURCE");
            const data = await read(source);
            if (!data) return fail(422, "METADATA_UNAVAILABLE");
            return res.json({ status: "success", data });
        } catch (error) {
            console.warn("[music-timestamps] lookup failed", error?.name);
            return fail(503, "METADATA_UNAVAILABLE");
        }
    };
