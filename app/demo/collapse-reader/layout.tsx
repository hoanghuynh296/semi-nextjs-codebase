"use client";

import React, { useMemo, useState } from "react";
import {
  AppShell,
  BarActions,
  Button,
  Item,
  ListReaderLayout,
  Page,
  ReaderHeader,
  SearchPill,
  StickyContextBar,
  SubNav,
  useDetailParam,
  type BarAction,
  type SubNavSection,
} from "../../../src";

type Mail = { id: string; subject: string; from: string; time: string; paragraphs: string[] };
const MAILS: Mail[] = Array.from({ length: 30 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject: `Thư trao đổi #${i + 1} — báo giá và lịch giao hàng`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái"][i % 3],
  time: `${8 + (i % 10)}:30`,
  paragraphs: Array.from(
    { length: 24 },
    (_, p) => `Đoạn ${p + 1}: Nội dung chi tiết của thư #${i + 1} với bảng kê quy cách và thời gian giao hàng dự kiến.`,
  ),
}));

/** Prototype: the page does not scroll; the list and the reader each scroll alone. The title row collapses on the first
 * downward scroll of either, and opens again when a list that is at its top is scrolled up again (after a pause). */
function useCollapsingHeader(rootRef: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const header = root.querySelector<HTMLElement>("[data-page-header]");
    if (!header) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    header.style.transition = reduced ? "none" : "margin-top 200ms ease-out, opacity 200ms ease-out";
    let collapsed = false;
    let size = 0;
    const measure = () => {
      if (collapsed) return;
      size = header.offsetHeight + (parseFloat(getComputedStyle(header).marginBottom) || 0);
    };
    const set = (next: boolean) => {
      if (next === collapsed) return;
      measure();
      collapsed = next;
      header.style.marginTop = next ? `${-size}px` : "0px";
      header.style.opacity = next ? "0" : "1";
      header.style.pointerEvents = next ? "none" : "";
      root.toggleAttribute("data-collapsed", next);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(header);
    const last = new WeakMap<Element, number>();
    const lastEvent = { t: 0 };
    const FRESH_MS = 120;
    const scrollerOf = (t: EventTarget | null): HTMLElement | null => {
      let el = t instanceof HTMLElement ? t : null;
      while (el && el !== root) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
        el = el.parentElement;
      }
      return null;
    };
    const onScroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !root.contains(el) || el.contains(header)) return;
      const before = last.get(el) ?? 0;
      last.set(el, el.scrollTop);
      lastEvent.t = performance.now();
      if (el.scrollTop > before) set(true);
    };
    // opens only when a list at its top is scrolled up by a new gesture (not by momentum that just arrived there)
    const tryExpand = (el: HTMLElement | null, fresh: boolean) => {
      if (collapsed && el && el.scrollTop <= 0 && fresh) set(false);
    };
    let wheelAt = 0;
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      const fresh = now - wheelAt > FRESH_MS && now - lastEvent.t > FRESH_MS;
      wheelAt = now;
      if (e.deltaY < 0) tryExpand(scrollerOf(e.target), fresh);
      else if (e.deltaY > 0 && !collapsed && scrollerOf(e.target)) set(true);
    };
    let touchY = 0;
    let touchEl: HTMLElement | null = null;
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? 0;
      touchEl = scrollerOf(e.target);
    };
    const onTouchMove = (e: TouchEvent) => {
      const dy = (e.touches[0]?.clientY ?? 0) - touchY;
      if (dy > 12 && touchEl && touchEl.scrollTop <= 0) {
        set(false);
        touchEl = null;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (!["ArrowUp", "PageUp", "Home"].includes(e.key)) return;
      const el = scrollerOf(document.activeElement) ?? scrollerOf(e.target);
      tryExpand(el, performance.now() - lastEvent.t > FRESH_MS);
    };
    root.addEventListener("scroll", onScroll, { capture: true, passive: true });
    root.addEventListener("wheel", onWheel, { passive: true });
    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: true });
    root.addEventListener("keydown", onKey);
    return () => {
      ro.disconnect();
      root.removeEventListener("scroll", onScroll, { capture: true });
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("keydown", onKey);
    };
  }, [rootRef]);
}

