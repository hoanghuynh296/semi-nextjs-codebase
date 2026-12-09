"use client";

import React from "react";
import { AppShell } from "../../../../src/AppShell";
import "../text-size/text-size.css";

// A plain AppShell (not flush, no tab harness) for #343: the route view is a direct child of [data-shell-container].
export default function HiddenPageShell({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      productName="Hidden page"
      sections={[{ label: "Workspace", items: [{ id: "home", label: "Home", icon: "bag", href: "/shell-plain-view" }] }]}
      activeId="home"
      header={{ account: { name: "Hoang Huynh", detail: "Owner" } }}
    >
      {children}
    </AppShell>
  );
}
