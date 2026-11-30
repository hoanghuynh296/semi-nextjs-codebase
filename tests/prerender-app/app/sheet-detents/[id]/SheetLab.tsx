"use client";

// #247: every case of `Drawer side="bottom" detents` in the server-rendered app, with ConfirmHost inside the app tree as
// an app mounts it. The open case lives in the URL (?sheet=), so Back closes it; `initial` opens one from the server on.
import { useState } from "react";
import "./sheet.css";
import { Badge } from "../../../../../src/Badge";
import { Button } from "../../../../../src/Button";
import { Checkbox } from "../../../../../src/Choice";
import { ConfirmHost, confirmDialog } from "../../../../../src/confirmDialog";
import { useDetailParam } from "../../../../../src/DetailOverlay";
import { Drawer, type DrawerDetent } from "../../../../../src/Drawer";
import { Field, Input, Textarea } from "../../../../../src/Field";
import { Item, ItemGroup } from "../../../../../src/Item";
import { Modal } from "../../../../../src/Modal";

const ROWS = ["Trần Thị Nguyệt Hằng", "Nguyễn Đăng Quỳnh Như", "Lê Phước Vĩnh Tường", "Phạm Ngô Ánh Dương", "Đặng Huỳnh Bảo Trâm", "Võ Trọng Khiêm", "Hồ Ngọc Thuỵ Vy", "Bùi Lương Gia Bách"];
const CASES = ["filters", "order", "form", "long", "nested", "large", "one", "keep", "fixed", "modal", "stack", "unset"];
const BOTH: readonly DrawerDetent[] = ["medium", "large"];
const TITLE =
  "Biên bản bàn giao đơn 2041: giao gấp trước Tết cho chuỗi mười hai cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn, biên bản từng điểm và ảnh chụp kiện hàng khi nhận, xác nhận trước 15 giờ";

declare global {
  interface Window {
    __sheetAsked?: string[];
  }
}

