"use client";

// Several layouts on one page (#250): which one a shortcut means, and layers that hold or are opened from a layout.
import React, { useState } from "react";
import { Button, DetailOverlay, Item, ListReaderLayout, Menu, Modal, ReaderHeader, type PaneHideOptions } from "@semi/ui";

function Box({ name, list, hideList = true, width = 900 }: { name: string; list?: React.ReactNode; hideList?: boolean | PaneHideOptions; width?: number }) {
  return (
    <div data-box={name} className="h-60 flex flex-col" style={{ width, maxWidth: "100%" }}>
      <ListReaderLayout
        open
        openKey="1"
        onClose={() => undefined}
        listWidth="sm"
        hideList={hideList}
        list={list ?? <Item title={`Dòng ${name}`} onClick={() => undefined} />}
        reader={
          <>
            <ReaderHeader title={`Thư ${name}`} />
            <button type="button">Trong {name}</button>
          </>
        }
      />
    </div>
  );
}

export default function PanesLayersPage() {
  const [modal, setModal] = useState(false);
  const [detail, setDetail] = useState(false);
  return (
    <main className="flex flex-col gap-4 p-4 bg-canvas">
      <div className="flex gap-2">
        <Button onClick={() => setModal(true)}>Mở hộp thoại</Button>
        <Button onClick={() => setDetail(true)}>Mở chi tiết</Button>
      </div>
      <Box name="a" />
      <Box name="b" />
      <Box
        name="listbox"
        list={
          <>
            <Menu label="Lọc" trigger={<Button>Lọc</Button>} items={[{ label: "Chưa đọc", onSelect: () => undefined }]} />
            <button type="button" aria-haspopup="listbox" aria-expanded aria-controls="own-popup">
              Xếp
            </button>
            <div role="listbox" id="own-popup" aria-label="Xếp theo">
              <div role="option" aria-selected tabIndex={0}>
                Mới nhất
              </div>
            </div>
            <div role="listbox" aria-label="Thư">
              <div role="option" aria-selected tabIndex={0}>
                Thư đầu
              </div>
            </div>
          </>
        }
      />
      <Box name="narrow" width={600} />
      <Box name="off" hideList={false} />
      <Modal open={modal} onClose={() => setModal(false)} title="Hộp thoại" maxWidth="max-w-5xl">
        <Box name="modal" />
      </Modal>
      <DetailOverlay open={detail} onClose={() => setDetail(false)} title="Chi tiết" side={<p>Phụ</p>}>
        <Box name="detail" />
      </DetailOverlay>
    </main>
  );
}
