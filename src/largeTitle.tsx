"use client";

// A large page title that collapses into the top bar on touch (#246). The page's h1 is the only heading; the bar draws an
// aria-hidden copy of its text that fades in (opacity only) once the h1 has gone under the bar. The two meet in a scope:
// AppShell has one, a frame of its own wraps its bar and page in `LargeTitleScope`.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "../styles/utils";

/** The condition of `semi-large:` (styles/base-global.css). */
const LARGE_TITLE_QUERY = "(width < 64rem), (pointer: coarse)";
/** The bar takes over while the last strip of the heading (under its baseline) still shows. */
const EARLY_PX = 8;

/** What the bar draws (internal). `null`: no large title on screen, also on desktop and in the server HTML. */
export type LargeTitleState = {
  /** The bar's copy. */
  text: string;
  /** The heading's own text. */
  heading: string;
  /** The heading has gone under the bar. */
  collapsed: boolean;
} | null;

class LargeTitleStore {
  bar: HTMLElement | null = null;
  private state: LargeTitleState = null;
  /** The large titles on screen, oldest first: the newest has the bar, and when it goes the one before has it again. */
  private titles = new Map<object, NonNullable<LargeTitleState>>();
  private subs = new Set<() => void>();
  private watchers = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  get = () => this.state;
  put(owner: object, next: LargeTitleState) {
    if (next) this.titles.set(owner, next);
    else this.titles.delete(owner);
    const top = [...this.titles.values()].pop() ?? null;
    const now = this.state;
    if (now === top || (now && top && now.text === top.text && now.heading === top.heading && now.collapsed === top.collapsed)) return;
    this.state = top;
    this.subs.forEach((fn) => fn());
  }
  setBar = (el: HTMLElement | null) => {
    if (!el) return;
    this.bar = el;
    this.watchers.forEach((fn) => fn());
    return () => {
      if (this.bar === el) this.bar = null;
    };
  };
  onBar(fn: () => void) {
    this.watchers.add(fn);
    return () => void this.watchers.delete(fn);
  }
}

const Ctx = createContext<LargeTitleStore | null>(null);

/**
 * Joins a `RouteHeader` and the page under it, so a `largeTitle` collapses into that bar. `AppShell` has one; only a
 * frame that composes its own column (a sticky RouteHeader over the document scroller) needs it. Adds no element.
 */
export function LargeTitleScope({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => new LargeTitleStore());
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

const noSub = () => () => {};
const none = () => null;

/** The bar's side: what to draw, and the ref of the bar's element. */
export function useLargeTitleBar() {
  const store = useContext(Ctx);
  return { large: useSyncExternalStore<LargeTitleState>(store?.subscribe ?? noSub, store?.get ?? none, none), barRef: store?.setBar };
}

const plain = (s: string) => s.replace(/\s+/g, " ").trim();
/** Whether a crumb says the same as the large title below it. */
export const repeatsTitle = (label: string, large: LargeTitleState) => !!large && (plain(label) === large.heading || plain(label) === large.text);

/**
 * The page's side: a ref for the one heading, which is watched and reported to the bar. `text` is the bar's copy;
 * without it the heading's own text. On desktop nothing is observed and nothing is reported.
 */
export function useLargeTitle(enabled: boolean, text?: string) {
  const store = useContext(Ctx);
  const label = useRef(text);
  const report = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    label.current = text;
    report.current?.();
  }, [text]);
  useEffect(() => {
    if (enabled && !store && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui largeTitle: no bar to collapse into. Use it inside AppShell (with its route header), or wrap your RouteHeader and page in <LargeTitleScope>.");
  }, [enabled, store]);

  return useCallback(
    (el: HTMLElement | null) => {
      if (!enabled || !store || !el) return;
      const owner = {};
      const mq = window.matchMedia(LARGE_TITLE_QUERY);
      let io: IntersectionObserver | null = null;
      let cover = 0;
      let collapsed = false;

      const put = () => {
        const heading = plain(el.textContent ?? "");
        const copy = plain(label.current ?? "") || heading;
        // not on desktop, not a heading that is not drawn, not one in a dialog of its own (the bar is behind it)
        const on = mq.matches && copy && el.getClientRects().length > 0 && el.closest('[role="dialog"]') === (store.bar ?? el).closest('[role="dialog"]');
        store.put(owner, on ? { text: copy, heading, collapsed } : null);
      };
      /** False when the observer was made anew: its first answer comes next. */
      const watch = () => {
        put();
        if (!mq.matches) {
          io?.disconnect();
          io = null;
          collapsed = false;
          return false;
        }
        // how much of the screen's top the bar covers now (a sticky bar may first scroll up to it)
        const next = Math.max(0, Math.ceil(store.bar?.getBoundingClientRect().bottom ?? 0)) + EARLY_PX;
        if (io && next === cover) return true;
        io?.disconnect();
        cover = next;
        // the window, whatever scrolls: what a scroller cuts off does not intersect it either
        io = new IntersectionObserver(
          (entries) => {
            if (!watch()) return;
            const { isIntersecting, boundingClientRect: box, rootBounds } = entries[entries.length - 1];
            collapsed = !isIntersecting && box.height > 0 && !!rootBounds && box.top < rootBounds.top + rootBounds.height / 2; // above, not further down
            put();
          },
          { root: document, rootMargin: `-${cover}px 0px 0px 0px` },
        );
        io.observe(el);
        return false;
      };
      const onChange = () => void watch();

      report.current = put;
      onChange();
      // a rotation, a split view, another text size or title: the bar's height, the heading's lines, its text
      const ro = new ResizeObserver(onChange);
      ro.observe(el);
      ro.observe(document.documentElement);
      const mo = new MutationObserver(put);
      mo.observe(el, { childList: true, characterData: true, subtree: true });
      mq.addEventListener("change", onChange);
      const off = store.onBar(onChange);
      return () => {
        off();
        mq.removeEventListener("change", onChange);
        ro.disconnect();
        mo.disconnect();
        io?.disconnect();
        io = null;
        if (report.current === put) report.current = null;
        store.put(owner, null);
      };
    },
    [enabled, store],
  );
}

/** The bar's copy of the title: one line, cut with an ellipsis, out of the accessibility tree; only its opacity changes. */
export function BarTitle({ large, className }: { large: NonNullable<LargeTitleState>; className?: string }) {
  return (
    <span
      aria-hidden
      data-bar-title=""
      className={cn(
        "flex items-center min-w-0 text-lead font-medium text-strong pointer-events-none motion-safe:transition-opacity motion-safe:duration-150",
        large.collapsed ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      <span className="min-w-0 truncate semi-marks">{large.text}</span>
    </span>
  );
}
