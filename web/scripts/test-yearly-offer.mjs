import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/membership/yearly-offer.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { originalYearlyPrice } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const offer = { endsAt: 1 };

test("shows the original price only where it was really listed, and only during the offer", () => {
    assert.deepEqual(originalYearlyPrice({ key: "member_yearly", offer }, "en"),
        { amountFen: 50000, from: "Oct 8, 2026", to: "Dec 26, 2026" });
    assert.deepEqual(originalYearlyPrice({ key: "member_yearly_buymeacoffee", offer }, "en"),
        { amountFen: 5000, from: "Oct 5, 2026", to: "Dec 26, 2026" });
    assert.equal(originalYearlyPrice({ key: "member_yearly_nowpayments_founder", offer }), null);
    assert.equal(originalYearlyPrice({ key: "member_yearly" }), null);
    assert.equal(originalYearlyPrice({ key: "member_monthly", offer }), null);
});
