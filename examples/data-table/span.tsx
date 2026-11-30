"use client";

import { Badge, DataTable, type DataTableColumn } from "@semi/ui";

type Job = { id: string; file: string; state: "done" | "running" | "failed"; rows: number; errors: number; seconds: number; finished: string };
const JOBS: Job[] = [
  { id: "N-31", file: "khach-hang-t11.csv", state: "done", rows: 1240, errors: 3, seconds: 48, finished: "2026-11-28 09:12" },
  { id: "N-32", file: "ton-kho-kho-2.csv", state: "running", rows: 0, errors: 0, seconds: 0, finished: "" },
  { id: "N-33", file: "don-hang-cu.csv", state: "failed", rows: 0, errors: 0, seconds: 0, finished: "2026-11-28 10:40" },
];

const COLUMNS: DataTableColumn<Job>[] = [
  { key: "file", header: "Tệp", sortable: true, cell: (j) => <span className="font-medium text-strong">{j.file}</span> },
  {
    key: "rows",
    header: "Dòng",
    numeric: true,
    sortable: true,
    // a job that has no figures yet: one message over Dòng, Lỗi and Thời gian
    colSpan: (j) => (j.state === "done" ? 1 : 3),
    cell: (j) => (j.state === "done" ? j.rows.toLocaleString("vi-VN") : j.state === "running" ? "Đang nhập dữ liệu…" : <Badge tone="rose">Sai định dạng tệp</Badge>),
  },
  { key: "errors", header: "Lỗi", numeric: true, priority: 3 },
  { key: "seconds", header: "Thời gian", numeric: true, priority: 2, cell: (j) => `${j.seconds} giây` },
  { key: "finished", header: "Xong lúc", priority: 1 },
];

export default function DataTableSpan() {
  return <DataTable label="Lần nhập dữ liệu" rows={JOBS} columns={COLUMNS} getRowId={(j) => j.id} />;
}
