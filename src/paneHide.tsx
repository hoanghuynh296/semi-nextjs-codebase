"use client";

// #250: a pane people can hide (the list of ListReaderLayout, the sub-nav of a two-column Page). Internal except the
// type PaneHideOptions. One toggle that never changes pane: it sits at the start of the pane that stays, hides the other
// one and brings it back. It only shows while both panes fit (the caller's container query), so the automatic narrow
// layout is untouched, and the shortcut follows it: no visible toggle, no shortcut.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { isApple, isEditableTarget, shortcutText } from "./navShortcuts";

/** Options of a pane people can hide (`ListReaderLayout hideList`, `Page hideSubNav`; 1.5.0+). */
export interface PaneHideOptions {
  /** Start hidden. @default false */
  defaultHidden?: boolean;
  /**
   * Remember the choice on this device under this name (localStorage, read after mount: on a hard load the page shifts
   * once when it differs from `defaultHidden`). Without it every visit starts with `defaultHidden`.
   */
  storageKey?: string;
  /** Alt / ⌥ + `\` (list) or `[` (sub-nav), by key position. `false` turns the shortcut off. @default true */
  shortcut?: boolean;
  /** Told after every change by the person (the toggle or the shortcut), not when a remembered choice is read. */
  onHiddenChange?: (hidden: boolean) => void;
}

const KEYS = { list: { code: "Backslash", key: "\\" }, subnav: { code: "BracketLeft", key: "[" } } as const;
export type PaneKind = keyof typeof KEYS;

const shown = (el: HTMLElement) => el.getClientRects().length > 0;
/** The toggle of this pane, if it is on screen: it is always inside the pane's sibling. */
const visibleToggle = (kind: PaneKind, pane: HTMLElement | null) =>
  [...(pane?.parentElement?.querySelectorAll<HTMLElement>(`[data-pane-toggle="${kind}"] button`) ?? [])].find(shown);
const modalOpen = () => [...document.querySelectorAll<HTMLElement>('[aria-modal="true"], dialog[open]')].some(shown);
/** A popover, a menu or a non-modal dialog that holds the focus keeps its keys. */
const inLayer = (t: EventTarget | null) =>
  typeof (t as Element | null)?.closest === "function" && Boolean((t as Element).closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'));

// The pane's id for aria-controls. Not useId: that would change the ids of everything below a layout that hides nothing.
let ids = 0;

export function usePaneHide(kind: PaneKind, option: boolean | PaneHideOptions | undefined, paneRef: React.RefObject<HTMLElement | null>) {
  const enabled = Boolean(option);
  const opts: PaneHideOptions = typeof option === "object" ? option : {};
  const { storageKey, shortcut = true } = opts;
  const [hidden, setHidden] = useState(Boolean(opts.defaultHidden));
  const [id, setId] = useState<string>();
  const onChange = useRef(opts.onHiddenChange);
  onChange.current = opts.onHiddenChange;

  // focus that sits in the pane about to hide goes to the toggle, which stays
  const moveFocus = useRef(false);
  const apply = useCallback(
    (next: boolean) => {
      moveFocus.current = next && Boolean(paneRef.current?.contains(document.activeElement));
      setHidden(next);
    },
    [paneRef],
  );
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    if (paneRef.current && !shown(paneRef.current)) visibleToggle(kind, paneRef.current)?.focus();
  }, [hidden, kind, paneRef]);

  useEffect(() => {
    if (enabled) setId(`semi-pane-${++ids}`);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !storageKey) return;
    try {
      const v = localStorage.getItem(`semi:pane:${storageKey}`);
      if (v === "hidden" || v === "shown") apply(v === "hidden");
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }, [enabled, storageKey, apply]);

  const toggle = useCallback(() => {
    const next = !hidden;
    apply(next);
    if (storageKey) {
      try {
        localStorage.setItem(`semi:pane:${storageKey}`, next ? "hidden" : "shown");
      } catch {
        /* storage blocked */
      }
    }
    onChange.current?.(next);
  }, [hidden, storageKey, apply]);

  const latest = useRef(toggle);
  latest.current = toggle;
  useEffect(() => {
    if (!enabled || !shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat) return;
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== KEYS[kind].code) return;
      // Option + \ types « on a Mac: a field keeps the key. An open dialog and the narrow layout keep it too.
      if (isEditableTarget(e.target) || inLayer(e.target) || modalOpen() || !visibleToggle(kind, paneRef.current)) return;
      e.preventDefault();
      latest.current();
    };
    // bubble phase: a handler of the app that already took the key (preventDefault) wins
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, shortcut, kind, paneRef]);

  return { enabled, hidden: enabled && hidden, toggle, shortcut: enabled && shortcut, id: enabled ? id : undefined };
}

/** The toggle. `className` carries the caller's container query (shown only while both panes fit). */
export function PaneToggle({ kind, pane, className }: { kind: PaneKind; pane: ReturnType<typeof usePaneHide>; className?: string }) {
  const t = useSemiLocale();
  const [mod, setMod] = useState<string | null>(null);
  useEffect(() => setMod(isApple() ? "⌥" : "Alt"), []);
  const label = kind === "list" ? (pane.hidden ? t.showList : t.hideList) : pane.hidden ? t.showSubNav : t.hideSubNav;
  const key = KEYS[kind].key;
  return (
    <span data-pane-toggle={kind} className={className}>
      {/* a native title, as on the shell's collapse button: the toggle moves when it is pressed, a Tooltip would stay behind */}
      <Button
        variant="ghost"
        size="md"
        iconOnly
        icon="sidebar"
        aria-label={label}
        aria-controls={pane.id}
        aria-keyshortcuts={pane.shortcut ? `Alt+${key}` : undefined}
        title={pane.shortcut && mod ? `${label} (${shortcutText([mod, key])})` : label}
        onClick={pane.toggle}
      />
    </span>
  );
}
