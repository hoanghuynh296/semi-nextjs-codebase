"use client";

// StickyContextBar (#150, SPEC §6): the bar is position: sticky in one native scroller (the content card); this hook only
// measures (--sticky-pin, --semi-sticky-head, data-stuck) and pins on search focus. The wheel and layout-pin rules below
// apply only with a ListReader under the bar (two panels, two scrollers):
// - Pins when the scroller reaches the bar's natural offset (`--sticky-pin`) or when the search text field gets focus
//   (250ms cubic ease-out, instant under reduced motion, cancelled by wheel or touch; works on short lists too).
// - Once pinned (md+), CSS sizes the page container to `var(--sticky-view) + var(--sticky-pin)` so the scroller's
//   exact range is the pin height and the list (or each ListReader panel) is its own `overscroll-behavior: contain`
//   scroller: no wheel clamping on a scrolling document, no `scrollTop` writes per wheel event while scrolling the list.
// - Unpinning requires a NEW upward wheel gesture (> 400ms idle) starting at the pin with the inner list at its top;
//   one upward gesture never unpins, however long, slow or fast (momentum tails, flings, trackpad pauses up to
//   ~350ms), with or without layout-pin (#207).
// - No `scrollTop` write ever answers a non-cancelable wheel event or a scroll event (#193): once the browser has
//   committed a wheel sequence to native (compositor) scrolling, it has already painted the new position, so writing
//   it back shows two positions on alternate frames (the bar and list flicker). Holds are decided on the first,
//   cancelable event of a sequence instead: preventing it keeps the rest of the sequence cancelable.
// - Without layout-pin (below `md`, or a scroller outside AppShell's page structure) the scroller itself runs past the
//   pin, so while the bar must hold, every wheel sequence over the page is driven here from its first, cancelable
//   event (prevented, eased `scrollTop` writes, clamped at the pin): native scrolling never runs, so nothing to fight.
// - Filter, sort, search, selection-mode or data changes never alter pinned/unpinned state.
// - Below `md` (< 768px), the page keeps native scrolling and touch behaviour.
import { useEffect, type RefObject } from "react";
import { subscribeUrl } from "./urlState";

/** Wheel events closer together than this belong to one gesture (including trackpad momentum and the pauses of a
 * slow trackpad scroll, up to ~350ms, #207). A longer rest at the pin is the "stop" after which a new gesture unpins. */
const GESTURE_GAP_MS = 400;
/** Driven gestures ease towards their target: steps up to this many px land at once (trackpad), larger ones (notched
 * mouse wheel) close `DRIVE_EASE` of the remaining distance per frame. */
const DRIVE_SNAP_PX = 40;
const DRIVE_EASE = 0.45;
/** Layout-pin CSS (styles/base.css) applies from md. */
const MD_QUERY = "(min-width: 768px)";
/** Smooth focus-pin duration (ms); instant under `prefers-reduced-motion: reduce`. */
const PIN_SCROLL_MS = 250;
/** After new results while stuck, how long a jump above the pin (the router's scroll reset) is undone. */
const HOLD_AFTER_CHANGE_MS = 1000;

/** Scroll position of the top edge sticky children stick to: the scroller's border + padding (position: sticky
 * keeps `top` inside the padding box edge, so a padded scroller sticks its bar `padding-top` below the border). */
function stickEdge(scroller: HTMLElement): number {
  return scroller.getBoundingClientRect().top + scroller.clientTop + (parseFloat(getComputedStyle(scroller).paddingTop) || 0);
}

