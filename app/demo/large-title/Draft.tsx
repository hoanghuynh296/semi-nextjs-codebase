"use client";

// Draft of #246: a large title that collapses into the bar on touch. Every state is a URL param (read after mount) and a
// control in the "Tuỳ chọn" drawer: frame, title, header content, sticky bar, text size, large title on / off.
import { useEffect, useState } from "react";
import {
  AccountMenu,
  AppShell,
  Badge,
  Button,
  DetailOverlay,
  Drawer,
  FilterChipRow,
  Item,
  ItemGroup,
  LargeTitleScope,
  Page,
  RouteHeader,
  SearchPill,
  SegmentedControl,
  StickyContextBar,
  type RouteCrumb,
} from "../../../src";

const KEYS = {
  frame: ["shell", "document"],
  large: ["on", "off"],
  title: ["short", "long", "node"],
  bar: ["plain", "banner", "left"],
  trail: ["page", "record"],
  sticky: ["off", "on"],
  size: ["none", "dense", "standard"],
  actions: ["on", "off"],
  layout: ["work", "reading"],
} as const;
type Key = keyof typeof KEYS;
type State = Record<Key, string>;
const NAMES: Record<Key, string> = {
  frame: "Khung cuộn",
  large: "Tiêu đề lớn",
  title: "Tiêu đề",
  bar: "Thanh trên",
  trail: "Đường dẫn",
  sticky: "Thanh tìm kiếm ghim",
  size: "Cỡ chữ",
  actions: "Nút của trang",
  layout: "Bố cục",
};
const DEFAULTS = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, v[0]])) as State;

const SHORT = "Đơn hàng";
const LONG = "Đơn DH-2001: giao gấp trước Tết cho chuỗi cửa hàng Thủ Đức và Bình Thạnh, kèm hoá đơn VAT";
const NAMES_VI = ["Nguyễn Thảo An", "Trần Quốc Bình", "Lê Phương Chi", "Phạm Tiến Dũng", "Hoàng Gia Hân"];

function Rows({ onOpen }: { onOpen: () => void }) {
  return (
    <ItemGroup label="Danh sách đơn hàng">
      {Array.from({ length: 30 }, (_, i) => (
        <Item key={i} title={`DH-${2001 + i}`} description={NAMES_VI[i % 5]} meta={`${(250 + i * 75).toLocaleString("vi-VN")}.000 ₫`} onClick={onOpen} />
      ))}
    </ItemGroup>
  );
}

const NEVER_CLOSED = { get: () => false, set: () => {} };

export function LargeTitleDraft() {
  const [s, setS] = useState<State>(DEFAULTS);
  const [panel, setPanel] = useState(false);
  const [detail, setDetail] = useState(false);
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const next = { ...DEFAULTS };
    for (const k of Object.keys(KEYS) as Key[]) {
      const v = p.get(k);
      if (v && (KEYS[k] as readonly string[]).includes(v)) next[k] = v;
    }
    setS(next);
    setDetail(p.get("detail") === "1");
    setReady(true);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (s.size === "none") root.removeAttribute("data-text-size");
    else root.setAttribute("data-text-size", s.size);
    return () => root.removeAttribute("data-text-size");
  }, [s.size]);

  const large = s.large === "on";
  const long = s.title === "long";
  const title = s.title === "node" ? <>Đơn hàng <Badge tone="amber">12 chờ duyệt</Badge></> : long ? LONG : SHORT;
  const text = long ? LONG : SHORT;
  const crumbs: RouteCrumb[] =
    s.trail === "record" ? [{ label: "Bán hàng", href: "/demo/large-title/" }, { label: "Đơn hàng", href: "/demo/large-title/" }, { label: long ? "DH-2001" : text }] : [{ label: text }];
  const account = { name: "Nguyễn Thảo An", detail: "Quản lý cửa hàng" };
  const options = <Button variant="ghost" icon="sliders" aria-label="Tuỳ chọn bản nháp" iconOnly onClick={() => setPanel(true)} />;
  const left = s.bar === "left" ? <Button variant="subtle" size="sm" icon="back">Đơn hàng</Button> : undefined;

  const page = (
    <Page
      layout={s.layout === "reading" ? "reading" : "work"}
      titleVariant={s.layout === "reading" ? "reading" : "work"}
      title={title}
      largeTitle={large}
      barTitle={s.title === "node" ? "Đơn hàng" : undefined}
      actions={s.actions === "on" ? <Button variant="inverse" icon="plus">Tạo đơn</Button> : undefined}
      toolbar={
        s.sticky === "on" ? (
          // over the document the bar sticks under the route header (56px); STICKY_TOOLBAR's own top is 0
          <StickyContextBar label="Tìm và lọc đơn hàng" className={s.frame === "document" ? "top-14! before:hidden!" : undefined}>
            <SearchPill value={q} onChange={setQ} label="Tìm đơn hàng" />
            <FilterChipRow
              filters={[{ key: "status", label: "Trạng thái", options: [{ value: "open", label: "Đang xử lý" }, { value: "done", label: "Đã xong" }], selected: [] }]}
              onChange={() => {}}
              onClear={() => {}}
            />
          </StickyContextBar>
        ) : undefined
      }
    >
      <Rows onOpen={() => setDetail(true)} />
    </Page>
  );

  return (
    <div data-demo-ready={ready ? "" : undefined}>
      {s.frame === "shell" ? (
        <AppShell
          key={`${s.layout}${s.sticky}`}
          flush
          page="scroll"
          productName="Cửa hàng mẫu"
          sections={[{ label: "Bán hàng", items: [{ id: "orders", label: "Đơn hàng", icon: "bag" }, { id: "inbox", label: "Hộp thư", icon: "inbox" }] }]}
          activeId="orders"
          header={{
            crumbs,
            left,
            banner: s.bar === "banner" ? { id: "draft-246", tag: "Mới", text: "Đã có báo cáo doanh thu theo ca và theo nhân viên", cta: { label: "Xem thử", href: "/demo/large-title/" }, store: NEVER_CLOSED } : undefined,
            actions: options,
            account,
          }}
        >
          {page}
        </AppShell>
      ) : (
        <LargeTitleScope>
          <div className="min-h-dvh bg-app">
            <RouteHeader className="sticky top-0 z-sticky bg-app" crumbs={crumbs} left={left} actions={options} account={<AccountMenu {...account} />} />
            <main>{page}</main>
          </div>
        </LargeTitleScope>
      )}
      <DetailOverlay
        open={detail}
        onClose={() => setDetail(false)}
        title={long ? LONG : "Đơn DH-2001"}
        subtitle="Nguyễn Thảo An · Thủ Đức"
        largeTitle={large}
        index={0}
        total={30}
        onNext={() => {}}
        onCopyLink={() => {}}
        side={<Button variant="primary">Xác nhận giao</Button>}
      >
        <Rows onOpen={() => {}} />
      </DetailOverlay>
      <Drawer open={panel} onClose={() => setPanel(false)} title="Tuỳ chọn bản nháp">
        <div className="flex flex-col gap-4">
          {(Object.keys(KEYS) as Key[]).map((k) => (
            <div key={k} className="flex flex-col gap-1">
              <span className="text-ui text-muted">{NAMES[k]}</span>
              <SegmentedControl label={NAMES[k]} options={KEYS[k].map((v) => ({ key: v, value: v, label: v }))} value={s[k]} onChange={(v: string) => setS((p) => ({ ...p, [k]: v }))} />
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
