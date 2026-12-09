<!-- semi-design-system:start -->
# Semi Design System — UI Rules

Web UI here follows the **Semi Design System** (`@semi/ui`, repo `https://github.com/hoanghuynh296/semi-ui-kit`). `semi-lint` (also run after each edit) says what it can check; the rules below are mostly what it cannot.

**Before any UI work load the `semi-ui` skill** (no plugin: read `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md`): it holds the rules for shell, layouts, button variants, tabs, forms and page recipes. Then ask Semi for each need: MCP `semi_search` → `semi_docs` → `semi_example` (`semi_block` for pages), or `npx semi search|docs|example`. Token lists and details: `node_modules/@semi/ui/docs/` (`TOKENS.md`, `DESIGN_SYSTEM.md`).

## Compose
- Import from `@semi/ui` and `@semi/ui/styles`: no local wrappers or look-alikes, other UI / icon kits, raw controls, inline `<svg>`. Icons are `<Icon name>`.
- Every AI conversation is `AIChat`; agent work uses `Reasoning`, `ToolCall`, `TaskList`, `Terminal`, `Sources`. An outward-facing, paid or irreversible agent action waits for `ActionConfirmation`.

## Screens
- Each has its states: loading (skeleton of the real shape), empty (with the action that fills it), no result, error (what failed + retry, loaded data kept), no permission, too much data (long names, many rows).
- A reversible destructive action runs at once with `toast.undo`; an irreversible one asks first (`confirmDelete`). Success is one toast, never a modal. Typed work is never lost (`useUnsavedGuard`); field errors sit under the field.
- One way to start one job; one filled button per view; at most one secondary button beside it, the rest in a ⋯ `Menu`, danger last.
- In a dialog, never React's `autoFocus` (it hides the opener, so closing loses focus). `data-autofocus` opens the phone keyboard too: only where typing is the point (the palette); other fields leave it to `autoFocusFirstField`.
- Not the generic AI screen: one main block (not four equal KPI cards); icons neutral unless they mean a status, only where they help scanning; proof (a real number, quote, product shot), not three icon feature cards.

## Colour
- **Brand fill** (`bg-primary text-on-primary`, `bg-secondary`) only on the one main button of a page or modal, the nav's `mainAction`, the active big-tab underline, attention badges / "Mới" tags, or where the app's owner asks. Other buttons, selection, links, check marks, active tabs and focus are neutral.
- Tokens only, by meaning: card in content `bg-card` (`bg-panel` is the nav's step); `text-strong|body|muted`, `text-faint` only for group labels and kbd hints; `bg-item-selected` = open / active, `bg-item-checked` = checked rows; status `bg-*-bg border-*-border text-*-fg`; category `tone` only on tags, tiles, dots; a checkbox or radio of your own is edged `border-control-line`. Pages separate by tone, not borders (`<Card bordered>` only for a dense data view). Every text / background pair reaches 4.5:1 in both themes.

## Type, space, shape
- Content (rows, labels, fields, buttons, menus, sentences) is `text-ui`; chrome you press (nav, toolbar, tab, chip) `text-control`; meta (time, count, hint) `text-chrome`; typed fields `max-sm:text-input`. Headings 400 / 500, never bold; titles `font-title`, big numbers `font-figure`. One `h1` per page. Numbers `tabular-nums`. Sentence case; `text-overline` only on a group or section label.
- `p-card` inside cards, popovers and panel sections, `gap-stack` within, `gap-group` between cards, `gap-section` between sections; `gap-1`, `gap-2`, `px-2`, `py-1` only inside one control or row.
- `rounded-chip|control|card|panel`, `h-control` / `h-field`, never a pixel height. Layers `z-sticky` < `z-drawer` < `z-modal` < `z-dialog` < `z-popover` < `z-toast` < `z-tooltip`, never `z-10`…`z-50`.
- Icons by role, never `w-*` / `h-*`: `<Icon size>` `xs` tag, check · `sm` chevron, close, in-field, meta · `md` beside `text-ui`, and an icon-only action in content · `md-control` beside `text-control` · `lg` alone in a bar's button · `xl` empty state.
- Your own `truncate` / `line-clamp-*` adds `pt-[0.12em] -mt-[0.12em]` (stacked capitals Ẫ, Ổ).
- Controls already carry hover and press: no `active:scale-*`, `duration-*` or `transition-*` of your own on them.
- Density, type scale and text size are the product's settings: never tune paddings or text sizes by hand for them.

## Words and access
- When `semi-lint.json` has `"brand"`: ask `semi_brand` (`npx semi brand voice|color|logo`) before writing UI text or placing colour. Sample data and empty states come from this product, never "Lorem" or "John Doe".
- A field's name comes from `Field` (a placeholder is not a label); icon-only controls have `aria-label`; images `alt`; custom controls keep `FOCUS_RING`; under 24px add `HIT_AREA`, on touch every target is 44px; a row of your own icon buttons gets `TOUCH_ROW`. Never block zoom; no `contrast-more:` variants (tokens follow the system). Escape closes, Enter submits, Back works.

## Process
- **Never silence lint:** no `skip`, disabled rule or bigger baseline (it only shrinks); fix the code. Only exception: illustration or data colours, a per-file `skip` with a reason and the user's OK.
- A gap in `@semi/ui`: `/semi-sync`, re-check the docs, then `/semi-propose`; meanwhile a compliant workaround marked `// TODO(semi#<issue>)`. App-only patterns go in `docs/UI_EXTENSIONS.md`; shared rules change in the Semi repo, not here.
- **Before finishing:** `npx semi-lint`, `npx tsc --noEmit`, the page seen in both themes and at phone width, and, when the app runs, `npx semi density <url>` and `npx semi a11y <url>` clean (no Playwright: run their `--snippet` in a browser). CI runs `semi-lint --ci` and `tsc` (`.github/workflows/semi.yml`). Whole app: `/semi-check`; newer Semi or brand kit: `/semi-sync`.
<!-- semi-design-system:end -->
