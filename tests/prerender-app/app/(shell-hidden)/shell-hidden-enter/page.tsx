"use client";

import { Activity, useEffect, useState } from "react";
import { Page } from "../../../../../src/Page";
import { PageEnter } from "../../../../../src/PageEnter";

// #343: the hidden Page sits inside PageEnter (container > [data-motion-enter] > Page); the wrapper is what Activity hides.
export default function HiddenEnter() {
  const [mode, setMode] = useState<"visible" | "hidden">("visible");
  useEffect(() => setMode("hidden"), []);
  return (
    <>
      <Activity mode={mode}>
        <PageEnter>
          <Page title="Hidden page">Hidden</Page>
        </PageEnter>
      </Activity>
      <div data-testid="plain-view">Plain view</div>
    </>
  );
}
