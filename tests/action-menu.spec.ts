// A list that acts at once has no mark column (#353); the column exists only for items that hold a state.
import { expect, test } from "@playwright/test";

test("an action menu has no mark column: no menu item reserves room for a check", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/components/menu/");
  await page.getByRole("button", { name: "Thao tác máy in" }).first().click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveCount(4);
  await expect(menu.locator("[role='menuitemcheckbox'], [role='menuitemradio']")).toHaveCount(0);
  // each row starts with its icon: nothing before it, nothing hidden that only holds space
  const lead = await menu.getByRole("menuitem").evaluateAll((items) => items.map((i) => i.firstElementChild?.tagName.toLowerCase()));
  expect(lead).toEqual(["svg", "svg", "svg", "svg"]);
  await expect(menu.locator(".invisible")).toHaveCount(0);
});

test("in a menu with a state item, a command still reserves no mark column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/components/menu/");
  await page.getByRole("button", { name: /^Thao tác$/ }).first().click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitemcheckbox")).toHaveCount(1);
  for (const item of await menu.getByRole("menuitem").all()) await expect(item.locator(".invisible")).toHaveCount(0);
});
