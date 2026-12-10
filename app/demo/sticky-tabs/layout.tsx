"use client";

import { useEffect, useState } from "react";
import { AppShell, Card, Page, PillTabs, SegmentedControl, Tabs, TextTabs } from "../../../src";

const ROWS = Array.from({ length: 40 }, (_, i) => `Dòng ${i + 1}`);
const list = (
  <div className="flex flex-col gap-2">
    {ROWS.map((r) => (
      <Card key={r}>{r}</Card>
    ))}
  </div>
);
const KEYS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const items = KEYS.map((k) => ({ key: k, label: `Mục rất dài ${k.toUpperCase()}` }));

/** Sticky tab bars, ?kind=text|pill|tabs|segmented (tests/sticky-tabs.spec.ts). */
export default function StickyTabsDemoLayout({ children }: { children: React.ReactNode }) {
  const [kind, setKind] = useState<string | null>(null);
  useEffect(() => setKind(new URLSearchParams(location.search).get("kind") ?? "text"), []);
  const [v, setV] = useState<string>("a");
  if (!kind) return null;
  const tabs =
    kind === "pill" ? <PillTabs sticky label="Mục" value={v} onChange={setV} items={items} />
    : kind === "segmented" ? <SegmentedControl sticky label="Mục" value={v} onChange={setV} options={items.slice(0, 5)} />
    : kind === "tabs" ? null
    : <TextTabs sticky label="Mục" value={v} onChange={setV} items={items.slice(0, 3)} />;
  return (
    <AppShell productName="Sticky tabs" logoIcon="list" activeId="a" sections={[{ items: [{ id: "a", label: "Trang", icon: "list", href: "/demo/sticky-tabs/" }] }]}>
      {kind === "tabs" ? (
        <Page title="Hồ sơ">
          <Tabs sticky label="Hồ sơ" value={v} onChange={setV} items={items.map((i) => ({ ...i, content: list }))} />
        </Page>
      ) : kind === "segmented" ? (
        <Page title="Tìm kiếm">
          <div className="flex flex-col gap-4">
            {tabs}
            {list}
          </div>
        </Page>
      ) : (
        <Page title={kind === "text" ? undefined : "Trang"} tabs={tabs}>
          {list}
        </Page>
      )}
      {children}
    </AppShell>
  );
}
