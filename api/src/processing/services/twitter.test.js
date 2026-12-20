import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";

test("Twitter tombstones that need a logged-in cookie are recognized", async () => {
    const { isLoginRequiredTombstone } = await import("./twitter.js");

    assert.equal(isLoginRequiredTombstone({
        __typename: "TweetTombstone",
        tombstone: { __typename: "BlurredMediaTombstone" },
    }), true);
    assert.equal(isLoginRequiredTombstone({ __typename: "TweetUnavailable", reason: "NsfwLoggedOut" }), true);
    assert.equal(isLoginRequiredTombstone({ __typename: "TweetUnavailable", result: { reason: "NsfwLoggedOut" } }), true);
    assert.equal(isLoginRequiredTombstone({
        __typename: "TweetTombstone",
        tombstone: { text: { text: "Age-restricted adult content." } },
    }), true);

    assert.equal(isLoginRequiredTombstone({ __typename: "TweetUnavailable", reason: "Protected" }), false);
    assert.equal(isLoginRequiredTombstone({
        __typename: "TweetTombstone",
        tombstone: { text: { text: "This Post was deleted by the Post author." } },
    }), false);
    assert.equal(isLoginRequiredTombstone(undefined), false);
});
