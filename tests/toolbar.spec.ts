// Toolbar (#238) on its doc page: the WAI-ARIA toolbar pattern. One Tab stop for the whole bar (the last focused tool),
// ←/→ (↑/↓ when vertical) and Home / End between tools with wrapping, a disabled tool focusable but inert
// (aria-disabled), toggle tools with aria-pressed, a CustomSelect in a ToolbarItem keeping its own keys while open, and
// preserveFocus leaving focus where it was on a pointer press.
import { expect, test, type Locator, type Page } from "@playwright/test";

/** React adopts the static HTML (slow on CI): wait for its fiber key before pressing anything. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}

/** How many tools of the bar are in the Tab order (tabindex 0): always exactly one. */
async function tabStops(bar: Locator) {
  return bar.locator('[data-toolbar-tool][tabindex="0"], [data-toolbar-item] [tabindex="0"]').count();
}

for (const theme of ["dark", "light"] as const) {
  test(`Toolbar keyboard (#238, ${theme}): one Tab stop, arrows wrap, Home / End, disabled tools stay focusable, aria-pressed`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/components/toolbar/");
    await hydrated(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const ex = page.locator('[data-example="toolbar/editor"]');
    const bar = ex.getByRole("toolbar", { name: "Định dạng" });
    await expect(bar).toHaveAttribute("aria-orientation", "horizontal");
    await expect(bar.getByRole("group")).toHaveCount(3);
    await expect(bar.getByRole("separator")).toHaveCount(3);
    await expect.poll(() => tabStops(bar)).toBe(1);

    const select = bar.getByRole("button", { name: /Kiểu đoạn/ });
    const bold = bar.getByRole("button", { name: "Đậm" });
    const italic = bar.getByRole("button", { name: "Nghiêng" });
    const undo = bar.getByRole("button", { name: "Hoàn tác" });
    const redo = bar.getByRole("button", { name: "Làm lại" });
    const more = bar.getByRole("button", { name: "Thêm định dạng" });
    const status = ex.getByRole("status");

    // Tab enters on the first tool and the next Tab leaves the bar
    await select.focus();
    await page.keyboard.press("Shift+Tab");
    await expect(select).not.toBeFocused();
    await page.keyboard.press("Tab");
    await expect(select).toBeFocused();
    await page.keyboard.press("Tab");
    expect(await bar.evaluate((el) => el.contains(document.activeElement))).toBe(false);

    // arrows move, the Tab stop follows the focused tool
    await page.keyboard.press("Shift+Tab");
    await expect(select).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(bold).toBeFocused();
    await expect(bold).toHaveAttribute("tabindex", "0");
    await expect(select).toHaveAttribute("tabindex", "-1");
    await expect.poll(() => tabStops(bar)).toBe(1);

    // a toggle tool: aria-pressed and the selected fill
    await expect(bold).toHaveAttribute("aria-pressed", "true");
    await expect(italic).toHaveAttribute("aria-pressed", "false");
    const fill = (l: Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await fill(bold)).not.toBe(await fill(italic));
    await page.keyboard.press("ArrowRight");
    await expect(italic).toBeFocused();
    await page.keyboard.press("Space");
    await expect(italic).toHaveAttribute("aria-pressed", "true");
    await expect(status).toHaveText("Nghiêng");

    // leaving and coming back lands on the last focused tool
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(italic).toBeFocused();

    // End, then wrapping both ways, Home
    await page.keyboard.press("End");
    await expect(more).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(select).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(more).toBeFocused();
    await page.keyboard.press("Home");
    await expect(select).toBeFocused();

    // a disabled tool is reached by the arrows, announced as disabled, and does nothing
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await expect(redo).toBeFocused();
    await expect(redo).toHaveAttribute("aria-disabled", "true");
    await expect(redo).not.toHaveAttribute("disabled", /.*/);
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("Nghiêng");
    await page.keyboard.press("ArrowLeft");
    await expect(undo).toBeFocused();
    await expect(undo).not.toHaveAttribute("aria-disabled", /.*/);
  });
}

test("Toolbar item (#238): a CustomSelect keeps its own keys while open; arrows move on when it is closed", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/components/toolbar/");
  await hydrated(page);
  const ex = page.locator('[data-example="toolbar/editor"]');
  const bar = ex.getByRole("toolbar", { name: "Định dạng" });
  const select = bar.getByRole("button", { name: /Kiểu đoạn/ });
  await select.focus();
  await page.keyboard.press("ArrowDown");
  await expect(select).toHaveAttribute("aria-expanded", "true");
  // open: ←/→ and End belong to the list, not the bar
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("End");
  await expect(select).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(select).toHaveAttribute("aria-expanded", "false");
  await expect(select).toContainText("Tiêu đề 3");
  await expect(ex.getByRole("status")).toHaveText("Đổi kiểu đoạn");
  await page.keyboard.press("ArrowRight");
  await expect(bar.getByRole("button", { name: "Đậm" })).toBeFocused();
});

test("Toolbar pointer (#238): preserveFocus keeps focus where it was; a disabled tool ignores clicks", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/components/toolbar/");
  await hydrated(page);
  const ex = page.locator('[data-example="toolbar/editor"]');
  const bar = ex.getByRole("toolbar", { name: "Định dạng" });
  const select = bar.getByRole("button", { name: /Kiểu đoạn/ });
  await select.focus();
  const underline = bar.getByRole("button", { name: "Gạch chân" });
  await underline.click();
  await expect(underline).toHaveAttribute("aria-pressed", "true");
  await expect(select).toBeFocused();
  await bar.getByRole("button", { name: "Làm lại" }).click({ force: true }); // Playwright waits for an aria-disabled button to enable
  await expect(ex.getByRole("status")).toHaveText("Gạch chân");
});

test("Toolbar vertical (#238): ↑/↓ move, ←/→ do not; a pressed tool is the selected one", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/components/toolbar/");
  await hydrated(page);
  const ex = page.locator('[data-example="toolbar/vertical"]');
  const bar = ex.getByRole("toolbar", { name: "Công cụ" });
  await expect(bar).toHaveAttribute("aria-orientation", "vertical");
  await expect(bar.getByRole("separator")).toHaveAttribute("aria-orientation", "horizontal");
  const move = bar.getByRole("button", { name: "Di chuyển" });
  const brush = bar.getByRole("button", { name: "Vẽ" });
  const trash = bar.getByRole("button", { name: "Xoá" });
  await move.focus();
  await page.keyboard.press("ArrowRight");
  await expect(move).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(brush).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(brush).toHaveAttribute("aria-pressed", "true");
  await expect(move).toHaveAttribute("aria-pressed", "false");
  await expect(ex.getByRole("status")).toHaveText("Đang dùng: Vẽ");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(trash).toBeFocused();
});
