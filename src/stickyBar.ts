"use client";

// StickyContextBar (#150, SPEC §6): the bar is position: sticky in one native scroller (the content card), with a
// ListReader under it too (its list flows in that scroller, its reader is a sticky panel beside it, styles/base-global.css).
// The browser scrolls and sticks natively (wheel, trackpad, touch, momentum); this hook takes over only an upward wheel while stuck (onWheel). It writes
// scrollTop in two cases only: to hold the bar at the pin on an upward mouse-wheel or keyboard scroll (owner rules 2 and 3,
// below), never during touch, momentum or a scrollbar drag (those rely on native sticky alone, #193), and the focus pin. It:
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
/** The hold at the pin ends after this long without a scroll or input. */
const HOLD_QUIET_MS = 120;
/** `scrollend` ends the hold early only when no scroll or input happened for this long (our own write fires one too). */
const SCROLLEND_QUIET_MS = 60;
/** A pause this long between wheel events starts a new gesture. */
const WHEEL_GESTURE_GAP_MS = 200;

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

    /** The box that gets the min-height: the scroller's child that holds the bar (the content column in AppShell), or,
     * when the bar is itself a child of the scroller, the last child (the list): never the title row above the bar. */
    let filled: HTMLElement | null = null;
    const fillTarget = (): HTMLElement | null => {
      let el: HTMLElement = bar;
      while (el.parentElement && el.parentElement !== scroller) el = el.parentElement;
      const t = el === bar ? (scroller.lastElementChild as HTMLElement | null) : el;
      return t === bar ? null : t;
    };
    /** Min-height that keeps the page pin + view tall, counted from where the box starts in the scroller. */
    const fillHeight = (t: HTMLElement) => {
      const offset = t.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - scroller.clientTop;
      return `${Math.max(0, Math.ceil((pin ?? 0) + scroller.clientHeight - offset))}px`;
    };
    const setFill = (min: string | null) => {
      const t = fillTarget();
      if (filled && filled !== t) filled.style.removeProperty("min-height");
      filled = t;
      if (!t) return;
      if (min === null) {
        if (t.style.minHeight) t.style.removeProperty("min-height");
      } else if (t.style.minHeight !== min) t.style.minHeight = min;
    };

    const measure = () => {
      setVar("--sticky-view", `${scroller.clientHeight}px`);
      const stickyTop = getStickyTop();
      // where a sticky table header sits: under the stuck bar
      setVar("--semi-sticky-head", `${Math.round(stickyTop + bar.offsetHeight)}px`);
      const top = bar.getBoundingClientRect().top - stickEdge(scroller);
      // While stuck at the top of the scroller, keep the last natural offset so pin never collapses to 0.
      if (scroller.scrollTop > 0 && top <= stickyTop + 0.5 && pin !== null) return;
      if (pin === null && scroller.scrollTop > 0 && top <= stickyTop + 0.5) {
        // first measure while already stuck: read the natural offset with the bar unstuck for one layout pass
        const prev = bar.style.position;
        bar.style.position = "relative";
        const natural = bar.getBoundingClientRect().top - stickEdge(scroller) + scroller.scrollTop;
        bar.style.position = prev;
        pin = Math.max(0, Math.round(natural));
      } else {
        pin = Math.max(0, Math.round(top + scroller.scrollTop - stickyTop));
      }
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
      const content = fillTarget();
      if (!content) return;
      // While stuck the page is always at least pin + view tall, set before any change of results: fewer results, an
      // empty state or a skeleton then never shorten the range under the pin, so the browser never clamps it unstuck.
      if (scroller.scrollTop >= pin - 1) {
        setFill(fillHeight(content));
      } else if (content.style.minHeight) {
        setFill(null);
      }
    };

    /** Until when a jump above the pin is undone (new results while stuck); user input clears it. */
    let holdUntil = 0;
    /** Stuck, with the results starting right under the bar. */
    const keepAtPin = () => {
      if (pin === null) return;
      const content = fillTarget();
      if (content) setFill(fillHeight(content));
      if (Math.abs(scroller.scrollTop - pin) >= 0.5) scroller.scrollTop = pin;
      mark();
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!isSearchField(e.target, bar)) return;
      bar.setAttribute("data-searching", "");
      measure();
      if (pin === null || pin <= 0 || scroller.scrollTop >= pin - 0.5) return;
      const content = fillTarget();
      if (content && scroller.scrollHeight - scroller.clientHeight < pin - 1) setFill(fillHeight(content));
      cancelAnim();
      animating = true;
      cancelAnim = smoothTo(scroller, pin, () => {
        animating = false;
        lastTop = scroller.scrollTop;
        spent = true; // arrived at the pin by the focus pin: the first upward scroll releases, it is not held
        holdShortPage();
        mark();
      });
    };

    const onFocusOut = (e: FocusEvent) => {
      if (isSearchField(e.target, bar)) {
        bar.removeAttribute("data-searching");
      }
    };

    // Hold at the pin (owner rules 2 and 3): a scroll that comes down through the pin is held at it until it stops
    // (`scrollend`, or 120ms without a scroll event where unsupported); the next scroll up then releases the bar.
    let lastTop = scroller.scrollTop;
    let holding = false;
    let spent = false;
    let holdTimer = 0;
    // the hold ends after a quiet period: 120ms without a scroll, wheel, key or touch input (`scrollend` fires per wheel tick
    // and after our own write, so it only shortens the wait once the quiet has begun)
    let lastActivity = 0;
    let touching = false;
    let pointerDown = false;
    const endHold = () => {
      window.clearTimeout(holdTimer);
      if (!holding) return;
      holding = false;
      spent = true;
    };
    const rearm = () => {
      lastActivity = performance.now();
      if (!holding) return;
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(endHold, HOLD_QUIET_MS);
    };
    const onScrollEnd = () => {
      if (performance.now() - lastActivity >= SCROLLEND_QUIET_MS) endHold();
    };
    // touch (and its momentum, until a wheel or key) and a pressed pointer (scrollbar drag): native sticky only
    const onTouch = () => { touching = true; holding = false; window.clearTimeout(holdTimer); };
    const onMouseInput = () => { touching = false; rearm(); };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      touching = false;
      pointerDown = true;
      holding = false;
      window.clearTimeout(holdTimer);
    };
    const onPointerUp = () => { pointerDown = false; };
    const holdAtPin = () => {
      const top = scroller.scrollTop;
      const before = lastTop;
      lastTop = top;
      if (pin === null || pin <= 0 || animating || touching || pointerDown) return false;
      if (top > pin + 1) spent = false;
      if (top >= pin - 0.5) return false;
      if (!holding) {
        if (spent || before < pin - 0.5 || top >= before) return false;
        holding = true;
      }
      rearm();
      lastTop = pin;
      scroller.scrollTop = pin;
      return true;
    };
    scroller.addEventListener("scrollend", onScrollEnd);
    // The compositor paints a native scroll before our scroll handler can clamp it, so a hard flick up showed the title
    // above the pin for a frame and then pulled back. So while stuck (at or below the pin) an upward wheel is applied
    // here, on the main thread, by the delta: native scrolling never runs for it, nothing paints above the pin and
    // nothing fights the compositor. Preventing the first event of a trackpad sequence keeps its momentum events
    // cancelable, so the whole flick is ours; it stops at the pin and the next scroll up (after the quiet) is native.
    /** The nearest scrollable box between the wheel target and the page scroller (a reader beside a list), if any. */
    const innerScrollerAbove = (target: EventTarget | null): HTMLElement | null => {
      let el = target instanceof Element ? target : null;
      while (el && el !== scroller) {
        const oy = getComputedStyle(el).overflowY;
        if (el instanceof HTMLElement && (oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
        el = el.parentElement;
      }
      return null;
    };
    // A gesture belongs to one scroller from its first event to the pause after its last (like the browser's own latching):
    // started over an inner scroller that can still go up, it stays there, at its top and beyond; the page only gets a
    // gesture that starts with the inner scroller at its top (or over no inner scroller).
    let lastWheel = 0;
    let latchedInner = false;
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      const fresh = now - lastWheel > WHEEL_GESTURE_GAP_MS;
      lastWheel = now;
      onMouseInput();
      const inner = innerScrollerAbove(e.target);
      if (fresh) latchedInner = !!inner && e.deltaY < 0 && inner.scrollTop > 0;
      if (latchedInner) return;
      if (pin === null || pin <= 0 || animating || touching || pointerDown || e.ctrlKey || !e.cancelable) return;
      if (e.deltaY >= 0 || (e.deltaX !== 0 && Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
      const cur = scroller.scrollTop;
      if (cur < pin - 0.5) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? scroller.clientHeight : 1;
      const delta = e.deltaY * unit;
      if (spent && cur <= pin + 1) {
        // released at the pin: a gesture over an inner scroller at its top is ours (no native chaining)
        if (inner) {
          e.preventDefault();
          lastTop = Math.max(0, cur + delta);
          scroller.scrollTop = lastTop;
        }
        return;
      }
      const next = Math.max(pin, cur + delta);
      e.preventDefault();
      if (next <= pin + 0.5) {
        holding = true;
        spent = false;
      }
      lastTop = next;
      scroller.scrollTop = next;
      if (holding) rearm();
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });
    scroller.addEventListener("keydown", onMouseInput, { passive: true });
    scroller.addEventListener("touchstart", onTouch, { passive: true });
    scroller.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    // Writes scrollTop only to hold the bar at the pin on an upward scroll that would cross it.
    const onScroll = () => {
      if (holdAtPin()) {
        mark();
        return;
      }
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
    const target = fillTarget();
    if (target && target !== scroller.firstElementChild) ro?.observe(target);

    measure();
    mark();

    return () => {
      ro?.disconnect();
      cancelAnim();
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("focusout", onFocusOut);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("scrollend", onScrollEnd);
      scroller.removeEventListener("wheel", onWheel);
      scroller.removeEventListener("keydown", onMouseInput);
      scroller.removeEventListener("touchstart", onTouch);
      scroller.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.clearTimeout(holdTimer);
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
      filled?.style.removeProperty("min-height");
    };
  }, [barRef, enabled]);
}
