"use client";

import { Tabs, useTabParam } from "@semi/ui";

const KEYS = ["overview", "activity", "settings"] as const;

export default function TabsLinked() {
  // history "push": Back returns to the previous tab; arrow keys replace the entry instead of stacking one per key
  const [tab, setTab] = useTabParam("overview", { param: "record", values: KEYS, history: "push" });
  return (
    <Tabs
      label="Chi tiết đơn hàng"
      value={tab}
      onChange={setTab}
      items={[
        { key: "overview", label: "Tổng quan", content: <p className="text-ui text-body">Khách hàng, tổng tiền và trạng thái.</p> },
        { key: "activity", label: "Hoạt động", content: <p className="text-ui text-body">Lịch sử thay đổi của đơn.</p> },
        { key: "settings", label: "Cài đặt", content: <p className="text-ui text-body">Người phụ trách và thông báo.</p> },
      ]}
    />
  );
}
