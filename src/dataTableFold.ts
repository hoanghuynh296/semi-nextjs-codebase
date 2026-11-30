// Internal (not exported from index): which DataTable columns fold into the first column when the table is narrower
// than its columns need (#130), and which cells a row has when one covers several columns (#237). Pure, so the rules are unit-tested in lint/test/data-table.test.mjs.

/** The part of a column the fold rule reads. */
export interface FoldColumn {
  key: string;
  priority?: 1 | 2 | 3;
}

/** A cell over several columns (`colSpan`): the columns it was given, and the least width its content needs. */
export interface FoldSpan {
  keys: string[];
  width: number;
}

/** What the columns `shown` need, with each spanning cell's missing width shared by the columns of it that are shown. */
function neededWidth(shown: string[], widths: Record<string, number>, spans: FoldSpan[]): number {
  const w = new Map(shown.map((k) => [k, widths[k] ?? 0]));
  for (const s of spans) {
    const keys = s.keys.filter((k) => w.has(k));
    const missing = s.width - keys.reduce((sum, k) => sum + w.get(k)!, 0);
    if (missing > 0) for (const k of keys) w.set(k, w.get(k)! + missing / keys.length);
  }
  return [...w.values()].reduce((sum, v) => sum + v, 0);
}

/**
 * Keys of the columns to fold so the rest fit in `available` px. `widths` are the columns' minimum widths (what each
 * needs on one line, measured on the table's own container); `extra` is what else the row takes (the checkbox
 * column). Only columns with a `priority` fold, never the first one nor `keep` (the sorted column: its header is the
 * only control that shows and changes the sort): priority 3 first, then 2, then 1, and within
 * a priority the rightmost first. A column with no known width counts as 0. Folds no more than it must; when every
 * candidate is folded and it still does not fit, the table scrolls sideways. `spans`: the rows' cells over several columns.
 */
export function foldColumns(columns: FoldColumn[], widths: Record<string, number>, available: number, extra = 0, keep?: string, spans: FoldSpan[] = []): string[] {
  const folded: string[] = [];
  const bySize = [...spans].sort((a, b) => a.keys.length - b.keys.length);
  const fits = () => extra + neededWidth(columns.map((c) => c.key).filter((k) => !folded.includes(k)), widths, bySize) <= available;
  if (fits()) return folded;
  const candidates = columns
    .map((c, i) => ({ c, i }))
    .filter(({ c, i }) => i > 0 && c.priority != null && c.key !== keep)
    .sort((a, b) => b.c.priority! - a.c.priority! || b.i - a.i);
  for (const { c } of candidates) {
    folded.push(c.key);
    if (fits()) break;
  }
  return folded;
}

/** A cell of a row: whose value it shows, the columns it covers, how many of those are shown (its `colSpan`). */
export interface RowCell<C> {
  column: C;
  keys: string[];
  span: number;
}

/**
 * A row's cells, for the columns shown and for the folded line. `colSpan` counts the columns as they were given, so it
 * covers the same ones whatever is folded; the cell sits on those of them that are shown (the spans of a row always add
 * up to the columns shown), or in the folded line when none is. A covered column has no cell and no folded value of its
 * own. 0, NaN and negative counts mean 1; a span past the last column ends there.
 */
export function rowCells<C extends { key: string }>(columns: C[], folded: string[], colSpan: (c: C) => number | undefined): { shown: RowCell<C>[]; folded: RowCell<C>[] } {
  const out = { shown: [] as RowCell<C>[], folded: [] as RowCell<C>[] };
  for (let i = 0; i < columns.length; ) {
    const asked = Number(colSpan(columns[i]));
    const keys = columns.slice(i, i + (asked >= 1 ? Math.floor(asked) : 1)).map((c) => c.key);
    const span = keys.filter((k) => !folded.includes(k)).length;
    (span ? out.shown : out.folded).push({ column: columns[i], keys, span });
    i += keys.length;
  }
  return out;
}
