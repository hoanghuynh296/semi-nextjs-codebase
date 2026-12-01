"use client";

// #246: DetailOverlay with a large title over a page that has one of its own. The id is a list of words joined with "-".
import { Activity, StrictMode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "../../large-title.css";
import "./overlay.css";
import { AppShell } from "../../../../../../src/AppShell";
import { Badge } from "../../../../../../src/Badge";
import { Button } from "../../../../../../src/Button";
import { DetailOverlay } from "../../../../../../src/DetailOverlay";
import { Item, ItemGroup } from "../../../../../../src/Item";
import { Modal } from "../../../../../../src/Modal";
import { Page } from "../../../../../../src/Page";
import { TextTabs } from "../../../../../../src/TextTabs";

const LONG = "Đơn hàng của khách sỉ chờ duyệt giá và xác nhận lịch giao trong tuần này, kèm hoá đơn VAT";
const WORD = "https://cuahang.example/don-hang/khach-si/mien-trung-va-tay-nguyen/dh-1042-giao-truoc-tet-nguyen-dan";
const TOTAL = 3;

function Rows({ n = 40, label = "Đơn hàng" }: { n?: number; label?: string }) {
  return <ItemGroup label={label}>{Array.from({ length: n }, (_, i) => <Item key={i} title={`Đơn ${2041 + i}`} onClick={() => {}} />)}</ItemGroup>;
}

export function OverlayLab({ id }: { id: string }) {
  const words = id.split("-");
  const is = (w: string) => words.includes(w);
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState(false);
  const [modal, setModal] = useState(false);
  const [at, setAt] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [large, setLarge] = useState(!is("off"));
  const [bar, setBar] = useState<string | undefined>(undefined);
  const [tick, setTick] = useState(0);
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => setBody(document.body), []);
  const node = <><span data-node="">Đơn hàng</span> <Badge tone="amber">12 chờ duyệt</Badge></>;
  const kind = is("mix") ? ["short", "long", "node"][at] : words.find((w) => ["long", "word", "huge", "node", "flex", "grid"].includes(w)) ?? "short";
  const title = kind === "long" ? LONG : kind === "word" ? WORD : kind === "huge" ? Array(12).fill(LONG).join(". ") : kind === "node" ? node
    : kind === "flex" ? <span className="flex items-center gap-2">nguyen.thi.minh.an.khach.si@cuahang.example <Badge tone="amber">Gấp</Badge></span>
    : kind === "grid" ? <span className="grid grid-cols-[auto_auto] gap-2">{"Gi\u1ea5y".repeat(14)} <Badge tone="amber">Gấp</Badge></span>
    : `Đơn DH-${1041 + at}`;
  const list = is("nested") ? (
    <Page title="Trang bên trong" largeTitle><Rows /></Page>
  ) : is("own") ? (
    <div data-own="" className="h-[30rem] overflow-y-auto shrink-0"><Rows /></div>
  ) : (
    <>
      {is("tabs") && <TextTabs label="Phần" heading={false} value="a" onChange={() => {}} items={[{ key: "a", label: "Thông tin" }, { key: "b", label: "Lịch sử" }]} />}
      <Rows n={is("few") ? 1 : 40} />
    </>
  );
  const frame = (
    <AppShell productName="Semi" sections={[{ items: [{ id: "orders", label: "Đơn hàng", icon: "bag" }] }]} activeId="orders" header={{ crumbs: [{ label: "Đơn hàng" }] }}>
      <Page title="Trang đơn hàng" largeTitle={!is("off") && !is("plain")}>
        <Button data-do="open" onClick={() => setOpen(true)}>Mở đơn</Button>
        <Rows />
        <Button data-do="open2" onClick={() => setOpen(true)}>Mở đơn ở cuối</Button>
      </Page>
      <Activity mode={hidden ? "hidden" : "visible"}>
        <DetailOverlay
          open={open}
          onClose={() => setOpen(false)}
          title={title}
          label={is("label") ? "Đơn hàng có tên riêng" : undefined}
          subtitle={is("nosub") || is("alone") ? undefined : is("long") ? "Khách sỉ miền Trung và Tây Nguyên, giao trong tuần, thanh toán khi nhận hàng" : "Khách sỉ"}
          largeTitle={large}
          barTitle={is("bar") ? "Tên gọn" : bar}
          index={is("alone") ? undefined : is("big") ? 1230 + at : at}
          total={is("alone") ? undefined : is("big") ? 12345 : TOTAL}
          onPrev={!is("alone") && at > 0 ? () => setAt(at - 1) : undefined}
          onNext={!is("alone") && at < TOTAL - 1 ? () => setAt(at + 1) : undefined}
          onCopyLink={is("alone") ? undefined : () => {}}
          side={is("side") ? <><Button variant="primary">Giao hàng</Button><Rows n={30} label="Việc cần làm" /></> : undefined}
          related={is("footer") ? <footer className="flex gap-2"><Button>Huỷ</Button><Button variant="primary">Duyệt</Button></footer> : undefined}
        >
          <div className="flex flex-wrap gap-2">
            <Button data-do="inner" onClick={() => setInner(true)}>Mở đơn khác</Button>
            <Button data-do="modal" onClick={() => setModal(true)}>Mở hộp</Button>
            <Button data-do="large" onClick={() => setLarge((v) => !v)}>Bật tắt</Button>
            <Button data-do="bar" onClick={() => setBar("Tên ngắn")}>Tên trên thanh</Button>
            <Button data-do="tick" onClick={() => setTick(tick + 1)}>Vẽ lại {tick}</Button>
          </div>
          {list}
        </DetailOverlay>
      </Activity>
      <DetailOverlay open={inner} onClose={() => setInner(false)} title="Đơn khác" largeTitle={large} index={0} total={2} onNext={() => {}}>
        <Button data-do="close-outer" onClick={() => setOpen(false)}>Đóng đơn dưới</Button>
        <Rows />
      </DetailOverlay>
      <Modal open={modal} title="Hộp ở trên" onClose={() => setModal(false)}><Rows n={2} /></Modal>
      {body && createPortal(<button data-do="hide" hidden onClick={() => setHidden((v) => !v)}>Ẩn</button>, body)}
    </AppShell>
  );
  return (
    <>
      {is("css") && body && createPortal(<i hidden data-overlay-css="" />, body)}
      {is("strict") ? <StrictMode>{frame}</StrictMode> : frame}
    </>
  );
}
