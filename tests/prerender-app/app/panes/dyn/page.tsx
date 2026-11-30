"use client";

// The props and the subNav change while the page is open (#250): what the app draws must not mount again.
import React, { useState } from "react";
import { Button, Item, ListReaderLayout, Page, ReaderHeader, SubNav } from "@semi/ui";

function Count({ name }: { name: string }) {
  const [n, setN] = useState(0);
  return (
    <button type="button" data-testid={name} onClick={() => setN(n + 1)}>
      {n}
    </button>
  );
}

export default function PanesDynPage() {
  const [hide, setHide] = useState(false);
  const [sub, setSub] = useState(true);
  const [title, setTitle] = useState(true);
  return (
    <main className="h-dvh flex flex-col bg-canvas">
      <div className="flex gap-2 p-2">
        <Button onClick={() => setHide((v) => !v)}>Đổi prop</Button>
        <Button onClick={() => setSub((v) => !v)}>Đổi menu phụ</Button>
        <Button onClick={() => setTitle((v) => !v)}>Đổi tiêu đề</Button>
      </div>
      <Page
        layout="two-column"
        fixed
        hideSubNav={hide}
        title={title ? <span>Thư <Count name="title" /></span> : undefined}
        actions={title ? <Count name="actions" /> : undefined}
        tabs={<Count name="tabs" />}
        intro={<Count name="intro" />}
        subNav={sub ? <SubNav label="Mục" activeId="a" sections={[{ items: [{ id: "a", label: "Tài khoản", onClick: () => undefined }] }]} /> : undefined}
      >
        <ListReaderLayout
          open
          openKey="1"
          onClose={() => undefined}
          hideList={hide}
          list={<Item title="Thư 1" selected onClick={() => undefined} />}
          reader={
            <>
              <ReaderHeader title="Thư 1" />
              <Count name="reader" />
              <textarea aria-label="Trả lời" />
            </>
          }
        />
      </Page>
    </main>
  );
}
