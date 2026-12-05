# Toolbar

A bar of tools with one Tab stop: arrow keys move between them (WAI-ARIA toolbar). Toggle tools stay pressed, disabled ones stay reachable, any Semi control can join.

## When to use

- Many tools in one bar: a text editor's formatting bar, the tool strip of a 3D or image editor, a chart or table editing bar, a code or log viewer's actions.

## Use something else when

| Need | Use |
|---|---|
| A few related buttons joined into one control (‹ Hôm nay ›) | ButtonGroup |
| One choice from a set of icon options (list / grid) | ToggleGroup |
| The action row of a list page (search, refresh, create) | SubpageToolbar |
| Menus of a desktop-style tool (Tệp · Sửa · Xem) | Menubar |

## Import

```tsx
import { Toolbar, ToolbarButton, ToolbarItem, ToolbarGroup, ToolbarSeparator } from "@semi/ui";
```

## Examples

### Text editor: styles, groups, a select and a menu

```tsx
"use client";

import { useState } from "react";
import { Button, CustomSelect, Menu, Toolbar, ToolbarButton, ToolbarGroup, ToolbarItem, ToolbarSeparator } from "@semi/ui";

type Mark = "bold" | "italic" | "underline" | "strike";

export default function ToolbarEditor() {
  const [marks, setMarks] = useState<Mark[]>(["bold"]);
  const [block, setBlock] = useState("p");
  const [history, setHistory] = useState(0);
  const [last, setLast] = useState("Chưa có thao tác");
  const toggle = (m: Mark, label: string) => {
    setMarks((v) => (v.includes(m) ? v.filter((x) => x !== m) : [...v, m]));
    setHistory((h) => h + 1);
    setLast(label);
  };
  const run = (label: string) => setLast(label);
  return (
    <div className="flex flex-col gap-2 rounded-card border border-line bg-panel">
      <div className="border-b border-line p-1">
        {/* preserveFocus: a press keeps the editor's text selection */}
        <Toolbar label="Định dạng" wrap>
          <ToolbarItem>
            <CustomSelect
              aria-label="Kiểu đoạn"
              value={block}
              onChange={(v) => (setBlock(v), run("Đổi kiểu đoạn"))}
              options={[
                { value: "p", label: "Đoạn văn" },
                { value: "h2", label: "Tiêu đề 2" },
                { value: "h3", label: "Tiêu đề 3" },
              ]}
            />
          </ToolbarItem>
          <ToolbarSeparator />
          <ToolbarGroup label="Chữ">
            <ToolbarButton icon="bold" label="Đậm" preserveFocus pressed={marks.includes("bold")} onClick={() => toggle("bold", "Đậm")} />
            <ToolbarButton icon="italic" label="Nghiêng" preserveFocus pressed={marks.includes("italic")} onClick={() => toggle("italic", "Nghiêng")} />
            <ToolbarButton icon="underline" label="Gạch chân" preserveFocus pressed={marks.includes("underline")} onClick={() => toggle("underline", "Gạch chân")} />
            <ToolbarButton icon="strikethrough" label="Gạch ngang" preserveFocus pressed={marks.includes("strike")} onClick={() => toggle("strike", "Gạch ngang")} />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup label="Chèn">
            <ToolbarButton icon="hyperlink" label="Chèn liên kết" preserveFocus onClick={() => run("Chèn liên kết")} />
            <ToolbarButton icon="image" label="Chèn ảnh" preserveFocus onClick={() => run("Chèn ảnh")} />
            <ToolbarButton icon="quote" label="Trích dẫn" preserveFocus onClick={() => run("Trích dẫn")} />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup label="Lịch sử">
            <ToolbarButton icon="undo" label="Hoàn tác" disabled={history === 0} onClick={() => (setHistory((h) => h - 1), run("Hoàn tác"))} />
            <ToolbarButton icon="redo" label="Làm lại" disabled onClick={() => run("Làm lại")} />
          </ToolbarGroup>
          <ToolbarItem>
            <Menu
              label="Thêm định dạng"
              trigger={<Button variant="ghost" size="sm" iconOnly icon="more" aria-label="Thêm định dạng" />}
              items={[
                { label: "Code", icon: "code", onSelect: () => run("Code") },
                { label: "Xoá định dạng", onSelect: () => (setMarks([]), run("Xoá định dạng")) },
              ]}
            />
          </ToolbarItem>
        </Toolbar>
      </div>
      <p role="status" className="px-3 pb-3 text-ui text-muted">
        {last}
      </p>
    </div>
  );
}
```

### Vertical tool strip

