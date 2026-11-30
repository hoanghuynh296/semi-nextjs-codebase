"use client";

// Internal (not exported from index): the h1 of a work page, shared by PageTitle and SubpageToolbar (#242). A long title
// takes a second line; past two the toggle of Modal and Drawer titles shows it in full. Not used by DetailOverlay,
// ReaderHeader or AppHeader: their titles have rows and rules of their own.
import React, { useId } from "react";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { PAGE_TITLE_TEXT } from "./pageTitleText";
import { cn } from "../styles/utils";

export function WorkTitle({
  title,
  sticky = false,
  className,
}: {
  title: React.ReactNode;
  /** In a sticky row: an expanded title scrolls past 40% of the screen instead of covering the page. */
  sticky?: boolean;
  /** Layout of the row that holds the heading and the toggle. */
  className?: string;
}) {
  const id = useId();
  const clamp = useClampToggle<HTMLHeadingElement>(typeof title === "string" ? title : null);
  const scrolls = sticky && clamp.expanded;
  return (
    <div data-work-title="" className={cn("flex items-start gap-1 min-w-0", className)}>
      <h1
        ref={clamp.ref}
        id={id}
        tabIndex={scrolls ? 0 : undefined}
        className={cn(
          "min-w-0 flex-auto",
          PAGE_TITLE_TEXT,
          clamp.expanded ? "semi-marks" : "line-clamp-2 semi-marks max-h-[calc(2lh+0.15em)]", // max-h: a node of boxes has no lines to clamp
          scrolls && "max-h-[40dvh] overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus rounded-control",
        )}
      >
        {title}
      </h1>
      {clamp.cut && (
        // the 44px hit area grows over the heading, not over the row's buttons
        <ClampToggle expanded={clamp.expanded} onToggle={clamp.toggle} controls={id} className="before:left-auto! before:right-0 before:translate-x-0!" />
      )}
    </div>
  );
}
