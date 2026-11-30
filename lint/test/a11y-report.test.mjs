// The report of `semi a11y`: warnings are labelled and counted apart from the hits that fail the run (#250). No browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { byLevel, summary } from "../a11y.mjs";

const hit = { rule: "name" };
const warning = { rule: "touch-spacing", level: "warn" };

test("a11y: hits are the errors, warnings their own list", () => {
  assert.deepEqual(byLevel([warning, hit, warning]), { hits: [hit], warnings: [warning, warning] });
  assert.deepEqual(byLevel([]), { hits: [], warnings: [] });
});

test("a11y: the line of a page counts them apart", () => {
  assert.equal(summary([], []), "ok");
  assert.equal(summary([], [warning]), "ok, 1 warning");
  assert.equal(summary([hit, hit], []), "2 hits");
  assert.equal(summary([hit], [warning, warning]), "1 hit, 2 warnings");
});
