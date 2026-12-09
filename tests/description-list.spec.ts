// DescriptionList (#340): <dl> semantics, one label width per labelWidth, stacking by the list's own width (phone and
// a 360px column on a wide screen), empty values, contrast and axe in both themes.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { a11yHits } from "./contrast";

const WIDTH = { md: 192, lg: 224 } as const;

async function open(page: Page, theme: "dark" | "light") {
  await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
  await page.goto("/components/description-list/");
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  await expect(page.locator('[data-example="description-list/order"] dl').first()).toBeVisible();
}

const lists = (page: Page) => page.locator('[data-example="description-list/order"] [data-semi="DescriptionList"]');

for (const theme of ["dark", "light"] as const) {
  test(`DescriptionList · axe and contrast · ${theme}`, async ({ page }) => {
    await open(page, theme);
    const { violations } = await new AxeBuilder({ page })
      .include('[data-example="description-list/order"]')
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    expect(await a11yHits(page)).toEqual([]);
  });
}

test("DescriptionList · dl semantics, empty value and 0", async ({ page }) => {
  await open(page, "dark");
  const first = lists(page).first();
  expect(await first.evaluate((el) => el.tagName)).toBe("DL");
  expect(await first.getAttribute("aria-label")).toBe("Chi tiết đơn hàng");
  expect(await first.evaluate((el) => [...el.children].every((c) => c.getAttribute("data-semi") === "DescriptionItem" && [...c.children].map((x) => x.tagName).join() === "DT,DD"))).toBe(true);
  // undefined, null, false and "" all show the dash and the screen-reader string
  const empties = first.locator("dd").filter({ hasText: "không có" });
  await expect(empties).toHaveCount(4);
  for (const dd of await empties.all()) {
    expect(await dd.locator("[aria-hidden=true]").textContent()).toBe("—");
    await expect(dd.locator(".sr-only")).toHaveText("không có");
  }
  await expect(first.locator("dd").nth(3)).toHaveText("0");
});

// lists in the example: 0 = md card, 1 = md bare (card={false}), 2 = lg card
for (const [i, name, w] of [[0, "md card", WIDTH.md], [1, "md bare", WIDTH.md], [2, "lg card", WIDTH.lg]] as const) {
  test(`DescriptionList · label column is ${w}px · ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "dark");
    const widths = await lists(page).nth(i).locator("dt").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(widths.length).toBeGreaterThan(1);
    for (const x of widths) expect(Math.abs(x - w)).toBeLessThanOrEqual(1);
  });
}

test("DescriptionList · stacks on a phone and in a 360px container", async ({ page }) => {
  // dd.top >= dt.bottom for every pair of list i
  const stacked = (i: number) =>
    lists(page).nth(i).locator("dt").evaluateAll((dts) => dts.every((dt) => dt.nextElementSibling!.getBoundingClientRect().top >= dt.getBoundingClientRect().bottom - 0.5));
  const sideBySide = (i: number) =>
    lists(page).nth(i).locator("dt").first().evaluate((dt) => dt.nextElementSibling!.getBoundingClientRect().left > dt.getBoundingClientRect().left + 100);

  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "dark");
  for (const i of [0, 1, 2]) expect(await stacked(i)).toBe(true);

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const i of [0, 1, 2]) expect(await sideBySide(i)).toBe(true);
  // the list's own width decides, not the viewport: a 360px column on a wide screen stacks (card and bare)
  for (const i of [0, 1, 2]) await lists(page).nth(i).evaluate((dl) => { const box = (dl.closest("[data-semi=Card]") ?? dl) as HTMLElement; box.style.width = "360px"; });
  for (const i of [0, 1, 2]) expect(await stacked(i)).toBe(true);
});

test("DescriptionList · a long unbroken value wraps without overflow at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  // the example preview scrolls sideways by itself, so check it and every value too
  const preview = page.locator('[data-example="description-list/order"] [data-example-preview]');
  expect(await preview.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const over = await lists(page).locator("dd").evaluateAll((dds) => dds.filter((d) => d.scrollWidth > d.clientWidth + 1).length);
  expect(over).toBe(0);
});
