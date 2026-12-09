"use client";

import { Activity, useEffect, useState } from "react";
import { Page } from "../../../../../src/Page";

// #343: Next 16 `cacheComponents` keeps the previous route mounted but hidden (Activity, display: none). A hidden `Page`
// beside this visible plain view must not strip the shell container's padding (control: /shell-plain-view).
export default function HiddenPageProbe() {
  // a hidden Activity renders nothing on first mount: show the Page, then hide it as a navigation away does
  const [mode, setMode] = useState<"visible" | "hidden">("visible");
  useEffect(() => setMode("hidden"), []);
  return (
    <>
      <Activity mode={mode}>
        <Page title="Hidden page">Hidden</Page>
      </Activity>
      <div data-testid="plain-view">Plain view</div>
    </>
  );
}
