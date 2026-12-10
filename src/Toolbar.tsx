"use client";

// A WAI-ARIA toolbar (#238): one Tab stop for the whole bar, ←/→ (↑/↓ when vertical), Home / End between its tools,
// focus wrapping (`loop`). The roving tabindex is the one of Toggle / Menubar / the tab rows, run over the DOM so any
// control can join: ToolbarButton, or any focusable Semi control wrapped in ToolbarItem (a CustomSelect, a Menu or
// Popover trigger). A disabled tool stays focusable (aria-disabled) so arrow keys never skip it; a toggle tool sets
// aria-pressed and the selected look of a checked menu item.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef } from "react";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import type { SemiName } from "./a11y";
import { TOUCH_ROW, cn } from "../styles/utils";

type Orientation = "horizontal" | "vertical";

const ToolbarContext = createContext<{ orientation: Orientation; size: "sm" | "md" } | null>(null);

/** A tool of the bar: a ToolbarButton, or the wrapper of a ToolbarItem (its first focusable element is the tool). */
const TOOL = "[data-toolbar-tool]";
const FOCUSABLE = 'button, [href], input, select, textarea, [role="combobox"], [role="button"], [tabindex]';

/** The tools of `bar` in DOM order (not those of a toolbar nested inside it), skipping natively disabled ones. Hidden
 * tools are kept: they still get a tabindex, so a bar that is hidden now has one Tab stop once it shows. */
function toolsOf(bar: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of Array.from(bar.querySelectorAll<HTMLElement>(TOOL))) {
    if (el.parentElement?.closest("[data-toolbar-root]") !== bar) continue;
    const target = el.hasAttribute("data-toolbar-item") ? el.querySelector<HTMLElement>(FOCUSABLE) : el;
    if (!target || target.matches(":disabled")) continue;
    out.push(target);
  }
  return out;
}

/** Drawn on screen (not display: none, nor inside a hidden container). */
const isShown = (el: HTMLElement) => el.getClientRects().length > 0;

function isTextEntry(el: HTMLElement): boolean {
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !["button", "checkbox", "radio", "submit", "reset", "image", "color", "file"].includes(el.type);
  return false;
}

/**
 * A bar of tools with one Tab stop (WAI-ARIA toolbar): a text editor's formatting bar, the tool strip of a 3D or image
 * editor, a table's bulk actions. Arrow keys move between its tools, Home / End go to the first / last. Put it on the
 * host's surface (`bg-panel`, `bg-card`): it has none of its own.
 */
export function Toolbar({
  "data-semi": semi = "Toolbar",
  label,
  orientation = "horizontal",
  loop = true,
  wrap = false,
  size = "sm",
  className,
  children,
}: {
  /** Accessible name of the bar ("Định dạng"). */
  label: string;
  /** `vertical`: a column of tools, moved through with ↑/↓.
   * @default "horizontal" */
  orientation?: Orientation;
  /** Arrow keys wrap from the last tool to the first and back.
   * @default true */
  loop?: boolean;
  /** Tools flow onto more lines when the bar is narrow (arrow order stays the DOM order). Without it a horizontal bar
   * scrolls sideways inside its width.
   * @default false */
  wrap?: boolean;
  /** Size of the ToolbarButtons: `sm` 28px (dense editors), `md` h-control (34px).
   * @default "sm" */
  size?: "sm" | "md";
  className?: string;
  /** ToolbarButton, ToolbarItem, ToolbarGroup and ToolbarSeparator. */
  children: React.ReactNode;
} & SemiName) {
  const barRef = useRef<HTMLDivElement>(null);
  /** The tool that holds the Tab stop: the last focused one while it is still in the bar. */
  const stopRef = useRef<HTMLElement | null>(null);
  const vertical = orientation === "vertical";

  /** Watches every tool's size: a tool hidden or shown by CSS alone (a media query, a hidden container) re-syncs. */
  const roRef = useRef<ResizeObserver | null>(null);
  const watched = useRef(new Set<HTMLElement>());

  const sync = useCallback(() => {
    const bar = barRef.current;
    if (!bar) return;
    const tools = toolsOf(bar);
    // the stop is a tool on screen when there is one (a hidden stop would leave the bar out of the Tab order)
    const shown = tools.filter(isShown);
    const pool = shown.length ? shown : tools;
    let stop = stopRef.current && pool.includes(stopRef.current) ? stopRef.current : null;
    // else the first tool that is not aria-disabled, else the first one
    stop ??= pool.find((t) => t.getAttribute("aria-disabled") !== "true") ?? pool[0] ?? null;
    for (const t of tools) {
      const want = t === stop ? "0" : "-1";
      if (t.getAttribute("tabindex") !== want) t.setAttribute("tabindex", want);
    }
    const ro = roRef.current;
    if (ro) {
      for (const t of watched.current) if (!tools.includes(t)) (ro.unobserve(t), watched.current.delete(t));
      for (const t of tools) if (!watched.current.has(t)) (ro.observe(t), watched.current.add(t));
    }
  }, []);

  // every render (tools come and go with the host's state), when a tool's own subtree, class or style changes, and when
  // a tool or the bar changes size (shown / hidden by CSS)
  useLayoutEffect(sync);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(sync);
    mo?.observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden", "class", "style", "aria-disabled"] });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    roRef.current = ro;
    ro?.observe(bar);
    const seen = watched.current;
    sync();
    return () => {
      mo?.disconnect();
      ro?.disconnect();
      roRef.current = null;
      seen.clear();
    };
  }, [sync]);

  const onFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const bar = barRef.current;
    const t = e.target as HTMLElement;
    if (!bar || !toolsOf(bar).includes(t)) return;
    stopRef.current = t;
    sync();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // a control's own keys win (an open select, a combobox), and portalled layers bubble through React here too
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
    const bar = barRef.current;
    const t = e.target as HTMLElement;
    if (!bar) return;
    // arrows move between the tools on screen only
    const tools = toolsOf(bar).filter(isShown);
    const at = tools.indexOf(t);
    if (at < 0 || isTextEntry(t) || t.getAttribute("aria-expanded") === "true") return;
    const next = vertical ? "ArrowDown" : "ArrowRight";
    const prev = vertical ? "ArrowUp" : "ArrowLeft";
    let to: number;
    if (e.key === next) to = at + 1 >= tools.length ? (loop ? 0 : at) : at + 1;
    else if (e.key === prev) to = at - 1 < 0 ? (loop ? tools.length - 1 : at) : at - 1;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = tools.length - 1;
    else return;
    e.preventDefault();
    const el = tools[to];
    stopRef.current = el;
    sync();
    el.focus();
  };

  return (
    <ToolbarContext.Provider value={{ orientation, size }}>
      <div data-semi={semi}
        ref={barRef}
        data-toolbar-root=""
        role="toolbar"
        aria-label={label}
        aria-orientation={orientation}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        className={cn(
          "flex gap-1 p-0.5 min-w-0",
          TOUCH_ROW,
          vertical ? "flex-col items-center w-fit" : "items-center max-w-full",
          !vertical && (wrap ? "flex-wrap" : "flex-nowrap overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar"),
          className,
        )}
      >
        {children}
      </div>
    </ToolbarContext.Provider>
  );
}

