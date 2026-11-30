// Work titles (PageTitle, Page, SubpageToolbar, #242): two lines, then the clamp toggle. tests/prerender-app/app/page-title.
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/page-title`;
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const LONGS = ["title-long", "actions-long", "toolbar-long", "page-long"];

async function open(page: Page, size = "") {
  if (size)
    await page.addInitScript((s) => {
      const set = () => document.documentElement?.setAttribute("data-text-size", s);
      new MutationObserver(set).observe(document, { childList: true });
      set();
    }, size);
  await page.goto(URL);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
const section = (page: Page, id: string) => page.locator(`[data-t="${id}"]`);
const toggleOf = (s: Locator) => s.getByRole("button", { name: "Xem đủ tiêu đề" });
/** Lines of text the heading shows (whatever its first line's room for marks). */
const lines = (h1: Locator) =>
  h1.evaluate((el) => {
    const s = getComputedStyle(el);
    return Math.round((el.clientHeight - parseFloat(s.paddingTop)) / parseFloat(s.lineHeight));
  });

for (const size of ["", "dense", "standard"])
  test(`phone: a title takes two lines, a longer one is clamped with a toggle, a short one is one line · ${size || "unset"} (#242)`, async ({ browser }) => {
    const page = await browser.newPage(PHONE);
    await open(page, size);
    for (const id of LONGS) {
      const s = section(page, id);
      await expect(toggleOf(s), id).toHaveCount(1);
      expect(await lines(s.locator("h1")), id).toBe(2);
    }
    for (const [id, n] of [
      ["title-short", 1],
      ["actions-short", 1],
      ["toolbar-short", 1],
      ["title-two", 2],
      ["toolbar-two", 2],
      ["title-unbroken", 2],
    ] as const) {
      expect(await lines(section(page, id).locator("h1")), id).toBe(n);
      await expect(toggleOf(section(page, id)), id).toHaveCount(0);
    }
    // the page never gets wider, a word longer than the row breaks
    expect(await page.evaluate(() => [...document.querySelectorAll("h1, [data-title-toggle]")].filter((e) => e.getBoundingClientRect().right > innerWidth).length)).toBe(0);
    await page.close();
  });

for (const id of LONGS)
  test(`the toggle by keyboard and its 44px touch area · ${id} (#242)`, async ({ browser }) => {
    const page = await browser.newPage(PHONE);
    await open(page);
    const s = section(page, id);
    const h1 = s.locator("h1");
    const toggle = toggleOf(s);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveAttribute("aria-controls", (await h1.getAttribute("id"))!);
    // the heading's name is its whole text, without the toggle's
    await expect(s.getByRole("heading", { level: 1 })).toHaveAccessibleName(/^ẪỔ hợp đồng.*chậm trễ$/);
    const area = await toggle.evaluate((el) => {
      const b = getComputedStyle(el, "::before");
      return [parseFloat(b.width), parseFloat(b.height)];
    });
    expect(Math.min(...area)).toBeGreaterThanOrEqual(44);
    // no other control under the area: it grows over the heading
    const missed = await toggle.evaluate((el) => {
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return [
        [r.right - 1, r.top - 9],
        [r.right - 43, r.top + 12],
        [r.right - 1, r.bottom + 9],
      ].filter(([x, y]) => document.elementFromPoint(x, y) !== el && !el.contains(document.elementFromPoint(x, y)));
    });
    expect(missed).toEqual([]);
    const clamped = (await h1.boundingBox())!.height;
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toBeFocused();
    expect((await h1.boundingBox())!.height).toBeGreaterThan(clamped * 1.9);
    expect(await h1.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect((await h1.boundingBox())!.height).toBeCloseTo(clamped, 1);
    await page.close();
  });

/** Where the headings, the rows and what follows them are. */
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-t] h1, [data-t] button:not([data-title-toggle]), [data-t] p")].map((e) => {
      const r = e.getBoundingClientRect();
      return `${e.tagName} ${Math.round(r.y * 10)} ${Math.round(r.height * 10)}`;
    }),
  );
