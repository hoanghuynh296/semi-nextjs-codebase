// Internal (not exported from index): `inert` on everything behind a dialog (#247). ConfirmHost, TaskHost and
// ToastHost live inside the app's own tree, so the app root cannot be inert as a whole: the walk goes round every open
// dialog above this one (with its backdrop), every floating layer, the toasts and the screen-reader live regions.
import { dialogStack } from "./dialogStack";

// not any live region: content the app shows may be one (a chat's log), and it must not stay usable
const KEEP = '[data-semi-floating],.sr-only:is([aria-live="polite"],[aria-live="assertive"],[role="status"],[role="alert"]):not([aria-live="off"])';
const kept = new Set<Element>(); // ToastHost
const layers: { root: HTMLElement; marked: HTMLElement[] }[] = [];

const USABLE = "a,button,input,select,textarea,[tabindex]";
/** Nothing to use in it: a backdrop, a script. */
const bare = (el: Element) =>
  /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) || (!el.matches(USABLE) && !el.querySelector(USABLE) && (el.getAttribute("aria-hidden") === "true" || !el.textContent?.trim()));

/** The whole of a dialog: its panel and the backdrop beside or around it, not the page it may sit in. */
function whole(root: HTMLElement): HTMLElement {
  let at = root;
  for (let p = root; p !== document.body && p.parentElement; p = p.parentElement) {
    if (p.querySelector("main,[role='main']")) break;
    if (getComputedStyle(p).position === "fixed") {
      at = p;
      break;
    }
  }
  for (let p = at.parentElement; p && p !== document.body && [...p.children].every((c) => c === at || bare(c)); p = p.parentElement) at = p;
  return at;
}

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

const place = (root: HTMLElement) => dialogStack.findIndex((d) => d.root === root);

/** Walk again. `opening`: a dialog about to take focus, before it is on the stack. */
export function refreshInert(opening?: HTMLElement) {
  if (!layers.length) return;
  for (const l of layers) l.marked.splice(0).forEach((el) => (el.inert = false));
  // the order the dialogs opened in: the effects run again in tree order (a rotation)
  const { root, marked } = layers.reduce((a, b) => (place(b.root) >= place(a.root) ? b : a));
  const above = dialogStack.slice(place(root) + 1).map((d) => d.root);
  if (opening) above.push(opening);
  mark(document.body, [root.parentElement ?? root, ...above.map(whole), ...kept, ...document.querySelectorAll(KEEP)], marked);
}

/** Never inert (ToastHost). */
export function keepUsable(el: Element | null) {
  if (!el) return;
  kept.add(el);
  refreshInert();
  return () => void kept.delete(el);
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
