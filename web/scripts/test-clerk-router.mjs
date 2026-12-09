import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/auth/clerk-router.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports, URL });
const { createClerkNavigate } = exports;

const setup = (gotoImpl = async () => {}) => {
    const calls = [];
    const deps = {
        goto: (url, options) => { calls.push(["goto", url, JSON.stringify(options)]); return gotoImpl(url); },
        location: {
            href: "https://freesavevideo.online/en?x=1",
            assign: (url) => calls.push(["assign", url]),
            replace: (url) => calls.push(["replace", url]),
        },
    };
    return { deps, calls };
};

test("same-origin targets use the client router and never unload the page", async () => {
    const { deps, calls } = setup();
    await createClerkNavigate(deps, false)("/en?x=1");
    await createClerkNavigate(deps, true)("https://freesavevideo.online/en/account#top");
    assert.equal(calls.length, 2);
    assert.equal(calls[0][1], "/en?x=1");
    assert.equal(calls[0][2], JSON.stringify({ replaceState: false, noScroll: true, keepFocus: true }));
    assert.equal(calls[1][1], "/en/account#top");
    assert.equal(calls[1][2], JSON.stringify({ replaceState: true, noScroll: true, keepFocus: true }));
});

test("other origins and unroutable paths fall back to a full navigation", async () => {
    const { deps, calls } = setup(async () => { throw new Error("not found"); });
    await createClerkNavigate(deps, false)("https://accounts.google.com/o/oauth2");
    await createClerkNavigate(deps, true)("/static/file.html");
    assert.equal(calls[0][0], "assign");
    assert.equal(calls[0][1], "https://accounts.google.com/o/oauth2");
    assert.equal(calls[1][0], "goto");
    assert.equal(calls[2][0], "replace");
    assert.equal(calls[2][1], "https://freesavevideo.online/static/file.html");
});
