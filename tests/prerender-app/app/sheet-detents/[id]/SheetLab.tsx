"use client";

// #247: every case of `Drawer side="bottom" detents` in the server-rendered app, with ConfirmHost inside the app tree as
// an app mounts it. The open case lives in the URL (?sheet=), so Back closes it; `initial` opens one from the server on.
import { useEffect, useState } from "react";
import "./sheet.css";
import { Badge } from "../../../../../src/Badge";
import { Button } from "../../../../../src/Button";
import { Checkbox } from "../../../../../src/Choice";
import { CommandDialog, CommandPalette } from "../../../../../src/Command";
import { ConfirmHost, confirmDialog } from "../../../../../src/confirmDialog";
import { DetailOverlay, useDetailParam } from "../../../../../src/DetailOverlay";
import { Drawer, type DrawerDetent } from "../../../../../src/Drawer";
import { Field, Input, Textarea } from "../../../../../src/Field";
import { Item, ItemGroup } from "../../../../../src/Item";
import { Modal } from "../../../../../src/Modal";
import { ToastHost } from "../../../../../src/Toast";

const ROWS = ["Trần Thị Nguyệt Hằng", "Nguyễn Đăng Quỳnh Như", "Lê Phước Vĩnh Tường", "Phạm Ngô Ánh Dương", "Đặng Huỳnh Bảo Trâm", "Võ Trọng Khiêm", "Hồ Ngọc Thuỵ Vy", "Bùi Lương Gia Bách"];
const CASES = ["filters", "order", "form", "long", "nested", "large", "one", "keep", "fixed", "modal", "stack", "unset", "layers", "pair", "link", "widget"];
const BOTH: readonly DrawerDetent[] = ["medium", "large"];
const TITLE =
  "Biên bản bàn giao đơn 2041: giao gấp trước Tết cho chuỗi mười hai cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn, biên bản từng điểm và ảnh chụp kiện hàng khi nhận, xác nhận trước 15 giờ";

const ITEMS = ROWS.map((label) => ({ id: label, label, onSelect: () => {} }));

/** As flatpickr or a Places list: a widget of the sheet that puts its own node on <body> when it mounts. */
function BodyWidget() {
  useEffect(() => {
    const b = document.createElement("button");
    b.textContent = "Chọn ngày";
    b.setAttribute("data-body-widget", "");
    b.style.cssText = "position:fixed;top:8px;left:8px;z-index:999;width:120px;height:44px";
    b.onclick = () => b.setAttribute("data-pressed", "");
    document.body.appendChild(b);
    return () => b.remove();
  }, []);
  return <p>Ngày giao</p>;
}

