"use client";

import React, { useState } from "react";
import "./edge.css";
import { Drawer } from "../../../../../src/Drawer";
import { Modal } from "../../../../../src/Modal";
import { ConfirmHost, confirmDialog } from "../../../../../src/confirmDialog";

const TITLE = "Xoá khoá học “Tiếng Anh giao tiếp cho người mới bắt đầu – lớp buổi tối thứ Ba và thứ Năm” cùng toàn bộ bài tập đã nộp của học viên và nhận xét của giáo viên trong học kỳ này?";

// #222 / #223 / C-022: Modal, Drawer and confirmDialog with a long title and a long body (long) or short ones (short),
// in the server-rendered app so the app-wide ConfirmHost is mounted the way an app mounts it.
export function EdgeLab({ long }: { long: boolean }) {
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const title = long ? TITLE : "Xoá khoá học?";
  const rows = Array.from({ length: long ? 40 : 2 }, (_, i) => `Dòng ${i + 1}: bài nộp của học viên sẽ bị xoá.`);
  return (
    <main className="p-6 flex gap-3">
      <button type="button" onClick={() => setModal(true)}>
        Mở Modal
      </button>
      <button type="button" onClick={() => setDrawer(true)}>
        Mở Drawer
      </button>
      <button type="button" onClick={() => void confirmDialog({ title, message: rows.join("\n"), confirmLabel: "Xoá", tone: "danger" })}>
        Mở Confirm
      </button>
      <Modal open={modal} onClose={() => setModal(false)} title={title} footer={<button type="button" onClick={() => setModal(false)}>Đóng modal</button>}>
        {rows.map((r) => (
          <p key={r}>{r}</p>
        ))}
      </Modal>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title={title}>
        {rows.map((r) => (
          <p key={r}>{r}</p>
        ))}
      </Drawer>
      <ConfirmHost />
    </main>
  );
}
