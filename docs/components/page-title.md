# Page title

PageTitle is the 18 / 400 UI sans heading of a work page on the same row as the page's main action (`actions`), with `variant="reading"` (44 / 500 display face, text-title-xl) for one-column reading pages only.

## When to use

- The first line of every page (PageTitle).
- A list page's title row: the title and the page's action (one `inverse` or `primary` button, plus RefreshButton or ⋯ Menu) above a StickyContextBar (PageTitle actions).

## Use something else when

| Need | Use |
|---|---|
| 2–4 top-level views as the page heading | TextTabs |
| 5+ sections of a page, or sections with icons | PillTabs |
| 2–5 filter values shown in full, with counts | SegmentedControl |
| Tabs inside a card or panel | Tabs |
| The top row of a detail or settings page (a Breadcrumb and one action) | MinimalHeader |

## Import

```tsx
import { PageTitle } from "@semi/ui";
```

## Examples

### PageTitle

```tsx
import { PageTitle } from "@semi/ui";

export default function PageTitleBasic() {
  return <PageTitle title="Máy in" />;
}
```

### With the page's action

```tsx
"use client";

import { Button, PageTitle, RefreshButton, toast } from "@semi/ui";

export default function PageTitleActions() {
  // 1.0 work-page title row: 18/400 UI sans title on the same row as the page's inverse main action
  return (
    <PageTitle
      title="Yêu cầu mua"
      actions={
        <>
          <RefreshButton onRefresh={() => new Promise((r) => setTimeout(r, 600))} />
          <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Tạo yêu cầu" })}>
            Tạo yêu cầu
          </Button>
        </>
      }
    />
  );
}
```

### A long title: two lines, then the toggle

```tsx
import { PageTitle } from "@semi/ui";

export default function PageTitleLong() {
  // built from user data: two lines at most, then the toggle shows the rest (no prop)
  return (
    <div className="max-w-[358px]">
      <PageTitle title="Hợp đồng cung cấp vật liệu và bảo trì máy in quý bốn năm 2026 cho chuỗi cửa hàng Phú Lợi" />
    </div>
  );
}
```

### Reading page (44 / 500 display)

```tsx
"use client";

import { PageTitle } from "@semi/ui";

export default function PageTitleReading() {
  return <PageTitle title="Khám phá mẫu in" variant="reading" />;
}
```

## API

### PageTitle

The page's heading (`h1`). By default (`variant="work"`) it is 18 / 400 in the UI sans on the same row as `actions`
(wrapping only when the row runs out of room). A long title of plain text takes up to two lines; a longer one is
clamped, with a toggle beside it that shows it in full. Pass `variant="reading"` on a one-column reading page for the 44 / 500
display title (`text-title-xl`). Inside `<Page title={…}>`, `<Page>` owns the spacing below this row.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `React.ReactNode` |  | A work title that is plain text takes two lines at most: a string, a number, fragments of them, and `b`, `strong`, `em`, `i`, `mark`, `span`, `time` without a class or style around them. Any other title (a component such as `Badge`, an element with a class or style, a block, a picture, `br`) is cut on one line (two on touch under a text size). |
| `actions` | `React.ReactNode` |  | The page's own action at the right end of the title row: one `<Button variant="inverse">` (or `primary` when it is the page's one commit action) with an icon and text, optionally a `RefreshButton` or `•••` `Menu` before it. Leave it out on a page whose `SubpageToolbar` carries the actions. |
| `variant` | `'work' \| 'reading'` | `"work"` | `"work"` (default): 18 / 400 UI sans (`text-figure`), for lists, workspaces and two-column pages. `"reading"`: 44 / 500 display face (`text-title-xl`, lh 1.2, −0.01em), for one-column reading pages only. |
| `className` | `string` | `""` |  |

## Accessibility

- PageTitle is the page h1; its actions follow it in the reading and tab order.
- The toggle of a clamped title is a button after the heading (aria-expanded, aria-controls the h1, 44px on touch): the heading's name is always the whole text.
- On touch from 640px two or more icon-only actions are 44px from centre to centre (TOUCH_ROW); a row with one, or only text buttons, keeps 8px.

## Notes

- No subtitle under the title. Title-row actions are one `inverse` button (or `primary` when it is the page's commit action) with icon and text, optionally a RefreshButton before it; more actions go in a ⋯ Menu. Filters never go on the title row: they belong in the StickyContextBar or SubpageToolbar under it.
- A long work title wraps to two lines (1.5.0); a longer one is clamped, with the toggle of Modal and Drawer titles beside it (rendered after mount, only while the title is cut). No prop turns it off: never truncate a page title yourself. The two lines are for plain text: a string, a number, fragments of them, and b / strong / em / i / mark / span / time without a class or style. Any other title (a component such as a Badge, an element with a className or style, a block, a picture, br) is cut on one line (two on touch under a text size), without a toggle: pass a long title as a string or plain text. A reading title shows every line.
- Actions stay on the same row as the title and wrap only when out of width.
- A page whose SubpageToolbar carries the actions leaves `actions` out.

<!-- GENERATED by scripts/build-docs.mjs from examples/page-title/ and the types in src/ -->
