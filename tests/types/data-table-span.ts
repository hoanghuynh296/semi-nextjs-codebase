// ds#237: DataTableColumn.colSpan with a row type, with an inferred one, and without any (any / unknown rows), and not with a
// number in place of the function. Compile-time only.
import type { DataTableColumn } from "../../src/DataTable";

interface Attempt {
  id: string;
  score: number | null;
}
export const typed: DataTableColumn<Attempt>[] = [{ key: "score", header: "Score", colSpan: (a) => (a.score == null ? 2 : 1) }];
export const loose: DataTableColumn<any>[] = typed;
export const untyped: DataTableColumn<unknown>[] = [{ key: "score", header: "Score", colSpan: () => 2 }];
export const without: DataTableColumn<Attempt> = { key: "id", header: "ID" };
// @ts-expect-error a function of the row
export const fixed: DataTableColumn<Attempt> = { key: "id", header: "ID", colSpan: 2 };