export function SheetLab({ initial }: { initial: string | null }) {
  const { openId, open, close: closeUrl } = useDetailParam("sheet");
  const [first, setFirst] = useState(initial);
  const [row, setRow] = useState(0);
  const [detent, setDetent] = useState<DrawerDetent>("medium");
  const [modal, setModal] = useState(false);
  const [over, setOver] = useState(false);
  const [upper, setUpper] = useState(false);
  const [quick, setQuick] = useState(false);
  const is = (id: string) => (openId ?? first) === id;
  const close = () => {
    setFirst(null);
    if (openId) closeUrl();
  };
  const foot = (
    <>
      <Button size="modal" onClick={close}>Huỷ</Button>
      <Button size="modal" variant="primary" onClick={close}>Áp dụng</Button>
    </>
  );
  const fields = (
    <>
      <div className="flex flex-col">
        {["Chờ duyệt", "Đang chuẩn bị", "Đang giao", "Đã giao", "Đổi trả", "Đã huỷ"].map((s) => (
          <Checkbox key={s} checked={false} onChange={() => {}} label={s} />
        ))}
      </div>
      <Field label="Người phụ trách"><Input placeholder="Tên nhân viên" /></Field>
      <Field label="Mã đơn"><Input placeholder="2041" /></Field>
    </>
  );
  const sheet = { onClose: close, side: "bottom", detents: BOTH } as const;
  return (
    <main className="mx-auto max-w-3xl p-4 space-y-4 pb-[calc(1rem+var(--semi-sheet-inset,0px))]">
      <h1 className="text-figure text-strong">Đơn hàng</h1>
      <Input aria-label="Tìm đơn" placeholder="Tìm đơn…" icon="search" />
      <ItemGroup label="Đơn hàng">
        {ROWS.map((name, i) => (
          <Item key={name} title={name} meta={<Badge size="sm">{2041 + i}</Badge>} selected={is("order") && row === i}
            onClick={() => { setRow(i); if (!is("order")) open("order"); }} />
        ))}
      </ItemGroup>
      <section aria-label="Các trường hợp" className="flex flex-wrap gap-2">
        {CASES.map((id) => (
          <Button key={id} data-case={id} onClick={() => { setDetent("medium"); open(id); }}>{`Mở ${id}`}</Button>
        ))}
        {/* closes and reopens without the URL, so a test can reopen while the sheet slides out */}
        <Button data-case="quick" onClick={() => setQuick(true)}>Mở nhanh</Button>
      </section>
      <ConfirmHost />

      <Drawer {...sheet} open={is("filters")} title="Bộ lọc" footer={foot}>{fields}</Drawer>
      <Drawer {...sheet} open={is("order")} nonModalAtMedium detent={detent} onDetentChange={setDetent} title={`Đơn ${2041 + row}: ${ROWS[row]}`}
        footer={<Button size="modal" variant="primary" onClick={close}>Xác nhận đơn</Button>}
      >
        <Field label="Ghi chú nội bộ"><Textarea rows={3} placeholder="Viết ghi chú…" /></Field>
        {Array.from({ length: 10 }, (_, i) => <p key={i} className="text-ui text-muted">Mốc {i + 1}: cập nhật lúc {8 + i}:30</p>)}
        <Button data-page-modal="" onClick={() => setModal(true)}>Chọn người giao</Button>
      </Drawer>
      <Drawer {...sheet} open={is("form")} title="Sửa thông tin người nhận" footer={foot}>
        <Field label="Họ tên"><Input defaultValue={ROWS[0]} /></Field>
        <Field label="Số điện thoại"><Input inputMode="tel" placeholder="Số điện thoại" /></Field>
        <Field label="Địa chỉ"><Textarea rows={3} placeholder="Số nhà, đường, phường" /></Field>
        <Field label="Ghi chú giao hàng"><Textarea rows={3} placeholder="Ghi chú" /></Field>
      </Drawer>
      <Drawer {...sheet} open={is("long")} title={TITLE}>
        {Array.from({ length: 40 }, (_, i) => <p key={i} data-line={i} className="text-ui text-body">Điểm giao {i + 1}: kiểm đếm, ký nhận, chụp ảnh kiện hàng và ghi chú nếu có sai lệch.</p>)}
      </Drawer>
      <Drawer {...sheet} open={is("nested")} title="Xử lý đơn 2043">
        <Button data-open-modal="" onClick={() => setModal(true)}>Mở hộp thoại</Button>
        <Button data-open-confirm="" onClick={() => void confirmDialog({ title: "Huỷ đơn 2043?", message: "Khách sẽ nhận được thông báo.", confirmLabel: "Huỷ đơn", tone: "danger" })}>Huỷ đơn</Button>
      </Drawer>
      <Drawer {...sheet} open={is("large")} defaultDetent="large" title="Lịch sử đơn" footer={foot}>{fields}</Drawer>
      <Drawer {...sheet} detents={["medium"]} open={is("one")} title="Sắp xếp" footer={foot}>{fields}</Drawer>
      <Drawer {...sheet} open={is("keep")} onClose={() => {}} title="Đang sửa dở" footer={<Button size="modal" onClick={close}>Huỷ sửa</Button>}>{fields}</Drawer>
      {/* a controlled detent that never changes: what was asked is recorded */}
      <Drawer {...sheet} open={is("fixed")} detent="medium" onDetentChange={(d) => (window.__sheetAsked ??= []).push(d)} title="Cố định" footer={foot}>{fields}</Drawer>
      <Drawer {...sheet} open={quick} onClose={() => { setQuick(false); setTimeout(() => setQuick(true), 120); }} title="Mở nhanh" footer={foot}>
        {fields}
      </Drawer>
      <Drawer {...sheet} open={is("stack")} title="Bảng dưới">
        <Button data-open-upper="" onClick={() => setUpper(true)}>Mở bảng trên</Button>
      </Drawer>
      <Drawer {...sheet} open={upper} onClose={() => setUpper(false)} nonModalAtMedium title="Bảng trên">{fields}</Drawer>
      <Modal open={is("modal") || modal} onClose={() => (modal ? setModal(false) : close())} title="Chọn người giao" maxWidth="max-w-sm">
        <Button data-open-over="" onClick={() => setOver(true)}>Mở bảng</Button>
      </Modal>
      <Drawer {...sheet} open={over} onClose={() => setOver(false)} nonModalAtMedium title="Danh sách người giao">{fields}</Drawer>
      <Drawer open={is("unset")} onClose={close} side="bottom" title="Bộ lọc" footer={foot}>{fields}</Drawer>
    </main>
  );
}
