"use client";

// The shell with what no docs page shows (#249): nav rows with a control in `right` (a link row and a button row), a
// collapsible section, a mega menu, the marketing nav with a plain link, and a
// carousel of 12 slides.
import { useState } from "react";
import { AppShell, Carousel, NavigationMenu } from "@semi/ui";
import "./text-size.css";

export default function TextSizeShell() {
  const [pins, setPins] = useState(0);
  const pin = (label: string) => (
    <button
      type="button"
      aria-label={label}
      className="size-6"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPins((n) => n + 1);
      }}
    >
      ★
    </button>
  );
  return (
    <AppShell
      productName="Text size"
      sections={[
        {
          items: [
            { id: "link", label: "Link row", icon: "bag", href: "/text-size?to=link", right: pin("Pin link") },
            { id: "button", label: "Button row", icon: "box", right: pin("Pin button") },
            {
              id: "mega",
              label: "Catalog",
              icon: "grid",
              mega: {
                columns: [{ title: "Products", items: [{ id: "p", label: "Printers", icon: "printer", href: "/text-size?to=p" }, { id: "q", label: "Filament", href: "/text-size?to=q", hint: "PLA, PETG" }, { id: "r", label: "Parts", href: "/text-size?to=r", isNew: true }] }],
                seeAll: { href: "/text-size?to=all" },
              },
            },
          ],
        },
        { label: "More", collapsible: true, items: [{ id: "late", label: "Late", icon: "clock", href: "/text-size?to=late" }] },
      ]}
      activeId="link"
      mainAction={{ label: "Create", items: [{ label: "Order", onSelect: () => {} }] }}
      tools={[{ id: "help", label: "Help", icon: "info", onClick: () => {} }]}
    >
      <output data-testid="pins">{pins}</output>
      <NavigationMenu label="Site" items={[{ label: "Products", links: [{ href: "/text-size?to=a", label: "Printers", icon: "printer" }] }, { label: "Prices", href: "/text-size?to=prices" }]} />
      <Carousel label="Photos">{Array.from({ length: 12 }, (_, i) => <div key={i} className="h-20 bg-tint">{i + 1}</div>)}</Carousel>
    </AppShell>
  );
}