async function hydration(browser: Browser, opt: object) {
  const off = await browser.newPage({ ...opt, javaScriptEnabled: false });
  await off.goto(URL);
  await expect(off.locator("[data-title-toggle]")).toHaveCount(0); // none in the server HTML
  const before = await places(off);
  await off.close();
  const page = await browser.newPage(opt);
  await page.addInitScript(() => {
    const w = window as unknown as { seen: Set<string> };
    w.seen = new Set();
    new MutationObserver(() => {
      for (const b of document.querySelectorAll("[data-title-toggle]")) w.seen.add(b.closest<HTMLElement>("[data-t]")!.dataset.t!);
    }).observe(document, { childList: true, subtree: true });
  });
  await open(page);
  await expect(toggleOf(section(page, "title-long"))).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  expect(await places(page)).toEqual(before);
  // no toggle that came and went
  const now = await page.evaluate(() => [...document.querySelectorAll("[data-title-toggle]")].map((b) => b.closest<HTMLElement>("[data-t]")!.dataset.t!));
  expect([...(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]))].sort()).toEqual(now.sort());
  await page.close();
}
test("hydration moves nothing and flashes no toggle · 390 (#242)", async ({ browser }) => hydration(browser, PHONE));
test("hydration moves nothing and flashes no toggle · 820 (#242)", async ({ browser }) => hydration(browser, { viewport: { width: 820, height: 1180 } }));

test("a node title is measured again when its content changes, a re-render keeps it open, a new string closes it (#242)", async ({ browser }) => {
  const page = await browser.newPage(PHONE);
  await open(page);
  const s = section(page, "changing");
  await expect(toggleOf(s)).toHaveCount(0);
  await s.getByRole("button", { name: "Đổi tiêu đề" }).click(); // two lines before and after: the box does not resize
  await expect(toggleOf(s)).toHaveCount(1);
  await toggleOf(s).click();
  await s.getByRole("button", { name: /Vẽ lại/ }).click();
  await expect(toggleOf(s)).toHaveAttribute("aria-expanded", "true");
  const r = section(page, "renamed");
  await toggleOf(r).click();
  await expect(toggleOf(r)).toHaveAttribute("aria-expanded", "true");
  await r.getByRole("button", { name: "Đổi tên" }).click();
  await expect(toggleOf(r)).toHaveAttribute("aria-expanded", "false");
  await page.close();
});

test("a node title of boxes shows two lines too, and all of it by the toggle (#242)", async ({ browser }) => {
  const page = await browser.newPage(PHONE);
  await open(page);
  const s = section(page, "node-long");
  expect((await s.locator("h1").boundingBox())!.height).toBeLessThan(50);
  await toggleOf(s).click();
  expect((await s.locator("h1").boundingBox())!.height).toBeGreaterThan(90);
  await expect(toggleOf(section(page, "node-short"))).toHaveCount(0);
  await page.close();
});

test("SubpageToolbar: an expanded title never takes more than 40% of the screen, and scrolls by keyboard (#242)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 420 }, isMobile: true, hasTouch: true });
  await open(page);
  const s = section(page, "toolbar-long");
  const h1 = s.locator("h1");
  await expect(h1).not.toHaveAttribute("tabindex");
  await toggleOf(s).click();
  expect((await h1.boundingBox())!.height).toBeLessThanOrEqual(0.4 * 420 + 1);
  await h1.focus();
  await page.keyboard.press("End");
  await expect.poll(() => h1.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.close();
});

test("a resize adds and removes the toggle; a reading title has none and shows every line (#242)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const s = section(page, "title-long");
  await expect(toggleOf(s)).toHaveCount(0);
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(toggleOf(s)).toHaveCount(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(toggleOf(s)).toHaveCount(0);
  await expect(toggleOf(section(page, "reading-long"))).toHaveCount(0);
});

for (const size of ["", "dense"])
  test(`axe with clamped and expanded titles · ${size || "unset"} (#242)`, async ({ browser }) => {
    const context = await browser.newContext(PHONE);
    const page = await context.newPage();
    await open(page, size);
    for (const id of LONGS.slice(0, 3)) await toggleOf(section(page, id)).click();
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await context.close();
  });
