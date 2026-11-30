// DataTable's pure parts (#124, #130): the order it shows (sortRows / searchRows, exported for DetailOverlay ‹ ›) and
// which columns fold when it is too narrow (foldColumns, internal).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { searchRows, sortRows } from "../../src/listQuery.ts";
import { foldColumns, rowCells } from "../../src/dataTableFold.ts";

const rows = [
  { id: "SO-10", customer: "Đặng Ánh", total: 300, note: null },
  { id: "SO-9", customer: "an bình", total: 100, note: "giao gấp" },
  { id: "SO-100", customer: "Bùi Chi", total: 200, note: "Hoàng Hà" },
  { id: "SO-2", customer: "Ân Thơ", total: 200, note: undefined },
];
const columns = [
  { key: "id", header: "Mã" },
  { key: "customer", header: "Khách" },
  { key: "total", header: "Tổng", numeric: true },
  { key: "note", header: "Ghi chú", searchable: false },
  { key: "upper", header: "Mã hoa", value: (r) => r.id.toLowerCase() },
];
const ids = (list) => list.map((r) => r.id);

test("sortRows: numbers by value, ties keep input order, desc reverses", () => {
  assert.deepEqual(ids(sortRows(rows, columns, { key: "total", dir: "asc" })), ["SO-9", "SO-100", "SO-2", "SO-10"]);
  assert.deepEqual(ids(sortRows(rows, columns, { key: "total", dir: "desc" })), ["SO-10", "SO-100", "SO-2", "SO-9"]);
});

test("sortRows: text in Vietnamese order with numbers inside compared as numbers", () => {
  assert.deepEqual(ids(sortRows(rows, columns, { key: "id", dir: "asc" })), ["SO-2", "SO-9", "SO-10", "SO-100"]);
  assert.deepEqual(
    sortRows(rows, columns, { key: "customer", dir: "asc" }).map((r) => r.customer),
    [...rows.map((r) => r.customer)].sort((a, b) => a.localeCompare(b, "vi", { numeric: true })),
  );
  // value() is what sorts, not row[key]
  assert.deepEqual(ids(sortRows(rows, columns, { key: "upper", dir: "desc" })), ["SO-100", "SO-10", "SO-9", "SO-2"]);
});

test("sortRows: empty values last in both directions; no sort or unknown key returns the rows as they are", () => {
  assert.deepEqual(ids(sortRows(rows, columns, { key: "note", dir: "asc" })).slice(2).sort(), ["SO-10", "SO-2"]);
  assert.deepEqual(ids(sortRows(rows, columns, { key: "note", dir: "desc" })).slice(2).sort(), ["SO-10", "SO-2"]);
  assert.equal(sortRows(rows, columns, null), rows);
  assert.equal(sortRows(rows, columns, undefined), rows);
  assert.equal(sortRows(rows, columns, { key: "nope", dir: "asc" }), rows);
  assert.deepEqual(ids(rows), ["SO-10", "SO-9", "SO-100", "SO-2"], "input not mutated");
});

test("searchRows: every word, case and Vietnamese marks ignored, searchable: false left out", () => {
  assert.deepEqual(ids(searchRows(rows, columns, "AN")), ["SO-10", "SO-9", "SO-2"]); // Ánh, an, Ân
  assert.deepEqual(ids(searchRows(rows, columns, "dang anh")), ["SO-10"]);
  assert.deepEqual(ids(searchRows(rows, columns, "so-9 bình")), ["SO-9"]);
  assert.deepEqual(ids(searchRows(rows, columns, "hoang")), [], "the note column is not searched");
  assert.deepEqual(ids(searchRows(rows, columns, "300")), ["SO-10"], "numbers are searched as text");
  assert.equal(searchRows(rows, columns, "  "), rows);
});

test("DataTable shows rows in the order of sortRows(searchRows(…)) (parity: it calls them, not a copy)", () => {
  const src = readFileSync(new URL("../../src/DataTable.tsx", import.meta.url), "utf8");
  assert.match(src, /searchRows\(rows, columns, search\)/);
  assert.match(src, /sortRows\(filtered, columns, sort\)/);
  assert.doesNotMatch(src, /localeCompare/, "no second comparator in DataTable");
  const index = readFileSync(new URL("../../src/index.ts", import.meta.url), "utf8");
  assert.match(index, /export \* from "\.\/listQuery"/);
  assert.doesNotMatch(index, /dataTableFold/, "foldColumns stays internal");
});

const cols = [
  { key: "name" },
  { key: "phone", priority: 2 },
  { key: "city", priority: 1 },
  { key: "source", priority: 3 },
  { key: "owner", priority: 3 },
  { key: "contact", priority: 2 },
  { key: "spent" },
];
const w = { name: 200, phone: 120, city: 100, source: 90, owner: 130, contact: 100, spent: 110 }; // 850

test("foldColumns: nothing folds when the columns fit", () => {
  assert.deepEqual(foldColumns(cols, w, 850), []);
  assert.deepEqual(foldColumns(cols, w, 2000, 40), []);
  assert.deepEqual(foldColumns([{ key: "a" }, { key: "b" }], { a: 500, b: 500 }, 300), [], "no priorities: never folds");
});

