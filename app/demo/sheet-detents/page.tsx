"use client";

// ds#247 draft: `Drawer side="bottom" detents`. Mock data only; the open sheet lives in the URL (?sheet=), so Back closes.
import { useState } from "react";
import {
  Button, Checkbox, Drawer, Field, Input, Item, ItemGroup, Menu, Modal, Textarea, ThemeSwitcher,
  confirmDialog, toast, useDetailParam, type DrawerDetent,
} from "../../../src";
import { Badge } from "../../../src/Badge";

const ROWS = [
  ["Trần Thị Nguyệt Hằng", "Giao trong ngày, gọi trước 30 phút, để ở quầy lễ tân toà nhà nếu không có người nhận"],
  ["Nguyễn Đăng Quỳnh Như", "Đổi sang màu xanh rêu, kèm thiệp viết tay và hoá đơn cho công ty"],
  ["Lê Phước Vĩnh Tường", "Giao thứ Bảy"],
  ["Phạm Ngô Ánh Dương", "Gói quà, không ghi giá trên phiếu giao"],
  ["Đặng Huỳnh Bảo Trâm", "Khách đến lấy tại cửa hàng"],
  ["Võ Trọng Khiêm", "Giao qua hãng vận chuyển, đã thu tiền trước"],
  ["Hồ Ngọc Thuỵ Vy", "Chờ khách xác nhận kích thước"],
  ["Bùi Lương Gia Bách", "Giao hai đợt, đợt hai trước Tết"],
].map(([name, note], i) => ({ id: `${2041 + i}`, name, note }));

const CASES: [string, string][] = [
  ["filters", "Bộ lọc (hai mức)"],
  ["order", "Chi tiết, dùng được trang phía sau"],
  ["form", "Biểu mẫu (bàn phím ảo)"],
  ["long", "Tiêu đề dài, nội dung dài"],
  ["nested", "Hộp thoại chồng lên"],
  ["large", "Mở sẵn mức cao"],
  ["one", "Chỉ một mức (vừa)"],
  ["keep", "Không cho đóng khi kéo"],
  ["before", "Như hiện nay (không có detents)"],
];
const BOTH: readonly DrawerDetent[] = ["medium", "large"];
const MEDIUM: readonly DrawerDetent[] = ["medium"];

