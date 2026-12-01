// Accessibility measured on the rendered page (DESIGN_SYSTEM.md §18). Semi's own components pass test:ui, but a
// screen made of them can still fail: muted text on a tinted card, an icon button without a name, a field whose edge
// disappears, a custom control with no focus ring. a11yAudit() runs in the page (Playwright page.evaluate, or pasted
// into a browser tool): it only uses browser globals, no imports and no closures, so its source can be sent as a string.
//
//   import { a11yAudit, A11Y_RULES } from "./a11y.mjs";
//   const hits = await page.evaluate(a11yAudit, { scope: "body" });
//
// `semi a11y <url>` runs it in both themes at desktop and phone width, plus axe-core when the app has it installed.

import { chromium, launchChromium } from "./density.mjs";

/** [id, rule]: the texts printed next to a hit. Keep them in step with DESIGN_SYSTEM.md §18. */
export const A11Y_RULES = [
  ["contrast", "Text reaches 4.5:1 against what is under it (3:1 from 24px, or bold from 18.66px), in both themes: text-muted / text-faint / text-*-fg on their own surfaces, text-on-primary on bg-primary (WCAG 1.4.3)."],
  ["edge", "A field you type in or pick from shows its edge against the surface around it: border-control-line (3:1, WCAG 1.4.11), or a quiet border-field-line edge backed by a 2px ≥ 3:1 :focus-visible outline. A border of 1px or more as written never counts as absent, at any browser zoom."],
  ["name", "Every control has a name a screen reader can say: a visible text, a Field label, or aria-label on an icon-only control. A placeholder is not a label (WCAG 4.1.2, 1.3.1)."],
  ["focus-ring", "Every control shows where focus is when reached with Tab: FOCUS_RING, or a Semi component that draws it (WCAG 2.4.7)."],
  ["target-size", "Every control you click or tap is at least 24×24px, or keeps 24px from the next one (WCAG 2.5.8); Semi controls are h-control (44px touch target on phones via BTN_HIT)."],
  ["touch-spacing", "Warning: on touch, icon-only controls next to each other are at least 44px from centre to centre and their hit areas do not overlap: TOUCH_ROW on the row (Semi's own rows carry it)."],
  ["img-alt", "An image has alt (alt=\"\" when it only decorates); an element with role=img has aria-label (WCAG 1.1.1)."],
  ["lang", "<html lang> names the page's language, so a screen reader reads it with the right voice (WCAG 3.1.1)."],
  ["field-size", "A field you type in has text of 16px or more below 640px: iOS Safari zooms the page into a smaller one on focus and never zooms back (use FIELD_INPUT, or add max-sm:text-input)."],
  ["zoom-lock", "The viewport meta allows zoom: no user-scalable=no and no maximum-scale below 2 (WCAG 1.4.4)."],
];

/**
 * Check the page against the rules of A11Y_RULES. Runs in the browser.
 * @param {{ scope?: string, limit?: number, only?: string[] }} [opts] scope: CSS selector of the area to check (default
 *   body); limit: hits kept per rule (default 20); only: the rule ids to run (default all).
 * @returns {{ rule: string, where: string, cls: string, text: string, value: string, level?: "warn" }[]} level "warn": reported, not an error
 */