function lineHeightDelta(e: WheelEvent): number {
  if (e.deltaMode === 1) return e.deltaY * 16;
  if (e.deltaMode === 2) return e.deltaY * window.innerHeight;
  return e.deltaY;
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

/**
 * Nearest inner scroll container between the wheel target and `scroller`.
 * Matches overflowing `overflow-y: auto|scroll` containers as well as `overscroll-behavior: contain` scroll boxes
 * (e.g. a short `[data-page-body]` or `[data-reader-list]`) so pinning and unpinning behave identically on short lists.
 */
function findInnerScroller(target: EventTarget | null, scroller: HTMLElement): HTMLElement | null {
  let el = target instanceof Element ? target : null;
  while (el && el !== scroller) {
    if (el instanceof HTMLElement) {
      const style = getComputedStyle(el);
      const oy = style.overflowY;
      if (oy === "auto" || oy === "scroll") {
        if (el.scrollHeight > el.clientHeight + 1 || style.overscrollBehaviorY === "contain") {
          return el;
        }
      }
    }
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
 * Attaches layout-pin, wheel gesture, focus-pin and state attributes (`data-stuck`, `data-searching`,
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
    let lastWheel = 0;
    /** Minimum scrollTop allowed for the current wheel gesture: `pin` blocks unpinning, `0` allows unpinning. */
    let floor = 0;
    /** The current gesture is driven here (its first event was prevented) so it can stop exactly at the pin. */
    let driving = false;
    /** The current gesture started at the stop (at the pin, list at its top) going up: the one gesture that unpins. */
    let unpinning = false;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    /** Where the driven gesture is heading, and the frame easing towards it. */
    let driveTarget: number | null = null;
    let driveRaf = 0;
    let driveWrote = 0;
    const md = window.matchMedia?.(MD_QUERY);
    /** Layout-pin is active: the md+ CSS sizes this scroller's AppShell container to view + pin (#207: read the real
     * state, not the range, which equals the pin on short pages without layout-pin too). */
    const layoutPinned = () => !!md?.matches && !!scroller.querySelector(":scope > [data-shell-container]");
    let animating = false;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let cancelAnim: () => void = () => {};

    const endGesture = () => {
      floor = 0;
      driving = false;
      unpinning = false;
    };

    const setVar = (name: string, value: string) => {
      if (scroller.style.getPropertyValue(name) !== value) scroller.style.setProperty(name, value);
    };
    /** Programmatic scroll, only ever called for a cancelable wheel event this handler prevented (or focus-pin). */
    const scrollToY = (to: number) => {
      if (Math.abs(scroller.scrollTop - to) >= 0.5) scroller.scrollTop = to;
    };

    const stopDrive = () => {
      if (driveRaf) cancelAnimationFrame(driveRaf);
      driveRaf = 0;
      driveTarget = null;
    };
    const stepDrive = () => {
      driveRaf = 0;
      if (driveTarget === null) return;
      const y = scroller.scrollTop;
      // Something else moved the scroller (scrollbar, keyboard, focus): let it win.
      if (Math.abs(y - driveWrote) > 1.5) return stopDrive();
      const d = driveTarget - y;
      // Under reduced motion the drive lands at once, like focus-pin.
      const next = reducedMotion?.matches || Math.abs(d) <= DRIVE_SNAP_PX ? driveTarget : y + d * DRIVE_EASE;
      scrollToY(next);
      driveWrote = scroller.scrollTop;
      if (Math.abs(driveTarget - driveWrote) < 0.5) driveTarget = null;
      else driveRaf = requestAnimationFrame(stepDrive);
    };
    /** Moves a driven (prevented) gesture by `dy`, clamped to [floor, range]; eased on the next frames. */
    const driveBy = (dy: number, range: number) => {
      const base = driveTarget ?? scroller.scrollTop;
      driveTarget = Math.min(range, Math.max(floor, base + dy));
      if (driveTarget !== null && !driveRaf) {
        driveWrote = scroller.scrollTop;
        driveRaf = requestAnimationFrame(stepDrive);
      }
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

    const canPin = () => pin !== null && pin > 0 && scroller.scrollHeight - scroller.clientHeight >= pin - 1;

    const onWheel = (e: WheelEvent) => {
      // Only a ListReader under the bar is pinned by layout (two panels, two scrollers): everywhere else the bar is
      // position: sticky in one native scroller, and the wheel is never touched.
      if (!scroller.querySelector("[data-list-reader]")) return;
      if (e.ctrlKey || !canPin() || pin === null) return;
      const now = performance.now();
      const newGesture = now - lastWheel > GESTURE_GAP_MS;
      lastWheel = now;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(endGesture, GESTURE_GAP_MS);

      const dy = lineHeightDelta(e);
      const inner = findInnerScroller(e.target, scroller);
      const y = scroller.scrollTop;
      const range = scroller.scrollHeight - scroller.clientHeight;
      // Layout-pin (md+ in AppShell): the scroller's whole range is the pin, the lists scroll inside it.
      const layout = layoutPinned();

      if (newGesture) {
        const atTop = !inner || inner.scrollTop <= 0;
        // Only a NEW upward gesture starting already pinned with the inner list at its top may unpin. A first event
        // with no vertical part (a trackpad sequence often starts sideways) counts as upward here.
        unpinning = dy <= 0 && atTop && Math.abs(y - pin) <= 0.5;
        floor = y >= pin - 0.5 && !unpinning ? pin : 0;
        // Pinned at the bottom of a layout-pin range, a downward wheel outside the lists scrolls nothing: prevent it so
        // the browser keeps the sequence cancelable and a reversal in the same gesture is held at the pin too.
        if (e.cancelable && layout && dy > 0 && !inner && y >= pin - 0.5) e.preventDefault();
      }

      // A gesture that reaches the pin holds there for the rest of it, also one that started above the pin going down
      // and reverses (#207): only a new gesture after a stop unpins.
      if (!unpinning && floor === 0 && (driveTarget ?? y) >= pin - 0.5) floor = pin;

      if (dy === 0) {
        // Horizontal only, often the first (and so the only cancelable) event of a trackpad sequence. While the bar
        // holds without layout-pin, prevent it and drive the gesture, or its vertical part would run natively past the
        // pin (#207). With layout-pin the overscroll-contained lists hold structurally.
        if (e.cancelable && !layout && floor > 0 && y >= pin - 0.5) {
          e.preventDefault();
          driving = true;
        }
        return;
      }

      if (dy < 0 && inner && inner.scrollTop > 0) {
        // Inner panel is not at its top: let it scroll natively, and lock floor so its momentum tail cannot unpin.
        floor = pin;
        return;
      }

      // The browser already scrolls this sequence natively (its first event was not prevented): any scrollTop write
      // now would land after the compositor painted the native position and flicker (#193). Let it run.
      if (!e.cancelable) return;

      // Without layout-pin, past the pin, the page scroller itself would carry the gesture (and its momentum) across
      // the pin, and a natively scrolled sequence can no longer be held without flicker. So while the bar holds, take
      // every sequence over from its first, cancelable event, in both directions (a downward sequence left native would
      // carry a reversal past the pin): prevented events keep the whole sequence cancelable and native scrolling never
      // runs, so the eased writes in driveBy fight nothing (#207). An inner box that can still scroll keeps the wheel.
      if (
        !driving &&
        !layout &&
        y >= pin - 0.5 &&
        // Down: only while there is room, so a nested scroller at its end still hands the wheel to the page around it.
        (dy > 0 ? y < range - 0.5 : floor > 0) &&
        !(inner && (dy > 0 ? inner.scrollTop + inner.clientHeight < inner.scrollHeight - 1 : inner.scrollTop > 0))
      ) {
        driving = true;
      }
      if (driving) {
        e.preventDefault();
        driveBy(dy, range);
        return;
      }

      if (dy > 0) {
        // Not pinned yet: pin the page first before any inner overscroll-contain panel consumes the wheel.
        if (y < pin - 0.5) {
          e.preventDefault();
          scrollToY(Math.min(pin, y + dy));
        }
        // Once pinned, do nothing — the inner list/reader panel scrolls natively.
        return;
      }

      // Scrolling up (dy < 0).
      if (floor > 0 && y < floor - 0.5) {
        e.preventDefault();
        scrollToY(floor);
        return;
      }

      if (y > pin + 0.5) {
        // Without layout-pin, past the pin: stop cleanly at the pin.
        if (y + dy < pin) {
          e.preventDefault();
          scrollToY(pin);
        }
        return;
      }

      if (Math.abs(y - pin) <= 0.5 && floor > 0) {
        // Held at the pin during momentum / fling.
        e.preventDefault();
        return;
      }

      // Fresh upward gesture at the stop (or already between 0 and pin):
      // Without an inner panel, let the browser's native smooth scrolling handle it.
      // Over an inner panel at top (overscroll-behavior: contain), forward the wheel to unpin the page: the panel
      // cannot chain to the page, and this event is prevented, so nothing scrolls natively meanwhile.
      if (!inner) return;
      e.preventDefault();
      scrollToY(Math.max(0, y + dy));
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
      stopDrive();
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

    scroller.addEventListener("wheel", onWheel, { passive: false });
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
    const unsubscribeUrl = subscribeUrl(toPin);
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
      if (idleTimer) clearTimeout(idleTimer);
      cancelAnim();
      stopDrive();
      scroller.removeEventListener("wheel", onWheel);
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
