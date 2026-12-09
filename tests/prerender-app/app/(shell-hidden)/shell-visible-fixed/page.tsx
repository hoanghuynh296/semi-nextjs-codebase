"use client";

import { Page } from "../../../../../src/Page";

// #343: a visible fixed Page keeps the shell card at overflow hidden.
export default function VisibleFixed() {
  return <Page fixed title="Fixed page">Fixed</Page>;
}
