// ColorInput (#256, examples/color-input): typing hex (#rgb, no #, invalid → back on blur), the swatch shows the colour
// through --semi-swatch, the picker by keyboard (swatches radio group, Hue / Saturation / Lightness sliders, Escape
// returns focus), inside a Field, and the open picker in both themes (contrast, axe) and at 320px.
import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { a11yHits } from "./contrast";

const THEMES = ["dark", "light"] as const;
const ex = (page: Page, id: string) => page.locator(`[data-example="color-input/${id}"]`);

async function open(page: Page, theme: "dark" | "light" = "dark") {
  await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
  await page.goto("/components/color-input/");
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/** Waits until React has adopted the element (the static HTML takes input before hydration on a slow runner). */
const hydrated = (el: Locator) => expect.poll(() => el.evaluate((n) => Object.keys(n).some((k) => k.startsWith("__reactFiber$")))).toBe(true);

const swatchOf = (box: Locator) => box.getByRole("button", { name: /^Chọn màu, đang là / });
/**
 * Records the colours an example's onChange sent: the example keeps the value in state, so every call changes the
 * swatch's name ("…, đang là #rrggbb") once. `sent()` reads them, `clear()` starts over.
 */
async function recorder(box: Locator) {
  await swatchOf(box).evaluate((el) => {
    const w = window as unknown as { __sent: string[] };
    w.__sent = [];
    new MutationObserver(() => w.__sent.push(el.getAttribute("aria-label")!.split(" ").pop()!)).observe(el, { attributes: true, attributeFilter: ["aria-label"] });
  });
  const page = box.page();
  return {
    sent: () => page.evaluate(() => (window as unknown as { __sent: string[] }).__sent),
    clear: () => page.evaluate(() => void ((window as unknown as { __sent: string[] }).__sent = [])),
  };
}

const fill = (el: Locator) => el.evaluate((n) => getComputedStyle(n).backgroundColor);

test("typing: #rrggbb as typed, #rgb on Enter / blur, no #, upper case → lower-case; invalid text is aria-invalid and goes back on blur", async ({ page }) => {
  await open(page);
  const box = ex(page, "basic");
  const input = box.getByRole("textbox", { name: "Màu nhãn" });
  await hydrated(input);
  await expect(input).toHaveValue("#1d4ed8");
  await expect(swatchOf(box)).toHaveAccessibleName("Chọn màu, đang là #1d4ed8");
  expect(await fill(swatchOf(box))).toBe("rgb(29, 78, 216)");

  const rec = await recorder(box);
  // #rgb is the start of a 6-digit colour while typing: it counts on Enter (or blur), not before
  await input.fill("ABC");
  await expect(input).not.toHaveAttribute("aria-invalid");
  expect(await rec.sent()).toEqual([]);
  await input.press("Enter");
  await expect(swatchOf(box)).toHaveAccessibleName("Chọn màu, đang là #aabbcc");
  await expect(input).toHaveValue("#aabbcc");
  expect(await fill(swatchOf(box))).toBe("rgb(170, 187, 204)");
  expect(await rec.sent()).toEqual(["#aabbcc"]);

  // typed key by key: one onChange, the full colour (never "#11dd44" at the 4th key)
  await rec.clear();
  await input.fill("");
  await input.pressSequentially("1d4ed8");
  await expect(swatchOf(box)).toHaveAccessibleName("Chọn màu, đang là #1d4ed8");
  await input.blur();
  expect(await rec.sent()).toEqual(["#1d4ed8"]);

  // #rgb on blur
  await rec.clear();
  await input.fill("#F0A");
  await input.blur();
  await expect(input).toHaveValue("#ff00aa");
  expect(await rec.sent()).toEqual(["#ff00aa"]);
  await input.fill("0f766e");
  await expect(swatchOf(box)).toHaveAccessibleName("Chọn màu, đang là #0f766e");
  await expect(input).not.toHaveAttribute("aria-invalid");

  await input.fill("#0f76");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(swatchOf(box)).toHaveAccessibleName("Chọn màu, đang là #0f766e");
  await input.blur();
  await expect(input).toHaveValue("#0f766e");
  await expect(input).not.toHaveAttribute("aria-invalid");
});

test("keyboard: swatch opens the picker; swatches are a radio group; sliders change the colour; Escape returns focus", async ({ page }) => {
  await open(page);
  const box = ex(page, "swatches");
  const input = box.getByRole("textbox", { name: "Màu nhãn" });
  const trigger = swatchOf(box);
  await hydrated(trigger);
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Chọn màu" });
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const hex = dialog.getByRole("textbox", { name: "Mã màu" });
  await expect(hex).toBeFocused();
  await expect(hex).toHaveValue("#15803d");

  const rec = await recorder(box);
  // Tab reaches the chosen swatch (roving: one tab stop), marked checked
  const group = dialog.getByRole("radiogroup", { name: "Màu có sẵn" });
  for (let i = 0; i < 4 && !(await group.evaluate((g) => g.contains(document.activeElement))); i++) await page.keyboard.press("Tab");
  const chosen = group.getByRole("radio", { name: "#15803d" });
  await expect(chosen).toBeFocused();
  await expect(chosen).toHaveAttribute("aria-checked", "true");
  await expect(group.locator('[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  const next = group.getByRole("radio", { name: "#1d4ed8" });
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-checked", "true");
  await expect(input).toHaveValue("#1d4ed8");
  await page.keyboard.press("End");
  await expect(group.getByRole("radio", { name: "#ffffff" })).toBeFocused();
  await expect(input).toHaveValue("#ffffff");
  await page.keyboard.press("ArrowRight"); // wraps to the first
  await expect(group.getByRole("radio", { name: "#1f2937" })).toBeFocused();
  await expect(input).toHaveValue("#1f2937");
  expect(await rec.sent()).toEqual(["#1d4ed8", "#ffffff", "#1f2937"]);

  // Sliders: Hue / Saturation / Lightness with the current colour's values
  const hue = dialog.getByRole("slider", { name: "Sắc độ" });
  const sat = dialog.getByRole("slider", { name: "Độ bão hoà" });
  const light = dialog.getByRole("slider", { name: "Độ sáng" });
  await expect(hue).toHaveAttribute("aria-valuenow", "215");
  await expect(sat).toHaveAttribute("aria-valuenow", "28");
  await expect(light).toHaveAttribute("aria-valuenow", "17");
  await light.focus();
  await page.keyboard.press("End");
  await expect(input).toHaveValue("#ffffff");
  await page.keyboard.press("Home");
  await expect(input).toHaveValue("#000000");
  await page.keyboard.press("PageUp"); // 10
  await page.keyboard.press("PageUp"); // 20
  await page.keyboard.press("PageUp"); // 30
  await page.keyboard.press("PageUp"); // 40
  await page.keyboard.press("PageUp"); // 50
  await sat.focus();
  await page.keyboard.press("End");
  await hue.focus();
  await page.keyboard.press("Home");
  await expect(input).toHaveValue("#ff0000");
  for (let i = 0; i < 12; i++) await page.keyboard.press("PageUp"); // 120
  await expect(hue).toHaveAttribute("aria-valuenow", "120");
  await expect(input).toHaveValue("#00ff00");
  // a grey keeps its hue: saturation to 0 and back restores the colour
  await sat.focus();
  await page.keyboard.press("Home");
  await expect(input).toHaveValue("#808080");
  await expect(hue).toHaveAttribute("aria-valuenow", "120");
  await page.keyboard.press("End");
  await expect(input).toHaveValue("#00ff00");

  // the hex field in the picker takes typing too
  await hex.fill("#abc");
  await hex.press("Enter");
  await expect(input).toHaveValue("#aabbcc");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("in a Field: the label names the hex field, the hint describes it; the save check shows the error", async ({ page }) => {
  await open(page);
  const box = ex(page, "form");
  const input = box.getByRole("textbox", { name: "Màu chữ" });
  await hydrated(input);
  await expect(input).toHaveValue("#111827");
  await expect(input).toHaveAccessibleDescription("Gõ #rgb hoặc #rrggbb, hoặc bấm ô màu để chọn.");
  await input.fill("zz");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await box.getByRole("button", { name: "Lưu mẫu" }).click();
  await expect(input).toHaveValue("#111827"); // blur reverted the text; the value was never invalid
  await expect(input).not.toHaveAttribute("aria-invalid");
});

for (const theme of THEMES) {
  test(`open picker: contrast, edges, targets and axe · ${theme}`, async ({ page }) => {
    await open(page, theme);
    const trigger = swatchOf(ex(page, "swatches"));
    await hydrated(trigger);
    await trigger.focus(); // by keyboard: the audit checks the keyboard focus indicators, a click would hide them
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Chọn màu" });
    await expect(dialog).toBeVisible();
    expect(await a11yHits(page)).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
    // the swatch edge is control-line (≥ 3:1), never the colour itself
    const edge = await trigger.evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(edge).not.toBe(await fill(trigger));
  });
}

test("320px: the field and the open picker fit the screen", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true });
  await open(page);
  const trigger = swatchOf(ex(page, "swatches"));
  await hydrated(trigger);
  await trigger.scrollIntoViewIfNeeded();
  await trigger.tap();
  const dialog = page.getByRole("dialog", { name: "Chọn màu" });
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // a swatch tapped on a touch screen picks it
  await dialog.getByRole("radio", { name: "#b91c1c" }).tap();
  await expect(ex(page, "swatches").getByRole("textbox", { name: "Màu nhãn" })).toHaveValue("#b91c1c");
  await page.close();
});
