"use client";

// Pagination and SearchInput states no doc example shows (#227, #240, #228), in server HTML too.
import { useState } from "react";
import { Pagination, SearchInput } from "@semi/ui";

function Pager({ id, start, pages, disabled }: { id: string; start: number; pages: number; disabled?: boolean }) {
  const [page, setPage] = useState(start);
  return (
    <section data-testid={id}>
      <Pagination page={page} pages={pages} onChange={setPage} disabled={disabled} />
      <output>{page}</output>
    </section>
  );
}

export default function PagerSearchFixture() {
  const [submitted, setSubmitted] = useState(0);
  const [searched, setSearched] = useState("");
  const [q, setQ] = useState("");
  return (
    <main>
      <Pager id="far" start={20} pages={12} />
      <Pager id="three" start={7} pages={3} />
      <Pager id="none" start={2} pages={0} />
      <Pager id="one" start={1} pages={1} />
      <Pager id="locked" start={20} pages={12} disabled />
      <section data-testid="folded">
        <SearchInput value="" onChange={() => {}} placeholder="Tìm đã khoá" disabled />
      </section>
      <form
        data-testid="form"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted((n) => n + 1);
        }}
      >
        <SearchInput value={q} onChange={setQ} onSubmit={setSearched} active placeholder="Tìm trong form" />
        <output>{`${submitted}|${searched}`}</output>
      </form>
    </main>
  );
}
