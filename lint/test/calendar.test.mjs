// Calendar's defaultMonth (#232): only a well-formed "YYYY-MM" moves the grid; anything else is ignored.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMonth } from "../../src/calendarMonth.ts";

test("parseMonth reads YYYY-MM with a month 01-12 as the 1st of that month", () => {
  const d = parseMonth("2006-01");
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2006, 0, 1]);
  const dec = parseMonth("1995-12");
  assert.deepEqual([dec.getFullYear(), dec.getMonth()], [1995, 11]);
});

test("parseMonth ignores a malformed value", () => {
  for (const v of ["2006-13", "2006-00", "2006-1", "2006-01-01", "06-01", "", undefined, null]) assert.equal(parseMonth(v), null, String(v));
});
