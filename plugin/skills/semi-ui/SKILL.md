---
name: semi-ui
description: Build or change UI in an app that uses the Semi Design System (@semi/ui) - a page, a form, a table, a dashboard, an AI chat or agent view, its texts in the brand's voice, or the app's density, type scale and text size. Finds the right Semi component or page block for each need (semi MCP tools or `npx semi search / docs / example / add`), starts from its example, composes it without local primitives, then checks with semi-lint. Use automatically for any UI work in a project with semi-lint.json or @semi/ui in package.json; the user does not need to type a command (/semi-ui also works).
---

# Build UI with Semi

This skill runs on its own whenever you build or change UI in a Semi app; users are not told to type `/semi-ui`.

The docs answer from the installed `@semi/ui`, so they match the version the app uses. Two equal ways in:

| Step | MCP tool (preferred) | Terminal |
|---|---|---|
| Which component fits a need | `semi_search { query }` | `npx semi search "<need in words>"` |
| Its page: when / instead / API / a11y | `semi_docs { name }` | `npx semi docs <id or Component>` |
| Code to start from | `semi_example { name, file? }` | `npx semi example <id> [file]` |
| Prop names of an export | `semi_props { name }` | `npx semi props <Component>` |
| Whole pages (dashboard, list, settings, agent) | `semi_block { id? }` | `npx semi blocks`, `npx semi add <id>` |

If neither works (`semi_status` answers, or `npx semi` is missing), the app has no `@semi/ui` 0.13+: new app →
`/semi-new-app`, existing app → `/semi-check`, older version → `/semi-sync`.

## Workflow

0. **Brand first:** when `semi-lint.json` has `"brand"`, ask `semi_brand` (or `npx semi brand voice|color|logo`)
   before writing UI text or choosing where colour goes, and write every label, error and empty state in that voice.
   Its brief says who the product is for: sample data, placeholders and empty states come from that product, never
   "Lorem", "John Doe", "Acme" or another domain.
