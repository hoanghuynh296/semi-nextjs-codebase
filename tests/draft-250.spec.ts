// Draft of #250: the hide toggles of ListReaderLayout and the two-column sub-nav (app/demo/draft-250).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const focusIn = (page: Page, sel: string) => page.evaluate((s) => Boolean(document.activeElement?.closest(s)), sel);
const list = (page: Page) => page.locator("[data-reader-list]");
const open = async (page: Page, q: string, w = 1440) => {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto(`/demo/draft-250/?${q}`);
  await expect(page.locator("[data-semi=ListReaderLayout]")).toBeVisible();
};
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("the toggle hides the list, stays focused, leaves the list out of the tab order, brings it back", async ({ page }) => {
  await open(page, "view=panes");
  const hide = page.getByRole("button", { name: "Ẩn danh sách", exact: true }).and(page.locator("[data-pane-toggle] button"));
  await hide.focus();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeHidden();
  const show = page.getByRole("button", { name: "Hiện danh sách" });
  await expect(show).toBeFocused();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await focusIn(page, "[data-reader-list]")).toBe(false);
  }
  await noOverflow(page);
  await show.click();
  await expect(list(page)).toBeVisible();
});

test("Alt+\\ from a row moves focus to the toggle; not in a field, not in the narrow layout", async ({ page }) => {
  await open(page, "view=panes");
  await list(page).getByRole("button").nth(1).focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Hiện danh sách" })).toBeFocused();
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeVisible();
  await page.getByLabel("Trả lời nhanh").focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeVisible();
  await page.setViewportSize({ width: 700, height: 900 });
  await expect(page.locator("[data-pane-toggle] button:visible")).toHaveCount(0);
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeVisible();
});

test("hidden on a wide window, then narrow, then back: the narrow layout works; closing brings the list and focus back", async ({ page }) => {
  await open(page, "view=panes");
  await page.keyboard.press("Alt+Backslash");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(list(page)).toBeHidden();
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect(list(page)).toBeVisible();
  expect(await focusIn(page, "[data-reader-list]")).toBe(true);
  await list(page).getByRole("button").first().click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(list(page)).toBeHidden();
  await page.getByRole("button", { name: "Thao tác khác" }).first().click();
  await page.getByRole("menuitem", { name: "Đóng thư" }).click();
  await expect(list(page)).toBeVisible();
});

test("sub-nav: button and Alt+[, focus, remembered only when asked", async ({ page }) => {
  await open(page, "view=subnav&remember=1");
  const nav = page.locator("[data-page-subnav]");
  await nav.getByRole("button", { name: "Đã gửi" }).focus();
  await page.keyboard.press("Alt+BracketLeft");
  await expect(nav).toBeHidden();
  await expect(page.getByRole("button", { name: "Hiện menu phụ" })).toBeFocused();
  await page.reload();
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Hiện menu phụ" }).click();
  await expect(nav).toBeVisible();
  // narrow: the sheet trigger of today, no toggle
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(page.locator("[data-page-subnav-trigger]")).toBeVisible();
  await expect(page.locator('[data-pane-toggle="subnav"] button:visible')).toHaveCount(0);
  await noOverflow(page);
  await open(page, "view=subnav");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(nav).toBeHidden();
  await page.reload();
  await expect(nav).toBeVisible();
});

for (const theme of ["dark", "light"] as const)
  test(`axe, hidden and shown, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
    for (const hidden of [false, true]) {
      await open(page, "view=subnav");
      if (hidden) {
        await page.keyboard.press("Alt+Backslash");
        await page.keyboard.press("Alt+BracketLeft");
        await expect(list(page)).toBeHidden();
      }
      await page.waitForTimeout(800); // the breadcrumb fade
      const r = await new AxeBuilder({ page }).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
    }
  });
