"use client";

// Draft of #250: every state of the three points with mock data. ?view=workspace|overlay|panes|subnav|touch, ?remember=1,
// ?touch=44, ?theme=light|dark (screenshots); the controls on the page do the same.
import React, { useEffect, useState } from "react";
import { AppShell } from "../../../src/AppShell";
import { Badge } from "../../../src/Badge";
import { Button } from "../../../src/Button";
import { DetailOverlay } from "../../../src/DetailOverlay";
import { Textarea } from "../../../src/Field";
import { GuidedEmptyState } from "../../../src/GuidedEmptyState";
import { Item } from "../../../src/Item";
import { ListReaderLayout, ReaderHeader } from "../../../src/ListReader";
import { Page, PageGrid, PageSection, SubNav, type SubNavSection } from "../../../src/Page";
import { SectionHeader } from "../../../src/SectionHeader";
import { SubpageToolbar } from "../../../src/SubpageToolbar";
import { ThemeToggle } from "../../../src/ThemeProvider";
import { Stepper, WorkspaceHeader, WorkspaceLayout, WorkspaceSection } from "../../../src/WorkspaceLayout";
import { CARD } from "../../../styles/surfaces";

const VIEWS = [
  { id: "workspace", label: "Không gian làm việc", icon: "bag" },
  { id: "overlay", label: "Chi tiết phủ", icon: "fileText" },
  { id: "panes", label: "Ẩn danh sách", icon: "mail" },
  { id: "subnav", label: "Ẩn menu phụ", icon: "folder" },
  { id: "touch", label: "Khoảng cách chạm", icon: "grid" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const THREADS = Array.from({ length: 16 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject: i === 0 ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái" : `Trao đổi đơn hàng #${1040 + i}, xác nhận quy cách đóng gói`,
  from: ["Gia vị Cao Nguyên", "HTX Suối Mây", "Hương Quế Bản Hạ", "Nông sản Đồi Gió"][i % 4],
  body: Array.from({ length: 9 }, (_, p) => `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để kho giữ hàng.`),
}));
const SECTIONS: SubNavSection[] = [
  {
    label: "Thư mục",
    actions: [
      { label: "Tìm thư mục", icon: "search", onClick: () => undefined },
      { label: "Thêm thư mục", icon: "plus", onClick: () => undefined },
    ],
    items: [
      { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: 16 },
      { id: "sent", label: "Đã gửi", icon: "send" },
      { id: "archive", label: "Lưu trữ hợp đồng khung năm 2026", icon: "folder" },
    ],
  },
];

function Workspace() {
  return (
    <WorkspaceLayout
      header={<WorkspaceHeader onBack={() => undefined} title="YC-014 Tiêu đen cho bếp Làng Chài, giao hai đợt trước Tết" description="Cần hàng trước 15/12" headingLevel={2} />}
      panel={
        <WorkspaceSection label="Mặt hàng" count={3} max={8}>
          {["Tiêu đen 500 g/l", "Quế chẻ", "Hồi khô"].map((n) => (
            <div key={n} className="rounded-card bg-card p-3 flex flex-col gap-2">
              <div className="text-ui font-medium text-strong">{n}</div>
              <Stepper label={`số tấn ${n}`} unit="tấn" value={4} onChange={() => undefined} />
            </div>
          ))}
        </WorkspaceSection>
      }
      action={<Button variant="primary" icon="send" fullWidth>Gửi hỏi giá</Button>}
      result={["Gia vị Cao Nguyên", "HTX Suối Mây"].map((n) => (
        <div key={n} className="rounded-card bg-card p-card flex flex-wrap items-center justify-between gap-3">
          <span className="text-ui text-strong">{n}</span>
          <Badge tone="emerald">4.120 USD / tấn</Badge>
        </div>
      ))}
    />
  );
}

function Mail({ remember, subNavPage }: { remember: boolean; subNavPage: boolean }) {
  const [openId, setOpenId] = useState<string | null>("m-1");
  const [folder, setFolder] = useState("inbox");
  const active = THREADS.find((m) => m.id === openId);
  const reader = (
    <ListReaderLayout
      open={Boolean(active)}
      openKey={openId}
      onClose={() => setOpenId(null)}
      hideList={remember ? { storageKey: "draft-250-list" } : true}
      listLabel="Danh sách thư"
      list={THREADS.map((m) => (
        <Item key={m.id} title={m.subject} description={m.from} selected={m.id === openId} onClick={() => setOpenId(m.id)} />
      ))}
      reader={
        active && (
          <>
            <ReaderHeader title={active.subject} meta={active.from} moreActions={[{ label: "Lưu trữ", icon: "folder", onSelect: () => undefined }, { label: "Đóng thư", icon: "close", onSelect: () => setOpenId(null) }]} action={{ label: "Trả lời", icon: "send", onClick: () => undefined }} />
            <div className="p-5 flex flex-col gap-3 max-w-3xl">
              {active.body.map((b) => (
                <p key={b} className="text-ui text-body">{b}</p>
              ))}
              <Textarea aria-label="Trả lời nhanh" rows={2} />
            </div>
          </>
        )
      }
    />
  );
  return subNavPage ? (
    <Page layout="two-column" fixed title="Hộp thư của bộ phận thu mua" hideSubNav={remember ? { storageKey: "draft-250-subnav" } : true} subNav={<SubNav sections={SECTIONS} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />} actions={<Button variant="inverse" icon="plus">Soạn thư</Button>}>
      {reader}
    </Page>
  ) : (
    <Page fixed title="Hộp thư của bộ phận thu mua">{reader}</Page>
  );
}

export function Draft250Demo() {
  const [view, setView] = useState<View>("workspace");
  const [remember, setRemember] = useState(false);
  const [touch, setTouch] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view") as View;
    if (VIEWS.some((x) => x.id === v)) setView(v);
    setRemember(q.get("remember") === "1");
    setTouch(q.get("touch") === "44");
    setOpen(q.get("open") === "1");
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (touch) root.setAttribute("data-touch-spacing", "44");
    else root.removeAttribute("data-touch-spacing");
    return () => root.removeAttribute("data-touch-spacing");
  }, [touch]);
  const switches = (
    <>
      <ThemeToggle />
      <Button variant="ghost" aria-pressed={remember} onClick={() => setRemember(!remember)} className="max-sm:hidden">{remember ? "Nhớ: có" : "Nhớ: không"}</Button>
      <Button variant="ghost" aria-pressed={touch} onClick={() => setTouch(!touch)} className="max-sm:hidden">{touch ? "Chạm: 44" : "Chạm: hôm nay"}</Button>
    </>
  );
  return (
    <AppShell
      page={view === "panes" || view === "subnav" ? "fixed" : undefined}
      productName="Chợ Mây"
      logoIcon="bag"
      sections={[{ items: VIEWS.map((v) => ({ ...v })) }]}
      activeId={view}
      onSelect={(id) => VIEWS.some((x) => x.id === id) && setView(id as View)}
      tools={[
        { id: "t-bell", label: "Thông báo", icon: "bell", count: 12, onClick: () => undefined },
        { id: "t-help", label: "Trợ giúp", icon: "info", onClick: () => undefined },
        { id: "t-settings", label: "Cài đặt", icon: "settings", onClick: () => undefined },
      ]}
      toolsMenu={[{ label: "Phím tắt", icon: "layers", onSelect: () => undefined }]}
      header={{ actions: switches }}
    >
      {view === "workspace" && (
        <Page title="Không gian làm việc theo chỗ có">
          <PageSection title="Cả trang">
            <div data-demo="full"><Workspace /></div>
          </PageSection>
          <PageSection title="Trong khung 600">
            <div data-demo="narrow" className="w-[600px] max-w-full"><Workspace /></div>
          </PageSection>
        </Page>
      )}
      {view === "overlay" && (
        <Page title="Chi tiết phủ">
          <Button onClick={() => setOpen(true)}>Mở đơn</Button>
          <DetailOverlay
            open={open}
            onClose={() => setOpen(false)}
            title="Đơn DH-1046, giao gấp trước Tết cho chuỗi 12 cửa hàng tại Thủ Đức và Bình Thạnh"
            subtitle="Cửa hàng Mây Trắng"
            index={1}
            total={12}
            onPrev={() => undefined}
            onNext={() => undefined}
            onCopyLink={() => undefined}
            side={<><Button variant="primary" fullWidth>Giao hàng</Button><p className="text-ui text-muted">Tổng tiền 1.665.000 ₫</p></>}
          >
            <PageGrid columns={3}>
              {["Tiêu đen", "Quế chẻ", "Hồi khô"].map((n) => (
                <div key={n} className={`${CARD} p-card text-ui text-strong`}>{n}</div>
              ))}
            </PageGrid>
          </DetailOverlay>
        </Page>
      )}
      {view === "panes" && <Mail remember={remember} subNavPage={false} />}
      {view === "subnav" && <Mail remember={remember} subNavPage />}
      {view === "touch" && (
        <Page layout="two-column" title="Khoảng cách chạm" subNav={<SubNav sections={SECTIONS} activeId="inbox" label="Thư mục" />} actions={<><Button iconOnly icon="printer" aria-label="In" /><Button iconOnly icon="copy" aria-label="Nhân bản" /><Button variant="inverse" icon="plus">Tạo đơn</Button></>}>
          <SubpageToolbar searchValue="" onSearchChange={() => undefined} onRefresh={() => undefined} onPrimaryAction={() => undefined} primaryActionLabel="Thêm" />
          <SectionHeader title="Mẫu nổi bật" pager={{ onPrev: () => undefined, onNext: () => undefined }} />
          <GuidedEmptyState title="Chưa có nhà cung cấp" steps={[{ icon: "upload", title: "Nhập danh sách", body: "Kéo tệp vào đây." }, { icon: "send", title: "Gửi hỏi giá", body: "Chọn nhiều nhà cung cấp." }]} />
        </Page>
      )}
    </AppShell>
  );
}