1. **Split the request into needs** in plain words ("filter orders by status", "pick a date range", "agent asks before
   sending"). Search each one; Vietnamese or English both work. Read `why` lines: they come from another component's
   "use something else when" table and usually name the right pick.
2. **Read the page of every component you will use** (`semi_docs`), at least *When to use*, *Use something else when*
   and *Accessibility*. Pick by meaning, not by look: `SegmentedControl` filters 2–5 values, `PillTabs` switches 5+
   sections or sections with icons, big `TextTabs` switches 2–4 top-level views, `Tabs` switches sections of one record,
   `ToggleGroup` picks a mode; `Menu` for actions, `NavigationMenu` for site links, `Menubar` for tool commands.
3. **A whole page:** start from a block (`semi add dashboard` writes `app/dashboard/page.tsx`; `--out <path>` to
   choose, never `--force` over the user's file without asking). Replace the sample data with the app's data and
   types; keep the Semi components and their order.
   Then make it this product's screen, not the generic AI one (`DESIGN_SYSTEM.md` §19): decide the one block the
   user came for and make it the biggest (`KpiCard featured` for the main number, not four equal cards); keep KPI and
   card icons neutral (colour only for a status); no row of three icon feature cards with vague promises (use a real
   number, a quote, a product shot); icons only where they help scanning; plain sections and white space next to
   cards. Keep the density budgets (`DESIGN_SYSTEM.md` §4c): three frames deep at most, four text sizes and three
   colours per box, one filled button per view, rows a control tall, text 12px from a box's sides.
   Group the actions (`DESIGN_SYSTEM.md` §9, G1–G12; page recipe D2): the title or toolbar row holds search, at most
   one secondary button, a ⋯ `Menu` for the rest and one primary (a `SplitButton` when there are other ways to start
   the same job: "Thêm khách hàng" | ▾ Nhập từ file, Tìm trong Data Hub); rows get one inline action + a row ⋯, cards
   `CardActions`, bulk bars one primary + ⋯, danger last everywhere. A record of a list opens in a `DetailOverlay`
   (`useDetailParam`, `npx semi example detail-overlay`) with its actions in the side panel (D10: one primary + ⋯).
   Build every state of the screen, not only the filled one (`DESIGN_SYSTEM.md` §19b), from `EmptyState` (`first-use`,
   `no-results`), `ErrorState`, `NotFound`, `Forbidden` and `PageSkeleton shape` (`npx semi example states`; each route
   group gets `loading.tsx`, `error.tsx`, `not-found.tsx`): loading (a skeleton of the
   real shape), empty (the action that fills it) and "no result" for a search or filter, error (what failed, a
   retry, the loaded data kept), no permission, and too much data (long names, many rows). A destructive action is
   undoable (`toast.undo(title, restore)`, Hoàn tác) when reversible, or, when irreversible, confirmed with
   `confirmDelete({ name })` (names the object, red Xoá, Huỷ). Feedback is one toast API (`toast.success|error|warning|info`, `toast.promise`),
   shown once and never as a modal, no toast library or local wrapper: `npx semi example toast` (lint warns: `local-toast`).
   Forms are built from `FormActions` (Huỷ ghost then Lưu / Tạo, sticky on a page, `placement="modal"` in a Modal footer),
   `useUnsavedGuard(dirty)`, `Field kind="email|tel|number|money|url|search|password"` and `useFormValidation` +
   `FormErrorSummary` (error on blur then change, under the field, never a toast; `max-w-2xl`): `npx semi example form-actions`
   (lint warns: `form-no-guard`, `action-order`, `toast-for-validation`, `field-input-mode`).
   List pages: loading rows are skeletons, never a `Spinner` in the list; filter chips are one `FilterChipRow`; a record
   opens in a `DetailOverlay` driven by `useDetailParam`; round icon buttons are `<Button iconOnly shape="round">`;
   `text-overline` only on section labels (lint warns: `no-spinner-in-list`, `filter-chip-wrap`, `detail-overlay-url`,
   `raw-pill-button`, `overline-place`; `CardActions` without `label` fails: `card-hover-actions-touch`).
4. **A part:** copy the closest example and adapt it. Examples import from `@semi/ui` only and type-check, so keep
   their props and structure; change data, labels and handlers.
5. **Compose, do not invent.** No local wrappers (`components/ui.tsx`), no raw `<select>` / `<table>` / `<dialog>`,
   no colours, sizes or radii outside the tokens. A real gap goes to `/semi-propose`, with a minimal compliant
   workaround marked `// TODO(semi#<issue>)` meanwhile.
6. **AI and agents:** every AI conversation is `AIChat` (or the chat parts); agent work uses `Reasoning`,
   `TaskList`, `ToolCall`, `Terminal`, `FileTree`, `Sources` + `Citation` and `ContextMeter`. Any outward-facing,
   paid or irreversible agent action waits for `ActionConfirmation`. The *Agent workspace* block shows them together.
7. **Check:** `npx semi-lint` must be clean (the plugin hook also lints each edited file); `npx tsc --noEmit`; open
   the page in both themes and at phone width if the app runs, and measure it: `npx semi density <url>` and
   `npx semi a11y <url>` (Playwright from the app; `a11y` checks contrast, field edges, names, focus rings and target
   size in both themes), or evaluate the output of their `--snippet` on the page with a browser tool. Fix every hit
   before finishing. Report what you used and any gap you filed.

## Semi 1.0 rules to hold while you build

Full rules: `node_modules/@semi/ui/docs/DESIGN_SYSTEM.md` §0 (the 1.0 look, the brand colour rule, when to use which).
All T1–T9 components, tokens and motion rules are shipped in 1.0.0; never write a local stand-in.

- **Brand colour:** `bg-primary` (or `bg-secondary`) only on the one main button of a page or modal (its commit action;
  at most one filled brand button per page or modal), the nav's main action, the active big-tab underline and attention
  badges / "Mới" tags, or a case the app's owner asks for. Every other action is a neutral button; selection, links, check marks, active tabs and focus are
  neutral (`bg-item-selected`, `bg-item-checked`, `bg-inverted`, `text-strong`, `ring-focus`).
- **Colour tokens:** surfaces `bg-canvas|app|panel|card|field|raised`, text `text-strong|body|muted|faint`, status
  `bg-*-bg border-*-border text-*-fg`; tones only on tags, tiles and dots. No hex, no palette shade, no `dark:` pair.
- **Type:** content is `text-ui` (14: rows, labels, help, field values, buttons, menu items, dialogs, body); chrome you
  press is `text-control` (12; 1.5.0+; older: `text-chrome`): nav, breadcrumb links, toolbar compact buttons, tabs; meta is
  `text-chrome` (12: times, counts, hints); fields `max-sm:text-input` (16) on phones. Headings 400 / 500 (`font-title`), never bold. `text-overline` only as a group or
  section label. `font-display` only for the hero, a reading page's title, big tabs, editorial heads.
- **Which button** (`DESIGN_SYSTEM.md` §9): `subtle` (default) for ordinary actions, `surface` for toolbar actions,
  `inverse` for a card's or a list title row's main action (`size="xs" shape="round"` for the pill), `outline` beside
  it, `ghost` for icon buttons, `primary` / `secondary` (brand) for the page's or modal's commit, `danger` for a
  destructive confirm. Attention counts: `CountBadge` / Button `badge`; a new item: `NewTag`.
- **Shell** (`AppShell`): the nav's one brand action is `mainAction`, its bottom row `tools` / `toolsMenu`; the account
  and the theme are the route header's avatar menu (`header.account`); a detail page names its record with
  `useRecordCrumb(label)`; never draw a breadcrumb of your own at the top.
- **Which tabs** (`DESIGN_SYSTEM.md` §4h): `PillTabs` for 5+ sections or sections with icons,
  `SegmentedControl` for 2–5 filter values shown in full with counts, big `TextTabs` for 2–4 top-level views as the
  heading, `FilterChipRow` for filters, `Tabs` for sections of one record, `useTabParam` for `?tab=` URL state.
- **Which layout** (`Page`, `SubNav`, `ListReaderLayout`): work (flush) for lists, tables and workspaces; reading (one column, centred 1536px)
  for settings, explore and articles; two-column (240px `SubNav` card + 4px gap + main card) for an area with sub-pages; list +
  reader (`ListReaderLayout` + `ReaderHeader`) for mail, tickets and chat (1.5.0+: `hideList` / `Page hideSubNav` when people need the room of a
  pane; opt-in). Rhythm 32 / 28 / 32 / 16 / 8 from the card top.

## Draft first

A new screen, a layout change or a multi-step flow starts as a **draft**: an unlinked route (`app/(draft)/<name>/page.tsx`,
not in the nav) built from Semi components with typed mock fixtures next to it (`fixtures.ts`), and `?state=` to switch
between its states (`?state=empty`, `loading`, `error`, `many`). Check it at 375px and 1280px in both themes (your own
verification), then review it **live**: run the draft on your worktree's own dev server (offset port) and keep it up while
the owner reviews. If the screen needs a login, give a fictional seeded account, never a real or production one. End your
report with the buttons **[Gửi ảnh]** / **[Duyệt]**: screenshots go to the owner only when they ask ([Gửi ảnh]; a local URL does not open away from the Mac, so then screenshots are the default). Build the
real page only after they approve ([Duyệt]). Then delete the draft route and its fixtures; nothing outside the draft
imports them. Small changes to an existing screen skip the draft. The owner may also skip the draft phase for a task
(**[Bỏ qua nháp]**); then the brief has no draft phase and this step does not apply: build the real page directly.

## Page recipes

Each recipe names the components in order, then its phone form. Start from the block or example named; replace the
sample data. Every page has its loading (`loading.tsx` → `PageSkeleton` of its shape), error (`error.tsx` →
`ErrorState`) and empty states.

| Page | Desktop (1280) | Phone (375) |
|---|---|---|
| **List** (`semi add list-page`) | `Page layout="work"` (`enter`) · `PageTitle` + `actions` (title, `RefreshButton`, the one main action: `inverse` or `primary`, rest in `•••`) · `StickyContextBar` (`SearchPill` with `BarActions` in `trailing` for pinned actions, `FilterChipRow` with `SegmentedControl` views in `leading`, `sort` and zero-shift `selection` via `useListSelection`, no `ResultLine`) · `DataTable` (`activeRowId`) or `Card` / `Item` rows · a record opens in `DetailOverlay` (`useDetailParam`) | title row wraps its actions when out of width · `PhoneFilterBar` + `FilterPanel` · rows as `Item`s or the table scrolling sideways · `DetailOverlay` full screen |
| **Detail** | `MinimalHeader` (breadcrumb, one action) or the overlay above · facts as label / value rows in a `Card` · one main action (`SplitButton` when it has variants) + ⋯ `Menu` · related lists below | one column · actions in the header's ⋯ · `Menu` opens as a bottom sheet |
| **Dashboard** (`semi add dashboard`) | `Page layout="work"` · `PageTitle` · one `KpiCard featured` bigger than the rest · a chart · the latest records | KPIs stack, the featured one first · charts full width |
| **Settings** (`semi add settings-page`) | `Page layout="reading"` (with `PillTabs`) or `layout="two-column"` (240px `SubNav` card + main card) · sections with `PageSection` (`text-section` heads) · rows with `Switch` (applies at once) and links · one save action (`FormActions`) for a form · a danger zone last | `SubNav` stacks above the content · `FormActions` sticky at the bottom |
| **Form** (`npx semi example form-actions`) | `Field` + `Input` / `CustomSelect` / `CustomCombobox` / `MultiCombobox` / `OptionCards` / `DatePicker` … in `FORM_PAGE` (max-w-2xl) · `text-overline` section labels for groups · `FormActions` (Huỷ, then Lưu / Tạo) · `useUnsavedGuard`, `useFormValidation` | one column · fields 16px · `FormActions` sticky above the keyboard |
| **List + reader** | `ListReaderLayout` + sticky `ReaderHeader` inside `Page fixed` / `AppShell page="fixed"` (list card + reader card, independent scrollers, `?open=` via `useDetailParam`, `useRecordCrumb`) · `ReaderHeader`: wrapping title left, `[•••]` and one main action (Trả lời) right | the list; opening a record swaps to the reader with a Back button |
| **Reading page** | `Page layout="reading"` (`titleVariant="reading"` → `font-display text-title-xl font-medium`) · `Prose` / `Markdown` · `PageSection` (`text-section` heads) | one column, the title at its phone size |
| **Empty state** | `EmptyState` `first-use` (one sentence, the action that fills the page; hide the title row's main action while it shows) or `no-results` (with "Xoá lọc") · `GuidedEmptyState` when the first use needs steps | compact, at most 40% of the screen |

**Boring defaults** (do these without being asked): a status is a `<Badge tone>` from one status → tone mapping for the
whole app (never a tone picked per screen); numbers, money and dates formatted in one app helper (`Intl` with `vi-VN`)
and shown with `tabular-nums`; create and edit in a `Modal` for a few fields, a page for a long form; a reversible destructive action
done at once with `toast.undo`, an irreversible one confirmed with `confirmDelete`; copy in the brand's voice, in
Vietnamese, sentence case; an error says what failed and offers a retry, keeping loaded data; each route group has
`loading.tsx`, `error.tsx`, `not-found.tsx`.

**Final check** for every page you built: screenshot it at 375 and 1280, in dark and light. Is the first record visible
without scrolling? Is there one `h1`? Is there at most one filled brand button? Does every colour mean something?

## The app's look: density, type scale and text size

Since 1.0 Semi has one look for every brand (no Flat / Soft / Sharp styles; a leftover `data-style` does nothing). What
a product still chooses: density, type scale and text size (the product's, not the brand's: one brand has a dense dashboard and a roomy store).
"Gọn hơn", "thoáng hơn", "chữ tiêu đề to hơn": `node "<path-to-this-skill>/../semi-new-app/scripts/look.mjs" --cwd "<dir>"` with `--density compact|regular|airy` and / or
`--type-scale even|contrast`; it sets `"density"` / `"typeScale"` in `semi-lint.json` and `data-density` /
`data-type-scale` on `<html>`. Never change paddings or text sizes by hand for this.

**Text size** (`@semi/ui` 1.5.0+; `docs/TOKENS.md` "Text size"): from 1.6.0 an app that sets nothing is `dense`. "chữ to
hơn" for the whole product ("chữ trên điện thoại nhỏ quá") is the same script with `--text-size standard`; "giữ cỡ chữ cũ"
(the v1.4.0 sizes) is `--text-size legacy`; back to the default: `--text-size dense`. It sets `"textSize"` and
`data-text-size` on `<html>` (the opt-out works only there, in the server-rendered tag; set after mount the app shows dense
first). Take `dense` unless the user wants larger content or the product is read on a phone (a store, a landing page):
`standard`. Never change an existing app's text size unasked; on 1.5.x nothing set is still the v1.4.0 sizes.
Under a text size fields are 17px and controls 44px on touch, labels take a second line, and Semi's rows grow: check every page at 390, 820
(touch) and 1440. In the app's own code: chrome you press (a nav item, a toolbar button, a tab, a segment, a small chip) is
`text-control` (1.5.0+), never a form label (`text-ui`); meta stays `text-chrome` (`text-chrome-pressed` and `text-control-place` warn);
icons take their role (1.5.0+): `<Icon size="md">` beside `text-ui`, `md-control` beside `text-control`, `sm` for a chevron, a close or a meta
icon, `lg` alone in a button of a bar, `md` for an icon-only action in the content, never `w-* h-*` or `strokeWidth` (`icon-size`
warns; a size that was not its role's: `icon-unset-<n>` keeps it under `legacy`);
the app's own `truncate` / `line-clamp-*` box cuts the top mark of a stacked capital (Ẫ, Ổ): give it
`pt-[0.12em] -mt-[0.12em]` and no other top margin or padding (the pair passes the lint from 1.5.1, in one class string, not in
`@apply`). An app's own `text-control` / `--color-control` must be renamed first.
