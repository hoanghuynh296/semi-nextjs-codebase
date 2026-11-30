"use client";

// #250 (draft): a pane people can hide (the list of ListReaderLayout, the sub-nav of a two-column Page). One toggle that
// never moves pane: it sits at the start of the pane that stays, hides the other one and brings it back. It only shows
// while both panes fit (the caller's container query), so the automatic narrow layout is untouched.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { isEditableTarget, isApple, shortcutText } from "./navShortcuts";

export interface PaneHideOptions {
  /** Start hidden. @default false */
  defaultHidden?: boolean;
  /** Remember the choice on this device under this name (localStorage, read after mount). Omit: every visit starts with `defaultHidden`. */
  storageKey?: string;
  /** Alt / ⌥ + `\` (list) or `[` (sub-nav). `false` turns the shortcut off. @default true */
  shortcut?: boolean;
  /** Told after every change by the person. */
  onHiddenChange?: (hidden: boolean) => void;
}

const KEYS = { list: { code: "Backslash", key: "\\" }, subnav: { code: "BracketLeft", key: "[" } } as const;
export type PaneKind = keyof typeof KEYS;

const visibleToggle = (kind: PaneKind) =>
  [...document.querySelectorAll<HTMLElement>(`[data-pane-toggle="${kind}"] button`)].find((el) => el.getClientRects().length > 0);

export function usePaneHide(kind: PaneKind, option: boolean | PaneHideOptions | undefined, paneRef: React.RefObject<HTMLElement | null>) {
  const enabled = Boolean(option);
  const opts: PaneHideOptions = typeof option === "object" ? option : {};
  const { storageKey, shortcut = true } = opts;
  const [hidden, setHidden] = useState(Boolean(opts.defaultHidden));
  const onChange = useRef(opts.onHiddenChange);
  onChange.current = opts.onHiddenChange;

  useEffect(() => {
    if (!enabled || !storageKey) return;
    try {
      const v = localStorage.getItem(`semi:pane:${storageKey}`);
      if (v === "hidden" || v === "shown") setHidden(v === "hidden");
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }, [enabled, storageKey]);

  // focus that sits in the pane about to hide goes to the toggle, which stays (done before the pane is display:none)
  const moveFocus = useRef(false);
  const toggle = useCallback(() => {
    const next = !hidden;
    moveFocus.current = next && Boolean(paneRef.current?.contains(document.activeElement));
    setHidden(next);
    onChange.current?.(next);
    if (!storageKey) return;
    try {
      localStorage.setItem(`semi:pane:${storageKey}`, next ? "hidden" : "shown");
    } catch {
      /* storage blocked */
    }
  }, [hidden, storageKey, paneRef]);
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    visibleToggle(kind)?.focus();
  }, [hidden, kind]);

  const latest = useRef(toggle);
  latest.current = toggle;
  useEffect(() => {
    if (!enabled || !shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat) return;
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== KEYS[kind].code) return;
      // Option + \ types « on a Mac: a field keeps the key. An open dialog, and the narrow layout, keep it too.
      if (isEditableTarget(e.target) || document.querySelector('[aria-modal="true"]') || !visibleToggle(kind)) return;
      e.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, shortcut, kind]);

  return { enabled, hidden: enabled && hidden, toggle, shortcut: enabled && shortcut };
}

/** The toggle. `className` carries the caller's container query (shown only while both panes fit). */
export function PaneToggle({ kind, hidden, onToggle, controls, shortcut, className }: { kind: PaneKind; hidden: boolean; onToggle: () => void; controls: string; shortcut: boolean; className?: string }) {
  const t = useSemiLocale();
  const [mod, setMod] = useState<string | null>(null);
  useEffect(() => setMod(isApple() ? "⌥" : "Alt"), []);
  const label = kind === "list" ? (hidden ? t.showList : t.hideList) : hidden ? t.showSubNav : t.hideSubNav;
  return (
    <span data-pane-toggle={kind} className={className}>
      {/* a native title, as on the shell's collapse button: the toggle moves when it is pressed, a Tooltip would stay behind */}
      <Button
        variant="ghost"
        size="md"
        iconOnly
        icon="sidebar"
        aria-label={label}
        aria-controls={controls}
        aria-keyshortcuts={shortcut ? `Alt+${KEYS[kind].key}` : undefined}
        title={shortcut && mod ? `${label} (${shortcutText([mod, KEYS[kind].key])})` : label}
        onClick={onToggle}
      />
    </span>
  );
}
