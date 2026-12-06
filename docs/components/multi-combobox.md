# Multi combobox

Searchable multi-select: chosen values show as removable chips, an add button (default “Thêm” / “Add”) opens a portaled popover with a quiet search field and a checkbox list. Supports option groups (`group`), diacritic-aware search and Vietnamese Telex IME. With `single` it is a strict searchable single pick: a field-styled button with the chosen label and a chevron, values only from the list.

## When to use

- Picking several values from a long or grouped list in a form (supplied goods, tags, assignees, repositories).
- Picking exactly one value that must come from a long list (country, province, currency, code list) with search and no free text: use `single`.

## Use something else when

| Need | Use |
|---|---|
| Pick one value with search where any typed text may become the value (select or create) | CustomCombobox |
| Pick one value from a long list, strict, with search | MultiCombobox single |
| Pick one value from a short fixed list | CustomSelect |
| Filter a list page in a toolbar | FilterChipRow |

## Import

```tsx
import { MultiCombobox, type MultiComboboxOption } from "@semi/ui";
```

## Examples

### Chips and searchable popover

```tsx
"use client";

import { useState } from "react";
import { Field, MultiCombobox } from "@semi/ui";

const GOODS = [
  { value: "tieu-den", label: "Hạt tiêu đen Đắk Lắk" },
  { value: "que-yen-bai", label: "Quế thanh Yên Bái" },
  { value: "hoa-hoi", label: "Hoa hồi Lạng Sơn" },
  { value: "ca-phe-robusta", label: "Cà phê Robusta Gia Lai" },
  { value: "dieu-binh-phuoc", label: "Hạt điều Bình Phước" },
];

export default function MultiComboboxBasic() {
  const [selected, setSelected] = useState<string[]>(["tieu-den", "que-yen-bai"]);
  return (
    <div className="max-w-lg">
      <Field label="Mặt hàng cung ứng">
        <MultiCombobox label="Mặt hàng cung ứng" value={selected} onChange={setSelected} options={GOODS} />
      </Field>
    </div>
  );
}
```

### Grouped options

Consecutive options with the same group share a heading; headings stay only while at least one option matches and are skipped by arrow keys.

```tsx
"use client";

import { useState } from "react";
import { Field, MultiCombobox, type MultiComboboxOption } from "@semi/ui";

const OPTIONS: MultiComboboxOption[] = [
  { value: "tieu-den", label: "Hạt tiêu đen", group: "Gia vị Tây Nguyên" },
  { value: "tieu-trang", label: "Hạt tiêu trắng", group: "Gia vị Tây Nguyên" },
  { value: "que-yen-bai", label: "Quế thanh Yên Bái", group: "Gia vị miền Bắc" },
  { value: "hoa-hoi", label: "Hoa hồi Lạng Sơn", group: "Gia vị miền Bắc" },
  { value: "ca-phe", label: "Cà phê Robusta", group: "Nông sản khác" },
];

export default function MultiComboboxGroups() {
  const [selected, setSelected] = useState<string[]>(["tieu-den"]);
  return (
    <div className="max-w-lg">
      <Field label="Danh mục sản phẩm">
        <MultiCombobox label="Danh mục sản phẩm" value={selected} onChange={setSelected} options={OPTIONS} />
      </Field>
    </div>
  );
}
```

### Strict single pick

`single` with groups, hints, `placeholder` and `clearable`. `value` stays `string[]` with at most one value. Leave `clearable` off for a required field.

