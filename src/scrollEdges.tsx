"use client";

// Scroll edge effect (C-022, docs/DESIGN_SYSTEM.md §14): which edges of a scrolling element have more content, and the
// fades that show it. Measured like ScrollArea: before paint, on scroll, and when the element or its children resize.
import React, { useLayoutEffect, useState, type RefObject } from "react";

/** What `useScrollEdges` reports: more content above (`top`), below (`bottom`), and whether the element scrolls at all. */
export interface ScrollEdgeState {
  top: boolean;
  bottom: boolean;
  scrolls: boolean;
  /** `scrolls`, or the element has focus: put `tabIndex={edges.focusable ? 0 : undefined}` on it, so that content that
   * shrinks while a keyboard user is on it does not drop their focus to the page. */
  focusable: boolean;
}

const NONE: ScrollEdgeState = { top: false, bottom: false, scrolls: false, focusable: false };

/**
 * Which edges of a vertically scrolling element have more content past them, for the scroll edge effect
 * (`SCROLL_EDGE`): `top` once it is scrolled down, `bottom` until its end, both false when the content fits.
 * `focusable` tells when to make the element keyboard focusable (`tabIndex={0}`); `scrolls` is the bare fact. Growth of
 * any kind is seen (a child resizing, nodes added, text changed, `display: contents` wrappers). The element may mount
 * after the hook (a dialog that opens) or be replaced (`key`): it is picked up on the next render and measured again.
 */
export function useScrollEdges(ref: RefObject<HTMLElement | null>): ScrollEdgeState {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [edges, setEdges] = useState<ScrollEdgeState>(NONE);
  const [focused, setFocused] = useState(false);
  // After every render: the element behind the ref may have mounted, unmounted or changed.
  useLayoutEffect(() => {
    if (ref.current !== el) setEl(ref.current);
  });
  useLayoutEffect(() => {
    if (!el) {
      setEdges(NONE);
      setFocused(false);
      return;
    }
    setFocused(document.activeElement === el);
    const onFocus = () => setFocused(true);
    const onBlur = () => setFocused(false);
    el.addEventListener("focus", onFocus);
    el.addEventListener("blur", onBlur);
    const measure = () => {
      const scrolls = el.scrollHeight > el.clientHeight + 1;
      const top = scrolls && el.scrollTop > 1;
      const bottom = scrolls && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      setEdges((e) => (e.top === top && e.bottom === bottom && e.scrolls === scrolls ? e : { top, bottom, scrolls, focusable: false }));
    };
    const ro = new ResizeObserver(measure);
    const observe = () => {
      ro.observe(el);
      for (const child of Array.from(el.children)) ro.observe(child);
    };
    observe();
    measure();
    // What the resize observer cannot see: children added or removed, text that changes (also directly in `el`), a
    // `display: contents` wrapper (no box of its own), content shown or hidden by a class.
    const mo = new MutationObserver(() => {
      observe();
      measure();
    });
    mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      el.removeEventListener("scroll", measure);
      el.removeEventListener("focus", onFocus);
      el.removeEventListener("blur", onBlur);
      mo.disconnect();
      ro.disconnect();
    };
  }, [el]);
  return { ...edges, focusable: edges.scrolls || focused };
}
