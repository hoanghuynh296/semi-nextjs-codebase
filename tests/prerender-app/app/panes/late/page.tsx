"use client";

// What arrives or changes while the page is open (#250): the options, the sub-nav, the title, ReaderHeader, the layout
// itself, the route key of `enter`. The switches are clicked by script, so the focus stays where the test put it.
import React, { useState } from "react";
import { Item, ListReaderLayout, Page, ReaderHeader, SubNav } from "@semi/ui";

export default function PanesLatePage() {
  const [on, setOn] = useState<Record<string, boolean>>({});
  const opts = { defaultHidden: Boolean(on.hidden), storageKey: on.key2 ? "late-2" : on.key1 ? "late-1" : undefined };
  return (
    <main className="h-dvh flex flex-col bg-canvas">
      <div className="flex gap-2 p-2">
        {["sub", "hide", "hidden", "key1", "key2", "title", "layout", "header", "rekey"].map((k) => (
          <button key={k} type="button" data-switch={k} onClick={() => setOn((v) => ({ ...v, [k]: !v[k] }))}>
            {k}
          </button>
        ))}
      </div>
      <Page
        layout="two-column"
        fixed
        enter
        hideSubNav={on.hide && opts}
        title={on.title ? "Thư" : undefined}
        subNav={on.sub ? <SubNav label="Mục" activeId="a" sections={[{ items: [{ id: "a", label: "Tài khoản", onClick: () => undefined }] }]} /> : undefined}
      >
        <div role="listbox" aria-label="Trong thẻ">
          <div role="option" aria-selected tabIndex={0}>
            Dòng trong thẻ
          </div>
        </div>
        {on.layout && (
          <ListReaderLayout
            open
            openKey="1"
            onClose={() => undefined}
            hideList={on.hide && opts}
            list={<Item title="Thư 1" selected onClick={() => undefined} />}
            reader={
              <>
                {on.header && <ReaderHeader key={on.rekey ? "b" : "a"} title="Thư 1" />}
                <div role="listbox" aria-label="Trong thư">
                  <div role="option" aria-selected tabIndex={0}>
                    Tệp đính kèm
                  </div>
                </div>
                <textarea aria-label="Trả lời" />
              </>
            }
          />
        )}
      </Page>
    </main>
  );
}