declare global {
  interface Window {
    __sheetAsked?: string[];
    __sheetLarge?: () => void;
    __appInert?: (v: boolean) => void;
    __toasts?: (n: number) => void;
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
  const [firstSheet, setFirstSheet] = useState(false);
  const [appInert, setAppInert] = useState(false);
  const [toasts, setToasts] = useState(0);
  const [pair, setPair] = useState(false);
  const [quick, setQuick] = useState(false);
  const [layer, setLayer] = useState<string | null>(null);
  const layerProps = (id: string) => ({ open: layer === id, onOpenChange: (v: boolean) => setLayer(v ? id : null), items: ITEMS });
  const is = (id: string) => (openId ?? first) === id;
  useEffect(() => {
    window.__sheetLarge = () => setDetent("large");
    window.__appInert = setAppInert;
    window.__toasts = setToasts;
  }, []);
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
    <>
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
        <Button data-case="two" onClick={() => { setFirstSheet(true); setUpper(true); }}>Mở cả hai</Button>
        <Button data-case="quick" onClick={() => setQuick(true)}>Mở nhanh</Button>
      </section>
      <ConfirmHost />

      {/* a sheet over "stack" that comes before it in the tree */}
      <Drawer {...sheet} open={firstSheet} onClose={() => setFirstSheet(false)} title="Bảng đứng trước">{fields}</Drawer>
      <Drawer {...sheet} open={is("filters")} title="Bộ lọc" footer={foot}>{fields}</Drawer>
      <Drawer {...sheet} open={is("order")} nonModalAtMedium detent={detent} onDetentChange={setDetent} title={`Đơn ${2041 + row}: ${ROWS[row]}`}
        footer={<Button size="modal" variant="primary" onClick={close}>Xác nhận đơn</Button>}
      >
        <Field label="Ghi chú nội bộ"><Textarea rows={3} placeholder="Viết ghi chú…" /></Field>
        {Array.from({ length: 10 }, (_, i) => <p key={i} className="text-ui text-muted">Mốc {i + 1}: cập nhật lúc {8 + i}:30</p>)}
        <Button data-page-confirm="" onClick={() => void confirmDialog({ title: "Huỷ đơn?", confirmLabel: "Huỷ đơn" })}>Huỷ đơn</Button>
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
        <Button data-open-first="" onClick={() => setFirstSheet(true)}>Mở bảng đứng trước</Button>
      </Drawer>
      <Drawer {...sheet} open={upper} onClose={() => setUpper(false)} nonModalAtMedium title="Bảng trên">{fields}</Drawer>
      <Modal open={is("modal") || modal} onClose={() => (modal ? setModal(false) : close())} title="Chọn người giao" maxWidth="max-w-sm">
        <Button data-open-over="" onClick={() => setOver(true)}>Mở bảng</Button>
        <Input aria-label="Tên người giao" />
      </Modal>
      <Drawer {...sheet} open={over} onClose={() => setOver(false)} nonModalAtMedium title="Danh sách người giao">
        {fields}
        <Button data-autofocus="" onClick={() => setOver(false)}>Chọn người này</Button>
      </Drawer>
      <Drawer open={is("unset")} onClose={close} side="bottom" title="Bộ lọc" footer={foot}>{fields}</Drawer>
      {/* every dialog whose backdrop is the panel's sibling, over a modal sheet */}
      <Drawer {...sheet} open={is("layers")} title="Bảng nền">
        {["CommandDialog", "CommandPalette", "DetailOverlay", "Drawer"].map((id) => <Button key={id} data-layer={id} onClick={() => setLayer(id)}>{`Mở ${id}`}</Button>)}
      </Drawer>
      <CommandDialog {...layerProps("CommandDialog")} />
      <CommandPalette {...layerProps("CommandPalette")} hotkey="" />
      <DetailOverlay open={layer === "DetailOverlay"} onClose={() => setLayer(null)} title="Chi tiết đơn"><p>Đơn 2041</p></DetailOverlay>
      <Drawer open={layer === "Drawer"} onClose={() => setLayer(null)} side="bottom" title="Bảng thường"><p>Đơn 2041</p></Drawer>
      <Drawer {...sheet} open={is("widget")} title="Ngày giao">
        <BodyWidget />
        <Button data-widget-confirm="" onClick={() => void confirmDialog({ title: "Đổi ngày?", confirmLabel: "Đổi" })}>Đổi ngày</Button>
      </Drawer>
      {/* two non-modal sheets */}
      <Drawer {...sheet} open={is("pair")} nonModalAtMedium title="Cặp dưới">
        <Button data-open-pair="" onClick={() => setPair(true)}>Mở cặp trên</Button>
      </Drawer>
      <Drawer {...sheet} open={pair} onClose={() => setPair(false)} nonModalAtMedium title="Cặp trên">{fields}</Drawer>
      <Drawer {...sheet} open={is("link")} title={<><a href="#don">Đơn hàng 2041 của cửa hàng Bình Thạnh</a> giao trước 15 giờ</>}>{fields}</Drawer>
    </main>
    {/* outside main, so the other cases see it inert as a whole */}
    <section aria-label="Vùng thông báo">
      {/* the app's own live regions: a log that announces nothing, and a screen-reader one */}
      <div role="log" aria-live="off" aria-label="Nhật ký"><button data-in-log="" type="button">Trả lời</button></div>
      <div aria-live="polite" data-visible-live=""><button type="button">Xem thêm</button></div>
      <p className="sr-only" role="status" aria-live="polite" data-sr-live="">Đã lưu</p>
      <p role="status" data-hidden-live="" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Đã tải</p>
    </section>
    <aside data-app-inert="" inert={appInert}><button type="button">Trợ giúp</button></aside>
    <div data-late-toasts="">{Array.from({ length: toasts }, (_, i) => <ToastHost key={i} />)}<button type="button">Khác</button></div>
    </>
  );
}
