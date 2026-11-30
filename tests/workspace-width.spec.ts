// WorkspaceLayout by its own width (#250): side by side from 832px of the layout, whatever the window. The panel is
// 380px, the gap 16, so the result never gets less than 436px beside it.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

/** "side 380+436" or "stack 600+600", and the gap between the panel and the result. */
async function arrangement(layout: Locator) {
  return layout.evaluate((el) => {
    const [a, b] = [...el.querySelectorAll("[data-workspace-panes] > section")].map((s) => s.getBoundingClientRect());
    const side = Math.abs(a.top - b.top) < 1 && b.left >= a.right;
    return { text: `${side ? "side" : "stack"} ${Math.round(a.width)}+${Math.round(b.width)}`, gap: Math.round(side ? b.left - a.right : b.top - a.bottom) };
  });
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

for (const theme of ["dark", "light"] as const)
  test(`full window in the shell · ${theme}: phone and tablet stacked, 1180 and 1440 side by side`, async ({ browser }) => {
    for (const [width, height, touch, want] of [
      [390, 844, true, "stack 358+358"],
      [820, 1180, true, "stack 676+676"],
      [1180, 820, true, "side 380+640"],
      [1440, 900, false, "side 380+748"],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme: theme });
      const page = await ctx.newPage();
      await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
      await page.goto("/demo/workspace/");
      const a = await arrangement(page.locator("[data-semi=WorkspaceLayout]"));
      expect(a, `${width}`).toEqual({ text: want, gap: 16 });
      await noOverflow(page);
      const { violations } = await new AxeBuilder({ page }).include("[data-semi=WorkspaceLayout]").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(violations.map((v) => `${width} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
      await ctx.close();
    }
  });

test("the edges: the rail from a 976px window, the menu opened by hand from 1128", async ({ page }) => {
  await page.setViewportSize({ width: 975, height: 800 });
  await page.goto("/demo/workspace/");
  const layout = page.locator("[data-semi=WorkspaceLayout]");
  for (const [width, want] of [[975, "stack 831+831"], [976, "side 380+436"], [1023, "side 380+483"], [1024, "side 380+484"], [1127, "side 380+587"], [1180, "side 380+640"]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => (await arrangement(layout)).text, { message: `rail, ${width}` }).toBe(want);
    await noOverflow(page);
  }
  await page.getByRole("button", { name: "Mở rộng menu" }).click();
  for (const [width, want] of [[1127, "stack 831+831"], [1128, "side 380+436"], [1180, "side 380+488"], [1024, "stack 728+728"]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => (await arrangement(layout)).text, { message: `menu, ${width}` }).toBe(want);
    await noOverflow(page);
  }
});

test("a 600px box in a 1440 window is the layout of a narrow window: stacked, action at the bottom of the screen, Tab order panel then result", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 560 });
  await page.goto("/demo/workspace/");
  const layout = page.locator("[data-semi=WorkspaceLayout]");
  await layout.evaluate((el) => (el.parentElement!.style.width = "600px"));
  await expect.poll(async () => (await arrangement(layout)).text).toMatch(/^stack /);
  const main = (await page.locator("main#main").boundingBox())!;
  const send = (await page.getByRole("button", { name: "Gửi hỏi giá" }).boundingBox())!;
  expect(send.y + send.height).toBeLessThanOrEqual(main.y + main.height);
  expect((await page.getByRole("region", { name: "Bảng điều khiển" }).boundingBox())!.height).toBeGreaterThan(main.height);
  const { violations } = await new AxeBuilder({ page }).include("[data-semi=WorkspaceLayout]").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  // every stop, in the visual order
  await layout.getByRole("link", { name: "Về Mua hàng" }).focus();
  const tops: number[] = [];
  for (let i = 0; i < 6; i++) {
    tops.push(await page.evaluate(() => document.activeElement!.getBoundingClientRect().top + document.querySelector("main#main")!.scrollTop));
    expect(await page.evaluate(() => Boolean(document.activeElement!.closest("[data-semi=WorkspaceLayout]")))).toBe(true);
    await page.keyboard.press("Tab");
  }
  expect(tops.slice(0, 6)).toEqual([...tops].sort((a, b) => a - b));
});

/** The room in a 1440 window with 24px on each side (v1.4.0: the same). `-side` and `auto-auto` have a 200px neighbour. */
const WIDE = {
  block: "24+1392",
  "block-mx": "40+1360",
  "block-max": "220+1000",
  "col-mx-auto": "24+1392",
  "col-mx-auto-max": "220+1000",
  "col-self-start": "24+1392",
  "col-center": "24+1392",
  "w-fit": "24+1392",
  "parent-fit": "24+1392",
  row: "24+1392",
  "row-side": "24+1192",
  "row-grow": "24+1392",
  "grid-auto": "24+1392",
  "grid-auto-auto": "24+1192",
  "grid-center": "24+1392",
  inline: "24+1392",
  float: "24+1392",
};

for (const js of [true, false])
  test(`boxes of one server page, ${js ? "hydrated" : "server HTML alone"}: 831 stacks, 832 sits side by side; className, every kind of parent, fixed`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: js });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/workspace-box`);
    const box = async (id: string) => {
      // (page.evaluate works without page JavaScript)
      const l = page.locator(`[data-box="${id}"] [data-semi=WorkspaceLayout]`);
      return { a: await arrangement(l), width: Math.round((await l.boundingBox())!.width) };
    };
    expect(await box("600")).toEqual({ a: { text: "stack 600+600", gap: 16 }, width: 600 });
    expect(await box("831")).toEqual({ a: { text: "stack 831+831", gap: 16 }, width: 831 });
    expect(await box("832")).toEqual({ a: { text: "side 380+436", gap: 16 }, width: 832 });
    // className: the app's gap (`!`: a plain gap-8 loses to gap-group, as before) is the panes' gap, its margins are the box's
    expect(await box("gap")).toEqual({ a: { text: "side 380+456", gap: 32 }, width: 868 });
    // and its align-items, where the regions are stacked: the panel is as wide as its content, in the middle
    const items = (await page.locator('[data-box="items"] section').first().boundingBox())!;
    expect(items.width).toBeLessThan(500);
    expect(Math.abs(items.x + items.width / 2 - 300)).toBeLessThanOrEqual(1);
    // a parent that shrinks to fit: the room there is, in a container (a Page) and without one, as v1.4.0 (content as
    // wide as the room). Left edge + width.
    const room = async (id: string) => {
      const r = (await page.locator(`[data-box="${id}"] [data-semi=WorkspaceLayout]`).boundingBox())!;
      return `${Math.round(r.x)}+${Math.round(r.width)}`;
    };
    for (const prefix of ["page", "bare"])
      for (const [id, wide] of Object.entries(WIDE)) expect(await room(`${prefix}-${id}`), `${prefix} ${id}`).toBe(wide);
    expect(await box("fit-600")).toEqual({ a: { text: "stack 600+600", gap: 16 }, width: 600 });
    expect([await room("short"), await room("short-max")]).toEqual(["0+1440", "420+600"]);
    // PageSkeleton takes the same room
    expect((await page.locator("[data-skeleton] [data-semi=PageSkeleton]").boundingBox())!.width).toBe(1440);
    // position: fixed inside is still placed by the window
    const fixed = (await page.locator('[data-fixed="600"]').boundingBox())!;
    expect([fixed.x, fixed.y + fixed.height]).toEqual([0, 900]);
    expect(errors).toEqual([]);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const prefix of ["page", "bare"])
      for (const id of Object.keys(WIDE)) expect(await room(`${prefix}-${id}`), `390 ${prefix} ${id}`).toBe(id === "block-mx" ? "40+310" : id.endsWith("-side") || id === "grid-auto-auto" ? "24+142" : "24+342");
    for (const id of ["600", "832", "gap", "items", "fit-600"]) expect((await box(id)).a.text).toMatch(/^stack /);
    await noOverflow(page);
    await ctx.close();
  });

test("PageSkeleton workspace switches where the layout does", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/components/skeleton/");
  const sk = page.locator('[data-shape="workspace"] [data-semi=PageSkeleton]');
  await expect(sk).toBeVisible();
  for (const [w, side] of [[831, false], [832, true]] as const) {
    await sk.evaluate((el, w) => ((el.style.cssText = `width:${w}px;max-width:none;padding:0`)), w);
    const [a, b] = await sk.evaluate((el) => [...el.querySelectorAll("[role=status] > div")].map((d) => d.getBoundingClientRect().left));
    expect(b > a, `${w}`).toBe(side);
  }
});
