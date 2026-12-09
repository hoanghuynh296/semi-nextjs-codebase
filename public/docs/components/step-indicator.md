# StepIndicator

Where the user is in an ordered multi-step flow: done steps (reopenable), the current step, steps not reachable yet and an optional skipped one. One line that wraps from sm up; below sm "Bước 2 / 6 · Ghép cột" with a hairline bar.

## When to use

- A flow of 3–8 ordered steps the user walks through: checkout, onboarding, device pairing, print job setup, data import.
- Done steps may be reopened (pass onChange), or the flow is strictly forward (omit onChange: read-only).

## Use something else when

| Need | Use |
|---|---|
| A small whole number to nudge (− value +) | Stepper |
| A first-use screen that explains a few steps | GuidedEmptyState |
| A percentage of one task (upload, print) | Progress |
| Sibling views of one record (not an order) | Tabs |

## Import

```tsx
import { StepIndicator } from "@semi/ui";
```

## Examples

### Reopenable steps

```tsx
import { useState } from "react";
import { StepIndicator } from "@semi/ui";

const STEPS = [
  { id: "file", label: "Chọn tệp" },
  { id: "columns", label: "Ghép cột" },
  { id: "check", label: "Kiểm tra dữ liệu" },
  { id: "import", label: "Nhập" },
];

export default function StepIndicatorBasic() {
  const [step, setStep] = useState("columns");
  return <StepIndicator label="Các bước nhập dữ liệu" value={step} onChange={setStep} items={STEPS} />;
}
```

### Skipped, disabled and read-only

```tsx
import { useState } from "react";
import { StepIndicator } from "@semi/ui";

export default function StepIndicatorStates() {
  const [step, setStep] = useState("delivery");
  return (
    <div className="space-y-6">
      <StepIndicator
        label="Các bước thanh toán"
        value={step}
        onChange={setStep}
        items={[
          { id: "account", label: "Tài khoản", skipped: "Đã đăng nhập" },
          { id: "cart", label: "Giỏ hàng", disabled: true },
          { id: "delivery", label: "Giao hàng" },
          { id: "payment", label: "Thanh toán" },
          { id: "confirm", label: "Xác nhận", disabled: true },
        ]}
      />
      {/* no onChange: read-only, no buttons and no tab stops */}
      <StepIndicator label="Tiến trình ghép nối" value="pair" items={[{ id: "find", label: "Tìm thiết bị" }, { id: "pair", label: "Ghép nối" }, { id: "name", label: "Đặt tên" }]} />
    </div>
  );
}
```

## API

### StepIndicator

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` * | `string` |  | Accessible name of the `<nav>` ("Các bước thanh toán"). |
| `value` * | `string` |  | The `id` of the current step. One that matches no item renders the list without a current step. |
| `onChange` | `(id: string) => void` |  | Makes done and upcoming steps buttons; called with the `id` of the step chosen, never for the current step. Omit for a read-only indicator (no buttons, no tab stops). No `href` in 1.x: navigate in `onChange`. |
| `items` * | `StepIndicatorItem[]` |  | The steps in order, each `{ id, label, disabled?, skipped? }` (`StepIndicatorItem`): `disabled` = not reachable yet (not focusable, never calls `onChange`; on a done step, a finished step that cannot be reopened); `skipped` = the visible reason the step was left out. Empty renders nothing. |
| `className` | `string` |  |  |

## Accessibility

- A <nav aria-label> with an <ol>; the current step has aria-current="step" (at most one; none when value matches no id).
- Done and skipped are said in text for screen readers ("đã xong", "bỏ qua: <lý do>", the reason once), never by colour alone; the skipped reason is also visible caption text.
- Reachable steps are buttons (Tab, Enter, Space; 24px marker target, passes WCAG 2.5.8 (the list is hidden below sm, so there is no 44px phone target)); the current step stays a focusable button and does not call onChange. Disabled and skipped steps are not tab stops. Without onChange nothing is focusable.
- Below sm the list is replaced by one text line and a decorative bar (aria-hidden); the <nav> keeps its name.
- When value matches no id, a phone (below sm) shows the plain read-only list of labels instead of the current-step line, so the named nav is never empty.

## Notes

- States, one row per step (position is relative to value). done (before value): check marker, text-body, sr "đã xong", a button when onChange is set and not disabled, calls onChange(id). done + disabled: same look, not a button, never calls onChange.
- current (id === value): number marker on bg-inverted, text-strong, aria-current="step", sr text none; with onChange a focusable button that does NOT call onChange (focus stays on it when value changes); without onChange plain text, no tab stop.
- upcoming (after value): number marker, text-muted, a button when onChange is set and not disabled (calls onChange(id)); disabled = not reachable yet: not focusable, no onChange.
- skipped (a string, before or after value): minus marker, text-muted, visible caption with the reason (aria-hidden) and sr "bỏ qua: <reason>" once; never a button or tab stop, never calls onChange. A skipped step that is value is current (aria-current, caption stays).
- Read-only (onChange omitted): 0 buttons, 0 tab stops, the same text and markers. value matching no id: no current step, no aria-current. Empty items: renders nothing. A reachable step's label turns text-strong on hover.

<!-- GENERATED by scripts/build-docs.mjs from examples/step-indicator/ and the types in src/ -->
