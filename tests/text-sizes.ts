// The type utilities compiled by Tailwind from a tokens.css, measured in a real page: what tests/text-size.spec.ts
// compares (no app, no Semi component, so a token change is the only thing that can move a number).
import { join } from "node:path";
import type { Page } from "@playwright/test";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

export const TYPE_CLASSES = ["text-hero", "text-title-xl", "text-tab-xl", "text-section", "text-figure", "text-lead", "text-input", "text-ui", "text-control", "text-chrome", "text-tag", "text-badge", "text-overline", "text-nav-label"];
/** [name, width, height, touch]. 1180 touch is a tablet wider than 64rem: only (pointer: coarse) says it is touch. */
export const VIEWPORTS: [string, number, number, boolean][] = [
  ["390", 390, 844, true],
  ["820", 820, 1180, true],
  ["1180 touch", 1180, 820, true],
  ["1440", 1440, 900, false],
  // the edges of (width < 64rem) and (width < 40rem), with a mouse
  ["639 mouse", 639, 800, false],
  ["640 mouse", 640, 800, false],
  ["1023 mouse", 1023, 800, false],
  ["1024 mouse", 1024, 800, false],
];
/** Semi's touch: (width < 64rem), (pointer: coarse). */
export const isTouch = ([, width, , touch]: (typeof VIEWPORTS)[number]) => touch || width < 1024;

/** How an app loads Semi: tokens.css alone, the normal globals.css (base.css), or the scoped entry beside its own build. */
export const ENTRIES = ["tokens", "base", "scoped"] as const;
export type Entry = (typeof ENTRIES)[number];
const build = async (src: string, root: string) => (await postcss([tailwind({ optimize: false })]).process(src, { from: join(root, "app.css") })).css;
/**
 * Semi's CSS under `root` (this repo, or a checkout of another version) through Tailwind 4, with every type utility;
 * `app` is the app's own CSS after Semi's, `leftover` a class the app uses.
 */
export async function typeCss(root = process.cwd(), entry: Entry = "tokens", app = "", leftover = ""): Promise<string> {
  const uses = `@source inline("${[...TYPE_CLASSES, "max-sm:text-input", leftover].join(" ").trim()}");`;
  if (entry === "scoped") {
    // the app's own (legacy) Tailwind build with its own theme, then Semi's scoped entry
    const legacy = await build(`@import "tailwindcss" source(none);\n@theme { --text-ui: 3px; --text-hero: 5px; }\n@source inline("text-ui text-hero");\n${app}\n@source inline("${leftover}");`, root);
    return `${legacy}\n${await build(`@import "./styles/scoped.css";\n${uses}`, root)}`;
  }
  return build(`@import "tailwindcss" source(none);\n@import "./tokens/tokens.css";\n${entry === "base" ? '@import "./styles/base.css";\n' : ""}${app}\n${uses}`, root);
}

type Attrs = Record<string, string>;
export type Sizes = Record<string, [number, number]>;
const attrs = (a: Attrs) => Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join("");
/** Put `wrappers` (outermost first) in a page whose <html> has `html`; the type utilities sit in the innermost one. */
export async function render(page: Page, css: string, html: Attrs, wrappers: Attrs[] = []) {
  const inner =
    TYPE_CLASSES.map((c) => `<p class="${c}" data-cls="${c}">Đơn hàng Ẩ</p>`).join("") +
    // the app's own text-label, and bare fields and text (base.css)
    `<p class="text-label" data-cls="text-label">A</p><p data-cls="(plain)">A</p>` +
    `<input data-cls="(input)"><input type="checkbox" data-cls="(checkbox)"><textarea data-cls="(textarea)"></textarea><select data-cls="(select)"><option>A</option></select><input class="text-ui max-sm:text-input" data-cls="(field)">`;
  await page.setContent(`<!doctype html><html${attrs(html)}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${wrappers.reduceRight((body, w) => `<div${attrs(w)}>${body}</div>`, inner)}</body></html>`);
}
/** Computed [font-size, line-height] in px (0.1px; line-height normal = 0) of every type utility, or of everything. */
export const sizes = async (page: Page): Promise<Sizes> => Object.fromEntries(Object.entries(await allSizes(page)).filter(([c]) => TYPE_CLASSES.includes(c)));
export const allSizes = (page: Page): Promise<Sizes> =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>("[data-cls]")].map((el) => {
        const s = getComputedStyle(el);
        return [el.dataset.cls!, [s.fontSize, s.lineHeight].map((v) => (v === "normal" ? 0 : Math.round(parseFloat(v) * 10) / 10))];
      }),
    ),
  ) as Promise<Sizes>;

