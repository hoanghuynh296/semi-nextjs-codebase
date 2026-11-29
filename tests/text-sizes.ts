// The type utilities compiled by Tailwind from a tokens.css, measured in a real page: what tests/text-size.spec.ts
// compares (no app, no Semi component, so a token change is the only thing that can move a number).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

export const TYPE_CLASSES = ["text-hero", "text-title-xl", "text-tab-xl", "text-section", "text-figure", "text-lead", "text-input", "text-ui", "text-label", "text-chrome", "text-tag", "text-badge", "text-overline", "text-nav-label"];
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

export const TOKENS_CSS = join(process.cwd(), "tokens/tokens.css");
/** tokens.css through Tailwind 4, with every type utility. */
export async function typeCss(tokensCss = TOKENS_CSS): Promise<string> {
  const src = `@import "tailwindcss" source(none);\n${readFileSync(tokensCss, "utf8")}\n@source inline("${TYPE_CLASSES.join(" ")}");`;
  return (await postcss([tailwind({ optimize: false })]).process(src, { from: join(process.cwd(), "app/globals.css") })).css;
}

type Attrs = Record<string, string>;
export type Sizes = Record<string, [number, number]>;
const attrs = (a: Attrs) => Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join("");
/** Put `wrappers` (outermost first) in a page whose <html> has `html`; the type utilities sit in the innermost one. */
export async function render(page: Page, css: string, html: Attrs, wrappers: Attrs[] = []) {
  const inner = TYPE_CLASSES.map((c) => `<p class="${c}" data-cls="${c}">Đơn hàng Ẩ</p>`).join("");
  await page.setContent(`<!doctype html><html${attrs(html)}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${wrappers.reduceRight((body, w) => `<div${attrs(w)}>${body}</div>`, inner)}</body></html>`);
}
/** Computed [font-size, line-height] in px of every type utility (0.1px). */
export const sizes = (page: Page): Promise<Sizes> =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>("[data-cls]")].map((el) => {
        const s = getComputedStyle(el);
        return [el.dataset.cls!, [s.fontSize, s.lineHeight].map((v) => Math.round(parseFloat(v) * 10) / 10)];
      }),
    ),
  ) as Promise<Sizes>;
