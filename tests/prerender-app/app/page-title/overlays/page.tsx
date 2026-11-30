"use client";

// Drawer and DetailOverlay titles: string, node and changing ones, on the clamp hook they share with work titles (#242).
import { useState } from "react";
import { Button, DetailOverlay, Drawer } from "@semi/ui";
import "../../text-size/text-size.css";

const SHORT = "Đơn DH-2001";
const LONG =
  "Đơn DH-2001 — giao gấp trước Tết cho chuỗi 12 cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn VAT, biên bản bàn giao từng điểm và ảnh chụp kiện hàng khi nhận, xác nhận trước 15:00, gọi trước khi giao và thu tiền mặt tại từng điểm giao";

export default function TitleOverlaysFixture() {
  const [open, setOpen] = useState("");
  const [title, setTitle] = useState<"short" | "long" | "node" | "node-short">("short");
  const shown = { short: SHORT, long: LONG, node: <strong>{LONG}</strong>, "node-short": <strong>{SHORT}</strong> }[title];
  const body = (
    <>
      {(["short", "long", "node", "node-short"] as const).map((k) => (
        <Button key={k} onClick={() => setTitle(k)}>{`title ${k}`}</Button>
      ))}
    </>
  );
  return (
    <main className="p-4">
      <Button onClick={() => setOpen("drawer")}>Mở ngăn</Button>
      <Button onClick={() => setOpen("detail")}>Mở chi tiết</Button>
      <Drawer open={open === "drawer"} onClose={() => setOpen("")} title={shown}>
        {body}
      </Drawer>
      <DetailOverlay open={open === "detail"} onClose={() => setOpen("")} title={shown} label="Đơn">
        {body}
      </DetailOverlay>
    </main>
  );
}
