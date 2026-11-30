// Internal (not exported from index): the open dialogs (focus traps, a11y.ts), top last. Only the top one handles Tab
// and Escape and may move focus.
export type DialogEntry = { root: HTMLElement; modal: () => boolean };
export const dialogStack: DialogEntry[] = [];

const listeners = new Set<() => void>();
/** Hears a dialog open, close or change its modality. */
export function subscribeDialogs(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
export const notifyDialogs = () => listeners.forEach((cb) => cb());

export const isTopDialog = (root: HTMLElement) => dialogStack[dialogStack.length - 1]?.root === root;

/** A modal dialog is open under this one (or, while it is not on the stack yet, at all): it may not leave the page usable. */
export function overModalDialog(root: HTMLElement | null) {
  const i = dialogStack.findIndex((d) => d.root === root);
  return (i < 0 ? dialogStack : dialogStack.slice(0, i)).some((d) => d.modal());
}
