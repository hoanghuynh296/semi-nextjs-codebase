# Draft: control size tiers (#383)

Status: **Stage 1 draft, owner decisions recorded in §4 (no library change); stage 2 waits for the Apple chain.** Refs #383, group v1.13.0, lands after the Apple
consistency chain (#357: `--semi-spacing-control` is one fixed 34px token, 44px under 40rem through
`--semi-touch-target`, the larger wins). Product names and private data are left out on purpose; apps are labelled A to J.

## 1. What was measured

Read-only scan on 2026-12-12 of every app folder under the group's development folder that has web UI code
(counts re-run in this session, not copied from an earlier one).

**Apps on Semi (`@semi/ui`)**, five checkouts:

| app | tsx files | density set | Buttons | `size="sm"` | `size="lg"` | tables | fields | drawers / inspector |
|---|---|---|---|---|---|---|---|---|
| A (demo) | 8 | none (regular) | 8 | 0 | 2 | 1 | 6 | 0 |
| B (editor tool) | 19 | none (regular) | 63 | 22 | 0 | 0 | 11 | 3 / 1 |
| C (data tool) | 55 | `compact` on `<html>` | 71 | 38 | 0 | 24 | 38 | 3 / 0 |
| D (sales tool) | 16 | `airy` on two view wrappers | 103 | 63 | 0 | 5 | 40 | 4 / 0 |
| E (second checkout of a data tool) | 21 | `compact` on `<html>` | 32 | 10 | 0 | 6 | 20 | 2 / 0 |
| total | 119 | | 277 | **133 (48%)** | 2 | 36 | 115 | |

**Apps not on Semi** (raw utility classes, no control token): F (58 tsx), G (99), H (47) count `h-6…h-12` as
h-6 3/6/2, h-7 21/11/3, h-8 34/32/21, h-9 34/18/1, h-10 17/36/21, h-11 1/0/1, h-12 5/22/0. Two copies of one large
frontend (1618 tsx each) use no Tailwind height classes; a marketing site, a mobile app and three small tools have no
control scale to read. Reading: products settle on **two or three discrete heights** (about 28–32 small, 36–40 regular,
44+ large), never a continuous scale.

**Where dense / compact is used today (Semi apps)**

- *Tables*: row actions are `size="sm"` icon-only ghost buttons in the last column (C, D, E); the table body cell is 44px
  (`h-11`, a density unit, so 39.6px under `compact`, UNVERIFIED: computed from the density unit, not measured in a v1.12 build); bulk-action and retry buttons beside it are `sm` too.
- *Toolbars and filter bars*: a 34px `SegmentedControl` / `Input` sits in the same row as 28px `sm` buttons (C): two
  heights in one bar, chosen button by button, not by region.
- *Inspectors and drawers*: B's inspector uses raw 28px swatches (`h-7`), the drawers use `sm` for secondary actions.
- *Density*: `compact` is set once on `<html>` (C, E); `airy` is set on a wrapper per view (D); nobody picks a control
  size by region, they pick it per element.
- In the kit itself: `h-control` 19 uses, `h-field` 4, `BTN_SM` 28 (`!h-7`), `BTN_XS` / pill 24, `BTN_LG` 40, 76
  `semi-touch:min-h-*` floors. The size ladder 24 / 28 / 34 / 40 already exists as per-element overrides; what is missing is a
  way for a **region** to choose.
- Side effect to remove: `!h-7` is a density unit, so `compact` turns the 28px button into 25.2px (a fraction, UNVERIFIED: computed 7 × 0.225rem, not measured); the tier
  tokens below are plain px and never scale.

## 2. Proposal

### 2.1 Tiers (pointer devices)

Apple reference: `controlSize` has discrete steps (mini / small / regular / large) chosen per region, never a percentage;
regular is the default, small and mini are for dense inspectors and toolbars, large for the one prominent action. Semi
keeps its own numbers.

| tier | control and field height | row (table, list) | text / icon | use |
|---|---|---|---|---|
| `small` | **28** | 36 | text-control, icon-md-control | dense toolbars, filter bars over tables, inspectors, row actions |
| `regular` (default) | **34** | 44 | text-ui, icon-md | forms, content, dialogs, page headers |
| `large` | **40** | 52 | text-ui, icon-md | one prominent call to action, onboarding, a store |

`mini` 24 stays what it is (`size="xs"` / pill: a chip-like action, not a region tier). Row = control + 2 × inset
(4 / 5 / 6), so a control sits concentrically in its row, as the chain's `rounded-in-*` rule does for corners.
Tokens: `--semi-control-small|regular|large` (28 / 34 / 40px) and `--semi-row-small|regular|large`; the existing
`--semi-spacing-control` and `--semi-spacing-field` become *the selected tier's value*, so `h-control`, `h-field`,
pill, `w-control` need no class change.

### 2.2 How a region selects a tier

1. Attribute `data-control-size="small|regular|large"` on any wrapper, the same mechanism as `data-density` (nests,
   inner wins).
