"use client";

// StickyContextBar (#150, SPEC §6): the bar is position: sticky in one native scroller (the content card), with a
// ListReader under it too (its list flows in that scroller, its reader is a sticky panel beside it, styles/base-global.css).
// The browser alone scrolls, sticks and releases, in one gesture each way (wheel, trackpad, touch, momentum): this hook
// never handles the wheel and never writes scrollTop while the person scrolls. It only:
// - measures (--sticky-pin, --sticky-view, --semi-sticky-head) and marks data-stuck;
// - pins on search focus (250ms cubic ease-out, instant under reduced motion, cancelled by wheel or touch);
// - keeps the stuck state across new results (filter, sort, search): while stuck the content is at least pin + view
//   tall, so fewer results never clamp the range under the pin, and the results start right under the bar.
import { useEffect, type RefObject } from "react";
import { resultsSearch, subscribeUrl } from "./urlState";

/** Smooth focus-pin duration (ms); instant under `prefers-reduced-motion: reduce`. */
const PIN_SCROLL_MS = 250;
/** After new results while stuck, how long a jump above the pin (the router's scroll reset) is undone. */
const HOLD_AFTER_CHANGE_MS = 1000;

/** Scroll position of the top edge sticky children stick to: the scroller's border + padding (position: sticky
 * keeps `top` inside the padding box edge, so a padded scroller sticks its bar `padding-top` below the border). */
function stickEdge(scroller: HTMLElement): number {
  return scroller.getBoundingClientRect().top + scroller.clientTop + (parseFloat(getComputedStyle(scroller).paddingTop) || 0);
}

/** Nearest scrollable ancestor of `bar` (defaults to `main#main` when inside AppShell). */
function findScroller(bar: HTMLElement): HTMLElement | null {
  let el = bar.parentElement;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.id === "main" || el.hasAttribute("data-shell-card")) {
      const oy = getComputedStyle(el).overflowY;
      if (oy === "auto" || oy === "scroll") return el;
    }
    const oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll") return el;
    el = el.parentElement;
  }
  return null;
}

function isSearchField(target: EventTarget | null, bar: HTMLElement): target is HTMLInputElement {
  return (
    target instanceof HTMLInputElement &&
    (target.type === "search" || target.type === "text") &&
    bar.contains(target)
  );
}

/** Ease-out cubic scroll to `to` in 250ms; instant under reduced motion; wheel or touchstart cancels it. */
function smoothTo(el: HTMLElement, to: number, onDone?: () => void): () => void {
  const from = el.scrollTop;
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduced || Math.abs(to - from) < 2) {
    el.scrollTop = to;
    onDone?.();
    return () => {};
  }
  const t0 = performance.now();
  let rafId = 0;
  let fallback = 0;
  let finished = false;
  const unlisten = () => {
    el.removeEventListener("wheel", cancel);
    el.removeEventListener("touchstart", cancel);
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(rafId);
    window.clearTimeout(fallback);
    unlisten();
    onDone?.();
  };
  const cancel = () => {
    finish();
  };
  el.addEventListener("wheel", cancel, { once: true, passive: true });
  el.addEventListener("touchstart", cancel, { once: true, passive: true });
  const step = (now: number) => {
    if (finished) return;
    const k = Math.min(1, (now - t0) / PIN_SCROLL_MS);
    el.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 3));
    if (k < 1) rafId = requestAnimationFrame(step);
    else finish();
  };
  rafId = requestAnimationFrame(step);
  // Fallback if rAF is throttled (background tab).
  fallback = window.setTimeout(() => {
    if (!finished && Math.abs(el.scrollTop - to) > 1 && performance.now() - t0 >= PIN_SCROLL_MS) {
      el.scrollTop = to;
    }
    finish();
  }, PIN_SCROLL_MS + 60);
  return cancel;
}

/**
 * Attaches focus-pin and state attributes (`data-stuck`, `data-searching`,
 * `--sticky-pin`, `--sticky-view`, `data-sticky-host`) to a `StickyContextBar` element. Cleans up everything on unmount.
 */
