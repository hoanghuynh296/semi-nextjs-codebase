// Type of a page title (internal, not exported from @semi/ui). WorkTitle draws the work one, for PageTitle and SubpageToolbar:
// PAGE_TITLE_TEXT when it is plain text (it wraps), PAGE_TITLE_LINE when it is anything else (one line, cut; on touch under a text size two).
// 1.0 (#149): a work page's title is 18 / 400 in the UI sans; a one-column reading page can opt into the 44 / 500 display title.
import { WRAP_TOUCH } from "./wrapTouch";
export const PAGE_TITLE_TEXT = "font-sans text-figure font-normal text-strong break-words";
export const PAGE_TITLE_LINE = `font-sans text-figure font-normal text-strong truncate semi-marks ${WRAP_TOUCH}`;
/** The large title at rest, on touch (#246), over one of the two above. Its lines are tight: room for a stacked capital's marks. */
export const LARGE_TITLE_TEXT = "semi-large:text-hero semi-large:pt-[0.2em] semi-large:-mt-[0.2em]";
export const PAGE_TITLE_READING_TEXT = "font-display text-title-xl font-medium text-strong break-words";
