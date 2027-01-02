import test from "node:test";
import assert from "node:assert/strict";
import { normalizeURL } from "./url.js";

test("shared video paths retain distinct viewkeys without tracking or credentials", () => {
    const base = "https://www.pornhub.com/view_video.php";
    for (const key of ["ph123abc", "abc456"]) {
        const input = `https://user:pass@www.pornhub.com/view_video.php?utm_source=test&viewkey=${key}&token=secret#fragment`;
        const expected = `${base}?viewkey=${key}`;
        assert.equal(normalizeURL(input).href, expected);
        assert.equal(normalizeURL(expected).href, expected);
    }
    assert.equal(normalizeURL(base + "?viewkey=bad%26token&token=secret").href, base);
    assert.equal(normalizeURL("https://www.pornhub.com/?viewkey=abc").search, "");
});