// ---------- Class constants (styles/*.ts): the controls, fields and hit areas an app builds with ----------

/** Every string constant of Semi's styles under `root`, by name (records as NAME.key): BTN_*, FIELD_*, HEADER_*, HIT_AREA … */
export async function constants(root = process.cwd()): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const file of ["buttons", "surfaces", "appChrome", "utils"]) {
    const mod = (await import(join(root, `styles/${file}.ts`))) as Record<string, unknown>;
    for (const [name, v] of Object.entries(mod)) {
      if (typeof v === "string") out[name] = v;
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (typeof x === "string") out[`${name}.${k}`] = x;
    }
    // what Button composes: variant × size, with and without an icon only
    const make = mod.buttonClass as ((v: string, s: string, o: object) => string) | undefined;
    for (const size of make ? ["pill", "xs", "sm", "md", "lg", "modal"] : [])
      for (const iconOnly of [false, true]) out[`buttonClass ${size}${iconOnly ? " icon" : ""}`] = make!("subtle", size, { iconOnly });
  }
  return out;
}

/** Semi's CSS (base.css, or the scoped entry) with every class of `classes`. */
export const classCss = (root: string, classes: string[], entry: "base" | "scoped" = "base") =>
  build(`${entry === "scoped" ? '@import "./styles/scoped.css";' : '@import "tailwindcss" source(none);\n@import "./tokens/tokens.css";\n@import "./styles/base.css";'}\n@source inline("relative ${[...new Set(classes.flatMap((c) => c.split(/\s+/)))].filter((c) => c && !/["\\{}]/.test(c)).join(" ")}");`, root);

/**
 * One element per constant (a field constant on an <input>, the rest on a <button>), each in a block of its own. Every
 * element is 20px wide unless its classes ask for more: a box as wide as its glyph (and so its ::before) is 0.2px wider
 * on Linux than on a Mac.
 */
export async function renderConstants(page: Page, css: string, all: Record<string, string>, html: Attrs, wrappers: Attrs[] = []) {
  const row = ([name, cls]: [string, string]) => `<div style="position:relative;width:600px;height:400px">${/FIELD_(?:INPUT|TEXTAREA|TEXT)/.test(name) ? `<input data-const="${name}" class="${cls}" style="width:20px">` : `<button data-const="${name}" class="${name === "HIT_AREA" ? "relative " : ""}${cls}" style="width:20px">Ẩ</button>`}</div>`;
  await page.setContent(`<!doctype html><html${attrs(html)}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${wrappers.reduceRight((body, w) => `<div${attrs(w)}>${body}</div>`, Object.entries(all).map(row).join(""))}</body></html>`);
}
/** "font/line min-width×min-height height, ::before w×h" of each: what a text size may change and an unset app may not see. The box width is the test's own, so only its minimum is kept. */
export const constantSizes = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>("[data-const]")].map((el) => {
        const [s, b] = [getComputedStyle(el), getComputedStyle(el, "::before")];
        const n = (v: string) => String(Math.round(parseFloat(v) * 10) / 10);
        const before = b.content !== "none" && b.position === "absolute" ? ` ::before ${n(b.width)}×${n(b.height)}` : "";
        return [el.dataset.const!, `${n(s.fontSize)}/${s.lineHeight === "normal" ? "normal" : n(s.lineHeight)} min ${s.minWidth}×${s.minHeight} h ${s.height === "auto" ? "auto" : n(s.height)}${before}`];
      }),
    ),
  );
