// The product's text size (data-text-size, #249): nothing set = the sizes of v1.4.0; dense / standard = the issue's
// table at phone, tablet, touch laptop width and desktop; density, type scale, wrappers, overlays.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { isTouch, render, sizes, TOKENS_CSS, TYPE_CLASSES, typeCss, VIEWPORTS, type Sizes } from "./text-sizes";

const BASELINE = join(process.cwd(), "tests/fixtures/type-sizes-1.4.0.json");
const DENSITIES = ["", "compact", "regular", "airy"];
const SCALES = ["", "even", "contrast"];
let css = "";
test.beforeAll(async () => {
  css = await typeCss(process.env.SEMI_TYPE_TOKENS ?? TOKENS_CSS);
});

async function at(browser: Browser, [, width, height, touch]: (typeof VIEWPORTS)[number], run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  await run(page);
  await context.close();
}
const set = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

/** Every density × type scale, on <html> and on a wrapper, with no text size. */
async function unset(browser: Browser) {
  const out: Record<string, Record<string, string>> = {};
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const density of DENSITIES)
        for (const scale of SCALES)
          for (const on of ["html", "wrapper"]) {
            const a = set({ "data-density": density, "data-type-scale": scale });
            await render(page, css, on === "html" ? a : {}, on === "html" ? [] : [a]);
            const got = await sizes(page);
            (out[v[0]] ??= {})[`${on} ${density || "-"} ${scale || "-"}`] = Object.entries(got)
              .filter(([c]) => c !== "text-label")
              .map(([c, [f, l]]) => `${c} ${f}/${l}`)
              .join(" · ");
          }
    });
  return out;
}

// The fixture was measured on v1.4.0 (f89224f), before the text size existed:
//   git show f89224f:tokens/tokens.css > /tmp/t.css; SEMI_TYPE_TOKENS=/tmp/t.css SEMI_TYPE_WRITE=1 npx playwright test tests/text-size.spec.ts -g v1.4.0
test("text size · nothing set: every type utility computes to its v1.4.0 size, in every density and type scale", async ({ browser }) => {
  const now = await unset(browser);
  if (process.env.SEMI_TYPE_WRITE) writeFileSync(BASELINE, JSON.stringify(now, null, 1) + "\n");
  expect(Object.values(now).map((v) => Object.keys(v).length)).toEqual(VIEWPORTS.map(() => DENSITIES.length * SCALES.length * 2));
  expect(now).toEqual(JSON.parse(readFileSync(BASELINE, "utf8")));
});

test("text size · an unknown value and an empty one change nothing; text-label is text-chrome until a text size is set", async ({ browser }) => {
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      await render(page, css, {});
      const plain = await sizes(page);
      expect(plain["text-label"]).toEqual([12, 18]);
      expect(plain["text-label"]).toEqual(plain["text-chrome"]);
      for (const value of ["today", "", "Dense"]) {
        await render(page, css, { "data-text-size": value });
        expect(await sizes(page), value).toEqual(plain);
      }
    });
});

// The issue's table: [size, line height]; a line height it leaves out is the token's own.
const DESKTOP: Sizes = { "text-hero": [36, 39.6], "text-title-xl": [44, 52.8], "text-tab-xl": [28, 33.6], "text-section": [20, 26], "text-figure": [18, 22.5], "text-lead": [16, 25.6], "text-input": [15, 22], "text-ui": [15, 22], "text-label": [13, 18], "text-chrome": [12, 16], "text-tag": [11, 15.4], "text-badge": [11, 11], "text-overline": [11, 16.5], "text-nav-label": [11, 15.4] };
const DENSE: Sizes = { "text-hero": [34, 41], "text-title-xl": [34, 41], "text-tab-xl": [28, 34], "text-section": [20, 25], "text-figure": [20, 25], "text-lead": [17, 22], "text-input": [17, 22], "text-ui": [15, 20], "text-label": [15, 20], "text-chrome": [13, 18], "text-tag": [12, 16], "text-badge": [11, 11], "text-overline": [12, 16], "text-nav-label": [12, 16] };
const STANDARD: Sizes = { ...DENSE, "text-ui": [17, 22], "text-section": [22, 28] };
const TABLE = { dense: DENSE, standard: STANDARD };
const want = (id: "dense" | "standard", touch: boolean) => (touch ? TABLE[id] : DESKTOP);
/** data-density="compact" under a text size: 14 / 15 on desktop, the table on touch. */
const compact = (id: "dense" | "standard", touch: boolean): Sizes => (touch ? TABLE[id] : { ...DESKTOP, "text-ui": [14, 22], "text-input": [14, 22], "text-lead": [15, 24] });
/** data-type-scale="contrast" under a text size: its own headings, never under the table's. */
const contrast = (id: "dense" | "standard", width: number, touch: boolean): Sizes => ({
  ...want(id, touch),
  "text-figure": [22, 27.5],
  "text-section": [24, 31.2],
  "text-title-xl": [52, 62.4],
  ...(width < 640 ? { "text-hero": [34, 41], "text-tab-xl": [28, 34] } : { "text-hero": [44, 48.4], "text-tab-xl": [32, 38.4] }),
});

