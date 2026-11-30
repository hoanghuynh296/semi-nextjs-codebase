"use client";

// Internal (not exported from index): resting heights of `Drawer side="bottom"` below `sm` (#247 draft). Heights are
// CSS (`.semi-sheet`, base-global.css); a drag writes inline height / transform and lets CSS settle it.
import type React from "react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { flushSync } from "react-dom";
import { keyboardInset } from "./formGuard";

export type DrawerDetent = "medium" | "large";

const PHONE = "(max-width: 639.98px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** Below `sm`, where detents apply. */
export const useSheetWidth = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);

/** The on-screen keyboard while focus is in the sheet: how much it covers and how much stays visible. */
export function useSheetKeyboard(ref: RefObject<HTMLElement | null>, active: boolean) {
  const [kb, setKb] = useState<{ inset: number; visible: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      const inset = ref.current?.contains(document.activeElement) ? keyboardInset(vv, window.innerHeight) : 0;
      setKb((p) => (inset === 0 ? null : p && p.inset === inset && p.visible === vv.height ? p : { inset, visible: vv.height }));
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    document.addEventListener("focusin", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      setKb(null);
    };
  }, [active, ref]);
  return kb;
}

const SLOP = 4; // px before a press becomes a drag
const FLICK = 0.5; // px per ms: goes one stop further in that direction
const CLOSE_WAIT = 250; // a close that goes through the URL or a question first: then the sheet comes back up

export function useSheetDrag({
  panel,
  active,
  detents,
  setDetent,
  onClose,
}: {
  panel: RefObject<HTMLElement | null>;
  active: boolean;
  detents: readonly DrawerDetent[];
  setDetent: (d: DrawerDetent) => void;
  onClose: () => void;
}) {
  const dragged = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      stop.current?.();
      clearTimeout(timer.current);
    },
    [active],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const el = panel.current;
      if (!active || !el || stop.current || e.button !== 0 || !e.isPrimary) return;
      if ((e.target as Element).closest("a,input,button:not([data-sheet-grabber]),[data-sheet-nodrag]")) return;
      dragged.current = false;
      clearTimeout(timer.current);
      const id = e.pointerId;
      const startY = e.clientY;
      const startH = el.getBoundingClientRect().height;
      // [closed, …resting heights]; with the keyboard open there is one height
      const heights = el.hasAttribute("data-keyboard")
        ? [{ h: startH, d: null as DrawerDetent | null }]
        : detents.map((d) => ({ h: el.parentElement!.querySelector<HTMLElement>(`[data-sheet-probe="${d}"]`)!.offsetHeight, d: d as DrawerDetent | null }));
      const min = heights[0].h;
      const max = heights[heights.length - 1].h;
      let moved = false;
      let now = startH;
      let lastY = startY;
      let lastT = e.timeStamp;
      let v = 0;
      const clear = () => {
        el.removeAttribute("data-dragging");
        el.style.height = "";
        el.style.transform = "";
      };
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        if (!moved) {
          if (Math.abs(ev.clientY - startY) < SLOP) return;
          moved = dragged.current = true;
          el.setAttribute("data-dragging", "");
        }
        const dt = ev.timeStamp - lastT;
        if (dt > 0) v = 0.6 * ((ev.clientY - lastY) / dt) + 0.4 * v;
        lastY = ev.clientY;
        lastT = ev.timeStamp;
        now = Math.min(max, Math.max(0, startH + startY - ev.clientY));
        el.style.height = `${Math.max(min, now)}px`;
        el.style.transform = now < min ? `translateY(${min - now}px)` : "";
      };
      const end = (ev: PointerEvent, cancelled = false) => {
        if (ev.pointerId !== id) return;
        stop.current?.();
        if (!moved) return;
        // the click that follows a mouse drag is not a press on the grabber
        setTimeout(() => (dragged.current = false), 0);
        if (cancelled) return clear();
        if (ev.timeStamp - lastT > 100) v = 0; // held still before letting go
        const stops = [{ h: 0, d: null as DrawerDetent | null }, ...heights];
        let target = stops.reduce((a, b) => (Math.abs(b.h - now) < Math.abs(a.h - now) ? b : a));
        if (v > FLICK) target = [...stops].reverse().find((s) => s.h < now) ?? stops[0];
        else if (v < -FLICK) target = stops.find((s) => s.h > now) ?? stops[stops.length - 1];
        if (target.h === 0) {
          // stay under the finger: the closing animation starts here; if the app keeps the sheet open, come back up
          timer.current = setTimeout(clear, CLOSE_WAIT);
          onClose();
          return;
        }
        if (target.d) flushSync(() => setDetent(target.d!));
        clear();
      };
      const cancel = (ev: PointerEvent) => end(ev, true);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", cancel);
      stop.current = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", cancel);
        stop.current = null;
      };
    },
    [active, panel, detents, setDetent, onClose],
  );
  /** True for the click a drag ends with. */
  const wasDrag = () => dragged.current;
  return { onPointerDown, wasDrag };
}
