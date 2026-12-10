"use client";

// A list row: a leading icon / avatar / image, a title with a description, meta on the right and actions. ItemGroup
// stacks rows in a card with dividers (settings lists, files, members, notifications).
// 1.0 (#149): supports non-nested selection (`selectable` / `checked` / `onCheckedChange`, bg-item-checked) and the
// open record state (`selected`, bg-item-selected) with keyboard-accessible sibling controls.
import React, { useId, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { Checkbox } from "./Choice";
import { Icon, type IconName } from "./Icon";
import { useSemiLocale } from "./locale";
import { CARD } from "../styles/surfaces";
import { FOCUS_RING, cn, TOUCH_ROW } from "../styles/utils";

export function Item({
  icon,
  media,
  title,
  description,
  meta,
  actions,
  href,
  onClick,
  selectable = false,
  checked = false,
  onCheckedChange,
  selectLabel,
  selected = false,
  "aria-label": ariaLabel,
  "aria-disabled": ariaDisabled = false,
  disabledReason,
  className,
}: {
  /** A leading icon (or pass `media` for an Avatar, IconTile or image). */
  icon?: IconName;
  media?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Right-aligned detail: a value, a Badge, a time. */
  meta?: React.ReactNode;
  /** Buttons or a Menu at the end (stay clickable on a linked row). */
  actions?: React.ReactNode;
  /** Make the whole row a link (next/link). */
  href?: string;
  /** Make the whole row a button. */
  onClick?: () => void;
  /** Show a leading selection checkbox as a sibling control (never nested inside the row link / button). */
  selectable?: boolean;
  /** Checked state in selection mode (`bg-item-checked`). */
  checked?: boolean;
  /** Called when the selection checkbox changes. */
  onCheckedChange?: (checked: boolean) => void;
  /** Accessible name for the selection checkbox (defaults to `"Chọn <title>"` when `title` is text). */
  selectLabel?: string;
  /** Open / active record state (`bg-item-selected`, `aria-current="true"`). */
  selected?: boolean;
  /** One clear name for the row's link / button, instead of its title, description and meta read in one go. */
  "aria-label"?: string;
  /** A locked row (with `href` or `onClick`): it stays in the tab order and is announced as unavailable, but does not act,
   *  has no hover and no chevron, and its title is muted. `selectable` and `actions` keep working. @default false */
  "aria-disabled"?: boolean | "true" | "false";
  /** Why the row is locked; shows under the description (wraps) and is read with the row. Only with `aria-disabled`. */
  disabledReason?: React.ReactNode;
  className?: string;
}) {
  const t = useSemiLocale();
  const reasonId = useId();
  const rowActs = Boolean(href || onClick);
  const locked = rowActs && (ariaDisabled === true || ariaDisabled === "true");
  const reason = locked ? disabledReason : undefined;
  // Locking or unlocking a link swaps its element (Link / an anchor without a target): a focused row keeps the focus.
  const linkRef = useRef<HTMLAnchorElement>(null);
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (focused.current && (!document.activeElement || document.activeElement === document.body)) linkRef.current?.focus({ preventScroll: true });
  }, [locked]);
  const track = { ref: linkRef, onFocus: () => void (focused.current = true), onBlur: () => void (focused.current = false) };
  const main = (
    <>
      {media ?? (icon && <Icon name={icon} size="md" className="text-muted shrink-0" />)}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
      <span className="min-w-0 flex-1 basis-40">
        <span className={cn("block text-ui font-medium break-words", locked ? "text-muted" : "text-strong")}>{title}</span>
        {description && <span className="block text-chrome text-muted break-words">{description}</span>}
        {reason && (
          <span id={reasonId} className="block text-chrome text-muted">
            {reason}
          </span>
        )}
      </span>
      {meta && <span className="shrink-0 text-chrome text-muted tabular-nums">{meta}</span>}
      </span>
      {rowActs && !locked && !actions && <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />}
    </>
  );
  const rowCls = "flex items-center gap-3 min-w-0 flex-1 text-left";
  const checkboxName = selectLabel ?? (typeof title === "string" ? t.selectItem(title) : t.selectRow);
  const hover = rowActs && !locked;
  const bgCls = selected
    ? "bg-item-selected"
    : checked
      ? cn("bg-item-checked", hover && "hover:bg-item-selected")
      : hover && "hover:bg-item-hover active:bg-item-hover";
  const control = {
    "aria-label": ariaLabel,
    "aria-current": selected ? ("true" as const) : undefined,
    className: cn(rowCls, "after:absolute after:inset-0 rounded-control", locked && "cursor-not-allowed", FOCUS_RING),
  };
  // Without an aria-label the reason is already part of the name: describing the row with it would read it twice.
  const lock = { "aria-disabled": true, "aria-describedby": reason && ariaLabel ? reasonId : undefined } as const;
  return (
    <div data-semi="Item" data-motion-item="" className={cn("relative flex items-center gap-3 px-4 py-3 transition-hover", bgCls, className)}>
      {selectable && (
        <div className="relative z-10 flex shrink-0 items-center">
          <Checkbox checked={checked} onChange={(on) => onCheckedChange?.(on)} aria-label={checkboxName} />
        </div>
      )}
      {href && locked ? (
        // a link without a target: focusable, but nothing to follow (also not by middle click or "open in a new tab")
        <a role="link" tabIndex={0} {...track} {...control} {...lock}>
          {main}
        </a>
      ) : href ? (
        <Link href={href} {...track} {...control}>
          {main}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={locked ? undefined : onClick} {...control} {...(locked && lock)}>
          {main}
        </button>
      ) : (
        <div className={rowCls}>{main}</div>
      )}
      {actions && <div className={cn("relative z-10 flex shrink-0 items-center gap-2", TOUCH_ROW)}>{actions}</div>}
    </div>
  );
}

/** Rows in a card with dividers; `label` names the list for screen readers (and shows above it when visible). */
export function ItemGroup({ label, showLabel = false, className, children }: { label: string; showLabel?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section data-semi="ItemGroup" aria-label={label} className={cn("space-y-2", className)}>
      {showLabel && <h3 className="px-4 text-ui font-medium text-muted">{label}</h3>}
      <div className={cn(CARD, "divide-y divide-divider overflow-hidden")}>{children}</div>
    </section>
  );
}