```tsx
"use client";

import { useState } from "react";
import { Field, MultiCombobox, type MultiComboboxOption } from "@semi/ui";

const COUNTRIES: MultiComboboxOption[] = [
  { value: "DE", label: "Đức (DE)", hint: "Germany", group: "Châu Âu" },
  { value: "FR", label: "Pháp (FR)", hint: "France", group: "Châu Âu" },
  { value: "JP", label: "Nhật Bản (JP)", hint: "Japan", group: "Châu Á" },
  { value: "VN", label: "Việt Nam (VN)", hint: "Vietnam", group: "Châu Á" },
  { value: "US", label: "Hoa Kỳ (US)", hint: "United States", group: "Châu Mỹ" },
];

export default function MultiComboboxSingle() {
  const [country, setCountry] = useState("VN");
  return (
    <div className="max-w-lg">
      <Field label="Quốc gia mặc định">
        <MultiCombobox
          single
          clearable
          label="Quốc gia mặc định"
          placeholder="Chọn quốc gia"
          value={country ? [country] : []}
          onChange={(next) => setCountry(next[0] ?? "")}
          options={COUNTRIES}
        />
      </Field>
    </div>
  );
}
```

### Single pick with an “all” option

`emptyOption` lists a first option meaning no value; picking it calls `onChange([])`. Use it in filters.

```tsx
"use client";

import { useState } from "react";
import { Field, MultiCombobox } from "@semi/ui";

const COUNTRIES = [
  { value: "DE", label: "Đức (DE)" },
  { value: "JP", label: "Nhật Bản (JP)" },
  { value: "VN", label: "Việt Nam (VN)" },
];

export default function MultiComboboxSingleFilter() {
  const [country, setCountry] = useState<string[]>([]);
  return (
    <div className="max-w-lg">
      <Field label="Lọc theo quốc gia">
        <MultiCombobox single label="Lọc theo quốc gia" emptyOption="Mọi quốc gia" value={country} onChange={setCountry} options={COUNTRIES} />
      </Field>
    </div>
  );
}
```

## API

### MultiCombobox

Searchable multi-select with removable chips and a portaled search + checkbox popover.
Supports option groups (`group`), diacritic-aware search and Vietnamese Telex IME composition.
With `single` it is a strict searchable single pick (values only from the list, never free text).

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` * | `string[]` |  | Selected option values (controlled). |
| `onChange` * | `(next: string[]) => void` |  |  |
| `options` * | `MultiComboboxOption[]` |  |  |
| `label` | `string` |  | Accessible name of the field ("Mặt hàng cung ứng") when not inside a `Field`. |
| `addLabel` | `string` |  | Label on the button that opens the picker (defaults to "Thêm" / "Add"). |
| `single` | `boolean` | `false` | Strict searchable single pick: a field-styled button shows the chosen label and a chevron; picking replaces the value, closes the popover and returns focus. `value` / `onChange` keep the `string[]` shape with at most one value. Ignores `addLabel`. |
| `placeholder` | `string` |  | `single` only: shown on the button while nothing is chosen (defaults to "Chọn..." / "Select…"). |
| `clearable` | `boolean` | `false` | `single` only: show a clear control that calls `onChange([])`. Omit for required fields so they never go empty. |
| `emptyOption` | `string` |  | `single` only: label of a first option that means "no value" ("Mọi quốc gia"); picking it calls `onChange([])`. |
| `searchPlaceholder` | `string` |  | Placeholder inside the popover's search input. |
| `empty` | `React.ReactNode` |  | Shown when nothing matches the search query. |
| `disabled` | `boolean` | `false` |  |
| `id` | `string` |  |  |
| `className` | `string` |  |  |

## Accessibility

- Each removable chip has a remove button with an accessible name (“Bỏ chọn <label>” / “Remove <label>”).
- Inside the popover: the search input is a combobox owning a multi-select listbox (↑/↓ skip group headings, Enter / Space toggle, Escape closes and returns focus to the add button; IME composition keys are ignored).
- `single`: the trigger is a button with a chevron (`aria-haspopup`, `aria-expanded`); the listbox has no `aria-multiselectable` and no checkboxes, the chosen option has `aria-selected="true"` and a check icon; Enter picks and closes, Space types in the search, Escape closes without change and returns focus; `clearable` adds a clear button named “Bỏ chọn …”.

<!-- GENERATED by scripts/build-docs.mjs from examples/multi-combobox/ and the types in src/ -->
