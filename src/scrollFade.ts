// Internal (not exported from index.ts). The one gradient exception (an edge fade that says there is more): a vertical
// scroller with more below fades its content out at the bottom edge. A mask on the scrolled content, never on the
// scroller, so its background, border and shadow stay and any surface (page, card, panel; light, dark) works.
/** The fade is this many spacing steps tall. */
const FADE_STEPS = 12;
const bound = new WeakSet<HTMLElement>();

/** Ref callback for a vertical scroll area: `ref={scrollFade}`. A `data-fade-inset` scroller ends the fade above its bottom padding (tab bar). */
export function scrollFade(el: HTMLElement | null): void {
  if (!el || bound.has(el) || typeof ResizeObserver === "undefined") return;
  bound.add(el);
  if (el.hasAttribute("data-shell-card")) {
    overlayFade(el);
    return;
  }
  const masked = new Set<HTMLElement>();
  let overlays: HTMLElement[] | null = null; // sticky / fixed descendants, looked up again when the content changes

  const set = (node: HTMLElement, mask: string) => {
    node.style.setProperty("-webkit-mask-image", mask);
    node.style.setProperty("mask-image", mask);
  };
  const apply = () => {
    const more = el.scrollHeight - el.clientHeight - el.scrollTop;
    const next = new Map<HTMLElement, string>();
    if (more > 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
      let edge = el.getBoundingClientRect().top + el.clientTop + el.clientHeight;
      if (el.dataset.fadeInset !== undefined) edge -= parseFloat(getComputedStyle(el).paddingBottom) || 0;
      overlays ??= Array.from(el.querySelectorAll<HTMLElement>('[class*="sticky"],[class*="fixed"]'));
      // never mask what is pinned over the content (a footer, a fixed layer): the fade ends above a pinned footer
      // the fade's height in px, from the spacing token, read through scroll padding. That padding stays, so a focused row
      // is clear of the fade, only where no style sets its own; never on the shell card, whose padding a sheet sets.
      el.style.scrollPaddingBottom = "";
      const own = getComputedStyle(el).scrollPaddingBottom;
      el.style.scrollPaddingBottom = `calc(var(--spacing) * ${FADE_STEPS})`;
      const fade = parseFloat(getComputedStyle(el).scrollPaddingBottom) || 0;
      if (own !== "auto" || el.dataset.fadeInset !== undefined) el.style.scrollPaddingBottom = "";
      const pinned = overlays.filter((p) => {
        const s = getComputedStyle(p);
        return s.position === "fixed" || (s.position === "sticky" && s.bottom !== "auto");
      });
      for (const p of pinned) {
        const r = p.getBoundingClientRect();
        if (getComputedStyle(p).position === "sticky" && r.height && r.bottom >= edge - fade / 2) edge = Math.min(edge, r.top);
      }
      const height = Math.min(fade, more);
      const paint = (node: Element) => {
        if (!(node instanceof HTMLElement) || pinned.includes(node)) return;
        const style = getComputedStyle(node);
        // a mask covers only the element's box: content that overflows it (a flex-1 min-h-0 page column, taller than
        // itself) would lose the fade once the box has scrolled away, so its children are masked instead
        const spills = style.overflowY === "visible" && node.children.length > 0 && node.scrollHeight > node.clientHeight + 1;
        if (style.display === "contents" || spills || pinned.some((p) => node.contains(p))) {
          Array.from(node.children).forEach(paint);
          return;
        }
        const r = node.getBoundingClientRect();
        if (!r.height || r.bottom <= edge - height) return;
        const y = edge - r.top;
        next.set(node, `linear-gradient(to bottom, var(--color-strong) ${y - height}px, transparent ${y}px)`);
      };
      Array.from(el.children).forEach(paint);
    }
    for (const node of masked) if (!next.has(node)) set(node, "");
    masked.clear();
    for (const [node, mask] of next) {
      set(node, mask);
      masked.add(node);
    }
  };

  const ro = new ResizeObserver(apply);
  const observe = () => {
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
  };
  observe();
  // not `style`: the masks are styles
  new MutationObserver(() => {
    overlays = null;
    observe();
    apply();
  }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  el.addEventListener("scroll", apply, { passive: true });
  el.addEventListener("animationend", apply); // a popover or sheet that scales or slides in is measured again
  el.addEventListener("transitionend", apply);
  // the listeners and observers live on the element and go with it
}

/**
 * The page scroller of `AppShell` (the shell card) paints its fade as an overlay beside the scroller, not as a mask on the
 * scrolled content: a mask moves with the content and is recomputed on every scroll event, so a fast scroll (the browser
 * scrolls on the compositor first) showed it lagging, and the fade "jumped". The overlay does not scroll, so it cannot lag;
 * only its height (the content left below) changes. It fades into the card's own surface (`--semi-panel`).
 */
function overlayFade(el: HTMLElement): void {
  const o = document.createElement("div");
  o.setAttribute("aria-hidden", "true");
  o.setAttribute("data-scroll-fade", "");
  Object.assign(o.style, {
    position: "absolute",
    pointerEvents: "none",
    zIndex: "1",
    opacity: "0",
    height: "calc(var(--spacing) * " + FADE_STEPS + ")",
    background: "linear-gradient(to bottom, transparent, var(--semi-panel))",
  });
  el.parentElement?.insertBefore(o, el.nextSibling);
  let overlays: HTMLElement[] | null = null;

  const apply = () => {
    if (!el.isConnected) {
      o.remove();
      return;
    }
    if (o.parentElement !== el.parentElement) el.parentElement?.insertBefore(o, el.nextSibling);
    const more = el.scrollHeight - el.clientHeight - el.scrollTop;
    const scrolls = /auto|scroll/.test(getComputedStyle(el).overflowY);
    if (!scrolls || more <= 1) {
      if (o.style.opacity !== "0") o.style.opacity = "0";
      return;
    }
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    let edge = box.top + el.clientTop + el.clientHeight;
    if (el.dataset.fadeInset !== undefined) edge -= parseFloat(cs.paddingBottom) || 0;
    // the fade's full height in px, from the spacing token
    o.style.height = "calc(var(--spacing) * " + FADE_STEPS + ")";
    const fade = o.offsetHeight;
    overlays ??= Array.from(el.querySelectorAll<HTMLElement>('[class*="sticky"],[class*="fixed"]'));
    for (const p of overlays) {
      const s = getComputedStyle(p);
      if (s.position !== "sticky" || s.bottom === "auto") continue;
      const r = p.getBoundingClientRect();
      // never fade what is pinned over the content (a footer): the fade ends above it
      if (r.height && r.bottom >= edge - fade / 2) edge = Math.min(edge, r.top);
    }
    const height = Math.max(0, Math.min(fade, more));
    const base = el.offsetParent instanceof HTMLElement ? el.offsetParent.getBoundingClientRect() : { top: 0, left: 0 };
    const inset = box.top + el.clientTop + el.clientHeight - edge;
    {
      o.style.height = `${height}px`;
      o.style.left = `${box.left - base.left + el.clientLeft}px`;
      o.style.width = `${el.clientWidth}px`;
      o.style.top = `${edge - base.top - height}px`;
      o.style.borderRadius = inset > 0.5 ? "0" : `0 0 ${cs.borderBottomRightRadius} ${cs.borderBottomLeftRadius}`;
    }
    if (o.style.opacity !== "1") o.style.opacity = "1";
  };

  const ro = new ResizeObserver(apply);
  const observe = () => {
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
    for (const child of Array.from(el.children)) ro.observe(child);
  };
  observe();
  new MutationObserver(() => {
    overlays = null;
    observe();
    apply();
  }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  el.addEventListener("scroll", apply, { passive: true });
  window.addEventListener("resize", apply);
  apply();
}
