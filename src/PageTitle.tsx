"use client";

// Page title of the Semi Design System (#149, docs/DESIGN_SYSTEM.md §1, §4a).
// Titles are text-only (no subtitles). On a work page the title is 18 / 400 in the UI sans on the same row as the
// page's main action (`actions`: an inverse or primary Button, optionally a ••• Menu or RefreshButton before it).
// One-column reading pages can opt into `variant="reading"` (display face 44 / 500, text-title-xl).
import React from "react";
import { PAGE_TITLE_READING_TEXT } from "./pageTitleText";
import { WorkTitle } from "./workTitle";
import { cn } from "../styles/utils";

/**
 * The page's heading (`h1`). By default (`variant="work"`) it is 18 / 400 in the UI sans on the same row as `actions`
 * (wrapping only when the row runs out of room). A long title of plain text takes up to two lines; a longer one is
 * clamped, with a toggle beside it that shows it in full. Pass `variant="reading"` on a one-column reading page for the 44 / 500
 * display title (`text-title-xl`). Inside `<Page title={…}>`, `<Page>` owns the spacing below this row.
 */
export function PageTitle({
  title,
  actions,
  variant = "work",
  className = "",
}: {
  /**
   * A work title that is plain text takes two lines at most: a string, a number, fragments of them, and `b`, `strong`,
   * `em`, `i`, `mark`, `span`, `time` without a class or style around them. Any other title (a component such as `Badge`,
   * an element with a class or style, a block, a picture, `br`) keeps one line, cut when it does not fit.
   */
  title: React.ReactNode;
  /**
   * The page's own action at the right end of the title row: one `<Button variant="inverse">` (or `primary` when it is
   * the page's one commit action) with an icon and text, optionally a `RefreshButton` or `•••` `Menu` before it. Leave
   * it out on a page whose `SubpageToolbar` carries the actions.
   */
  actions?: React.ReactNode;
  /**
   * `"work"` (default): 18 / 400 UI sans (`text-figure`), for lists, workspaces and two-column pages.
   * `"reading"`: 44 / 500 display face (`text-title-xl`, lh 1.2, −0.01em), for one-column reading pages only.
   * @default "work"
   */
  variant?: "work" | "reading";
  className?: string;
}) {
  const heading = (layout?: string) =>
    variant === "reading" ? <h1 className={cn(layout, PAGE_TITLE_READING_TEXT)}>{title}</h1> : <WorkTitle title={title} className={layout} textClassName={actions ? "semi-touch:min-w-40" : undefined} />;
  if (!actions) {
    return (
      <div data-semi="PageTitle" className={cn("mb-7 min-w-0", className)}>
        {heading()}
      </div>
    );
  }
  return (
    <div data-semi="PageTitle" className={cn("mb-7 min-w-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2", className)}>
      {heading("min-w-0 flex-1")}
      <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">{actions}</div>
    </div>
  );
}