2. Component prop `controlSize` on the region components that already own a bar or a panel (`DataTable` toolbar,
   `FilterChipRow`, `Drawer` / inspector body, `AppShell` tool rail, `SegmentedControl`, `PillTabs`): it only sets the
   attribute on the component's own root. No new primitive.
3. Product default: `controlSize` in `semi-lint.json` (the lint reads it, like `density`) and `data-control-size` on
   `<html>`. Unset = `regular` = today.
4. `Button size="sm"` keeps meaning small (= the `small` tier, explicit override of one element). Inside a `small`
   region it is redundant; lint (warning first, C-021) suggests the region attribute when one bar mixes sizes.
5. Popups that mount in `<body>` (menus, listboxes, date pickers) are outside the wrapper, as with density today; they
   **pin `regular`** and do not inherit the product default: under `compact` (default `small` on `<html>`) a body-mounted popup still shows regular rows (owner decision, §4, 4). Same as Apple: a menu opened from a small control is a regular menu.

### 2.3 Touch and the larger-wins rule

Effective height = `max(tier, --semi-touch-target)`. Under 40rem inside a text size the floor is 44px, so **every tier
is 44px on touch** (large 40 also rises to 44); a kit size above the floor stays. Under `legacy` text size there is no
floor, as today. Rows and hit areas follow: row = max(row tier, 44). Because the rule is a `max()` on one token, no
component needs a touch branch.

### 2.4 `data-density` and the tiers

Density keeps its job (type 13 / 14, spacing unit 0.225 / 0.25 / 0.2875rem) and gets **one added mapping, as a default
only**:

| density | default tier | spacing unit |
|---|---|---|
| `compact` | `small` | 0.225rem (as today) |
| `regular` / unset | `regular` | 0.25rem |
| `airy` | `regular` | 0.2875rem |

An explicit `data-control-size` (or `controlSize`) always wins over the density default. Why this is not a break: before
the chain, `compact` controls were about 28.8px (raw `h-8` at 0.225rem; UNVERIFIED: computed from the density unit, not measured in a v1.12 build); the chain made them a fixed 34 (the open owner
question recorded on the heights PR); `small` = 28 puts compact back within 1px of the v1.12 look instead of leaving
the 34 that the chain gave them, and `regular` and `airy` do not change. Apps that set `compact` and want 34
set `controlSize: "regular"` once. The owner approved this mapping (§4, 1).

### 2.5 The spacing question: fixed by role or scaled by density

Recommendation: **split by role**.

- *Control geometry is fixed per tier* (height, horizontal padding 10 / 12 / 16, corner radius, icon box, row height):
  plain px, never a density multiple. This is Apple's rule (control metrics are discrete) and it removes the 25.2 /
  28.8 / 39.6px fractions (computed, UNVERIFIED as above) the tests currently work around.
- *Layout spacing stays scaled by density*: `p-card`, `gap-stack`, `gap-group`, `gap-section`, toolbar gaps, page
  gutters. Dense products get more on screen from tighter layout, not from squeezing the thing you press.
- Gap between controls in one bar = 8px in `small` and `regular`, 12px in `large` (`gap-2` / `gap-3`, density units, so 7.2 / 10.8 under compact; decided in §4, 5), not a tier token.

### 2.6 Where each tier applies (default per region, a product may override)

| region | default tier |
|---|---|
| page header, content, forms, dialogs, cards | regular |
| table toolbar, filter bar, bulk-action bar | follows the product (small under `compact`), one tier for the whole bar |
| table row actions, in-row controls | small |
| inspector / property panel, drawer body | small |
| segmented control, pill tabs, tabs | the tier of the bar they sit in (container = tier, thumb = tier − 6: the container's 1px border plus 2px padding on both sides, so the thumb sits concentric, 34 → 28) |
| the single call to action of a page header | large (kept as `lg`, one per header, lint `one-large-button`) |
| touch (< 40rem) | all 44 (rule 2.3) |

## 3. Stage 2 (after approval, not started)

Tokens (`tokens.json` product block, `tokens.css`, vendor sync), `h-control` / `h-field` / pill read the tier, scoped
`text-control` rule inside `small` regions, `controlSize` in lint config and a warning `control-size-mixed` (C-021:
warning first, error in 1.0), docs (TOKENS, DESIGN_SYSTEM, QUICK_REF, plugin rules), CHANGELOG *Changed* with migration,
tests (exact px, no 28.8 fractions), Reviewer mandatory (tokens, lint, app-wide).

## 4. Decided (owner, 2026-12-12)

1. `compact` defaults to `small` (2.4); an explicit `controlSize` still wins.
2. `large` 40 ships now, with `small` and `regular`.
3. Rows are tier-derived: 36 / 44 / 52 (2.1).
4. Popups under a small region keep regular rows (2.2, point 5).
5. Control gaps stay density-scaled, not fixed at 8px (2.5).
