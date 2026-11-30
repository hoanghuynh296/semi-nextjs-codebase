"use client";

// #250: a pane people can hide (the list of ListReaderLayout, the sub-nav of a two-column Page). Internal.
// One toggle that never changes pane: it sits at the start of the pane that stays, hides the other one and brings it
// back. It only shows while both panes fit (the caller's container query), so the automatic narrow
// layout is untouched, and the shortcut follows it: no visible toggle, no shortcut.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { isApple, isEditableTarget, shortcutText } from "./navShortcuts";
import type { PaneHideOptions } from "./paneHideOptions";

const KEYS = { list: { code: "Backslash", key: "\\" }, subnav: { code: "BracketLeft", key: "[" } } as const;
export type PaneKind = keyof typeof KEYS;

const LAYOUT = { list: "[data-list-reader]", subnav: '[data-page-layout="two-column"]' } as const;
/** The pane itself. */
const OWN = { list: "[data-reader-list]", subnav: "[data-page-subnav]" } as const;
const LAYER = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
/** Controls that stand in for a pane: its toggle, and what the narrow layout shows instead (Back, the sheet trigger). */
const NARROW = { list: "[data-reader-header] > button", subnav: "[data-page-subnav-trigger]" } as const;

const layoutOf = (kind: PaneKind, pane: Element | null) => pane?.closest<HTMLElement>(LAYOUT[kind]) ?? null;
const shown = (el: HTMLElement) => el.getClientRects().length > 0;
/** The toggle of this pane, if it is on screen: it is always inside the pane's sibling. */
export const visibleToggle = (kind: PaneKind, pane: HTMLElement | null) =>
  [...(pane?.parentElement?.querySelectorAll<HTMLElement>(`[data-pane-toggle="${kind}"] button`) ?? [])].find((el) => shown(el) && el.closest(LAYOUT[kind]) === layoutOf(kind, pane));
/** A modal dialog the pane is not in. */
const modalElsewhere = (pane: HTMLElement) => [...document.querySelectorAll<HTMLElement>('[aria-modal="true"], dialog[open]')].some((el) => !el.contains(pane) && shown(el));
/** A list drawn as a listbox in a pane is no layer; one that a control in the pane opens is. */
const drawnList = (el: Element) =>
  el.getAttribute("role") === "listbox" && Boolean(el.closest(`${OWN.list}, ${OWN.subnav}`)) && !(el.id && document.querySelector(`[aria-expanded][aria-controls~="${CSS.escape(el.id)}"]`));
/** A popover, a menu or a dialog that holds the focus keeps its keys, unless the pane itself is in it. */
const inLayer = (t: Element | null, pane: HTMLElement) => {
  for (let el = t?.closest(LAYER); el; el = el.parentElement?.closest(LAYER)) if (!el.contains(pane) && !drawnList(el)) return true;
  return false;
};

/** The panes of the page whose shortcut is on. Every listener asks for the same one, so a key press changes one pane. */
const PANES: Record<PaneKind, Set<React.RefObject<HTMLElement | null>>> = { list: new Set(), subnav: new Set() };
/** The pane a key press means: of the layouts that hold the focus the innermost, else the first one on the page. */
function paneOf(kind: PaneKind, target: EventTarget | null) {
  const t = typeof (target as Element | null)?.closest === "function" ? (target as Element) : null;
  let panes = [...PANES[kind]].flatMap((r) => r.current ?? []).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  // focus in a layout (also one that cannot hide its pane): never another layout's pane
  if (t?.closest(LAYOUT[kind])) panes = panes.filter((p) => layoutOf(kind, p)?.contains(t)).reverse();
  return panes.find((p) => visibleToggle(kind, p) && !inLayer(t, p) && !modalElsewhere(p));
}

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

  // a resize can hide the focused control (the toggle, Back, the sheet trigger, a row of the pane): focus goes to what
  // took its place
  useEffect(() => {
    const layout = enabled ? layoutOf(kind, paneRef.current) : null;
    if (!layout) return;
    let last: HTMLElement | null = null;
    const onIn = (e: FocusEvent) => {
      last = e.target as HTMLElement;
    };
    // a control that is still there lost the focus to something else; one that just got hidden is for the observer
    const onOut = (e: FocusEvent) => {
      if (e.relatedTarget || shown(e.target as HTMLElement)) last = null;
    };
    const observer = new ResizeObserver(() => {
      const el = last;
      if (!el || shown(el)) return;
      last = null;
      const active = document.activeElement;
      const box = el.closest<HTMLElement>(`${OWN[kind]}, [data-pane-toggle="${kind}"], ${NARROW[kind]}`);
      if (!el.isConnected || (active && active !== document.body && active !== el) || !box || shown(box) || layoutOf(kind, box) !== layout) return;
      const first = (sel: string) => [...layout.querySelectorAll<HTMLElement>(sel)].find(shown);
      (
        visibleToggle(kind, paneRef.current) ??
        first(kind === "list" ? NARROW.list : `${NARROW.subnav} button`) ??
        first(`${OWN[kind]} :is(a[href], button:not([disabled]), [tabindex="0"])`)
      )?.focus({ preventScroll: true });
    });
    layout.addEventListener("focusin", onIn);
    layout.addEventListener("focusout", onOut);
    observer.observe(layout);
    return () => {
      layout.removeEventListener("focusin", onIn);
      layout.removeEventListener("focusout", onOut);
      observer.disconnect();
    };
  }, [enabled, kind, paneRef]);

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
      if (isEditableTarget(e.target) || !paneRef.current || paneOf(kind, e.target) !== paneRef.current) return;
      e.preventDefault();
      latest.current();
    };
    PANES[kind].add(paneRef);
    // bubble phase: a handler of the app that already took the key (preventDefault) wins
    window.addEventListener("keydown", onKey);
    return () => {
      PANES[kind].delete(paneRef);
      window.removeEventListener("keydown", onKey);
    };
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