test("foldColumns: priority 3 first (rightmost first), then 2, then 1, no more than needed", () => {
  assert.deepEqual(foldColumns(cols, w, 849), ["owner"]);
  assert.deepEqual(foldColumns(cols, w, 720), ["owner"]);
  assert.deepEqual(foldColumns(cols, w, 719), ["owner", "source"]);
  assert.deepEqual(foldColumns(cols, w, 630), ["owner", "source"]);
  assert.deepEqual(foldColumns(cols, w, 629), ["owner", "source", "contact"]);
  assert.deepEqual(foldColumns(cols, w, 529), ["owner", "source", "contact", "phone"]);
  assert.deepEqual(foldColumns(cols, w, 400), ["owner", "source", "contact", "phone", "city"], "all candidates folded: the rest scrolls");
});

test("foldColumns: extra width (checkbox column) counts; the first column never folds; unknown widths count as 0", () => {
  assert.deepEqual(foldColumns(cols, w, 850, 40), ["owner"]);
  assert.deepEqual(foldColumns([{ key: "a", priority: 3 }, { key: "b" }], { a: 500, b: 500 }, 300), []);
  assert.deepEqual(foldColumns([{ key: "a" }, { key: "b", priority: 1 }, { key: "c", priority: 3 }], { a: 100, b: 100 }, 150), ["c", "b"]);
});

test("foldColumns: the sorted column (keep) never folds; the next candidate folds instead", () => {
  assert.deepEqual(foldColumns(cols, w, 849, 0, "owner"), ["source"]);
  assert.deepEqual(foldColumns(cols, w, 630, 0, "source"), ["owner", "contact"]);
  assert.deepEqual(foldColumns(cols, w, 400, 0, "contact"), ["owner", "source", "phone", "city"]);
  assert.deepEqual(foldColumns(cols, w, 849, 0, "spent"), ["owner"], "a column without priority as keep changes nothing");
});

const span = (n, at = "score") => (c) => (c.key === at ? n : undefined);
const abc = ["name", "score", "time", "owner"].map((key) => ({ key }));
const drawn = (r) => ({ shown: r.shown.map((c) => `${c.column.key}:${c.span}`), folded: r.folded.map((c) => c.column.key) });

test("rowCells: one cell a column without a span; a span covers the next columns; spans add up to the columns shown", () => {
  assert.deepEqual(drawn(rowCells(abc, [], () => undefined)), { shown: ["name:1", "score:1", "time:1", "owner:1"], folded: [] });
  assert.deepEqual(drawn(rowCells(abc, [], span(2))), { shown: ["name:1", "score:2", "owner:1"], folded: [] });
  for (const n of [0, -2, NaN, undefined, 0.9, "x"]) assert.deepEqual(drawn(rowCells(abc, [], span(n))).shown, ["name:1", "score:1", "time:1", "owner:1"], String(n));
  assert.deepEqual(drawn(rowCells(abc, [], span(2.7))).shown, ["name:1", "score:2", "owner:1"]);
  for (const n of [3, 9, Infinity]) assert.deepEqual(drawn(rowCells(abc, [], span(n))).shown, ["name:1", "score:3"], String(n));
  assert.deepEqual(drawn(rowCells(abc, [], span(4, "name"))).shown, ["name:4"]);
  // a covered column's own span is not read
  assert.deepEqual(drawn(rowCells(abc, [], (c) => (c.key === "owner" ? 1 : 2))).shown, ["name:2", "time:2"]);
  for (const folded of [[], ["time"], ["score"], ["score", "time"], ["owner"], ["score", "owner"]])
    for (const n of [1, 2, 3, 9]) for (const at of ["name", "score", "time", "owner"]) {
      const { shown } = rowCells(abc, folded, span(n, at));
      assert.equal(shown.reduce((sum, c) => sum + c.span, 0), abc.length - folded.length, `${folded} ${n} ${at}`);
    }
});

test("rowCells: the same columns are covered whatever is folded, never the next shown one; folded only when none is shown", () => {
  assert.deepEqual(drawn(rowCells(abc, ["time"], span(2))), { shown: ["name:1", "score:1", "owner:1"], folded: [] });
  assert.deepEqual(drawn(rowCells(abc, ["score"], span(2))), { shown: ["name:1", "score:1", "owner:1"], folded: [] }, "on the time column");
  assert.deepEqual(drawn(rowCells(abc, ["score", "time"], span(2))), { shown: ["name:1", "owner:1"], folded: ["score"] });
  assert.deepEqual(drawn(rowCells(abc, ["owner", "time"], span(1))), { shown: ["name:1", "score:1"], folded: ["time", "owner"] });
});

test("foldColumns: a cell over several columns needs its width on those of them still shown", () => {
  const c = [{ key: "name" }, { key: "score", priority: 2 }, { key: "time", priority: 3 }, { key: "owner", priority: 1 }];
  const cw = { name: 100, score: 60, time: 60, owner: 100 }; // 320
  const spans = [{ keys: ["score", "time"], width: 200 }]; // 80 more: 400
  assert.deepEqual(foldColumns(c, cw, 400, 0, undefined, spans), []);
  assert.deepEqual(foldColumns(c, cw, 399, 0, undefined, spans), ["time", "score"], "folding time alone still needs 400");
  assert.deepEqual(foldColumns(c, cw, 399, 0, "score", spans), ["time", "owner"], "the sorted column stays, the next one folds");
  assert.deepEqual(foldColumns(c, cw, 320, 0, undefined, [{ keys: ["score", "time"], width: 100 }]), [], "a short one asks nothing");
});