export default function SheetDetentsDemo() {
  const { openId, open, close } = useDetailParam("sheet");
  const [row, setRow] = useState(ROWS[0]);
  const [detent, setDetent] = useState<DrawerDetent>("medium");
  const [modal, setModal] = useState(false);
  const [on, setOn] = useState<string[]>(["Chờ duyệt"]);
  const is = (id: string) => openId === id;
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
        <Checkbox key={s} checked={on.includes(s)} onChange={(v) => setOn(v ? [...on, s] : on.filter((x) => x !== s))} label={s} />
      ))}
      </div>
      <Field label="Người phụ trách"><Input placeholder="Tên nhân viên" /></Field>
      <Field label="Mã đơn"><Input placeholder="2041" /></Field>
      <Field label="Ghi chú có chứa"><Input placeholder="Từ khoá" /></Field>
    </>
  );
  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6 space-y-4 scroll-pb-(--semi-sheet-inset) pb-[calc(1rem+var(--semi-sheet-inset,0px))]">
      <div className="flex items-center gap-2">
        <h1 className="text-figure text-strong flex-1">Đơn hàng</h1>
        <ThemeSwitcher variant="menu" />
      </div>
      <Input aria-label="Tìm đơn" placeholder="Tìm đơn…" icon="search" />
      <ItemGroup label="Đơn hàng">
        {ROWS.map((r) => (
          <Item key={r.id} title={r.name} description={r.note} meta={<Badge size="sm">{r.id}</Badge>}
            selected={is("order") && row.id === r.id}
            onClick={() => { setRow(r); if (!is("order")) { setDetent("medium"); open("order"); } }} />
        ))}
      </ItemGroup>
      <section aria-label="Các trạng thái" className="flex flex-wrap gap-2">
        {CASES.map(([id, label]) => (
          <Button key={id} data-case={id} onClick={() => { setDetent("medium"); open(id); }}>{label}</Button>
        ))}
      </section>

      <Drawer open={is("filters")} onClose={close} side="bottom" detents={BOTH} title="Bộ lọc" footer={foot}>{fields}</Drawer>
      <Drawer
        open={is("order")} onClose={close} side="bottom" detents={BOTH} nonModalAtMedium
        detent={detent} onDetentChange={setDetent} title={`Đơn ${row.id}: ${row.name}`}
        footer={<Button size="modal" variant="primary" onClick={() => toast({ title: "Đã xác nhận đơn" })}>Xác nhận đơn</Button>}
      >
        <p className="text-ui text-body">{row.note}</p>
        <Field label="Ghi chú nội bộ"><Textarea rows={3} placeholder="Viết ghi chú…" /></Field>
        {Array.from({ length: 10 }, (_, i) => <p key={i} className="text-ui text-muted">Mốc {i + 1}: cập nhật trạng thái lúc {8 + i}:30</p>)}
      </Drawer>
      <Drawer open={is("form")} onClose={close} side="bottom" detents={BOTH} title="Sửa thông tin người nhận" footer={foot}>
        <Field label="Họ tên"><Input defaultValue="Trần Thị Nguyệt Hằng" /></Field>
        <Field label="Số điện thoại"><Input inputMode="tel" placeholder="Số điện thoại" /></Field>
        <Field label="Địa chỉ"><Textarea rows={3} placeholder="Số nhà, đường, phường" /></Field>
        <Field label="Ghi chú giao hàng"><Textarea rows={3} placeholder="Ghi chú" /></Field>
      </Drawer>
      <Drawer open={is("long")} onClose={close} side="bottom" detents={BOTH}
        title="Biên bản bàn giao đơn 2041: giao gấp trước Tết cho chuỗi mười hai cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn, biên bản từng điểm và ảnh chụp kiện hàng khi nhận, xác nhận trước 15 giờ"
      >
        {Array.from({ length: 40 }, (_, i) => <p key={i} data-line={i} className="text-ui text-body">Điểm giao {i + 1}: kiểm đếm, ký nhận, chụp ảnh kiện hàng và ghi chú nếu có sai lệch.</p>)}
      </Drawer>
      <Drawer open={is("nested")} onClose={close} side="bottom" detents={BOTH} title="Xử lý đơn 2043">
        <Button data-open-modal="" onClick={() => setModal(true)}>Mở hộp thoại</Button>
        <Button data-open-confirm="" onClick={async () => { if (await confirmDialog({ title: "Huỷ đơn 2043?", message: "Khách sẽ nhận được thông báo.", confirmLabel: "Huỷ đơn", tone: "danger" })) toast({ title: "Đã huỷ đơn" }); }}>Huỷ đơn</Button>
        <Menu label="Thao tác khác" items={[{ label: "In phiếu giao", onSelect: () => toast({ title: "Đã gửi lệnh in" }) }, { label: "Sao chép mã đơn", onSelect: () => toast({ title: "Đã sao chép" }) }]} />
      </Drawer>
      <Modal open={modal} onClose={() => setModal(false)} title="Chọn người giao" maxWidth="max-w-sm" footer={<Button size="modal" variant="primary" onClick={() => setModal(false)}>Chọn</Button>}>
        <Field label="Người giao"><Input placeholder="Tên" /></Field>
      </Modal>
      <Drawer open={is("large")} onClose={close} side="bottom" detents={BOTH} defaultDetent="large" title="Lịch sử đơn" footer={foot}>{fields}</Drawer>
      <Drawer open={is("one")} onClose={close} side="bottom" detents={MEDIUM} title="Sắp xếp" footer={foot}>{fields}</Drawer>
      <Drawer open={is("keep")} onClose={() => toast({ title: "Lưu hoặc huỷ trước khi đóng" })} side="bottom" detents={BOTH} title="Đang sửa dở" footer={<Button size="modal" onClick={close}>Huỷ sửa</Button>}>
        {fields}
      </Drawer>
      <Drawer open={is("before")} onClose={close} side="bottom" title="Bộ lọc" footer={foot}>{fields}</Drawer>
    </main>
  );
}
