// Small shared helpers of the Semi classes (no dependencies).

/** Join class names, skipping falsy parts: cn(BTN_PRIMARY, busy && "opacity-60", className). Later classes are
 * appended, not merged: to change a Semi surface pick another constant / prop instead of overriding it. */
export function cn(...parts: Array<string | false | null | undefined | 0>): string {
  return parts.filter(Boolean).join(" ");
}

/** Keyboard focus ring for custom controls (buttons, tabs, options). Visible on keyboard focus only. */
export const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 focus-visible:ring-offset-panel";

/** Press feedback of a button or a control (#218): it shrinks to 98% while pressed, in the hover timing (transition-hover
 * carries `scale`). Only where motion is welcome (`motion-safe:`), so reduced motion keeps it still. Buttons, icon
 * buttons, chips, toggles, checkboxes and switches only: never a row, a card or a list item (a large surface that shrinks
 * looks broken); those press with their hover fill (`active:bg-item-hover`, see PRESSABLE). */
export const PRESS = "motion-safe:active:scale-[0.98]";

/** The click area of a control drawn smaller than 24px (a dot, a thumb, a text button in a line): at least 24 × 24 px
 * around its centre (WCAG 2.5.8), 44 × 44 px on a touch screen (and on every touch width under a text size, `semi-touch:`), from a pseudo-element, so the visible size and the
 * layout stay. The control needs `relative` (or another position) and no ::before of its own. */
export const HIT_AREA =
  "before:absolute before:top-1/2 before:left-1/2 before:size-6 before:min-w-full before:min-h-full before:-translate-1/2 max-sm:any-pointer-coarse:before:size-[44px] semi-touch:before:size-(--semi-touch-target)";

/** A flex row (or column) of icon-only controls (#250): with a coarse pointer from 640px they are 44px from centre to centre
 * (gap 12, 16 for `sm`, 24 for `xs` / `pill`) and each takes the taps of 44px around its centre; the drawn size stays.
 * Its direct children count: `Button iconOnly`, `BTN_ICON`, `ICON_BTN`, `MODAL_CLOSE`, `HEADER_ICON_BTN`, `Menu`,
 * `SearchInput`, `RefreshButton`; one that is hidden (`hidden`, `sm:hidden`) does not. Keep your own gap class beside it
 * (`cn("flex gap-2", TOUCH_ROW)`): it holds everywhere else, and a larger one (`gap-4` and up) there too. A larger gap
 * written another way (`md:gap-6`, `gap-x-6`, `gap-[24px]`, a CSS layer) becomes the step there: use the plain class.
 * Semi's own rows (page title, toolbar, route header, item actions, …) carry it already. */
export const TOUCH_ROW = "semi-touch-row";

/** The chosen segment of a segmented control (Toggle, theme / style switcher). The tonal fill alone
 * is too faint to tell which one is on, so an inset control-line ring marks it at ≥ 3:1 (WCAG 1.4.11). */
export const SEGMENT_ON = "bg-raised text-strong ring-1 ring-inset ring-control-line";

/** Full-screen backdrop of modals, dialogs and sheets (themed overlay colour + blur). Add a z-* layer. */
export const OVERLAY = "fixed inset-0 bg-overlay backdrop-blur-lg";
