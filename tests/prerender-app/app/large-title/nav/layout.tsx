"use client";

// #246: the shell stays, the pages change under it.
import { usePathname } from "next/navigation";
import "../large-title.css";
import { AppShell } from "../../../../../src/AppShell";

const NAME: Record<string, string> = { a: "Trang A", b: "Trang B", plain: "Trang thường" };

export default function NavLayout({ children }: { children: React.ReactNode }) {
  const id = usePathname().split("/").filter(Boolean).pop()!;
  return (
    <AppShell
      productName="Semi"
      sections={[{ items: Object.entries(NAME).map(([k, label]) => ({ id: k, label, href: `/large-title/nav/${k}` })) }]}
      activeId={id}
      header={{ crumbs: [{ label: "Nhóm", href: "#g" }, { label: NAME[id] }] }}
    >
      {children}
    </AppShell>
  );
}
