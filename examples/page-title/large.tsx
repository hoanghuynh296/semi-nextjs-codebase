"use client";

import { AppShell, Badge, Button, Item, ItemGroup, Page, toast } from "@semi/ui";

export default function PageTitleLargeExample() {
  return (
    <AppShell
      productName="Xưởng in"
      sections={[{ items: [{ id: "orders", label: "Đơn hàng", icon: "bag" }, { id: "stock", label: "Kho", icon: "box" }] }]}
      activeId="orders"
      header={{ crumbs: [{ label: "Bán hàng", href: "#ban-hang" }, { label: "Đơn hàng" }] }}
    >
      {/* under 1024px or with a coarse pointer: large at rest, in the route header once scrolled away */}
      <Page
        largeTitle
        barTitle="Đơn hàng"
        title={
          <>
            Đơn hàng <Badge tone="amber">12 chờ duyệt</Badge>
          </>
        }
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Tạo đơn" })}>
            Tạo đơn
          </Button>
        }
      >
        <ItemGroup label="Đơn hàng">
          {Array.from({ length: 24 }, (_, i) => (
            <Item key={i} title={`Đơn DH-${2041 + i}`} description="Chờ duyệt" onClick={() => toast({ title: `Mở đơn DH-${2041 + i}` })} />
          ))}
        </ItemGroup>
      </Page>
    </AppShell>
  );
}