export default function CollapseReaderDemoLayout({ children }: { children: React.ReactNode }) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  useCollapsingHeader(rootRef);
  const detail = useDetailParam("open");
  const [folder, setFolder] = useState("inbox");
  const [q, setQ] = useState("");
  const [actionLog, setActionLog] = useState("");
  const filtered = useMemo(
    () => (q ? MAILS.filter((m) => `${m.subject} ${m.from}`.toLowerCase().includes(q.toLowerCase())) : MAILS),
    [q],
  );
  // the first mail shows until the reader is closed with Back (an app's own onBack, #188)
  const [fallback, setFallback] = useState(true);
  const active = filtered.find((m) => m.id === detail.openId) ?? (fallback ? (filtered[0] ?? null) : null);

  const sections: SubNavSection[] = [
    {
      label: "Thư mục",
      items: [
        { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: MAILS.length },
        { id: "sent", label: "Đã gửi", icon: "send" },
      ],
    },
    // a link item: in the SubNav sheet (narrow widths, #196) it navigates and closes the sheet
    { label: "Liên kết", items: [{ id: "list-demo", label: "Hộp thư mẫu", icon: "mail", href: "/demo/list-reader/" }] },
  ];

  const barActions: BarAction[] = [
    { key: "refresh", label: "Làm mới", icon: "refresh", onSelect: () => setActionLog("refresh") },
    { key: "compose", label: "Soạn thư", icon: "plus", primary: true, onSelect: () => setActionLog("compose") },
  ];

  return (
    <div ref={rootRef} className="contents">
    <AppShell
      flush
      page="fixed"
      productName="Semi Collapse"
      sections={[
        {
          label: "Workspace",
          items: [
            { id: "list", label: "Đơn hàng", icon: "bag", href: "/demo/sticky-list" },
            { id: "reader", label: "Hộp thư", icon: "inbox", href: "/demo/sticky-reader" },
            { id: "collapse", label: "Hộp thư (thu gọn)", icon: "inbox", href: "/demo/collapse-reader" },
          ],
        },
      ]}
      activeId="collapse"
      header={{ account: { name: "Hoang Huynh", detail: "Owner" } }}
    >
      <Page
        layout="two-column"
        fixed
        subNav={<SubNav sections={sections} activeId={folder} onSelect={setFolder} label="Thư mục" />}
        title="Hộp thư"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => setActionLog("compose")}>
            Soạn thư
          </Button>
        }
        toolbar={
          <StickyContextBar label="Tìm thư" pin={false}>
            <SearchPill
              value={q}
              onChange={setQ}
              label="Tìm thư"
              focusKey="/"
              debounce={0}
              trailing={<BarActions actions={barActions} />}
            />
          </StickyContextBar>
        }
      >
        <output data-testid="reader-action-log" className="sr-only">
          {actionLog}
        </output>
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          recordTitle={active?.subject}
          onClose={detail.close}
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={filtered.map((m) => (
            <Item
              key={m.id}
              title={m.subject}
              description={m.from}
              meta={m.time}
              selected={active?.id === m.id}
              onClick={() => detail.open(m.id)}
            />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader
                  onBack={() => {
                    setFallback(false);
                    if (detail.openId) detail.close();
                  }}
                  title={active.subject}
                  meta={`${active.from} · ${active.time}`}
                  moreActions={[{ label: "Lưu trữ", icon: "folder", onSelect: () => setActionLog(`archive:${active.id}`) }]}
                  action={{ label: "Trả lời", icon: "send", onClick: () => setActionLog(`reply:${active.id}`) }}
                />
                <div className="p-4 sm:p-5 flex flex-col gap-3">
                  {active.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-ui text-body">
                      {p}
                    </p>
                  ))}
                </div>
              </>
            )
          }
        />
      </Page>
      {children}
    </AppShell>
    </div>
  );
}
