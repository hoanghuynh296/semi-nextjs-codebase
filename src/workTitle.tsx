"use client";

// Internal (not exported from index): the h1 of a work page, shared by PageTitle and SubpageToolbar (#242). A long title
// takes a second line; past two the toggle of Modal and Drawer titles shows it in full. Two lines is for text: a node's boxes stay whole. Not used by DetailOverlay,
// ReaderHeader or AppHeader: their titles have rows and rules of their own.
import React, { useId } from "react";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { PAGE_TITLE_TEXT } from "./pageTitleText";
import { cn } from "../styles/utils";

// The clamp counts the lines of the heading's own text. A node's boxes keep their size: a block (content-start makes it a
// formatting context of its own, its lines are not the heading's; nothing on inline text), a flex box, a picture. So does
// a title with line breaks of its own.
const NODE = "**:content-start has-[br]:line-clamp-none";

/**
 * Whether the text has more than its two lines, as if the toggle were not there: the toggle takes 28px, so a title that
 * fits again only without it would keep it. Put back before the frame is drawn; nothing here changes what the answer
 * is read from, so the observers settle.
 */
function moreThanTwoLines(h1: HTMLElement): boolean {
  const toggle = h1.nextElementSibling as HTMLElement | null;
  if (toggle) toggle.style.position = "absolute"; // out of the row, still focused
  const shown = h1.clientHeight;
  h1.style.webkitLineClamp = "9999";
  const all = h1.clientHeight;
  h1.style.webkitLineClamp = "";
  if (toggle) toggle.style.position = "";
  return all > shown + 1;
}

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
  const clamp = useClampToggle<HTMLHeadingElement>(typeof title === "string" ? title : null, moreThanTwoLines);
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
          clamp.expanded ? "semi-marks" : cn("line-clamp-2 text-ellipsis semi-marks", typeof title !== "string" && NODE),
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
