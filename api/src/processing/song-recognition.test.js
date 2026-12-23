import test from "node:test";
import assert from "node:assert/strict";
import { cleanTitle, clipTimes, coverage, findBoundary, groupClips, locateSongs, nameClips, sampleRate, searchPhrases, wordPairs } from "./song-recognition.js";
import { createJobs, createLyricsSearch } from "./song-recognition-jobs.js";
import { createSongRecognitionHandlers, isSongRecognitionUser } from "../routes/song-recognition.js";

const songs = {
    One: "walking down the river road tonight with nothing but a lantern in my hand and the water singing low",
    Two: "paper boats are sailing over morning clouds while every window opens slowly to the sound of bells",
};
const catalogue = Object.entries(songs).map(([title, lyrics]) => ({ title, lyrics }));

test("samples cover the recording and never run past its end", () => {
    const times = clipTimes(3000);
    assert.ok(times.every((t, i) => t + 20 <= 3000 && (!i || t - times[i - 1] === 45)));
    assert.deepEqual(clipTimes(15), [0]);
});

test("titles are accepted only when the heard words are in the lyrics", async () => {
    const clips = [
        { time: 12, text: songs.One.slice(0, 60) }, { time: 57, text: songs.One.slice(20) },
        { time: 102, text: "" },
        { time: 147, text: songs.Two.slice(0, 70) }, { time: 192, text: songs.Two.slice(30) },
        { time: 237, text: "completely different words nobody ever wrote down in a song here before this test" },
        { time: 282, text: "again other words that no search result could possibly contain today or tomorrow either" },
        { time: 327, text: "just some stray words here" },
    ];
    const named = await nameClips(clips, async () => catalogue);
    assert.deepEqual(groupClips(named), [
        { title: "One", first: 12, last: 57 }, { title: "Two", first: 147, last: 192 }, { title: "", first: 237, last: 282 },
    ]);
});

test("consistent search results outweigh a low overlap, and a lone medley is ignored", async () => {
    const heard = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen";
    const partial = "one two three four other lyrics follow here";
    const clip = [{ time: 12, text: heard }];
    const agreeing = Array.from({ length: 5 }, () => ({ title: "Same", lyrics: partial }));
    assert.equal((await nameClips(clip, async () => agreeing))[0].title, "Same");
    assert.equal((await nameClips(clip, async () => agreeing.slice(1)))[0].title, "");
    assert.equal((await nameClips(clip, async () => [{ title: "Hits 2.0", lyrics: heard }]))[0].title, "");
});

test("one misheard sample does not split a song", () => {
    const row = (time, title) => ({ time, title, sung: true });
    assert.deepEqual(groupClips([row(12, "A"), row(57, ""), row(102, "A")]), [{ title: "A", first: 12, last: 102 }]);
});

test("version suffixes are removed and medleys rejected", () => {
    assert.equal(cleanTitle("Song (Live)"), "Song");
    assert.equal(cleanTitle("Song\uff08DJ\uff09"), "Song");
    assert.equal(cleanTitle("Song+Other"), "");
    assert.equal(coverage(wordPairs("too short"), wordPairs("too short")), 0);
    assert.ok(searchPhrases("one two three four five six, seven eight").length === 1);
});

test("boundaries follow a pause, otherwise the change of sound", async () => {
    const tone = (length, hz) => Array.from({ length: length * sampleRate }, (_, i) => 9000 * Math.sin(2 * Math.PI * hz * i / sampleRate));
    const pause = Int16Array.from([...tone(10, 300), ...new Array(sampleRate).fill(0), ...tone(9, 300)]);
    assert.equal(findBoundary(pause), 11);
    const mix = Int16Array.from([...tone(12, 300), ...tone(8, 1800)]);
    assert.ok(Math.abs(findBoundary(mix) - 12) <= 1);
    const located = await locateSongs([{ title: "A", first: 12, last: 57 }, { title: "B", first: 102, last: 102 }], () => mix);
    assert.equal(located[0].time, 0);
    assert.ok(Math.abs(located[1].time - 79) <= 1);
});

test("a finished video is reused, work is serialised and spending is capped", async () => {
    let runs = 0;
    const jobs = createJobs({ dailySeconds: 100, work: async (_, { spend }) => { runs++; spend(60); return { songs: [], duration: 1 }; } });
    const first = jobs.start("a", "u", 1);
    assert.throws(() => jobs.start("b", "u", 1), { code: "BUSY" });
    await first.finished;
    assert.equal(jobs.start("a", "u", 1), first);
    assert.equal(jobs.get(first.id, 2), null);
    const second = jobs.start("b", "u", 1);
    await second.finished;
    assert.equal(second.code, "DAILY_LIMIT");
    assert.equal(runs, 2);
});

test("lyrics search failures are no match until the service is clearly down", async () => {
    const search = createLyricsSearch({ delay: 0, request: async () => { throw new Error("down"); } });
    for (let i = 0; i < 5; i++) assert.deepEqual(await search("x"), []);
    await assert.rejects(search("x"), { code: "LYRICS_UNAVAILABLE" });
});

test("only listed accounts can spend money", async () => {
    assert.equal(isSongRecognitionUser({ primary_email: "Me@example.com" }, "user_1", "me@example.com"), true);
    assert.equal(isSongRecognitionUser({ primary_email: "x@example.com" }, "user_1", "user_1"), true);
    assert.equal(isSongRecognitionUser({ primary_email: "x@example.com" }, "user_2", ""), false);
    let started = 0;
    const call = async (userId, url = "https://youtu.be/rfscVS0vtbw") => {
        const handlers = createSongRecognitionHandlers({
            getAuth: () => ({ userId }), ensureUser: async id => ({ id }), configured: () => true,
            allowed: (_, id) => id === "owner",
            jobs: { start: () => { started++; return { id: "j", status: "running", stage: "audio", progress: 0, owner: "hidden" }; } },
        });
        const res = { code: 200, set() {}, status(code) { this.code = code; return this; }, json(data) { this.body = data; return this; } };
        await handlers.start({ body: { url } }, res);
        return res;
    };
    assert.equal((await call(null)).code, 401);
    assert.equal((await call("member")).code, 403);
    assert.equal((await call("owner", "https://localhost/x")).code, 400);
    assert.equal(started, 0);
    const ok = await call("owner");
    assert.equal(ok.code, 200);
    assert.equal(started, 1);
    assert.equal(ok.body.data.owner, undefined);
});
