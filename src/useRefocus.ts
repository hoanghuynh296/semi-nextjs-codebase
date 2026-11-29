"use client";

// Internal (not exported from index): a control locked with the native `disabled` attribute loses keyboard focus to
// the body; when it is unlocked it gets the focus back, unless the user moved on meanwhile.
import { useLayoutEffect, useRef } from "react";

/**
 * `hasFocus` runs as `disabled` becomes true, `target` (what to focus) as it becomes false, and only while nothing else
 * has focus. Returns a ref that is true while focus is owed.
 */
export function useRefocus(disabled: boolean, hasFocus: () => boolean, target: () => HTMLElement | null | undefined) {
  const owed = useRef(false);
  useLayoutEffect(() => {
    if (disabled) {
      owed.current = hasFocus(); // the commit only just set the attribute: the browser has not moved focus yet
      return;
    }
    if (!owed.current) return;
    owed.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) target()?.focus({ preventScroll: true });
  }, [disabled]);
  return owed;
}
