// Draft check of #246 (the demo route): the large title collapses into the bar on touch, one h1, nothing moves.
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, query: string) {
  await page.goto(`/demo/large-title/?${query}`);
  await page.locator("[data-demo-ready]").waitFor();
  await page.evaluate(() => document.fonts.ready);
}
const scrollTo = (page: Page, y: number) =>
  page.evaluate((top) => {
    (document.querySelector("main[data-shell-card]") ?? document.scrollingElement!).scrollTop = top;
  }, y);

for (const [width, height] of [[390, 844], [820, 1180]] as const)
  for (const frame of ["shell", "document"])
    for (const scheme of ["dark", "light"] as const)
      test(`collapses and comes back: ${width}, ${frame}, ${scheme}`, async ({ browser, baseURL }) => {
        const context = await browser.newContext({ baseURL, viewport: { width, height }, hasTouch: true, isMobile: true });
        const page = await context.newPage();
        await page.addInitScript((t) => localStorage.setItem("semi-theme", t), scheme);
        await open(page, `frame=${frame}&title=long`);
        const header = page.locator("[data-semi=RouteHeader]");
        const h1 = page.getByRole("heading", { level: 1 });
        await expect(header).toHaveAttribute("data-large-title", "rest");
        const bar = await header.boundingBox();
        for (const [y, state] of [[0, "rest"], [60, "rest"], [500, "bar"], [0, "rest"]] as const) {
          await scrollTo(page, y);
          await expect(header).toHaveAttribute("data-large-title", state);
          await expect(page.locator("[data-bar-title]")).toHaveCSS("opacity", state === "bar" ? "1" : "0");
          await expect(h1).toHaveCount(1);
          expect(await header.boundingBox()).toEqual(bar);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
        }
        await context.close();
      });

test("a keyboard focus in the trail brings it back over the copy", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "title=long&trail=record&bar=banner");
  await scrollTo(page, 600);
  const link = page.getByRole("navigation", { name: /đường dẫn|breadcrumb/i }).getByRole("link").first();
  const item = link.locator("xpath=..");
  await expect(item).toHaveCSS("opacity", "0");
  await link.focus();
  await expect(item).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-bar-title]")).toHaveCSS("opacity", "0");
  await context.close();
});

test("desktop draws nothing of it", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await open(page, "title=long");
  await scrollTo(page, 400);
  await expect(page.locator("[data-bar-title], [data-large-title]")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveCSS("font-size", "18px");
  await context.close();
});
