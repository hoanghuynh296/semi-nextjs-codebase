// Internal (its module is not in index.ts, so it is not public API): the two fades of `SCROLL_EDGE` that Modal, Drawer
// and confirmDialog draw from what `useScrollEdges` reports.
import React from "react";
import type { ScrollEdgeState } from "./scrollEdges";
import { SCROLL_EDGE } from "../styles/surfaces";
import { cn } from "../styles/utils";

/** Placed after the scrolling element inside its `relative` wrapper. */
export function scrollEdgeFades(edges: ScrollEdgeState) {
  return (
    <>
      <span aria-hidden data-scroll-edge="top" data-shown={edges.top || undefined} className={cn(SCROLL_EDGE.top, edges.top ? "opacity-100" : "opacity-0")} />
      <span aria-hidden data-scroll-edge="bottom" data-shown={edges.bottom || undefined} className={cn(SCROLL_EDGE.bottom, edges.bottom ? "opacity-100" : "opacity-0")} />
    </>
  );
}
