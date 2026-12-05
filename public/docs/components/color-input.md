# Color input

A colour the user owns as data: a swatch and its hex in one field, and a themed picker with preset swatches and Hue / Saturation / Lightness sliders. Never type="color".

## When to use

- A colour that is content, chosen by the person: a label or calendar category colour, the text colour of a template field, a brand colour in a store builder, a filament or LED colour, a chart series colour they choose.

## Use something else when

| Need | Use |
|---|---|
| A status colour (success, warning, danger) or a coloured tag | Chip / Badge tones |
| Theming the app's own UI | The brand kit (docs/BRANDS.md), never ColorInput |

## Import

```tsx
import { ColorInput, normalizeHex } from "@semi/ui";
```

## Examples

### Basic

```tsx
"use client";

import { useState } from "react";
import { ColorInput } from "@semi/ui";

export default function ColorInputBasic() {
  const [colour, setColour] = useState("#1d4ed8");
  return <ColorInput value={colour} onChange={setColour} aria-label="Màu nhãn" className="max-w-56" />;
}
```

### With preset swatches

```tsx
"use client";

import { useState } from "react";
import { ColorInput } from "@semi/ui";

// The app's own preset data colours: in an app, keep them in one file with a semi-lint.json skip for
// literal-colour-value, reason "data colours".
const LABEL_COLOURS = ["#1f2937", "#b91c1c", "#c2410c", "#15803d", "#1d4ed8", "#7e22ce", "#ffffff"];

export default function ColorInputSwatches() {
  const [colour, setColour] = useState("#15803d");
  return <ColorInput value={colour} onChange={setColour} swatches={LABEL_COLOURS} aria-label="Màu nhãn" className="max-w-56" />;
}
```

### In a form

Inside a Field: the label names the hex field, the hint and error are linked; the save handler checks with normalizeHex.

```tsx
"use client";

import { useState } from "react";
import { Button, ColorInput, Field, Input, normalizeHex } from "@semi/ui";

const TEXT_COLOURS = ["#111827", "#374151", "#b91c1c", "#1d4ed8"];

export default function ColorInputForm() {
  const [name, setName] = useState("Họ và tên");
  const [colour, setColour] = useState("#111827");
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="grid gap-4 max-w-sm">
      <Field label="Trường chữ">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Màu chữ" hint="Gõ #rgb hoặc #rrggbb, hoặc bấm ô màu để chọn." error={error}>
        <ColorInput value={colour} onChange={setColour} swatches={TEXT_COLOURS} />
      </Field>
      <div>
        <Button onClick={() => setError(normalizeHex(colour) ? undefined : "Màu phải có dạng #rrggbb.")}>Lưu mẫu</Button>
      </div>
    </div>
  );
}
```

## API

### ColorInput

A colour field: a swatch button that opens the picker, then the hex (`#rgb` / `#rrggbb`, with or without `#`; `#rrggbb`
counts as typed, `#rgb` on blur or Enter).
`onChange` always gets lower-case `#rrggbb`. Invalid text marks the field `aria-invalid` and goes back to the last
valid colour on blur. Inside a `Field` it takes the field's id, label, hint / error and `aria-invalid`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` * | `string` |  | The colour, `#rrggbb` (`#rgb` and no `#` are read too). |
| `onChange` * | `(value: string) => void` |  | Called with a lower-case `#rrggbb` (typed, picked from a swatch, the sliders or the screen). |
| `swatches` | `string[]` |  | The app's preset colours, `#rgb` / `#rrggbb` (data: keep them in one file with a `literal-colour-value` skip, reason "data colours"). An entry that is not a hex colour is left out, with a console warning in development. |
| `disabled` | `boolean` | `false` |  |
| `id` | `string` |  | Id of the hex field (a `Field` gives one). |
| `aria-label` | `string` |  | Name of the hex field when there is no `Field` label. |
| `className` | `string` |  |  |

## Accessibility

- The hex field is a text input named by the Field label (or aria-label) with the Field's hint / error; invalid text sets aria-invalid and goes back to the last valid colour on blur.
- The swatch is a button named "Pick a colour, now #rrggbb" that opens a dialog: Escape closes it and returns focus to the swatch; tabbing out or a click outside closes it.
- Preset swatches are a radio group (arrow keys move and pick, Home / End), each named by its hex; the chosen one carries a check, not colour alone. Hue, Saturation and Lightness are Sliders (arrows, PageUp / PageDown, Home / End).
- Every swatch has a control-line border (≥ 3:1), so white and black stay visible in both themes.

## Notes

- onChange always gets lower-case #rrggbb; typing accepts #rrggbb as typed and #rgb on blur or Enter (while typing it is the start of a 6-digit colour), with or without #; a swatch entry that is not a hex colour is left out with a dev warning. normalizeHex(text) gives the same check for a save handler.
- The colour is applied through the CSS custom property --semi-swatch inside the component: the app writes no style and needs no lint skip. The app's preset colours are data: keep them in one file with a semi-lint.json skip for literal-colour-value, reason "data colours".
- No gradient area: the picker uses flat sliders (flat UI, docs/DECISIONS.md). A pipette button appears where the browser has the EyeDropper API.

<!-- GENERATED by scripts/build-docs.mjs from examples/color-input/ and the types in src/ -->
