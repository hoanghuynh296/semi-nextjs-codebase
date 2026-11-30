import type { Metadata } from "next";
import { LargeTitleDraft } from "./Draft";

/** Draft of #246, linked from no menu. */
export const metadata: Metadata = { title: "Large title draft · Semi Design System", robots: { index: false, follow: false } };

export default function LargeTitleLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LargeTitleDraft />
      {children}
    </>
  );
}