```tsx
"use client";

import { useState } from "react";
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from "@semi/ui";

const TOOLS = [
  { key: "move", icon: "move", label: "Di chuyển" },
  { key: "brush", icon: "brush", label: "Vẽ" },
  { key: "eraser", icon: "eraser", label: "Tẩy" },
] as const;

export default function ToolbarVertical() {
  const [tool, setTool] = useState<string>("move");
  return (
    <div className="flex items-start gap-4">
      <div className="rounded-control border border-line bg-panel p-1">
        <Toolbar label="Công cụ" orientation="vertical" size="md">
          <ToolbarGroup label="Công cụ vẽ">
            {TOOLS.map((t) => (
              <ToolbarButton key={t.key} icon={t.icon} label={t.label} pressed={tool === t.key} onClick={() => setTool(t.key)} />
            ))}
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarButton icon="copy" label="Nhân bản" onClick={() => undefined} />
          <ToolbarButton icon="trash" label="Xoá" onClick={() => undefined} />
        </Toolbar>
      </div>
      <p role="status" className="text-ui text-muted">
        Đang dùng: {TOOLS.find((t) => t.key === tool)?.label}
      </p>
    </div>
  );
}
```

## API

### Toolbar

A bar of tools with one Tab stop (WAI-ARIA toolbar): a text editor's formatting bar, the tool strip of a 3D or image
editor, a table's bulk actions. Arrow keys move between its tools, Home / End go to the first / last. Put it on the
host's surface (`bg-panel`, `bg-card`): it has none of its own.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` * | `string` |  | Accessible name of the bar ("Định dạng"). |
| `orientation` | `'horizontal' \| 'vertical'` | `"horizontal"` | `vertical`: a column of tools, moved through with ↑/↓. |
| `loop` | `boolean` | `true` | Arrow keys wrap from the last tool to the first and back. |
| `wrap` | `boolean` | `false` | Tools flow onto more lines when the bar is narrow (arrow order stays the DOM order). Without it a horizontal bar scrolls sideways inside its width. |
| `size` | `'sm' \| 'md'` | `"sm"` | Size of the ToolbarButtons: `sm` 28px (dense editors), `md` h-control (34px). |
| `className` | `string` |  |  |
| `children` * | `React.ReactNode` |  | ToolbarButton, ToolbarItem, ToolbarGroup and ToolbarSeparator. |

### ToolbarButton

One tool: a ghost Button in the toolbar's size, icon-only with a tooltip when it has an icon.

| Prop | Type | Default | Description |
|---|---|---|---|
| `disabled` | `boolean` | `false` | aria-disabled and dimmed: still focusable and reached by the arrow keys, its click does nothing. |
| `ref` | `React.Ref<HTMLButtonElement>` |  |  |
| `label` * | `string` |  | Accessible name; also the tooltip of an icon-only tool, or the visible text when there is no icon. |
| `icon` | `IconName` |  | Icon from the Semi registry: the tool is icon-only. Without it the label is shown as text. |
| `pressed` | `boolean` |  | A toggle tool (bold, pin): sets aria-pressed and the selected look. Leave undefined for a plain action. |
| `preserveFocus` | `boolean` | `false` | A press does not take focus from where it is (a text editor keeps its selection). Keyboard focus still works. |

### ToolbarItem

Any focusable Semi control as a tool (CustomSelect, a Menu or Popover trigger, a text field): its first focusable
element joins the arrow-key order; its own keys win while it is open, and a text field keeps ←/→ for its caret.
Selects and menus belong in horizontal bars: in a vertical one ↑/↓ open them, so the arrows cannot pass them.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` * | `React.ReactNode` |  | One focusable control (its first focusable element is the tool). |

### ToolbarGroup

Related tools with a name ("Chữ"): role="group", spacing only.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` * | `string` |  | Accessible name of the group. |
| `className` | `string` |  |  |
| `children` * | `React.ReactNode` |  |  |

### ToolbarSeparator

A line between groups of tools (role="separator"), across the bar's direction.

| Prop | Type | Default | Description |
|---|---|---|---|
| `className` | `string` |  |  |

## Accessibility

- role="toolbar" with a label and aria-orientation; one Tab stop (the last focused tool, else the first enabled one).
- ←/→ (↑/↓ when vertical) move between tools, wrapping unless loop={false}; Home / End go to the first / last.
- A disabled ToolbarButton is aria-disabled: still focusable and reached by the arrow keys, its click does nothing. A toggle tool sets aria-pressed.
- ToolbarGroup is role="group" with a label; ToolbarSeparator is role="separator". A control in ToolbarItem keeps its own keys while it is open.

## Notes

- preserveFocus on a ToolbarButton keeps the editor's selection when the tool is pressed with a pointer.
- No surface of its own: put it on bg-panel or bg-card. wrap lets a horizontal bar flow onto more lines; without it, it scrolls sideways.
- Selects and menus in a ToolbarItem belong in horizontal bars: ↑/↓ open them, so in a vertical bar the arrows could not pass them. A text field in a ToolbarItem keeps ←/→ for its caret (Tab leaves it).

<!-- GENERATED by scripts/build-docs.mjs from examples/toolbar/ and the types in src/ -->
