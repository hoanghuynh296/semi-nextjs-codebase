// Toolbar (#238) on its doc page: the WAI-ARIA toolbar pattern. One Tab stop for the whole bar (the last focused tool),
// ←/→ (↑/↓ when vertical) and Home / End between tools with wrapping, a disabled tool focusable but inert
// (aria-disabled), toggle tools with aria-pressed, a CustomSelect in a ToolbarItem keeping its own keys while open, and
// preserveFocus leaving focus where it was on a pointer press.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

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

// Edge cases on the server-rendered fixture tests/prerender-app/app/toolbar (review of #316).
test.describe("Toolbar runtime (#238)", () => {
  const stops = (bar: Locator) => bar.locator('[tabindex="0"]').count();
  const open = async (page: Page) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/toolbar`);
    await page.waitForFunction(() => {
      const el = document.querySelector("main");
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
    });
    const bar = page.getByRole("toolbar", { name: "Động" });
    await expect.poll(() => stops(bar)).toBe(1);
    return bar;
  };
  /** Click a fixture control without moving focus. */
  const press = (page: Page, c: string) => page.evaluate((k) => (document.querySelector(`[data-c="${k}"]`) as HTMLButtonElement).click(), c);
  /** Where Tab from the button before the bar lands. */
  const tabIn = async (page: Page) => {
    await page.getByRole("button", { name: "Trước" }).focus();
    await page.keyboard.press("Tab");
  };

  test("tools added and removed at runtime join and leave the arrow order; a removed stop falls back to the first tool", async ({ page }) => {
    const bar = await open(page);
    await press(page, "add");
    await bar.getByRole("button", { name: "Ba" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(bar.getByRole("button", { name: "Bốn" })).toBeFocused();
    await expect.poll(() => stops(bar)).toBe(1);
    // the focused tool (the stop) unmounts
    await bar.getByRole("button", { name: "Hai" }).focus();
    await press(page, "remove");
    await expect(bar.getByRole("button", { name: "Hai" })).toHaveCount(0);
    await expect.poll(() => stops(bar)).toBe(1);
    await tabIn(page);
    await expect(bar.getByRole("button", { name: "Một" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(bar.getByRole("button", { name: "Ba" })).toBeFocused();
  });

  test("the focused tool turning aria-disabled keeps focus and the Tab stop, and ignores Enter", async ({ page }) => {
    const bar = await open(page);
    const hai = bar.getByRole("button", { name: "Hai" });
    await hai.focus();
    await press(page, "lock");
    await expect(hai).toHaveAttribute("aria-disabled", "true");
    await expect(hai).toBeFocused();
    await expect(hai).toHaveAttribute("tabindex", "0");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-last]")).toHaveText("");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(hai).toBeFocused();
  });

  test("a stop hidden by a style change or a media query moves to a tool on screen; arrows skip hidden tools", async ({ page }) => {
    const bar = await open(page);
    const mot = bar.getByRole("button", { name: "Một" });
    const hai = bar.getByRole("button", { name: "Hai" });
    await expect(mot).toHaveAttribute("tabindex", "0");
    await press(page, "hide");
    await expect(mot).toBeHidden();
    await expect(hai).toHaveAttribute("tabindex", "0");
    await tabIn(page);
    await expect(hai).toBeFocused();
    await page.keyboard.press("Home");
    await expect(hai).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(bar.getByRole("button", { name: "Ba" })).toBeFocused();
    // shown again, then hidden by CSS alone (no DOM change): the stop follows
    await press(page, "hide");
    await mot.focus();
    await expect(mot).toHaveAttribute("tabindex", "0");
    await page.setViewportSize({ width: 500, height: 800 });
    await expect(mot).toBeHidden();
    await expect(hai).toHaveAttribute("tabindex", "0");
    await expect.poll(() => stops(bar)).toBe(1);
    await tabIn(page);
    await expect(hai).toBeFocused();
  });

  test("a bar mounted in a hidden container has one Tab stop already, and still one once shown", async ({ page }) => {
    await open(page);
    const hidden = page.locator("[data-hidden-host]").getByRole("toolbar", { name: "Ẩn", includeHidden: true });
    const x1 = hidden.getByRole("button", { name: "X1", includeHidden: true });
    const x2 = hidden.getByRole("button", { name: "X2", includeHidden: true });
    await expect(x1).toHaveAttribute("tabindex", "0");
    await expect(x2).toHaveAttribute("tabindex", "-1");
    await press(page, "show");
    await expect(x1).toBeVisible();
    await page.getByRole("button", { name: "Sau" }).focus();
    await page.keyboard.press("Tab");
    await expect(x1).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(x2).not.toBeFocused();
  });

  test("loop={false} stops at the ends; a text field in a ToolbarItem keeps ←/→ for its caret", async ({ page }) => {
    await open(page);
    const bar = page.getByRole("toolbar", { name: "Không vòng" });
    const first = bar.getByRole("button", { name: "Đầu" });
    const last = bar.getByRole("button", { name: "Cuối" });
    const field = bar.getByRole("textbox", { name: "Tìm" });
    await first.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(first).toBeFocused();
    await page.keyboard.press("End");
    await expect(last).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(last).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(field).toBeFocused();
    await field.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
    await page.keyboard.press("ArrowLeft");
    await expect(field).toBeFocused();
    expect(await field.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(2);
    await page.keyboard.press("Home");
    await expect(field).toBeFocused();
    expect(await field.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(0);
  });
});
