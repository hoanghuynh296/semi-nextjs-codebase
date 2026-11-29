# Drawer

A panel that slides in from the right, left, bottom or top (a sheet), with title and footer.

## When to use

- Filters of a list, details of a row, a secondary form that keeps the page visible.
- A sheet from the top (announcements, a global search) with side="top".

## Use something else when

| Need | Use |
|---|---|
| A focused task | Modal |
| A persistent tool panel beside a canvas | SidePanel |

## Import

```tsx
import { Drawer } from "@semi/ui";
```

## Examples

### Filters

```tsx
"use client";

import { useState } from "react";
import { Button, Checkbox, Drawer, Field, Input } from "@semi/ui";

export default function DrawerFilters() {
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(true);
  return (
    <>
      <Button icon="filter" onClick={() => setOpen(true)}>
        Bộ lọc
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Bộ lọc"
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
              Áp dụng
            </Button>
          </>
        }
      >
        <Field label="Từ khoá">
          <Input placeholder="Tên, mã đơn…" icon="search" />
        </Field>
        <Checkbox checked={online} onChange={setOnline} label="Chỉ máy đang online" />
      </Drawer>
    </>
  );
}
```

### Sides

side picks the edge: right (default), left, bottom (phone-style sheet) or top.

```tsx
"use client";

import { useState } from "react";
import { Button, Drawer } from "@semi/ui";

type Side = "right" | "left" | "bottom" | "top";

export default function DrawerSides() {
  const [side, setSide] = useState<Side | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {(["right", "left", "bottom", "top"] as const).map((s) => (
        <Button key={s} onClick={() => setSide(s)}>
          {s}
        </Button>
      ))}
      <Drawer open={side !== null} onClose={() => setSide(null)} side={side ?? "right"} title={`Sheet: ${side ?? ""}`}>
        <p className="text-ui text-body">Nội dung phụ, trang bên dưới vẫn giữ nguyên.</p>
      </Drawer>
    </div>
  );
}
```

### Long title and long body

The title wraps (3 lines, then a chevron); the body scrolls with a soft edge on the side where more content continues.

```tsx
"use client";

import { useState } from "react";
import { Button, Drawer } from "@semi/ui";

/** A long title wraps; a long body scrolls with a soft edge on the side where more content continues. */
export default function DrawerLongContent() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Lịch sử đơn hàng</Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Lịch sử đơn DH-2001 giao gấp cho chuỗi 12 cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn VAT"
        footer={
          <Button size="modal" onClick={() => setOpen(false)}>
            Đóng
          </Button>
        }
      >
        {Array.from({ length: 40 }, (_, i) => (
          <p key={i} className="text-ui text-body">
            {String(8 + Math.floor(i / 4)).padStart(2, "0")}:{String((i % 4) * 15).padStart(2, "0")} · Cửa hàng {(i % 12) + 1} đã nhận kiện hàng.
          </p>
        ))}
      </Drawer>
    </>
  );
}
```

## API

### Drawer

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `title` * | `React.ReactNode` |  |  |
| `side` | `'left' \| 'right' \| 'bottom' \| 'top'` | `"right"` | right (default) / left: side sheet; bottom: phone-style sheet; top: a sheet from the top (announcements, search). |
| `footer` | `React.ReactNode` |  | Actions pinned to the bottom (MODAL_FOOT). |
| `autoFocusFirstField` | `boolean` | `true` | Focus the first text-like field when opening on devices with a physical keyboard (`(hover: hover) and (pointer: fine)`). Touch phones keep the keyboard closed. |
| `className` | `string` |  | Width override for side drawers (e.g. "sm:max-w-lg"). |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- A modal dialog: focus trap, Escape, focus returns to the opener; the title labels it.
- Autofocuses the first field on devices with a physical keyboard ((hover: hover) and (pointer: fine)) unless autoFocusFirstField={false}; touch phones keep the on-screen keyboard closed.
- A title longer than 3 lines gets an expand button (aria-expanded, aria-controls the title). The scroll edges are aria-hidden.
- The fade is painted in the panel colour (bg-panel). A Drawer given another background through className (bg-* on the panel) needs the same background behind its fade, or the fade shows as a band: keep bg-panel.
- An expanded title is capped at 40dvh and scrolls (focusable), so a very long title never pushes the footer off the screen.

<!-- GENERATED by scripts/build-docs.mjs from examples/drawer/ and the types in src/ -->