export function a11yAudit(opts) {
  const o = opts || {};
  const root = (o.scope && document.querySelector(o.scope)) || document.body;
  const limit = o.limit || 20;
  const on = (id) => !o.only || o.only.includes(id);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const colours = new Map();
  const rgba = (c) => {
    if (!colours.has(c)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0)";
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      colours.set(c, [d[0], d[1], d[2], d[3] / 255]);
    }
    return colours.get(c);
  };
  const blend = (t, b) => [0, 1, 2].map((i) => t[i] * t[3] + b[i] * (1 - t[3])).concat(1);
  const lum = (c) => {
    const a = c.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => p - q);
    return (y + 0.05) / (x + 0.05);
  };
  // The colour under an element: every translucent surface up to the first opaque one, blended over the page.
  const surfaces = new Map();
  const bgOf = (el) => {
    if (!el) return [255, 255, 255, 1];
    if (surfaces.has(el)) return surfaces.get(el);
    const own = rgba(getComputedStyle(el).backgroundColor);
    let out;
    if (own[3] >= 1) out = own;
    else {
      let under = el.parentElement ? bgOf(el.parentElement) : rgba(getComputedStyle(document.documentElement).backgroundColor);
      if (!el.parentElement && under[3] < 1) under = blend(under, [255, 255, 255, 1]);
      out = own[3] > 0 ? blend(own, under) : under;
    }
    surfaces.set(el, out);
    return out;
  };

  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && !el.closest("[inert]");
  };
  const tiny = (el) => {
    const r = el.getBoundingClientRect();
    return r.width <= 2 && r.height <= 2;
  };
  const hidden = (el) => !!el.closest("[aria-hidden=true], [inert], [hidden]") || getComputedStyle(el).display === "none";
  const SKIP = "[data-a11y-skip]";
  const disabled = (el) => !!el.closest("[disabled], [aria-disabled=true], fieldset:disabled");

  const where = (el) => {
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 4; e = e.parentElement) {
      let p = e.tagName.toLowerCase();
      if (e.id) {
        parts.unshift(`${p}#${e.id}`);
        break;
      }
      const ex = e.getAttribute("data-example");
      if (ex) {
        parts.unshift(`[data-example="${ex}"]`);
        break;
      }
      const same = e.parentElement ? [...e.parentElement.children].filter((c) => c.tagName === e.tagName) : [];
      if (same.length > 1) p += `:nth-of-type(${same.indexOf(e) + 1})`;
      parts.unshift(p);
    }
    return parts.join(" > ");
  };
  const textOf = (el) => (el.innerText || el.textContent || el.getAttribute("placeholder") || "").replace(/\s+/g, " ").trim().slice(0, 40);
  const out = [];
  const seen = new Set();
  const count = {};
  const hit = (rule, el, value, level) => {
    const cls = el && typeof el.className === "string" ? el.className.trim().replace(/\s+/g, " ").slice(0, 120) : "";
    const text = el ? textOf(el) : "";
    const key = `${rule}|${cls}|${text}|${value}`;
    if (seen.has(key) || (count[rule] || 0) >= limit) return;
    seen.add(key);
    count[rule] = (count[rule] || 0) + 1;
    out.push({ rule, where: el ? where(el) : "document", cls, text, value, ...(level ? { level } : {}) });
  };
  const inScope = (sel) => [...root.querySelectorAll(sel)].filter((el) => !el.closest(SKIP));

  // ─── Page ───────────────────────────────────────────────────────────────────────────────────────────────────────
  if (on("lang") && !(document.documentElement.getAttribute("lang") || "").trim()) hit("lang", null, "<html> has no lang");
  if (on("zoom-lock")) {
    const vp = document.querySelector("meta[name=viewport]");
    const c = (vp && vp.getAttribute("content")) || "";
    const max = /maximum-scale\s*=\s*([\d.]+)/i.exec(c);
    if (/user-scalable\s*=\s*(no|0)\b/i.test(c) || (max && parseFloat(max[1]) < 2)) hit("zoom-lock", null, `viewport "${c}"`);
  }

  // ─── Text contrast (1.4.3) ──────────────────────────────────────────────────────────────────────────────────────
  if (on("contrast"))
    for (const el of inScope("*")) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (!shown(el) || el.closest(".sr-only") || disabled(el)) continue;
      const st = getComputedStyle(el);
      const bg = bgOf(el);
      const f0 = rgba(st.color);
      const fg = f0[3] < 1 ? blend(f0, bg) : f0;
      const k = ratio(fg, bg);
      const size = parseFloat(st.fontSize);
      const need = size >= 24 || (parseInt(st.fontWeight) >= 700 && size >= 18.66) ? 3 : 4.5;
      if (k < need) hit("contrast", el, `${k.toFixed(2)}:1, needs ${need}:1 (${st.color} on rgb(${bg.slice(0, 3).map(Math.round).join(", ")}))`);
    }

  // ─── Field edges (1.4.11) ───────────────────────────────────────────────────────────────────────────────────────
  const FIELD = "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), textarea, select, [role=combobox]";
  // A border or outline width before the browser rounds it. Browsers draw and report these in whole device pixels: at
  // 110% zoom 1px reads 0.91px and 2px reads 1.82px, at 90% both read 1.11px (#234). Only at a scale that is not a whole
  // number, the element is zoomed 100× for one style read (which reads its width to about 1/50px) and put back. The
  // value is used only when rounding it at this scale gives what the browser reported: Firefox reads thin / medium /
  // thick and cq units wrongly under the zoom, WebKit does not round at all.
  const styleGet = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "style").get;
  const authored = (el, prop) => {
    const raw = parseFloat(getComputedStyle(el)[prop]);
    const scale = window.devicePixelRatio * (el.currentCSSZoom || 1);
    if ((scale > 0.99 && Math.abs(scale - Math.round(scale)) < 0.001) || !(el instanceof HTMLElement)) return raw;
    const style = styleGet.call(el); // not el.style: a form control named "style" hides it
    const styled = el.hasAttribute("style");
    const was = style.cssText;
    // What the zoom can move: scroll positions (WebKit clamps them), and transitions the freeze sheet does not stop (a
    // CSP without inline styles, a more specific !important).
    const scrolled = [];
    for (let e = el; e; e = e.parentElement) scrolled.push(e);
    scrolled.push(...el.querySelectorAll("*"));
    const places = scrolled.filter((e) => e.scrollTop || e.scrollLeft).map((e) => [e, e.scrollTop, e.scrollLeft]);
    let w;
    try {
      style.setProperty("transition", "none", "important");
      style.setProperty("zoom", "100", "important");
      w = parseFloat(getComputedStyle(el)[prop]);
    } finally {
      try {
        style.cssText = was;
        style.setProperty("transition", "none", "important");
        void getComputedStyle(el).zoom; // the zoom goes back while nothing can transition
      } finally {
        style.cssText = was;
        if (!styled && el.getAttribute("style") === "") el.removeAttribute("style");
        for (const [e, top, left] of places) if (e.scrollTop !== top || e.scrollLeft !== left) e.scrollTo({ top, left, behavior: "instant" });
      }
    }
    const rounds = (v) => Math.abs(Math.max(1, Math.floor(v * scale + 0.001)) / scale - raw) < 0.01;
    return w >= 0.1 && (rounds(w) || rounds(w + 0.02)) ? w : raw;
  };
  const lineOf = (el, s, side, under) => {
    const prop = `border${side}Width`;
    const w = parseFloat(s[prop]);
    if (!(w > 0) || s[`border${side}Style`] === "none" || (w < 1 && authored(el, prop) < 0.98)) return 1;
    const c = rgba(s[`border${side}Color`]);
    return c[3] > 0 ? ratio(blend(c, under), under) : 1;
  };
  if (on("field-size") && window.innerWidth < 640)
    for (const el of inScope(FIELD)) {
      if (!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !shown(el) || disabled(el) || (el.readOnly && el.tagName !== "SELECT")) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 16) hit("field-size", el, `${size}px, needs 16px or more below 640px (iOS zooms the page on focus; max-sm:text-input)`);
    }

  if (on("edge")) {
    const freeze = document.createElement("style");
    freeze.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
    document.head.appendChild(freeze);
    const prevActive = document.activeElement;
    for (const el of inScope(FIELD)) {
      if (!shown(el) || tiny(el) || disabled(el) || hidden(el) || getComputedStyle(el).opacity === "0") continue;
      // A combobox whose list is open below it (a command palette) is told apart by that list.
      if (el.getAttribute("aria-expanded") === "true") continue;
      const r = el.getBoundingClientRect();
      // The frame that draws the field: the field itself, or a wrapper hugging it (an input group, a composer). A
      // wrapper marked data-field-frame says it is that frame, however tall the rows inside it under the field (a
      // HintTextarea's hint row wraps to 3 lines at 375px, #293); it is still judged by what it draws.
      let best = 1;
      let framed = false;
      const frames = [];
      for (let f = el, i = 0; f && i < 4; f = f.parentElement, i++) {
        const fr = f.getBoundingClientRect();
        const inset = Math.min(r.left - fr.left, fr.right - r.right, r.top - fr.top, fr.bottom - r.bottom);
        if (f !== el && (inset > 10 || (fr.height > r.height + 64 && !f.hasAttribute("data-field-frame")))) break;
        frames.push(f);
        const s = getComputedStyle(f);
        const under = bgOf(f.parentElement);
        const fill = rgba(s.backgroundColor);
        const edge = Math.max(...["Top", "Right", "Bottom", "Left"].map((d) => lineOf(f, s, d, under)), fill[3] > 0 ? ratio(blend(fill, under), under) : 1);
        const drawn = edge > 1.05 || s.boxShadow !== "none";
        if (drawn) {
          framed = true;
          best = Math.max(best, edge);
          // A ring drawn with box-shadow (Tailwind ring-*) counts at its colour.
          const ring = /rgba?\([^)]+\)/.exec(s.boxShadow);
          if (ring && /\b0px 0px 0px [1-9]/.test(s.boxShadow)) best = Math.max(best, ratio(blend(rgba(ring[0]), under), under));
        }
        if (best >= 3) break;
      }
      if (best >= 3) continue;
      // 1.0 quiet fields (#148): a resting edge below 3:1 (≥ 1.2:1, e.g. border-field-line at 10% contrast colour) is
      // accepted when keyboard focus (:focus-visible) draws a ≥ 2px outline at ≥ 3:1 contrast on the field or its frame.
      let quietOk = false;
      if (best >= 1.2 && el.tabIndex >= 0) {
        const held = document.activeElement;
        if (held && held !== document.body && held.blur) held.blur();
        const cleared = frames.filter((f) => f.hasAttribute("data-pointer-focus"));
        for (const f of cleared) f.removeAttribute("data-pointer-focus");
        try {
          el.focus({ preventScroll: true, focusVisible: true });
        } catch {}
        const got = document.activeElement;
        if (got === el && el.matches(":focus-visible")) {
          for (const f of frames) {
            const s = getComputedStyle(f);
            if (s.outlineStyle === "none" || authored(f, "outlineWidth") < 1.97) continue;
            const oc = rgba(s.outlineColor);
            const under = bgOf(f.parentElement);
            if (oc[3] > 0 && ratio(blend(oc, under), under) >= 3) {
              quietOk = true;
              break;
            }
          }
          el.blur();
        } else {
          const modal = got && got !== document.body && got.closest("[aria-modal=true]");
          if (modal && !modal.contains(el)) quietOk = true;
        }
        for (const f of cleared) f.setAttribute("data-pointer-focus", "");
      }
      if (!quietOk) {
        const msg = !framed
          ? "no visible edge"
          : best >= 1.2
            ? `quiet edge ${best.toFixed(2)}:1 without a 2px ≥ 3:1 :focus-visible outline`
            : `edge ${best.toFixed(2)}:1 against the surface, needs 3:1`;
        hit("edge", el, msg);
      }
    }
    freeze.remove();
    if (prevActive && prevActive !== document.body && prevActive.focus) prevActive.focus({ preventScroll: true });
  }

  // ─── Names (4.1.2) ──────────────────────────────────────────────────────────────────────────────────────────────
  const CONTROL = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=combobox], [role=slider], [role=spinbutton], [role=textbox], [role=searchbox], [role=treeitem]";
  const ENTRY = /^(INPUT|SELECT|TEXTAREA)$/;
  const BY_CONTENT = /^(button|link|checkbox|radio|switch|tab|menuitem|menuitemcheckbox|menuitemradio|option|treeitem)$/;
  const contentName = (el) => {
    let s = "";
    for (const n of el.childNodes) {
      if (n.nodeType === 3) s += n.textContent;
      else if (n.nodeType === 1) {
        if (n.getAttribute("aria-hidden") === "true" || getComputedStyle(n).display === "none") continue;
        if (n.getAttribute("aria-label")) s += ` ${n.getAttribute("aria-label")}`;
        else if (n.tagName === "IMG") s += ` ${n.getAttribute("alt") || ""}`;
        else if (n.tagName.toLowerCase() === "svg") s += ` ${(n.querySelector("title") || {}).textContent || ""}`;
        else s += ` ${contentName(n)}`;
      }
    }
    return s.trim();
  };
  const ids = (v) => (v || "").split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)).filter(Boolean);
  const nameOf = (el) => {
    const lb = ids(el.getAttribute("aria-labelledby")).map((e) => e.textContent).join(" ").trim();
    if (lb) return lb;
    if ((el.getAttribute("aria-label") || "").trim()) return el.getAttribute("aria-label").trim();
    const tag = el.tagName.toUpperCase();
    if (tag === "SVG") return ((el.querySelector(":scope > title") || {}).textContent || "").trim();
    if (ENTRY.test(tag)) {
      const type = (el.getAttribute("type") || "").toLowerCase();
      if (/^(submit|reset|button)$/.test(type)) return el.value || (type === "button" ? "" : type);
      if (type === "image") return el.getAttribute("alt") || "";
      const labels = [...(el.labels || [])].map((l) => contentName(l)).join(" ").trim();
      if (labels) return labels;
    }
    const role = el.getAttribute("role") || { BUTTON: "button", A: "link", SUMMARY: "button" }[tag] || "";
    if (BY_CONTENT.test(role) || /^(BUTTON|A|SUMMARY)$/.test(tag)) {
      const c = contentName(el);
      if (c) return c;
    }
    return (el.getAttribute("title") || "").trim();
  };
  if (on("name"))
    for (const el of inScope(CONTROL)) {
      if (hidden(el) || getComputedStyle(el).visibility === "hidden") continue;
      if (nameOf(el)) continue;
      const ph = (el.getAttribute("placeholder") || "").trim();
      const what = `<${el.tagName.toLowerCase()}${el.getAttribute("role") ? ` role=${el.getAttribute("role")}` : ""}${el.getAttribute("type") ? ` type=${el.getAttribute("type")}` : ""}>`;
      hit("name", el, ph ? `${what} named only by its placeholder "${ph.slice(0, 30)}"` : `${what} has no name`);
    }

  // ─── Images (1.1.1) ─────────────────────────────────────────────────────────────────────────────────────────────
  if (on("img-alt")) {
    for (const el of inScope("img")) if (!hidden(el) && !el.hasAttribute("alt") && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) hit("img-alt", el, "<img> without alt");
    for (const el of inScope("[role=img]")) if (!hidden(el) && !nameOf(el)) hit("img-alt", el, "role=img without aria-label");
  }

  // ─── Target size (2.5.8) ────────────────────────────────────────────────────────────────────────────────────────
  const TARGET = "button, a[href], select, summary, input[type=checkbox], input[type=radio], [role=button], [role=link], [role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=option], [role=slider]";
  const touch = on("touch-spacing") && matchMedia("(pointer: coarse)").matches;
  if (on("target-size") || touch) {
    const all = inScope(TARGET).filter((el) => shown(el) && !hidden(el) && getComputedStyle(el).opacity !== "0" && !el.parentElement.closest(TARGET));
    const targets = all.filter((el) => !disabled(el));
    // The area that takes the click: the element, grown by an absolute ::before / ::after of it or of a wrapper that
    // hugs it (HIT_AREA, the touch area of Checkbox / Switch), translate included.
    const area = (el) => {
      const r = el.getBoundingClientRect();
      let [l, t, rt, b] = [r.left, r.top, r.right, r.bottom];
      const owners = [el];
      const p = el.parentElement;
      if (p) {
        const pr = p.getBoundingClientRect();
        if (Math.abs(pr.width - r.width) <= 2 && Math.abs(pr.height - r.height) <= 2) owners.push(p);
      }
      for (const e of owners) {
        const er = e.getBoundingClientRect();
        for (const ps of ["::before", "::after"]) {
          const s = getComputedStyle(e, ps);
          if (s.content === "none" || s.position !== "absolute" || s.pointerEvents === "none" || s.display === "none") continue;
          const m = /matrix\(([^)]+)\)/.exec(s.transform);
          const [tx, ty] = m ? m[1].split(",").slice(4).map(parseFloat) : [0, 0];
          const w = parseFloat(s.width);
          const h = parseFloat(s.height);
          // the `translate` property (Tailwind 4's translate-* utilities): px or % of the pseudo-element's own size
          // a length: px, % of the pseudo-element's own size, or a calc() of those added / subtracted
          const len = (v = "", size) =>
            (v.replace(/^calc\((.*)\)$/, "$1").replace(/\s+-\s+/g, " + -").split(/\s+\+\s+/))
              .reduce((sum, t) => sum + (t.trim().endsWith("%") ? (parseFloat(t) / 100) * size : parseFloat(t) || 0), 0);
          // split on spaces outside parentheses: `calc(-50% + 2px) 3px` is two values
          const parts = (v) => v.match(/(?:[^\s(]+|\([^)]*\))+/g) ?? [];
          const [ux, uy = "0px"] = s.translate && s.translate !== "none" ? parts(s.translate) : ["0px"];
          const x = er.left + e.clientLeft + parseFloat(s.left) + tx + len(ux, w);
          const y = er.top + e.clientTop + parseFloat(s.top) + ty + len(uy, h);
          if ([x, y, w, h].some(isNaN)) continue;
          // a hit area moved off its control (a wrong translate) does not take the control's clicks: not counted
          const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
          if (cx < x || cx > x + w || cy < y || cy > y + h) continue;
          [l, t, rt, b] = [Math.min(l, x), Math.min(t, y), Math.max(rt, x + w), Math.max(b, y + h)];
        }
      }
      return { left: l, top: t, right: rt, bottom: b, width: rt - l, height: b - t };
    };
    const rects = targets.map(area);
    // Targets on different layers (a fixed tab bar, a sticky header, the content scrolling under them) only meet
    // at one scroll position, so spacing is compared within a layer.
    const layerOf = (el) => {
      for (let e = el; e; e = e.parentElement) if (/^(fixed|sticky)$/.test(getComputedStyle(e).position)) return e;
      return null;
    };
    const layers = targets.map(layerOf);
    if (on("target-size")) targets.forEach((el, i) => {
      const r = rects[i];
      if (r.width >= 23.5 && r.height >= 23.5) return;
      // A link inside a sentence is exempt; so is a box whose label (or wrapper it fills) is big enough.
      const st = getComputedStyle(el);
      if (st.display === "inline" && [...el.parentElement.childNodes].some((n) => n !== el && n.nodeType === 3 && n.textContent.trim())) return;
      const label = el.closest("label") || (el.labels && el.labels[0]);
      if (label) {
        const lr = label.getBoundingClientRect();
        if (lr.width >= 23.5 && lr.height >= 23.5) return;
      }
      // Spacing exception: a 24px circle on its centre touches no other target, nor the circle of another small one.
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const crowded = rects.some((q, j) => {
        if (j === i || layers[j] !== layers[i]) return false;
        const dx = Math.max(q.left - cx, 0, cx - q.right);
        const dy = Math.max(q.top - cy, 0, cy - q.bottom);
        if (Math.hypot(dx, dy) < 12) return true;
        const small = q.width < 23.5 || q.height < 23.5;
        return small && Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy) < 24;
      });
      if (crowded) hit("target-size", el, `${Math.round(r.width)}×${Math.round(r.height)}px, 24px from another target needed`);
    });

    // ─── Icon-only neighbours on touch (#250, a warning) ────────────────────────────────────────────────────────
    // A disabled one counts: it takes the same place. Joined segments (one choice of several) are one control.
    if (touch) {
      const drawsText = (el) => {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent.trim() || n.parentElement.closest("svg")) continue;
          const b = n.parentElement.getBoundingClientRect();
          // a count on its corner is no label; a visually hidden label is 1px
          if (b.width > 1 && b.height > 1 && getComputedStyle(n.parentElement).position !== "absolute") return true;
        }
        return false;
      };
      const SEGMENTS = "[role=radiogroup], [role=tablist], [data-semi=ViewSwitch]";
      const icons = all.filter((el) => el.matches("button, a[href], summary, [role=button]") && el.offsetWidth <= 60 && el.offsetHeight <= 60 && !drawsText(el));
      const boxes = icons.map((el) => ({ el, r: el.getBoundingClientRect(), a: area(el), layer: layerOf(el), seg: el.closest(SEGMENTS) }));
      boxes.forEach((p, i) => {
        for (const q of boxes.slice(i + 1)) {
          if (p.layer !== q.layer || (p.seg && p.seg === q.seg)) continue;
          const gx = Math.max(p.r.left - q.r.right, q.r.left - p.r.right);
          const gy = Math.max(p.r.top - q.r.bottom, q.r.top - p.r.bottom);
          // side by side or stacked, and no further apart than the widest gap that helps; a drawn overlap is a design of its own
          if (Math.max(gx, gy) > 24 || Math.max(gx, gy) < -0.5 || Math.min(gx, gy) >= 0) continue;
          const over = Math.min(Math.min(p.a.right, q.a.right) - Math.max(p.a.left, q.a.left), Math.min(p.a.bottom, q.a.bottom) - Math.max(p.a.top, q.a.top));
          const apart = gx >= gy ? Math.abs(p.r.left + p.r.right - q.r.left - q.r.right) / 2 : Math.abs(p.r.top + p.r.bottom - q.r.top - q.r.bottom) / 2;
          if (over > 0.5) hit("touch-spacing", q.el, `its hit area overlaps the one of "${nameOf(p.el).slice(0, 30)}" by ${Math.round(over)}px`, "warn");
          else if (apart < 43.5) hit("touch-spacing", q.el, `${Math.round(apart)}px from the centre of "${nameOf(p.el).slice(0, 30)}", 44 needed on touch`, "warn");
        }
      });
    }
  }

  // ─── Focus visible (2.4.7) ──────────────────────────────────────────────────────────────────────────────────────
  if (on("focus-ring")) {
    const FOCUSABLE = "a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]:not([tabindex='-1']), [contenteditable=true]";
    const PROPS = ["boxShadow", "borderTopColor", "borderBottomColor", "borderLeftColor", "backgroundColor", "color", "textDecorationLine"];
    // An outline shows only with a style and a width: `outline-none` + `outline-2` (style none, width 2px) draws nothing.
    const outline = (s) => (s.outlineStyle === "none" || !(parseFloat(s.outlineWidth) > 0) ? "no outline" : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`);
    const freeze = document.createElement("style");
    freeze.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
    document.head.appendChild(freeze);
    const before = document.activeElement;
    const snap = (els) => els.map((e) => outline(getComputedStyle(e)) + "|" + PROPS.map((p) => getComputedStyle(e)[p]).join("|") + "|" + ["::before", "::after"].map((ps) => getComputedStyle(e, ps).boxShadow + getComputedStyle(e, ps).outlineStyle + getComputedStyle(e, ps).opacity).join("|"));
    let n = 0;
    for (const el of inScope(FOCUSABLE)) {
      if (n >= 300) break;
      if (!shown(el) || hidden(el) || disabled(el) || el.tabIndex < 0) continue;
      // What can show focus: the control, a few wrappers (a field frame with focus-within) and its siblings (a
      // hidden native input that lights its drawn box with peer-focus).
      const watch = [el];
      for (let p = el.parentElement, i = 0; p && i < 3; p = p.parentElement, i++) watch.push(p);
      if (el.previousElementSibling) watch.push(el.previousElementSibling);
      if (el.nextElementSibling) watch.push(el.nextElementSibling);
      // The baseline is the control without focus. A dialog's focus trap (DetailOverlay, Modal) has already put focus
      // on its first control, ring and all: compared with itself, that ring would count as "nothing changes".
      // A control that takes focus back when it loses it (an onblur that refocuses) has no unfocused baseline: it is
      // reported with its own text, never left out, so a missing ring cannot hide behind it.
      const held = document.activeElement;
      if (held && held !== document.body && held.blur) held.blur();
      const stuck = document.activeElement === el;
      const a = snap(watch);
      try {
        el.focus({ preventScroll: true, focusVisible: true });
      } catch {
        continue;
      }
      const got = document.activeElement;
      if (got !== el) {
        // Nothing took focus (an inert or unfocusable control), or a modal dialog's trap kept it inside (the page
        // behind an open DetailOverlay / Modal): not this control's ring to judge. Anything else that keeps focus
        // would hide every control after it, so the control is reported.
        const modal = got && got !== document.body && got.closest("[aria-modal=true]");
        if (got && got !== document.body && !(modal && !modal.contains(el))) hit("focus-ring", el, `focus could not be moved onto it (${where(got)} keeps it)`);
        continue;
      }
      if (!el.matches(":focus-visible")) continue;
      n++;
      const b = snap(watch);
      el.blur();
      if (a.every((v, i) => v === b[i])) hit("focus-ring", el, stuck ? "focus could not be moved off it to compare (it takes focus back on blur): check its ring with Tab by hand" : "nothing changes when it takes keyboard focus");
    }
    freeze.remove();
    if (before && before !== document.body && before.focus) before.focus({ preventScroll: true });
  }

  return out;
}

// ─── Node: run it on URLs (semi a11y, /semi-check) ────────────────────────────────────────────────────────────────

const HELP = `semi a11y <url…> [--scope <css>] [--width <px>[,<px>]] [--theme dark,light] [--json] [--no-axe]
semi a11y --snippet [--scope <css>]

Checks accessibility (DESIGN_SYSTEM.md §18) on rendered pages: a dev server's URLs, in dark and light, at 1280px and
375px by default: contrast, field edges, names, focus rings, target size, image alt, lang, zoom. On touch (375px and an
820px tablet) it warns about icon-only controls too close to each other (a warning does not change the exit code). When the app has
axe-core installed (npm i -D axe-core), its serious and critical WCAG 2.2 AA findings are added. Exit 1 on a hit.
Uses Playwright from the app (or @playwright/test) and the installed Chrome. Without Playwright, --snippet prints one
JavaScript expression: evaluate it on the page with a browser tool, in each theme (it returns the hits as JSON).
PW_CHROMIUM=<path> starts that chromium binary instead of Chrome.`;

/** axe-core's source, from the app first, then next to this file; null when neither has it. */
async function axeSource() {
  const { createRequire } = await import("node:module");
  const { join } = await import("node:path");
  const { readFileSync } = await import("node:fs");
  for (const base of [join(process.cwd(), "package.json"), import.meta.url]) {
    try {
      return readFileSync(createRequire(base).resolve("axe-core/axe.min.js"), "utf8");
    } catch {}
  }
  return null;
}

/** The expression a browser tool evaluates on the page. */
export const a11ySnippet = (opts = { scope: "body" }) => `(${a11yAudit.toString()})(${JSON.stringify(opts)})`;

/** The errors (`hits`, they fail the run) and the warnings of one page, apart. */
export const byLevel = (found) => ({ hits: found.filter((h) => !h.level), warnings: found.filter((h) => h.level) });

/** The result of one page in a line: "2 hits, 1 warning", "ok, 1 warning", "ok". */
export const summary = (hits, warnings) => {
  const n = (list, word) => `${list.length} ${word}${list.length > 1 ? "s" : ""}`;
  return [hits.length ? n(hits, "hit") : "ok", ...(warnings.length ? [n(warnings, "warning")] : [])].join(", ");
};

/** A touch tablet, 820px, in one theme: only the spacing of icon-only controls (warnings). Nothing when there are none. */
export async function touchTablet(browser, url, theme, scope = "body") {
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, colorScheme: theme === "light" ? "light" : "dark" });
  await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
  await page.goto(url, { waitUntil: "networkidle" });
  const found = byLevel(await page.evaluate(a11yAudit, { scope: (await page.$(scope)) ? scope : "body", only: ["touch-spacing"] }));
  await page.close();
  return found.warnings.length ? [{ url, theme, width: 820, ...found }] : [];
}

/** Hits (and warnings) per URL, theme and width, as markdown for an agent (or JSON). */
export async function runA11y(argv = process.argv.slice(2)) {
  const opt = (n) => {
    const i = argv.indexOf(`--${n}`);
    return i >= 0 ? argv[i + 1] : argv.find((a) => a.startsWith(`--${n}=`))?.split("=").slice(1).join("=");
  };
  const valued = new Set(["--scope", "--width", "--theme"]);
  const urls = argv.filter((a, i) => !a.startsWith("--") && !valued.has(argv[i - 1]));
  const scope = opt("scope") || "body";
  if (argv.includes("--snippet")) return console.log(a11ySnippet({ scope })), 0;
  if (!urls.length || argv.includes("--help")) return console.log(HELP), urls.length ? 0 : 2;
  const pw = await chromium();
  if (!pw) {
    console.error(`Playwright is not installed here. Open each page in a browser tool, in each theme, and evaluate the output of:\n  semi a11y --snippet${scope === "body" ? "" : ` --scope "${scope}"`}`);
    return 2;
  }
  const axe = argv.includes("--no-axe") ? null : await axeSource();
  const widths = (opt("width") || "1280,375").split(",").map(Number);
  const themes = (opt("theme") || "dark,light").split(",");
  const browser = await launchChromium(pw);
  const results = [];
  try {
    for (const url of urls)
      for (const theme of themes)
        for (const width of widths) {
          const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: width < 500, hasTouch: width < 500, colorScheme: theme === "light" ? "light" : "dark" });
          await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
          await page.goto(url, { waitUntil: "networkidle" });
          await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
          const sel = (await page.$(scope)) ? scope : "body";
          const hits = await page.evaluate(a11yAudit, { scope: sel });
          if (axe) {
            await page.addScriptTag({ content: axe });
            // Contrast and target size are measured above, with translucent surfaces blended in.
            const v = await page.evaluate(
              (s) =>
                window.axe
                  .run(document.querySelector(s), {
                    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
                    rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false } },
                  })
                  .then((r) => r.violations.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => ({ id: x.id, help: x.help, nodes: x.nodes.slice(0, 5).map((n) => n.target.join(" ")) }))),
              sel,
            );
            for (const x of v) for (const n of x.nodes) hits.push({ rule: `axe/${x.id}`, where: n, cls: "", text: "", value: x.help });
          }
          results.push({ url, theme, width, ...byLevel(hits) });
          await page.close();
        }
    // last, so the results before it keep their places; the phone width above checks the spacing too
    if (!opt("width")) for (const url of urls) results.push(...(await touchTablet(browser, url, themes[0], scope)));
  } finally {
    await browser.close();
  }
  const total = results.reduce((n, r) => n + r.hits.length, 0); // a warning does not fail the run
  if (argv.includes("--json")) console.log(JSON.stringify(results, null, 2));
  else {
    const used = new Set();
    for (const { url, theme, width, hits, warnings } of results) {
      console.log(`## ${url} · ${theme} · ${width}px: ${summary(hits, warnings)}`);
      for (const h of [...hits, ...warnings]) {
        used.add(h.rule);
        console.log(`- ${h.level ? "warning " : ""}\`${h.rule}\` ${h.value}${h.text ? ` — "${h.text}"` : ""}${h.cls ? `\n  class: ${h.cls}` : ""}\n  at: ${h.where}`);
      }
    }
    if (!axe && !argv.includes("--no-axe")) console.log(`\naxe-core is not installed: add it (npm i -D axe-core) for the full WCAG 2.2 AA rule set.`);
    if (used.size) {
      console.log(`\nRules (DESIGN_SYSTEM.md §18):`);
      for (const [id, text] of A11Y_RULES) if (used.has(id)) console.log(`- \`${id}\`: ${text}`);
      if ([...used].some((u) => u.startsWith("axe/"))) console.log(`- \`axe/*\`: see https://dequeuniversity.com/rules/axe/ for each id.`);
      console.log(`\nFind the element by its class or text in the source. A specimen that breaks a rule on purpose (a contrast sample) takes data-a11y-skip="<reason>".`);
    }
  }
  return total ? 1 : 0;
}

if (typeof process !== "undefined" && process.argv[1] && /a11y\.mjs$/.test(process.argv[1])) process.exitCode = await runA11y();
