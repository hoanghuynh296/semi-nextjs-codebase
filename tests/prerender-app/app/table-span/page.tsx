"use client";

// Cells over several columns (#237): folded, pinned, selectable, reordered and hidden columns, in server HTML. The box
// is as wide as ?w= says (set by the tests on [data-box]).
import { useState } from "react";
import { Button, DataTable, type DataTableColumn } from "@semi/ui";
import "../text-size/text-size.css";

type Row = { id: string; name: string; score: number | null; time: string | null; owner: string; note: string };
const ROWS: Row[] = [
  { id: "1", name: "Lần 1", score: 8, time: "12:30", owner: "Lan", note: "Tốt" },
  { id: "2", name: "Lần 2", score: null, time: null, owner: "Minh", note: "" },
  { id: "3", name: "Lần 3", score: 6.5, time: "40:10", owner: "Tú", note: "Làm lại" },
];
const doing = (r: Row) => r.score == null;
const STATUS = "Đang làm bài, chưa có kết quả";
const COLS: Record<string, DataTableColumn<Row>> = {
  name: { key: "name", header: "Lần làm", sortable: true },
  score: { key: "score", header: "Điểm", numeric: true, sortable: true, priority: 2, colSpan: (r) => (doing(r) ? 2 : 1), cell: (r) => (doing(r) ? STATUS : r.score) },
  time: { key: "time", header: "Thời gian", numeric: true, sortable: true, priority: 3 },
  owner: { key: "owner", header: "Người làm" },
  note: { key: "note", header: "Ghi chú", priority: 1 },
  actions: { key: "actions", header: "Thao tác", searchable: false, cell: () => <Button size="sm">Mở</Button> },
};
const pick = (...keys: string[]) => keys.map((k) => COLS[k]);
const ALL = pick("name", "score", "time", "owner", "note", "actions");
const none = () => {};

function Table({ id, columns, rows = ROWS, width, ...rest }: { id: string; columns: DataTableColumn<Row>[]; rows?: Row[]; width?: number; selectable?: boolean; stickyFirstColumn?: boolean; onRowClick?: (r: Row) => void }) {
  return (
    <section data-testid={id}>
      <div data-box="" style={{ width }}>
        <DataTable label={id} rows={rows} columns={columns} getRowId={(r) => r.id} {...rest} />
      </div>
    </section>
  );
}

/** Columns the app hides and reorders. */
function Changing() {
  const [cols, setCols] = useState("all");
  const set: Record<string, DataTableColumn<Row>[]> = {
    all: ALL,
    hidden: pick("name", "score", "owner", "note", "actions").map((c) => (c.key === "score" ? { ...c, colSpan: undefined } : c)),
    reordered: pick("name", "owner", "note", "score", "time", "actions"),
    last: pick("name", "owner", "time", "score"),
  };
  return (
    <>
      <Table id="changing" columns={set[cols]} />
      {Object.keys(set).map((k) => (
        <button key={k} type="button" onClick={() => setCols(k)}>
          {k}
        </button>
      ))}
    </>
  );
}

const counts = (n: number) => ALL.map((c) => (c.key === "score" ? { ...c, colSpan: () => n } : { ...c, colSpan: undefined }));
// the first column covers the next two: a row that is one message
const FIRST = ALL.map((c) => (c.key === "name" ? { ...c, priority: undefined, colSpan: (r: Row) => (doing(r) ? 3 : 1) } : { ...c, priority: undefined, colSpan: undefined, wrap: false }));

// a pinned message longer than its column, with and without columns that fold
const LONG = "Đang chờ máy in trả kết quả, chưa có số liệu nào cả";
const LONG_FIRST = FIRST.map((c) => (c.key === "name" ? { ...c, cell: (r: Row) => (doing(r) ? LONG : r.name) } : c));
const LONG_FOLD = LONG_FIRST.map((c) => (c.key === "time" || c.key === "note" ? { ...c, priority: 3 as const } : c));
const FLAT = ALL.map((c) => ({ ...c, colSpan: undefined, cell: c.key === "actions" ? c.cell : undefined }));
// an app's own markup that has the attribute a table might use
const OWN = ALL.map((c) => ({ ...c, colSpan: undefined }));
const mark = (span: string) => (r: Row) => (
  <i data-span={span} style={{ color: "rgb(1, 2, 3)" }}>
    {r.owner}
  </i>
);

export default function TableSpanFixture() {
  return (
    <main className="p-4 space-y-6">
      <Table id="plain" columns={ALL} selectable onRowClick={none} />
      <Table id="box" columns={ALL} selectable width={900} />
      <Table id="pinned" columns={FIRST} selectable stickyFirstColumn width={420} onRowClick={none} />
      <Changing />
      {[0, -1, NaN, 99].map((n) => (
        <Table key={n} id={`n${n}`} columns={counts(n)} />
      ))}
      <Table id="long" columns={LONG_FIRST} stickyFirstColumn width={700} />
      <Table id="longfold" columns={LONG_FOLD} stickyFirstColumn width={700} />
      {/* without colSpan: what scrolls must not change (tests: a few px too narrow) */}
      {[false, true].map((pin) =>
        [false, true].map((fold) => (
          <Table key={`${pin}${fold}`} id={`flat${pin ? "-pin" : ""}${fold ? "-fold" : ""}`} columns={FLAT.map((c) => ({ ...c, priority: fold && c.key === "note" ? 1 : undefined }))} stickyFirstColumn={pin} width={700} />
        )),
      )}
      <Table id="own" columns={OWN.map((c) => (c.key === "owner" ? { ...c, cell: mark("2") } : c))} width={420} />
      <Table id="ownspan" columns={ALL.map((c) => (c.key === "owner" ? { ...c, cell: mark("not json") } : c))} width={420} />
      <Table id="wrap" columns={ALL.map((c) => (c.key === "score" ? { ...c, wrap: true, numeric: false, cell: (r: Row) => (doing(r) ? `${STATUS}. ${STATUS}. ${STATUS}.` : r.score) } : c))} />
    </main>
  );
}