function useToolbar(part: string) {
  const ctx = useContext(ToolbarContext);
  if (!ctx) throw new Error(`${part} must be inside a <Toolbar>`);
  return ctx;
}

type ToolbarButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-pressed" | "aria-label"> & {
  ref?: React.Ref<HTMLButtonElement>;
  /** Accessible name; also the tooltip of an icon-only tool, or the visible text when there is no icon. */
  label: string;
  /** Icon from the Semi registry: the tool is icon-only. Without it the label is shown as text. */
  icon?: IconName;
  /** A toggle tool (bold, pin): sets aria-pressed and the selected look. Leave undefined for a plain action. */
  pressed?: boolean;
  /** aria-disabled and dimmed: still focusable and reached by the arrow keys, its click does nothing. */
  disabled?: boolean;
  /** A press does not take focus from where it is (a text editor keeps its selection). Keyboard focus still works.
   * @default false */
  preserveFocus?: boolean;
};

/** One tool: a ghost Button in the toolbar's size, icon-only with a tooltip when it has an icon. */
export function ToolbarButton({
  label,
  icon,
  pressed,
  disabled = false,
  preserveFocus = false,
  onClick,
  onMouseDown,
  className,
  ...rest
}: ToolbarButtonProps) {
  const { size } = useToolbar("ToolbarButton");
  const look = cn(
    pressed && "!bg-item-selected !text-strong",
    disabled && "!cursor-not-allowed !text-muted hover:!bg-transparent",
    className,
  );
  const props = {
    ...rest,
    "aria-pressed": pressed,
    "aria-disabled": disabled || undefined,
    onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (preserveFocus) e.preventDefault();
      onMouseDown?.(e);
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        e.preventDefault();
        return;
      }
      onClick?.(e);
    },
    variant: "ghost" as const,
    size,
    className: look,
  };
  return icon ? (
    <Button data-semi="ToolbarButton" data-toolbar-tool="" {...props} iconOnly icon={icon} aria-label={label} />
  ) : (
    <Button data-semi="ToolbarButton" data-toolbar-tool="" {...props}>
      {label}
    </Button>
  );
}

/** Any focusable Semi control as a tool (CustomSelect, a Menu or Popover trigger, a text field): its first focusable
 * element joins the arrow-key order; its own keys win while it is open, and a text field keeps ←/→ for its caret.
 * Selects and menus belong in horizontal bars: in a vertical one ↑/↓ open them, so the arrows cannot pass them. */
export function ToolbarItem({
  children,
}: {
  /** One focusable control (its first focusable element is the tool). */
  children: React.ReactNode;
}) {
  useToolbar("ToolbarItem");
  return (
    <div data-semi="ToolbarItem" data-toolbar-tool="" data-toolbar-item="" className="contents">
      {children}
    </div>
  );
}

/** Related tools with a name ("Chữ"): role="group", spacing only. */
export function ToolbarGroup({
  label,
  className,
  children,
}: {
  /** Accessible name of the group. */
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { orientation } = useToolbar("ToolbarGroup");
  return (
    <div data-semi="ToolbarGroup" role="group" aria-label={label} className={cn("flex gap-0.5", TOUCH_ROW, orientation === "vertical" ? "flex-col items-center" : "items-center", className)}>
      {children}
    </div>
  );
}

/** A line between groups of tools (role="separator"), across the bar's direction. */
export function ToolbarSeparator({ className }: { className?: string }) {
  const { orientation } = useToolbar("ToolbarSeparator");
  const vertical = orientation === "vertical";
  return (
    <div data-semi="ToolbarSeparator"
      role="separator"
      aria-orientation={vertical ? "horizontal" : "vertical"}
      className={cn("shrink-0 bg-divider", vertical ? "h-px self-stretch my-0.5" : "w-px self-stretch my-1.5 mx-0.5", className)}
    />
  );
}
