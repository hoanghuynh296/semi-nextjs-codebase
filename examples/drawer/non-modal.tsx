"use client";

import { useState } from "react";
import { Drawer, Item, ItemGroup, type DrawerDetent } from "@semi/ui";

const ORDERS = [
  { id: "DH-2041", name: "Trần Thị Nguyệt Hằng", note: "Giao trong ngày, gọi trước 30 phút." },
  { id: "DH-2042", name: "Nguyễn Đăng Quỳnh Như", note: "Đổi sang màu xanh rêu, kèm thiệp viết tay." },
  { id: "DH-2043", name: "Lê Phước Vĩnh Tường", note: "Giao thứ Bảy." },
];

/** At medium the list behind stays usable: another row changes the open sheet. At large (and from sm up) it is modal. */
export default function DrawerNonModal() {
  const [id, setId] = useState<string | null>(null);
  const [detent, setDetent] = useState<DrawerDetent>("medium");
  const order = ORDERS.find((o) => o.id === id) ?? ORDERS[0];
  return (
    // AppShell makes the room by itself; a page without it puts pb-(--semi-sheet-inset) on its scroller
    <div className="pb-(--semi-sheet-inset)">
      <ItemGroup label="Đơn hàng">
        {ORDERS.map((o) => (
          <Item
            key={o.id}
            title={o.name}
            description={o.id}
            selected={o.id === id}
            onClick={() => {
              if (!id) setDetent("medium");
              setId(o.id);
            }}
          />
        ))}
      </ItemGroup>
      <Drawer
        open={id !== null}
        onClose={() => setId(null)}
        side="bottom"
        detents={["medium", "large"]}
        detent={detent}
        onDetentChange={setDetent}
        nonModalAtMedium
        title={`${order.id}: ${order.name}`}
      >
        <p className="text-ui text-body">{order.note}</p>
      </Drawer>
    </div>
  );
}