test("text size · dense and standard match the table on <html> and on a wrapper, with the default density and scale", async ({ browser }) => {
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const id of ["dense", "standard"] as const) {
        const a = { "data-text-size": id };
        for (const [html, wrappers] of [
          [a, []],
          [{}, [a]],
          [{ "data-type-scale": "even", "data-density": "regular", ...a }, []],
          [a, [{ "data-type-scale": "even" }]],
          [{ "data-type-scale": "even" }, [a]],
          [{ "data-text-size": id === "dense" ? "standard" : "dense" }, [a]], // the nearest one wins
        ] as [Record<string, string>, Record<string, string>[]][]) {
          await render(page, css, html, wrappers);
          expect(await sizes(page), `${v[0]} ${id} ${JSON.stringify([html, wrappers])}`).toEqual(want(id, isTouch(v)));
        }
      }
    });
});

test("text size · with compact density and with the contrast scale, in any nesting", async ({ browser }) => {
  const other = { dense: "standard", standard: "dense" } as const;
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const id of ["dense", "standard"] as const) {
        const a = { "data-text-size": id };
        const b = { "data-text-size": other[id] };
        for (const [x, expected] of [
          [{ "data-density": "compact" }, compact(id, isTouch(v))],
          [{ "data-type-scale": "contrast" }, contrast(id, v[1], isTouch(v))],
        ] as [Record<string, string>, Sizes][])
          for (const [html, wrappers] of [
            [{ ...a, ...x }, []],
            [{}, [{ ...a, ...x }]],
            [a, [x]],
            [x, [a]],
            [b, [a, x]],
            [b, [x, a]],
            [{ ...b, ...x }, [a]],
            [x, [b, a]],
          ] as [Record<string, string>, Record<string, string>[]][]) {
            await render(page, css, html, wrappers);
            expect(await sizes(page), `${v[0]} ${id} ${JSON.stringify([html, wrappers])}`).toEqual(expected);
          }
        // both at once
        await render(page, css, { ...a, "data-density": "compact", "data-type-scale": "contrast" });
        expect(await sizes(page)).toEqual({ ...contrast(id, v[1], isTouch(v)), ...Object.fromEntries(["text-ui", "text-lead", "text-input"].map((k) => [k, compact(id, isTouch(v))[k]])) });
      }
    });
});

test("text size · rem: the sizes follow the browser's font size (WCAG 1.4.4)", async ({ browser }) => {
  await at(browser, VIEWPORTS[3], async (page) => {
    await render(page, css + "html{font-size:20px}", { "data-text-size": "dense" });
    const got = await sizes(page);
    for (const c of TYPE_CLASSES) expect(got[c][0], c).toBeCloseTo(DESKTOP[c][0] * 1.25, 0);
  });
});

test("text size · portaled overlays follow <html>, never a wrapper around their trigger", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const size = (l: ReturnType<Page["locator"]>) => l.evaluate((el) => getComputedStyle(el).getPropertyValue("--text-ui").trim());
  const readAll = async () => {
    await page.goto("/components/modal/");
    await page.waitForLoadState("networkidle");
  };
  const openModal = async () => {
    await page.locator("[data-example] [data-density-view] button").first().click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    return dialog;
  };
  await readAll();
  // a wrapper: its own content changes, the dialog it opens does not
  await page.evaluate(() => document.querySelector("[data-example] [data-density-view]")!.setAttribute("data-text-size", "standard"));
  expect(await size(page.locator("[data-example] [data-density-view]").first())).toMatch(/^0?\.9375rem$/);
  let dialog = await openModal();
  expect(await dialog.evaluate((el) => !el.closest("[data-text-size]"))).toBe(true);
  expect(await size(dialog)).toMatch(/^0?\.875rem$/);
  // <html>: the dialog too
  await readAll();
  await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "standard"));
  dialog = await openModal();
  expect(await size(dialog)).toMatch(/^0?\.9375rem$/);
});

test("text size · the docs page: its three columns measure today, dense and standard, with no page overflow", async ({ browser }) => {
  for (const v of VIEWPORTS.slice(0, 4))
    await at(browser, v, async (page) => {
      await page.goto("/foundations/text-size/");
      await page.waitForLoadState("networkidle");
      const columns = await page.evaluate(() =>
        [...document.querySelectorAll("#live [data-density-skip]")].map((c) =>
          Object.fromEntries([...c.querySelectorAll<HTMLElement>("[data-specimen]")].map((el) => [el.dataset.specimen!, Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10])),
        ),
      );
      const fonts = (s: Sizes) => Object.fromEntries(Object.entries(s).map(([k, [f]]) => [k, f]));
      expect(columns).toHaveLength(3);
      expect(columns[0]["text-ui"]).toBe(14);
      expect(columns[1]).toEqual(fonts(want("dense", isTouch(v))));
      expect(columns[2]).toEqual(fonts(want("standard", isTouch(v))));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), v[0]).toBe(0);
      const clipped = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-specimen]")].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.dataset.specimen));
      expect(clipped, v[0]).toEqual([]);
    });
});
