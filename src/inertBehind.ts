// Internal (not exported from index): `inert` on everything behind a dialog (#247 draft). ConfirmHost, TaskHost and
// ToastHost live inside the app's own tree, so the app root cannot be inert as a whole: the walk goes round every open
// dialog above this one, every floating layer and the live regions.
import { dialogStack } from "./dialogStack";

const KEEP = '[data-semi-floating],[data-semi="ToastHost"],[aria-live]';
const layers: { root: HTMLElement; marked: HTMLElement[] }[] = [];

function mark(node: Element, keep: Element[], out: HTMLElement[]) {
  for (const child of node.children) {
    if (!(child instanceof HTMLElement) || /^(SCRIPT|STYLE|LINK)$/.test(child.tagName) || child.inert || keep.includes(child)) continue;
    if (keep.some((k) => child.contains(k))) mark(child, keep, out);
    else {
      child.inert = true;
      out.push(child);
    }
  }
}

/** Walk again. `opening`: a dialog about to take focus, before it is on the stack. */
export function refreshInert(opening?: HTMLElement) {
  if (!layers.length) return;
  for (const l of layers) l.marked.splice(0).forEach((el) => (el.inert = false));
  const { root, marked } = layers[layers.length - 1];
  const above = dialogStack.slice(dialogStack.findIndex((d) => d.root === root) + 1).map((d) => d.root);
  mark(document.body, [root.parentElement ?? root, ...above, ...(opening ? [opening] : []), ...document.querySelectorAll(KEEP)], marked);
}

export function inertBehind(root: HTMLElement): () => void {
  const layer = { root, marked: [] as HTMLElement[] };
  layers.push(layer);
  refreshInert();
  return () => {
    layer.marked.splice(0).forEach((el) => (el.inert = false));
    if (!layers.includes(layer)) return;
    layers.splice(layers.indexOf(layer), 1);
    refreshInert();
  };
}
