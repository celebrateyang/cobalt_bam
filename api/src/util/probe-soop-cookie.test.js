import assert from "node:assert/strict";
import test from "node:test";

import { buildMail, classifyVideo, nextProbeState, runProbe } from "./probe-soop-cookie.js";

const adult = (adult_status, files = [{}]) => ({ result: 1, data: { grade: 19, adult_status, files } });
const deleted = { result: -1, data: { code: -6221, message: "" } };

const withResponses = async (byId, fn) => {
    const originalFetch = globalThis.fetch;
    const asked = [];
    globalThis.fetch = async (_url, { body, headers }) => {
        const id = body.get("nTitleNo");
        asked.push(id);
        assert.equal(headers.cookie, "AuthTicket=x");
        const answer = byId[id];
        if (answer instanceof Error) throw answer;
        return new Response(JSON.stringify(answer), { status: 200 });
    };
    try {
        return { ...await fn(), asked };
    } finally {
        globalThis.fetch = originalFetch;
    }
};

test("only age-restricted videos decide whether the login works", () => {
    assert.equal(classifyVideo(200, adult("pass")), "ok");
    assert.equal(classifyVideo(200, adult("notLogin", [])), "expired");
    assert.equal(classifyVideo(200, adult("somethingElse", [])), "expired");
    assert.equal(classifyVideo(200, adult("pass", [])), "unusable");
    // Ordinary videos say "pass" to signed-out visitors too.
    assert.equal(classifyVideo(200, { data: { grade: 0, adult_status: "pass", files: [{}] } }), "unusable");
    assert.equal(classifyVideo(200, deleted), "unusable");
    assert.equal(classifyVideo(200, null), "error");
    assert.equal(classifyVideo(503, {}), "error");
});

test("a deleted or failing sample falls through to the next one", async () => {
    const run = await withResponses(
        { 1: deleted, 2: new TypeError("fetch failed"), 3: adult("pass"), 4: adult("pass") },
        () => runProbe("AuthTicket=x", ["1", "2", "3", "4"])
    );
    assert.equal(run.status, "ok");
    assert.deepEqual(run.asked, ["1", "2", "3"]);
});

test("deleted samples and network trouble are not reported as an expired login", async () => {
    const gone = await withResponses({ 1: deleted, 2: deleted }, () => runProbe("AuthTicket=x", ["1", "2"]));
    assert.equal(gone.status, "no_sample");
    const down = await withResponses({ 1: new TypeError("fetch failed"), 2: deleted }, () => runProbe("AuthTicket=x", ["1", "2"]));
    assert.equal(down.status, "error");
});

test("expired alerts at once, errors on the second run", () => {
    assert.equal(nextProbeState({}, "expired").notify, "alert");
    const first = nextProbeState({}, "error");
    assert.equal(first.notify, null);
    assert.equal(nextProbeState(first.state, "error").notify, "alert");
});

test("the expiry mail says what to do and never contains the cookie", () => {
    const { state } = nextProbeState({}, "expired");
    const mail = buildMail("alert", state, { node: "api7", cookieFile: "cookies.json" });
    assert.match(mail.subject, /SOOP login EXPIRED on api7/);
    assert.match(mail.text, /soop:probe/);
    assert.doesNotMatch(mail.text, /AuthTicket/);
});
