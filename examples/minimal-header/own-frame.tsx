"use client";

import { Breadcrumb, Button, MinimalHeader } from "@semi/ui";

// A frame without AppShell has no route header, so here `left` may be the Breadcrumb.
export default function MinimalHeaderOwnFrame() {
  return (
    <MinimalHeader
      left={<Breadcrumb items={[{ label: "Đơn hàng", href: "#" }, { label: "DH-1042" }]} />}
      primary={
        <Button variant="primary" icon="check">
          Xác nhận đơn
        </Button>
      }
    />
  );
}
