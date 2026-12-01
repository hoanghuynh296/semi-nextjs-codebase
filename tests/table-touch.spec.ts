// Table rows reach the touch target under a text size (#279); a sortable header's text is in the middle of its cell
// (#280). tests/prerender-app/app/table-touch, and the DataTable docs page (Semi's own font) for the header text.
import { expect, test, type Page } from "@playwright/test";
import { densityAudit } from "../lint/density.mjs";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/table-touch`;
const SIZES = ["", "dense", "standard"];
/** Rows of 1.5.0: 44px times the density unit. */
const ROWS: Record<string, number> = { "": 44, regular: 44, compact: 39.6, airy: 50.6 };
const VIEWS: [number, boolean][] = [[375, true], [820, true], [1280, true], [375, false], [1280, false]];

async function set(page: Page, size: string, density: string) {
  await page.evaluate(
    async ([size, density]) => {
      const { dataset } = document.documentElement;
      if (size) dataset.textSize = size;
      else delete dataset.textSize;
      if (density) dataset.density = density;
      else delete dataset.density;
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    },
    [size, density],
  );
}
async function open(browser: import("@playwright/test").Browser, [width, touch]: [number, boolean], url: string) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: touch });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const rowHeights = (page: Page, id: string) =>
  page.getByTestId(id).locator("tbody tr").evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));
const every = async (page: Page, id: string, want: number, at: string) => {
  for (const h of await rowHeights(page, id)) expect.soft(Math.abs(h - want), `${at} ${id}: ${h}px, want ${want}px`).toBeLessThan(0.1);
};

for (const view of VIEWS) {
  const [width, touch] = view;
  test(`table rows at ${width}${touch ? " touch" : ""}: 44px on touch under a text size, else as in 1.5.0 (#279)`, async ({ browser }) => {
    const page = await open(browser, view, URL);
    for (const size of SIZES)
      for (const [density, px] of Object.entries(ROWS)) {
        await set(page, size, density);
        const at = `${size || "no text size"} ${density || "no density"}`;
        const target = size && (touch || width < 1024) ? 44 : 0;
        const rows = Math.max(px, target);
        for (const id of ["click", "select", "still", "loading", "own"]) await every(page, id, rows, at);
        // The app's own height on the cell: what beat h-11 before still does, taller or shorter; h-10 never did.
        const u = px / 11;
        await every(page, "own-h-10", rows, at);
        await every(page, "own-h-12", 12 * u, at);
        await every(page, "own-h-16", 16 * u, at);
        await every(page, "own-h-px", 60, at);
        if (target) await every(page, "own-h-control", 44, at);
        for (const id of ["own-h-auto", "own-important"]) for (const h of await rowHeights(page, id)) expect.soft(h, `${at} ${id}`).toBeLessThan(44);
        const hits = await page.evaluate(densityAudit, { scope: '[data-testid="click"]' });
        expect.soft(hits.filter((h) => h.rule === "tight-row" || h.rule === "tight-box"), at).toEqual([]);
      }
    await page.close();
  });
}

/** Distance of each header text to the top and the bottom line of its cell (the line itself is not room). */
const headers = (page: Page, scope: string) =>
  page.locator(`${scope} thead th[data-col]`).evaluateAll((ths) =>
    ths.map((th) => {
      const range = document.createRange();
      const text = document.createTreeWalker(th, NodeFilter.SHOW_TEXT).nextNode()!;
      range.selectNodeContents(text);
      const t = range.getBoundingClientRect();
      const c = th.getBoundingClientRect();
      const s = getComputedStyle(th);
      return { sortable: th.hasAttribute("aria-sort"), text: text.textContent, top: t.top - c.top, bottom: c.bottom - t.bottom - parseFloat(s.borderBottomWidth), height: c.height };
    }),
  );

for (const view of [[375, true], [375, false], [1280, false]] as [number, boolean][]) {
  const [width, touch] = view;
  test(`sortable header text at ${width}${touch ? " touch" : ""} is in the middle of its cell, like a plain header's (#280)`, async ({ browser }) => {
    const docs = await open(browser, view, "/components/data-table/");
    const page = await open(browser, view, URL);
    for (const size of SIZES)
      for (const density of Object.keys(ROWS)) {
        const at = `${size || "no text size"} ${density || "no density"}`;
        await set(docs, size, density);
        const found = (await headers(docs, '[data-example="data-table/orders"] [data-density-view]')).filter((h) => h.sortable);
        expect(found.length).toBeGreaterThan(1);
        for (const h of found) expect.soft(Math.abs(h.top - h.bottom), `${at} "${h.text}": ${h.top} / ${h.bottom}`).toBeLessThanOrEqual(1);
        await set(page, size, density);
        const all = await headers(page, '[data-testid="click"]');
        const plain = all.find((h) => !h.sortable)!;
        for (const h of all) expect.soft(Math.abs(h.top - plain.top), `${at} "${h.text}" beside a plain header`).toBeLessThanOrEqual(0.1);
        // Nothing set: 36px times the density unit, 44px and half the line where the sort buttons are 44px.
        const u = ROWS[density] / 11;
        if (!size) expect.soft(Math.abs(all[0].height - (touch && width < 640 ? 11 * u + 0.5 : 9 * u)), `${at} header ${all[0].height}`).toBeLessThan(0.1);
      }
    await docs.close();
    await page.close();
  });
}
