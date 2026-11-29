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

/** A pager and a search that lock on use and stay locked until "Mở khoá". */
function Locking() {
  const [page, setPage] = useState(3);
  const [draft, setDraft] = useState("mực");
  const [query, setQuery] = useState("mực");
  const [locked, setLocked] = useState(false);
  const search = (q: string) => {
    setQuery(q);
    setLocked(true);
  };
  return (
    <section data-testid="locking">
      <Pagination
        page={page}
        pages={12}
        disabled={locked}
        onChange={(p) => {
          setPage(p);
          setLocked(true);
        }}
      />
      <SearchInput value={draft} onChange={setDraft} onSubmit={search} onClear={() => search("")} active={query !== ""} disabled={locked} placeholder="Tìm và khoá" />
      <button type="button" onClick={() => setLocked(false)}>
        Mở khoá
      </button>
      <button
        type="button"
        onClick={() => {
          setDraft("");
          setQuery("");
        }}
      >
        Xoá lọc
      </button>
      <button type="button" onClick={() => setPage(20)}>
        Quá trang cuối
      </button>
      <button type="button" onClick={() => setPage(11)}>
        Trang áp chót
      </button>
      <div style={{ height: "200vh" }} />
    </section>
  );
}

export default function PagerSearchFixture() {
  const [submitted, setSubmitted] = useState(0);
  const [plain, setPlain] = useState(0);
  const [searched, setSearched] = useState("");
  const [q, setQ] = useState("");
  return (
    <main>
      <Pager id="far" start={20} pages={12} />
      <Pager id="three" start={7} pages={3} />
      <Pager id="none" start={2} pages={0} />
      <Pager id="zero" start={0} pages={12} />
      <Pager id="one" start={1} pages={1} />
      <Pager id="locked" start={20} pages={12} disabled />
      <section data-testid="folded">
        <SearchInput value="" onChange={() => {}} placeholder="Tìm đã khoá" disabled />
      </section>
      <form
        data-testid="plain-form"
        onSubmit={(e) => {
          e.preventDefault();
          setPlain((n) => n + 1);
        }}
      >
        <SearchInput value={q} onChange={setQ} active placeholder="Tìm, form tự gửi" />
        <output>{plain}</output>
      </form>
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
      <Locking />
    </main>
  );
}
