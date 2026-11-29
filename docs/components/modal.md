# Modal

The shared dialog: full screen on phones, a centred panel from sm up, with title, description, body and footer. Focus is trapped and returns to the opener.

## When to use

- A short task that needs the user's full attention (edit settings, create an item).

## Use something else when

| Need | Use |
|---|---|
| Yes / no before a destructive action | confirmDialog() |
| Filters or details beside the page | Drawer |
| A short message after an action | toast() |

## Import

```tsx
import { Modal } from "@semi/ui";
```

## Examples

### Form in a modal

```tsx
"use client";

import { useState } from "react";
import { Button, Field, Input, Modal } from "@semi/ui";

export default function ModalBasic() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon="sliders" onClick={() => setOpen(true)}>
        Cấu hình in
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Cấu hình in nâng cao"
        description="Áp dụng cho các bản in tiếp theo."
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
              Lưu
            </Button>
          </>
        }
      >
        <Field label="Tốc độ lớp đầu">
          <Input defaultValue="50 mm/s" />
        </Field>
        <Field label="Độ dày lớp">
          <Input defaultValue="0.20 mm" />
        </Field>
      </Modal>
    </>
  );
}
```

### A select and a popover inside a modal

```tsx
"use client";

import { useState } from "react";
import { Button, CustomSelect, Field, Modal, Popover } from "@semi/ui";

export default function ModalLayers() {
  const [open, setOpen] = useState(false);
  const [material, setMaterial] = useState("pla");
  return (
    <>
      <Button icon="sliders" onClick={() => setOpen(true)}>
        Chọn vật liệu
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Vật liệu in"
        footer={
          <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
            Xong
          </Button>
        }
      >
        <Field label="Vật liệu">
          <CustomSelect
            variant="field"
            value={material}
            onChange={setMaterial}
            options={[
              { value: "pla", label: "PLA" },
              { value: "petg", label: "PETG" },
              { value: "abs", label: "ABS" },
            ]}
          />
        </Field>
        <Popover label="Nhiệt độ gợi ý" trigger={<Button>Nhiệt độ gợi ý</Button>}>
          <p className="text-ui text-body">PLA 200–220 °C, PETG 230–250 °C.</p>
          <Button>Áp dụng</Button>
        </Popover>
      </Modal>
    </>
  );
}
```

### Long title and long body

The title wraps and clamps to 3 lines (the chevron shows the rest, also on touch); the body scrolls with a soft edge where more content continues, gone at its end. A short body shows no edge.

```tsx
"use client";

import { useState } from "react";
import { Button, Modal } from "@semi/ui";

const TITLE = "Xoá khoá học “Tiếng Anh giao tiếp cho người mới bắt đầu – lớp buổi tối thứ Ba và thứ Năm” cùng toàn bộ bài tập đã nộp?";

/** A long title wraps (3 lines, then the chevron shows the rest); a long body scrolls with a soft edge where it continues. */
export default function ModalLongContent() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon="trash" onClick={() => setOpen(true)}>
        Xoá khoá học
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
        title={TITLE}
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="danger" onClick={() => setOpen(false)}>
              Xoá
            </Button>
          </>
        }
      >
        {Array.from({ length: 30 }, (_, i) => (
          <p key={i} className="text-ui text-body">
            Bài tập {i + 1}: bài nộp của 24 học viên và nhận xét của giáo viên sẽ bị xoá.
          </p>
        ))}
      </Modal>
    </>
  );
}
```

## API

### Modal

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `title` * | `React.ReactNode` |  |  |
| `description` | `React.ReactNode` |  | Optional one-line description under the title (announced with the dialog). |
| `footer` | `React.ReactNode` |  | Action buttons rendered inside MODAL_FOOT (use MODAL_BTN_PRIMARY / MODAL_BTN_SUBTLE / MODAL_BTN_DANGER or <Button size="modal">). |
| `maxWidth` | `string` | `"max-w-lg"` | Width class on >= sm screens (e.g. "max-w-md", "max-w-lg", "max-w-2xl"). |
| `closeOnBackdrop` | `boolean` | `true` | Close when the backdrop is clicked (turn off for forms that would lose input). |
| `autoFocusFirstField` | `boolean` | `true` | Focus the first text-like field when opening on devices with a physical keyboard (`(hover: hover) and (pointer: fine)`). Touch phones keep the keyboard closed. |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- role="dialog" + aria-modal, labelled by the title; Escape and the close button close it; focus trap and focus return built in; page scroll is locked.
- Autofocuses the first field on devices with a physical keyboard ((hover: hover) and (pointer: fine)) unless autoFocusFirstField={false}; touch phones keep the on-screen keyboard closed.
- Layers inside it (CustomSelect, Popover, Menu, DatePicker, Tooltip) handle Escape first: Escape closes the open layer, a second Escape closes the Modal. Tab in a portaled layer stays with that layer; focus that leaves the Modal comes back.
- A title longer than 3 lines gets an expand button (aria-expanded, aria-controls the title). The scroll edges are aria-hidden.
- An expanded title is capped at 40dvh and scrolls (focusable), so a very long title never pushes the footer off the screen.

<!-- GENERATED by scripts/build-docs.mjs from examples/modal/ and the types in src/ -->
