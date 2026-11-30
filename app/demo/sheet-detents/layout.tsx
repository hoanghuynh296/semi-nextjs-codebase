import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sheet detents draft · Semi Design System", robots: { index: false, follow: false } };

/** ds#247 draft: every state of the bottom sheet detents. No menu links here. */
export default function SheetDetentsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
