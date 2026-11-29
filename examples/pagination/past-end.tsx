"use client";

import { useState } from "react";
import { Button, Pagination } from "@semi/ui";

// 21 rows, 20 a page; the user is on page 2 and deletes the last row, so only page 1 is left.
export default function PaginationPastEnd() {
  const [rows, setRows] = useState(21);
  const [page, setPage] = useState(2);
  const onPage = Math.max(0, Math.min(20, rows - (page - 1) * 20));
  return (
    <div className="space-y-3">
      <p className="text-ui text-body text-center tabular-nums">{onPage > 0 ? `${onPage} dòng ở trang ${page}` : "Trang này không còn dòng nào"}</p>
      <Pagination page={page} pages={Math.ceil(rows / 20)} onChange={setPage} />
      <div className="flex justify-center">
        {rows > 20 ? (
          <Button onClick={() => setRows(20)}>Xoá dòng cuối</Button>
        ) : (
          <Button
            onClick={() => {
              setRows(21);
              setPage(2);
            }}
          >
            Đặt lại
          </Button>
        )}
      </div>
    </div>
  );
}
