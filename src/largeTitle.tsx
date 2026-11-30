"use client";

// DRAFT (#246): a large page title that collapses into the top bar on touch. The page's h1 is the only heading; the bar
// draws an aria-hidden copy that fades in (opacity only) once the h1 has gone under the bar. The two meet in a scope:
// AppShell and DetailOverlay make one, a frame of its own wraps its bar and page in `LargeTitleScope`.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "../styles/utils";

/** The touch condition of `semi-touch:`, without a text size (the `semi-large:` variant in base-global.css). */
export const LARGE_TITLE_QUERY = "(width < 64rem), (pointer: coarse)";
/** The bar takes over while the last strip of the heading (under its baseline) is still there. */
const EARLY_PX = 8;

export interface LargeTitleState {
  /** The text of the bar's copy; null: no large title on screen (also on desktop and before hydration). */
  text: string | null;
  /** The heading is under the bar. */
  collapsed: boolean;
}
const NONE: LargeTitleState = { text: null, collapsed: false };

class LargeTitleStore {
  state = NONE;
  bar: HTMLElement | null = null;
  private owner: object | null = null;
  private subs = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  get = () => this.state;
  /** The newest heading owns the bar; a leaving page cannot clear the one that replaced it. */
  put(owner: object, next: LargeTitleState) {
    if (next.text === null) return;
    if (this.owner === owner && this.state.text === next.text && this.state.collapsed === next.collapsed) return;
    this.owner = owner;
    this.state = next;
    this.subs.forEach((fn) => fn());
  }
  drop(owner: object) {
    if (this.owner !== owner) return;
    this.owner = null;
    this.state = NONE;
    this.subs.forEach((fn) => fn());
  }
}

const Ctx = createContext<LargeTitleStore | null>(null);

/**
 * Joins a bar (`RouteHeader`) and the page under it, so a `PageTitle largeTitle` collapses into that bar. AppShell has
 * one; only a frame that composes its own column (a sticky RouteHeader over the document scroller) needs it.
 */
export function LargeTitleScope({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => new LargeTitleStore());
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

const noSub = () => () => {};
const none = () => NONE;

/** The bar's side: the state to draw and the ref of the bar element. */
export function useLargeTitleBar(): LargeTitleState & { ref: (el: HTMLElement | null) => void } {
  const store = useContext(Ctx);
  const state = useSyncExternalStore(store?.subscribe ?? noSub, store?.get ?? none, none);
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (store) store.bar = el;
    },
    [store],
  );
  return useMemo(() => ({ ...state, ref }), [state, ref]);
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    if (/^(auto|scroll)$/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null; // the document scrolls
}

/**
 * The page's side: watches `el` (the one heading) and tells the bar. `text` is the bar's copy; without it the heading's
 * own text. Nothing runs on desktop: no observer, no state.
 */
export function useLargeTitle(el: HTMLElement | null, enabled: boolean, text?: string) {
  const store = useContext(Ctx);
  const [owner] = useState(() => ({}));
  const collapsed = useRef(false);

  useLayoutEffect(() => {
    if (!enabled || !store || !el) return;
    const mq = window.matchMedia(LARGE_TITLE_QUERY);
    let io: IntersectionObserver | null = null;
    let ioKey = "";
    let ioRoot: HTMLElement | null | undefined;

    const label = () => (text ?? el.textContent ?? "").trim();
    const put = () => {
      // a heading in a dialog of its own does not answer to the bar behind it
      if (store.bar && el.closest('[role="dialog"]') !== store.bar.closest('[role="dialog"]')) return;
      store.put(owner, { text: label() || null, collapsed: collapsed.current });
    };
    const stop = () => {
      io?.disconnect();
      io = null;
      ioKey = "";
      collapsed.current = false;
      store.drop(owner);
    };
    const watch = () => {
      if (!mq.matches) return stop();
      put();
      const root = scrollerOf(el);
      // how much of the scroller's top the bar covers: 0 over a shell's column, its height over the document
      const bar = store.bar?.getBoundingClientRect();
      const top = root ? root.getBoundingClientRect().top : 0;
      const cover = bar ? Math.max(0, Math.ceil(bar.bottom - top)) : 0;
      const key = String(cover);
      if (io && ioRoot === root && ioKey === key) return;
      io?.disconnect();
      ioRoot = root;
      ioKey = key;
      io = new IntersectionObserver(
        ([e]) => {
          const box = e.boundingClientRect;
          collapsed.current = !e.isIntersecting && box.width > 0 && !!e.rootBounds && box.bottom <= e.rootBounds.top + 1;
          put();
        },
        { root: root ?? document, rootMargin: `-${cover + EARLY_PX}px 0px 0px 0px` },
      );
      io.observe(el);
    };

    watch();
    // a rotation, a split view, a text size change, a title that wraps: the scroller or the bar may be another
    const ro = new ResizeObserver(watch);
    ro.observe(el);
    ro.observe(document.documentElement);
    if (store.bar) ro.observe(store.bar);
    const mo = new MutationObserver(put);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    mq.addEventListener("change", watch);
    return () => {
      mq.removeEventListener("change", watch);
      ro.disconnect();
      mo.disconnect();
      stop();
    };
  }, [el, enabled, owner, store, text]);

  const warn = enabled && !store;
  useEffect(() => {
    if (warn && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui largeTitle: no bar to collapse into. Use it inside AppShell (with its route header) or wrap your RouteHeader and page in <LargeTitleScope>.");
  }, [warn]);
}

/** The bar's copy of the title: one line, cut with an ellipsis, out of the accessibility tree, only its opacity changes. */
export function BarTitle({ text, shown, className }: { text: string; shown: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      data-bar-title=""
      data-shown={shown ? "" : undefined}
      className={cn(
        "flex items-center min-w-0 text-lead font-medium text-strong pointer-events-none motion-safe:transition-opacity motion-safe:duration-150",
        shown ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      <span className="block min-w-0 truncate semi-marks">{text}</span>
    </span>
  );
}
