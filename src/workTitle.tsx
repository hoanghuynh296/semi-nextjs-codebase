"use client";

// Internal (not exported from index): the h1 of a work page, shared by PageTitle and SubpageToolbar (#242). A long title of
// plain text takes a second line; past two the toggle of Modal and Drawer titles shows it in full. Any other title keeps
// one line, cut, as on 1.4. Decided from the React children, so the server HTML is final. Not used by DetailOverlay,
// ReaderHeader or AppHeader: their titles have rows and rules of their own.
import React, { useId } from "react";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { isPlainText } from "./buttonText";
import { PAGE_TITLE_LINE, PAGE_TITLE_TEXT } from "./pageTitleText";
import { cn } from "../styles/utils";

/**
 * Whether the text has more than its two lines, as if the toggle were not there: the toggle takes 28px, so a title that
 * fits again only without it would keep it. Put back before the frame is drawn; nothing here changes what the answer
 * is read from, so the observers settle.
 */
function measure(h1: HTMLElement): boolean {
  const toggle = h1.nextElementSibling as HTMLElement | null;
  if (toggle) toggle.style.position = "absolute"; // out of the row, still focused
  const shown = h1.clientHeight;
  h1.style.webkitLineClamp = "9999";
  const all = h1.clientHeight;
  h1.style.webkitLineClamp = "";
  if (toggle) toggle.style.position = "";
  return all > shown + 1;
}

type WorkTitleProps = {
  title: React.ReactNode;
  /** In a sticky row: an expanded title scrolls past 40% of the screen instead of covering the page. */
  sticky?: boolean;
  /** Layout of the heading in its parent (with the toggle, when it is plain text). */
  className?: string;
  /** More of it, for plain text only. */
  textClassName?: string;
};

export function WorkTitle(props: WorkTitleProps) {
  return isPlainText(props.title) ? <TextTitle {...props} /> : <h1 className={cn(props.className, PAGE_TITLE_LINE)}>{props.title}</h1>;
}

function TextTitle({ title, sticky = false, className, textClassName }: WorkTitleProps) {
  const id = useId();
  const clamp = useClampToggle<HTMLHeadingElement>(typeof title === "string" ? title : null, measure);
  const scrolls = sticky && clamp.expanded;
  return (
    <div data-work-title="" className={cn("flex items-start gap-1 min-w-0", className, textClassName)}>
      <h1
        ref={clamp.ref}
        id={id}
        tabIndex={scrolls ? 0 : undefined}
        className={cn(
          "min-w-0 flex-auto",
          PAGE_TITLE_TEXT,
          clamp.expanded ? "semi-marks" : "line-clamp-2 text-ellipsis semi-marks",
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
