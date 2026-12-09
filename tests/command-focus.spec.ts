// CommandDialog / CommandPalette focus (#342): the opener gets focus back on close, an item that moves focus keeps it,
// an item that opens a Drawer hands focus to it and back to the opener, the search row's ring follows the panel's
// corners, and an inline Command with autoFocus still takes focus.
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/command-focus`;
async function open(page: Page) {
  await page.goto(URL);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}

for (const kind of ["dialog", "palette"] as const) {
  const button = kind === "dialog" ? "Open dialog" : "Open palette";
  const surface = (page: Page) => page.locator(`[data-semi="${kind === "dialog" ? "CommandDialog" : "CommandPalette"}"] [role="dialog"]`);

  test(`${kind}: opened by keyboard, Escape returns focus to the button (#342)`, async ({ page }) => {
    await open(page);
    const opener = page.getByRole("button", { name: button, exact: true });
    await opener.focus();
    await page.keyboard.press("Enter");
    const dlg = surface(page);
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test(`${kind}: the search row follows the panel's top corners, so its focus ring is not clipped (#342)`, async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: button, exact: true }).click();
    const dlg = surface(page);
    await expect(dlg.getByRole("combobox")).toBeFocused();
    const r = await dlg.evaluate((d) => {
      const frame = d.querySelector<HTMLElement>("[data-field-frame]")!;
      const cs = getComputedStyle(frame);
      const a = d.getBoundingClientRect();
      const b = frame.getBoundingClientRect();
      return { tl: cs.borderTopLeftRadius, tr: cs.borderTopRightRadius, bl: cs.borderBottomLeftRadius, panel: getComputedStyle(d).borderTopLeftRadius, inside: b.left >= a.left && b.right <= a.right && b.top >= a.top };
    });
    expect(r.inside).toBe(true);
    expect(r.panel).not.toBe("0px");
    expect(r.tl).toBe(r.panel);
    expect(r.tr).toBe(r.tl);
    expect(r.bl).toBe("0px");
  });

  test(`${kind}: an item that focuses a page element leaves it focused after Enter (#342)`, async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: button, exact: true }).click();
    const dlg = surface(page);
    await dlg.getByRole("combobox").fill("field");
    await page.keyboard.press("Enter");
    await expect(dlg).toHaveCount(0);
    await expect(page.getByLabel("Target field")).toBeFocused();
  });

  test(`${kind}: an item that opens a Drawer leaves focus in it, closing it returns to the opener (#342)`, async ({ page }) => {
    await open(page);
    const opener = page.getByRole("button", { name: button, exact: true });
    await opener.click();
    await surface(page).getByRole("combobox").fill("drawer");
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Drawer of the item" });
    await expect(drawer).toBeVisible();
    await expect.poll(() => drawer.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

test("Modal: Escape returns focus to the button that opened it (#342)", async ({ page }) => {
  await open(page);
  const opener = page.getByRole("button", { name: "Open modal", exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  const modal = page.getByRole("dialog", { name: "Modal of the page" });
  await expect(modal).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test.describe("touch pointer", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("the palette input still takes focus on open, and Escape returns to the opener (#342, deliberate: a palette is for typing)", async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => matchMedia("(pointer: fine)").matches)).toBe(false);
    const opener = page.getByRole("button", { name: "Open palette", exact: true });
    await opener.focus();
    await opener.dispatchEvent("click");
    const dlg = page.locator('[data-semi="CommandPalette"] [role="dialog"]');
    await expect(dlg.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
});

test("inline Command with autoFocus takes focus on mount (#342)", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("combobox", { name: "Inline search" })).toBeFocused();
});
