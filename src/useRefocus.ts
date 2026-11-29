"use client";

// Internal (not exported from index): a control locked with the native `disabled` attribute loses keyboard focus to
// the body; when it is unlocked it gets the focus back, unless the user moved on meanwhile.
import { useLayoutEffect, useRef } from "react";

/**
 * `held` runs as `disabled` becomes true: the focused element of the control, or null. `target` (what to focus, given
 * that element) runs as `disabled` becomes false, only while nothing else has focus. Returns a ref that holds the
 * element while focus is owed.
 */
export function useRefocus(disabled: boolean, held: () => HTMLElement | null, target: (held: HTMLElement) => HTMLElement | null | undefined) {
  const owed = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (disabled) {
      owed.current = held(); // the commit only just set the attribute: the browser has not moved focus yet
      return;
    }
    const el = owed.current;
    if (!el) return;
    owed.current = null;
    const active = document.activeElement;
    if (!active || active === document.body) target(el)?.focus({ preventScroll: true });
  }, [disabled]);
  return owed;
}
