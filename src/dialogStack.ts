// Internal (not exported from index): the open dialogs (focus traps, a11y.ts), top last. Only the top one handles Tab
// and Escape and may move focus.
export const dialogStack: { root: HTMLElement }[] = [];

export const isTopDialog = (root: HTMLElement) => dialogStack[dialogStack.length - 1]?.root === root;
