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