export function useStickyBarPin(barRef: RefObject<HTMLDivElement | null>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const bar = barRef.current;
    if (!bar) return;
    const scroller = findScroller(bar);
    if (!scroller) return;

    scroller.setAttribute("data-sticky-host", "");

    let pin: number | null = null;
    let animating = false;
    let cancelAnim: () => void = () => {};

    const setVar = (name: string, value: string) => {
      if (scroller.style.getPropertyValue(name) !== value) scroller.style.setProperty(name, value);
    };
    const getStickyTop = () => parseFloat(getComputedStyle(bar).top) || 0;

    const measure = () => {
      setVar("--sticky-view", `${scroller.clientHeight}px`);
      const stickyTop = getStickyTop();
      // where a sticky table header sits: under the stuck bar
      setVar("--semi-sticky-head", `${Math.round(stickyTop + bar.offsetHeight)}px`);
      const top = bar.getBoundingClientRect().top - stickEdge(scroller);
      // While stuck at the top of the scroller, keep the last natural offset so pin never collapses to 0.
      if (scroller.scrollTop > 0 && top <= stickyTop + 0.5 && pin !== null) return;
      pin = Math.max(0, Math.round(top + scroller.scrollTop - stickyTop));
      setVar("--sticky-pin", `${pin}px`);
    };

    const mark = () => {
      const stickyTop = getStickyTop();
      const top = bar.getBoundingClientRect().top - stickEdge(scroller);
      const stuck = scroller.scrollTop > 0 && top <= stickyTop + 0.5;
      if (bar.hasAttribute("data-stuck") !== stuck) bar.toggleAttribute("data-stuck", stuck);
    };

    const holdShortPage = () => {
      if (animating || pin === null || pin <= 0) return;
      const content = scroller.firstElementChild as HTMLElement | null;
      if (!content) return;
      // While stuck the page is always at least pin + view tall, set before any change of results: fewer results, an
      // empty state or a skeleton then never shorten the range under the pin, so the browser never clamps it unstuck.
      if (scroller.scrollTop >= pin - 1) {
        const min = `${pin + scroller.clientHeight}px`;
        if (content.style.minHeight !== min) content.style.minHeight = min;
      } else if (content.style.minHeight) {
        content.style.removeProperty("min-height");
      }
    };

    /** Until when a jump above the pin is undone (new results while stuck); user input clears it. */
    let holdUntil = 0;
    /** Stuck, with the results starting right under the bar. */
    const keepAtPin = () => {
      if (pin === null) return;
      const content = scroller.firstElementChild as HTMLElement | null;
      if (content) content.style.minHeight = `${pin + scroller.clientHeight}px`;
      if (Math.abs(scroller.scrollTop - pin) >= 0.5) scroller.scrollTop = pin;
      mark();
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!isSearchField(e.target, bar)) return;
      bar.setAttribute("data-searching", "");
      measure();
      if (pin === null || pin <= 0 || scroller.scrollTop >= pin - 0.5) return;
      const content = scroller.firstElementChild as HTMLElement | null;
      if (content && scroller.scrollHeight - scroller.clientHeight < pin - 1) {
        content.style.minHeight = `${pin + scroller.clientHeight}px`;
      }
      cancelAnim();
      animating = true;
      cancelAnim = smoothTo(scroller, pin, () => {
        animating = false;
        holdShortPage();
        mark();
      });
    };

    const onFocusOut = (e: FocusEvent) => {
      if (isSearchField(e.target, bar)) {
        bar.removeAttribute("data-searching");
      }
    };

    // Reads layout and updates state only: never writes scrollTop (#193).
    const onScroll = () => {
      // Right after new results while stuck, a jump above the pin that no user input caused is the router scrolling the
      // changed route into view (Next does on a history write): put the bar back.
      if (pin !== null && performance.now() < holdUntil && scroller.scrollTop < pin - 1) {
        keepAtPin();
        return;
      }
      if (scroller.scrollTop === 0) measure();
      holdShortPage();
      mark();
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("focusout", onFocusOut);
    scroller.addEventListener("scroll", onScroll, { passive: true });

    // New results (a filter, the sort or the search changed, all written to the URL, or typed in the bar) while stuck:
    // they start right under the bar, which stays stuck. Once the list has rendered; never answers a scroll event.
    let resetRaf = 0;
    const toPin = () => {
      if (pin === null || pin <= 0 || scroller.scrollTop < pin - 1 || animating) return;
      holdUntil = performance.now() + HOLD_AFTER_CHANGE_MS;
      cancelAnimationFrame(resetRaf);
      resetRaf = requestAnimationFrame(() => {
        resetRaf = requestAnimationFrame(keepAtPin);
      });
    };
    // opening or closing a record or switching a tab writes the URL too, but the results are the same: leave the scroll
    let results = resultsSearch();
    const unsubscribeUrl = subscribeUrl(() => {
      const next = resultsSearch();
      if (next === results) return;
      results = next;
      toPin();
    });
    bar.addEventListener("input", toPin);
    // the user's own scrolling ends the hold at once
    const release = () => {
      holdUntil = 0;
    };
    const INPUTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    for (const t of INPUTS) scroller.addEventListener(t, release, { passive: true });

    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      measure();
      mark();
    });
    ro?.observe(scroller);
    if (scroller.firstElementChild) ro?.observe(scroller.firstElementChild);

    measure();
    mark();

    return () => {
      ro?.disconnect();
      cancelAnim();
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("focusout", onFocusOut);
      scroller.removeEventListener("scroll", onScroll);
      unsubscribeUrl();
      for (const t of INPUTS) scroller.removeEventListener(t, release);
      bar.removeEventListener("input", toPin);
      cancelAnimationFrame(resetRaf);
      scroller.removeAttribute("data-sticky-host");
      scroller.style.removeProperty("--sticky-pin");
      scroller.style.removeProperty("--sticky-view");
      scroller.style.removeProperty("--semi-sticky-head");
      bar.removeAttribute("data-stuck");
      bar.removeAttribute("data-searching");
      (scroller.firstElementChild as HTMLElement | null)?.style.removeProperty("min-height");
    };
  }, [barRef, enabled]);
}
