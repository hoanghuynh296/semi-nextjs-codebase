// Internal (not exported from index): the open non-modal bottom sheets and the height each covers (#247), on the root as
// `--semi-sheet-inset`.
const insets = new Map<HTMLElement, number>();
const listeners = new Set<() => void>();

/** `height: null`: the sheet is gone, or modal. */
export function setSheetInset(sheet: HTMLElement, height: number | null) {
  if (height === null) insets.delete(sheet);
  else insets.set(sheet, height);
  const root = document.documentElement.style;
  if (insets.size) root.setProperty("--semi-sheet-inset", `${Math.max(...insets.values())}px`);
  else root.removeProperty("--semi-sheet-inset");
  listeners.forEach((cb) => cb());
}

/** A sheet covers the bottom of a usable page. */
export const sheetCovers = () => insets.size > 0;
export function subscribeSheetInset(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
