"use client";

// The frame of a large title (#246): see largeTitle.tsx.
import React, { useState } from "react";
import { LargeTitleContext, LargeTitleStore } from "./largeTitle";

/**
 * Joins a `RouteHeader` and the page under it, so a `largeTitle` collapses into that bar. `AppShell` has one; only a
 * frame that composes its own column (a sticky `RouteHeader` over the document scroller) needs it. Adds no element.
 */
export function LargeTitleScope({ children }: {
  /** The bar and the page. */
  children: React.ReactNode;
}) {
  const [store] = useState(() => new LargeTitleStore());
  return <LargeTitleContext.Provider value={store}>{children}</LargeTitleContext.Provider>;
}
