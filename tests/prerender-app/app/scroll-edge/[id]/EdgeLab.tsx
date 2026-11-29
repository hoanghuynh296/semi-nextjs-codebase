"use client";

import React, { useEffect, useRef, useState } from "react";
import "./edge.css";
import { Drawer } from "../../../../../src/Drawer";
import { Modal } from "../../../../../src/Modal";
import { ConfirmHost, confirmDialog } from "../../../../../src/confirmDialog";
import { useScrollEdges } from "../../../../../src/scrollEdges";

const TITLE = "Xoá khoá học “Tiếng Anh giao tiếp cho người mới bắt đầu – lớp buổi tối thứ Ba và thứ Năm” cùng toàn bộ bài tập đã nộp của học viên và nhận xét của giáo viên trong học kỳ này?";
const SENTENCE = "Bài nộp của học viên và nhận xét của giáo viên sẽ bị xoá vĩnh viễn khỏi hệ thống. ";

declare global {
  interface Window {
    __edgeLab?: { replaceConfirm: () => void; setRows: (n: number) => void; setText: (n: number) => void; setOwnRows: (n: number) => void };
  }
}

// #222 / #223 / C-022: Modal, Drawer and confirmDialog with a long title and a long body (long, huge: a title that
// needs more than 40dvh when expanded) or short ones (short), in the server-rendered app so the app-wide ConfirmHost is
// mounted the way an app mounts it. `window.__edgeLab` lets a test change what is on screen while it is open.
export function EdgeLab({ mode }: { mode: "long" | "short" | "huge" }) {
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [grow, setGrow] = useState(false);
  const [rowsN, setRowsN] = useState(0);
  const [textN, setTextN] = useState(1);
  const [ownRows, setOwnRows] = useState(30);
  const long = mode !== "short";
  const title = mode === "huge" ? Array.from({ length: 5 }, () => TITLE).join(" ") : long ? TITLE : "Xoá khoá học?";
  const rows = Array.from({ length: long ? 40 : 2 }, (_, i) => `Dòng ${i + 1}: bài nộp của học viên sẽ bị xoá.`);
  const ownRef = useRef<HTMLDivElement>(null);
  const own = useScrollEdges(ownRef);
  useEffect(() => {
    window.__edgeLab = {
      replaceConfirm: () => void confirmDialog({ title: "Confirm B", message: rows.join("\n") }),
      setRows: setRowsN,
      setText: setTextN,
      setOwnRows,
    };
    return () => {
      delete window.__edgeLab;
    };
  });
  const body = rows.map((r) => <p key={r}>{r}</p>);
  const foot = (close: () => void) => (
    <button type="button" onClick={close}>
      Xong
    </button>
  );
  return (
    <main className="p-6 flex gap-3 flex-wrap">
      <button type="button" onClick={() => setModal(true)}>Mở Modal</button>
      <button type="button" onClick={() => setDrawer(true)}>Mở Drawer</button>
      <button type="button" onClick={() => setSheet(true)}>Mở Sheet</button>
      <button type="button" onClick={() => setGrow(true)}>Mở Grow</button>
      <button type="button" onClick={() => void confirmDialog({ title, message: rows.join("\n"), confirmLabel: "Xoá", tone: "danger" })}>
        Mở Confirm
      </button>
      <button type="button" onClick={() => void confirmDialog({ title: TITLE.repeat(4), icon: <span aria-hidden>★</span>, confirmLabel: "Đồng ý" })}>
        Mở Confirm icon
      </button>
      <button type="button" onClick={() => void confirmDialog({ title: "Confirm A", message: rows.join("\n") })}>
        Mở Confirm A
      </button>
      <Modal open={modal} onClose={() => setModal(false)} title={title} footer={foot(() => setModal(false))}>
        {body}
      </Modal>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title={title} footer={foot(() => setDrawer(false))}>
        {body}
      </Drawer>
      <Drawer open={sheet} onClose={() => setSheet(false)} side="bottom" title={title} footer={foot(() => setSheet(false))}>
        {body}
      </Drawer>
      <Modal open={grow} onClose={() => setGrow(false)} title="Nội dung thay đổi" footer={foot(() => setGrow(false))}>
        {SENTENCE.repeat(textN)}
        <div style={{ display: "contents" }}>
          {Array.from({ length: rowsN }, (_, i) => (
            <p key={i}>Dòng {i + 1}</p>
          ))}
        </div>
      </Modal>
      <div className="w-64 relative">
        <div ref={ownRef} data-testid="own" tabIndex={own.focusable ? 0 : undefined} className="h-24 overflow-y-auto">
          {Array.from({ length: ownRows }, (_, i) => (
            <p key={i}>Dòng riêng {i + 1}</p>
          ))}
        </div>
      </div>
      <ConfirmHost />
    </main>
  );
}
