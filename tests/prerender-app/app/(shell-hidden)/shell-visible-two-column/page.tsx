"use client";

import { Page, SubNav } from "../../../../../src/Page";

// #343: a visible two-column Page keeps the shell card transparent.
export default function VisibleTwoColumn() {
  return (
    <Page layout="two-column" title="Two columns" subNav={<SubNav sections={[{ items: [{ id: "a", label: "A", href: "/shell-visible-two-column" }] }]} activeId="a" />}>
      Two columns
    </Page>
  );
}
