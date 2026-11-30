"use client";

import { useState } from "react";
import { Button, Checkbox, Drawer, Field, Input } from "@semi/ui";

/** Below sm: half the screen, dragged or toggled by the grabber to nearly all of it. From sm up: a plain bottom sheet. */
export default function DrawerDetents() {
  const [open, setOpen] = useState(false);
  const [express, setExpress] = useState(true);
  return (
    <>
      <Button icon="filter" onClick={() => setOpen(true)}>
        Bộ lọc đơn hàng
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side="bottom"
        detents={["medium", "large"]}
        title="Bộ lọc đơn hàng"
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
              Áp dụng
            </Button>
          </>
        }
      >
        <Checkbox checked={express} onChange={setExpress} label="Chỉ đơn giao nhanh" />
        <Field label="Người phụ trách">
          <Input placeholder="Tên nhân viên" />
        </Field>
        <Field label="Mã đơn">
          <Input placeholder="DH-2001" />
        </Field>
        <Field label="Ghi chú có chứa">
          <Input placeholder="Từ khoá" />
        </Field>
      </Drawer>
    </>
  );
}
