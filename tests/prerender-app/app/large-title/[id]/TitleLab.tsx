"use client";

// #246: a large title over a bar, one page per combination: the id is a list of words joined with "-".
import { StrictMode, useState } from "react";
import "../large-title.css";
import { AppShell } from "../../../../../src/AppShell";
import { Badge } from "../../../../../src/Badge";
import { Button } from "../../../../../src/Button";
import { Drawer } from "../../../../../src/Drawer";
import { Item, ItemGroup } from "../../../../../src/Item";
import { ListReaderLayout, ReaderHeader } from "../../../../../src/ListReader";
import { LargeTitleScope } from "../../../../../src/LargeTitleScope";
import { Page } from "../../../../../src/Page";
import { PageTitle } from "../../../../../src/PageTitle";
import { RouteHeader, type RouteCrumb } from "../../../../../src/RouteHeader";
import { RouteHeaderBanner } from "../../../../../src/RouteHeaderBanner";
import { StickyContextBar } from "../../../../../src/SearchPill";

const LONG = "Đơn hàng của khách sỉ chờ duyệt giá và xác nhận lịch giao trong tuần này";
const HUGE = `${LONG}, kèm danh sách các mặt hàng cần đổi kho, ghi chú của người bán hàng và những thay đổi về địa chỉ giao sau khi khách gọi lại`;

function Rows({ n = 40 }: { n?: number }) {
  return (
    <ItemGroup label="Đơn hàng">
      {Array.from({ length: n }, (_, i) => <Item key={i} title={`Đơn ${2041 + i}`} onClick={() => {}} />)}
    </ItemGroup>
  );
}

