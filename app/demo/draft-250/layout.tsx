import type { Metadata } from "next";
import { Draft250Demo } from "./Draft250Demo";

/** Draft of #250. No menu links here. */
export const metadata: Metadata = { title: "Bản nháp #250 · Semi Design System", robots: { index: false, follow: false } };

export default function Draft250Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Draft250Demo />
      {children}
    </>
  );
}
