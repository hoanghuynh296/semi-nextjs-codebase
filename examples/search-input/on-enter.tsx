"use client";

import { useEffect, useState } from "react";
import { SearchInput } from "@semi/ui";

const CLASSES = ["Toán 6A", "Toán 7B", "Văn 6A", "Văn 8C", "Anh 9D"];

export default function SearchInputOnEnter() {
  const [draft, setDraft] = useState("toán"); // what is typed
  const [query, setQuery] = useState("toán"); // what the list is filtered by (usually ?q=)
  const [loading, setLoading] = useState(false);
  // stands for the request that reloads the list
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(timer);
  }, [loading]);
  const search = (q: string) => {
    setQuery(q.trim());
    setLoading(true);
  };
  const rows = CLASSES.filter((c) => c.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="space-y-3">
      <SearchInput
        value={draft}
        onChange={setDraft}
        onSubmit={search}
        onClear={() => search("")}
        active={query !== ""}
        disabled={loading}
        placeholder="Tìm lớp học…"
        className="w-64"
      />
      <p role="status" className="text-ui text-body tabular-nums">
        {loading ? "Đang tải…" : `${rows.length} lớp${query ? ` khớp “${query}”` : ""}`}
      </p>
    </div>
  );
}