export function TitleLab({ id }: { id: string }) {
  const words = id.split("-");
  const is = (w: string) => words.includes(w);
  const [text, setText] = useState(is("same") ? "DH-1042" : "Đơn hàng");
  const [bar, setBar] = useState<string | undefined>(is("bar") ? (is("node") ? "Đơn hàng" : "Đơn gọn") : undefined);
  const [large, setLarge] = useState(!is("off"));
  const [none, setNone] = useState(false);
  const [second, setSecond] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState("one");
  const [header, setHeader] = useState(!is("late"));
  const title = is("long") ? LONG : is("huge") ? HUGE : is("node") ? <><span className="whitespace-nowrap">Đơn hàng</span> <Badge tone="amber">12 chờ duyệt</Badge></> : text;
  const crumbs: RouteCrumb[] | undefined = is("nocrumb") ? undefined : is("crowd")
    ? [{ label: "Bán hàng qua các kênh liên kết trong nước", href: "#a" }, { label: "Đơn hàng khách sỉ miền Trung và Tây Nguyên", href: "#b" }, { label: `DH-1042 ${LONG}` }]
    : is("record")
    ? [{ label: "Bán hàng", href: "#a" }, { label: "Đơn hàng khách sỉ", href: "#b" }, { label: "DH-1042" }]
    : [{ label: "Bán hàng", href: "#a" }, { label: typeof title === "string" ? title : "Đơn hàng" }];
  const banner = is("banner") ? { id: "t246", text: "Đã có báo cáo doanh thu theo ca và theo nhân viên bán hàng", cta: { label: "Xem thử", href: "#x" } } : undefined;
  const head = {
    left: is("left") ? <Button variant="outline" data-left="">Về đơn hàng</Button> : is("fill") ? <span data-left="" className="w-full min-w-0 truncate">Tất cả đơn hàng của cửa hàng</span> : undefined,
    actions: <Button iconOnly icon="settings" aria-label="Tuỳ chọn" />,
    account: { name: "Nam", theme: false as const },
  };
  const buttons = (
    <div className="flex flex-wrap gap-2">
      <Button data-do="text" onClick={() => setText("Đơn đã giao")}>Đổi tên</Button>
      <Button data-do="bar" onClick={() => setBar("Tên ngắn")}>Đổi tên trên thanh</Button>
      <Button data-do="large" onClick={() => setLarge((v) => !v)}>Bật tắt</Button>
      <Button data-do="none" onClick={() => setNone((v) => !v)}>Ẩn tiêu đề</Button>
      <Button data-do="second" onClick={() => setSecond((v) => !v)}>Trang thứ hai</Button>
      <Button data-do="drawer" onClick={() => setDrawer((v) => !v)}>Mở bảng</Button>
      <Button data-do="tab" onClick={() => setTab((v) => (v === "one" ? "two" : "one"))}>Thẻ khác</Button>
      <Button data-do="header" onClick={() => setHeader((v) => !v)}>Thanh trên</Button>
    </div>
  );
  const page = (
    <Page
      title={title}
      largeTitle={large}
      barTitle={bar}
      fixed={is("fixed")}
      layout={is("reading") ? "reading" : is("two") ? "two-column" : "work"}
      titleVariant={is("reading") ? "reading" : "work"}
      actions={is("actions") ? <Button variant="inverse" icon="plus">Tạo đơn</Button> : undefined}
      toolbar={is("sticky") ? <StickyContextBar label="Tìm đơn"><input aria-label="Tìm" className="h-field bg-field" /></StickyContextBar> : undefined}
    >
      {buttons}
      {second && <PageTitle title="Trang thứ hai" largeTitle />}
      <Rows n={is("few") ? 2 : 40} />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Bảng">
        <PageTitle title="Tiêu đề trong bảng" largeTitle />
        <Rows n={3} />
      </Drawer>
    </Page>
  );
  const wrapped = is("wrapx") ? <div className="overflow-x-auto">{page}</div> : is("inner") ? <div className="flex-1 min-h-0 overflow-y-auto" data-inner="">{page}</div> : page;
  const body = <div className={none ? "[&_h1]:hidden" : undefined}>{is("below") && <div className="h-[200vh]" />}{wrapped}</div>;

  // the pages an app keeps mounted: a reader over the list, a tab panel with `hidden`
  const kept = is("reader") ? (
    <ListReaderLayout
      open={open !== null}
      openKey={open}
      onClose={() => setOpen(null)}
      recordTitle={open && `Đơn ${open}`}
      list={<><PageTitle title={text} largeTitle /><ItemGroup label="Đơn hàng">{Array.from({ length: 40 }, (_, i) => <Item key={i} title={`Đơn ${2041 + i}`} selected={open === String(2041 + i)} onClick={() => setOpen(String(2041 + i))} />)}</ItemGroup></>}
      reader={<><ReaderHeader title={`Đơn ${open}`} /><p>Nội dung</p></>}
    />
  ) : (
    <div className="flex-1 min-h-0 flex flex-col">
      {buttons}
      <div hidden={tab !== "one"} data-inner="" className="flex-1 min-h-0 overflow-y-auto"><PageTitle title={text} largeTitle /><Rows /></div>
      <div hidden={tab !== "two"}><p>Thẻ thứ hai</p></div>
    </div>
  );

  let frame: React.ReactNode;
  if (is("doc"))
    frame = (
      <LargeTitleScope>
        <div style={is("top") ? ({ "--semi-bar-top": "var(--bar)" } as React.CSSProperties) : undefined} className="[--bar:3.5rem] lg:[--bar:3.75rem]">
          {is("notice") && <div className="h-10">Thông báo</div>}
          {header && <RouteHeader className="sticky top-0 z-sticky bg-canvas" crumbs={crumbs} left={head.left} middle={banner && <RouteHeaderBanner {...banner} />} actions={head.actions} account={head.account} />}
          <main id="main">{body}</main>
        </div>
      </LargeTitleScope>
    );
  else
    frame = (
      <AppShell
        productName="Semi"
        flush={is("inner")}
        page={is("inner") || is("reader") || is("tab") ? "fixed" : "scroll"}
        sections={[{ items: [{ id: "orders", label: "Đơn hàng", icon: "bag" }] }]}
        activeId={is("nocrumb") ? "elsewhere" : "orders"}
        header={{ crumbs, ...head, banner }}
      >
        {is("reader") || is("tab") ? kept : is("wrapper") || is("below") ? body : wrapped}
      </AppShell>
    );
  return is("strict") ? <StrictMode>{frame}</StrictMode> : frame;
}
