"use client";

// Table rows and sortable headers in every density and text size (#279, #280). The tests set the attributes on <html>.
import { DataTable, Table, TBody, TD, TH, THead, TR, type DataTableColumn } from "@semi/ui";
import "../text-size/text-size.css";

type Row = { id: string; name: string; score: number; note: string };
const ROWS: Row[] = ["Lan", "Minh", "Tú", "Hà"].map((name, i) => ({ id: String(i), name, score: 10 - i, note: "Tốt" }));
const COLS: DataTableColumn<Row>[] = [
  { key: "name", header: "Người làm", sortable: true },
  { key: "score", header: "Điểm", numeric: true, sortable: true },
  { key: "note", header: "Ghi chú" },
];
const none = () => {};

function Data({ id, ...rest }: { id: string; selectable?: boolean; onRowClick?: (r: Row) => void; loading?: boolean }) {
  return (
    <section data-testid={id}>
      <DataTable label={id} rows={ROWS} columns={COLS} getRowId={(r) => r.id} {...rest} />
    </section>
  );
}

/** Clickable rows whose cells carry the app's own height class. */
function Own({ id, cell }: { id: string; cell: string }) {
  return (
    <section data-testid={id}>
      <Table>
        <THead><TR><TH>Người làm</TH><TH align="right">Điểm</TH></TR></THead>
        <TBody>
          {ROWS.map((r) => (
            <TR key={r.id} onClick={none}><TD className={cell}>{r.name}</TD><TD numeric className={cell}>{r.score}</TD></TR>
          ))}
        </TBody>
      </Table>
    </section>
  );
}

export default function Page() {
  return (
    <main className="flex flex-col gap-group p-4">
      <Data id="click" onRowClick={none} />
      <Data id="select" selectable onRowClick={none} />
      <Data id="still" />
      <Data id="loading" loading />
      <Own id="own" cell="" />
      <Own id="own-h-10" cell="h-10" />
      <Own id="own-h-12" cell="h-12" />
      <Own id="own-h-16" cell="h-16" />
      <Own id="own-h-auto" cell="h-auto" />
      <Own id="own-h-control" cell="h-control" />
      <Own id="own-h-px" cell="h-[60px]" />
      <Own id="own-important" cell="h-9!" />
    </main>
  );
}
