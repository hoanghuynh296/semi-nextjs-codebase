// Internal (not exported from index.ts). "More than fits sideways" for a horizontal row (FilterChipRow, Tabs): the row
// fades into whatever surface is behind it (a mask, so page / card / panel, light and dark all work) with a bare
// chevron button on each side that has more. OWNER EXCEPTION to the no-gradient rule (draft/owner-feedback).
import React, { useEffect, useState, type CSSProperties, type RefObject } from "react";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";

/** The fade is 68px wide: scroll-padding and "keep in view" use the same inset. */
export const SCROLL_CUE_INSET = 68;

const ARROW =
  "absolute inset-y-0 z-10 w-8 semi-touch:w-(--semi-touch-target) flex items-center rounded-control bg-transparent text-body hover:text-strong transition-hover outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus cursor-pointer";

/**
 * Wrap the scroller in a `relative` box as `{prev}<div ref={ref} style={style}/>{next}`. `deps` re-measure when the
 * row's content changes.
 */
export function useScrollCue(ref: RefObject<HTMLElement | null>, deps: readonly unknown[]) {
  const t = useSemiLocale();
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = { left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 };
      // an arrow that is about to go away hands its focus to the row
      const side = (document.activeElement as HTMLElement | null)?.dataset.scrollArrow as "left" | "right" | undefined;
      if (side && !next[side] && el.parentElement?.contains(document.activeElement)) {
        const items = el.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]):not(:disabled)');
        items[side === "left" ? 0 : items.length - 1]?.focus({ preventScroll: true });
      }
      setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    ro?.observe(el);
    for (const child of Array.from(el.children)) ro?.observe(child);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, deps);

  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * Math.max(160, (ref.current?.clientWidth ?? 480) * 0.6), behavior: "smooth" });
  const mask = `linear-gradient(to right, ${edges.left ? "transparent 20px, #000 68px" : "#000 0"}, ${edges.right ? "#000 calc(100% - 68px), transparent calc(100% - 20px)" : "#000 100%"})`; // semi-lint-ignore gradient: owner-declared scroll edge fade
  const style: CSSProperties = { maskImage: mask, WebkitMaskImage: mask, scrollPaddingInline: SCROLL_CUE_INSET };

  return {
    style,
    prev: edges.left && (
      <button type="button" onClick={() => scroll(-1)} aria-label={t.scrollLeft} title={t.scrollLeft} data-scroll-arrow="left" className={cn(ARROW, "left-0 justify-start")}>
        <Icon name="back" size="sm" className="icon-unset-4" />
      </button>
    ),
    next: edges.right && (
      <button type="button" onClick={() => scroll(1)} aria-label={t.scrollRight} title={t.scrollRight} data-scroll-arrow="right" className={cn(ARROW, "right-0 justify-end")}>
        <Icon name="chevron" size="sm" className="icon-unset-4" />
      </button>
    ),
  };
}
