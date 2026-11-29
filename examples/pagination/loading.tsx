"use client";

import { useEffect, useState } from "react";
import { Pagination } from "@semi/ui";

export default function PaginationLoading() {
  const [page, setPage] = useState(3);
  const [loading, setLoading] = useState(false);
  // stands for the request that loads the page
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(timer);
  }, [loading]);
  return (
    <div className="space-y-3">
      <p role="status" className="text-ui text-body text-center tabular-nums">
        {loading ? `Đang tải trang ${page}…` : `Trang ${page} / 12`}
      </p>
      <Pagination
        page={page}
        pages={12}
        disabled={loading}
        onChange={(p) => {
          setPage(p);
          setLoading(true);
        }}
      />
    </div>
  );
}
