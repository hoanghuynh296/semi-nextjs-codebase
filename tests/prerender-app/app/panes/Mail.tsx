"use client";

// Panes people can hide (#250) under Next's router: the mail page every /panes route draws.
import React, { useState } from "react";
import { Button, Item, ListReaderLayout, Modal, Page, Popover, ReaderHeader, SubNav, Textarea, useDetailParam, type PaneHideOptions } from "@semi/ui";

const MAILS = Array.from({ length: 24 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject: i === 0 ? "Báo giá hạt tiêu đen hữu cơ quý 4 và lịch giao container chi tiết tại cảng Cát Lái" : `Thư trao đổi #${i + 1}`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê"][i % 2],
  body: Array.from({ length: 12 }, (_, p) => `Đoạn ${p + 1}: bảng kê quy cách và thời gian giao hàng dự kiến của thư #${i + 1}.`),
}));
const SECTIONS = [
  {
    label: "Thư mục",
    items: [
      { id: "inbox", label: "Hộp thư đến", icon: "inbox" as const },
      { id: "sent", label: "Đã gửi", icon: "send" as const },
    ],
  },
];
type Hide = boolean | PaneHideOptions;

export function Reader({ hideList, header = true, listWidth, gridClassName, start = null, controls = false }: { hideList?: Hide; header?: boolean; listWidth?: "sm" | "md" | "lg"; gridClassName?: string; start?: string | null; controls?: boolean }) {
  const detail = useDetailParam("open");
  const [own, setOwn] = useState(start);
  const [modal, setModal] = useState(false);
  const [taken, setTaken] = useState(false);
  const [log, setLog] = useState("");
  const openId = start ? own : detail.openId;
  const setOpen = (id: string | null) => (start ? setOwn(id) : id ? detail.open(id) : detail.close());
  const active = MAILS.find((m) => m.id === openId);
  const hide: Hide | undefined = controls && hideList ? { ...(typeof hideList === "object" ? hideList : {}), onHiddenChange: (h) => setLog((l) => `${l}${h ? "H" : "S"}`) } : hideList;
  return (
    <ListReaderLayout
      open={Boolean(active)}
      openKey={openId}
      onClose={() => setOpen(null)}
      hideList={hide}
      listWidth={listWidth}
      gridClassName={gridClassName}
      listLabel="Danh sách thư"
      list={MAILS.map((m) => (
        <Item key={m.id} title={m.subject} description={m.from} selected={m.id === openId} onClick={() => setOpen(m.id)} />
      ))}
      reader={
        active && (
          <>
            {header && (
              <ReaderHeader
                title={active.subject}
                meta={active.from}
                moreActions={[{ label: "Đóng thư", icon: "close", onSelect: () => setOpen(null) }]}
                action={{ label: "Trả lời", icon: "send", onClick: () => undefined }}
              />
            )}
            <div className="p-4 flex flex-col gap-3" onKeyDown={taken ? (e) => e.preventDefault() : undefined}>
              {controls && (
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setModal(true)}>Mở hộp thoại</Button>
                  <Popover trigger={<Button>Mở khung nổi</Button>} label="Khung nổi">
                    <Button>Trong khung</Button>
                  </Popover>
                  <Button onClick={() => setTaken(true)}>{taken ? "Đã giữ phím" : "Giữ phím"}</Button>
                  <Textarea aria-label="Trả lời nhanh" rows={1} />
                  <div contentEditable suppressContentEditableWarning role="textbox" aria-label="Soạn giàu" className="p-2 border border-divider rounded-control min-w-40">
                    Nội dung
                  </div>
                  <output data-testid="log">{log}</output>
                  <Modal open={modal} onClose={() => setModal(false)} title="Hộp thoại">
                    <Button>Trong hộp thoại</Button>
                  </Modal>
                </div>
              )}
              {active.body.map((b) => (
                <p key={b} className="text-ui text-body">
                  {b}
                </p>
              ))}
            </div>
          </>
        )
      }
    />
  );
}

export function MailPage({ hideList, hideSubNav, title = "Hộp thư của bộ phận thu mua" }: { hideList?: Hide; hideSubNav?: Hide; title?: string | null }) {
  const [folder, setFolder] = useState("inbox");
  return (
    <main className="h-dvh flex flex-col bg-canvas">
      <Page
        layout="two-column"
        fixed
        hideSubNav={hideSubNav}
        title={title ?? undefined}
        actions={title ? <Button variant="inverse" icon="plus">Soạn thư</Button> : undefined}
        subNav={<SubNav sections={SECTIONS} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />}
      >
        <Reader hideList={hideList} controls />
      </Page>
    </main>
  );
}
