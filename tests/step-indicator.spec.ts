// StepIndicator (#339, examples/step-indicator): the state table of the spec (read-only, disabled, current, done +
// disabled, skipped, no match, empty), keyboard for every control, focus kept after `value` changes, the phone view
// (no progressbar in the a11y tree, nothing spilling at 320px), and axe + contrast of the docs examples in both themes.
// The behaviour runs on tests/prerender-app/app/step-indicator (server-rendered, then hydrated).
import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PRERENDER_PORT } from "../playwright.config";
import { a11yHits } from "./contrast";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/step-indicator`;
async function open(page: Page, viewport?: { width: number; height: number }) {
  if (viewport) await page.setViewportSize(viewport);
  await page.goto(URL);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
const box = (page: Page, id: string) => page.getByTestId(id);
const calls = (page: Page) => page.getByTestId("calls");

test("read-only: 0 buttons, 0 tab stops, one aria-current, text and markers as usual", async ({ page }) => {
  await open(page);
  const ro = box(page, "readonly");
  await expect(ro.getByRole("button")).toHaveCount(0);
  expect(await ro.evaluate((el) => el.querySelectorAll("[tabindex],a[href],button").length)).toBe(0);
  await expect(ro.locator('[aria-current="step"]')).toHaveCount(1);
  await expect(ro.locator('[aria-current="step"]')).toContainText("Pair");
  await expect(ro.getByRole("navigation", { name: "Read-only steps" })).toBeVisible();
  await expect(ro.locator("li")).toHaveCount(3);
  await expect(ro.locator("li").first()).toContainText("đã xong"); // done, said in text, not by colour alone
});

test("exactly one aria-current when value matches an id, none when it matches nothing, empty renders nothing", async ({ page }) => {
  await open(page);
  await expect(box(page, "interactive").locator('[aria-current="step"]')).toHaveCount(1);
  await expect(box(page, "nomatch").locator('[aria-current]')).toHaveCount(0);
  await expect(box(page, "nomatch").getByRole("button")).toHaveCount(2); // no current step: both are reachable
  await expect(box(page, "empty").locator("nav")).toHaveCount(0);
});

test("the current step is a focusable button that does not call onChange; others do", async ({ page }) => {
  await open(page);
  const w = box(page, "interactive");
  const cur = w.locator('button[aria-current="step"]');
  await expect(cur).toHaveCount(1);
  await expect(cur).toContainText("Four");
  await cur.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await cur.click();
  await expect(calls(page)).toHaveText("");
});

test("a disabled step is not focusable and never calls onChange; a done + disabled one is not a button", async ({ page }) => {
  await open(page);
  const w = box(page, "interactive");
  // value is "d": One, Two and Three are done; Three is also disabled (a finished step that cannot be reopened)
  const three = w.locator("li", { hasText: "Three" });
  await expect(three).toContainText("đã xong");
  await expect(three.getByRole("button")).toHaveCount(0);
  await expect(three.locator("[tabindex]")).toHaveCount(0);
  await three.click({ force: true });
  await expect(calls(page)).toHaveText("");
  // Tab visits One, Two, Four (current) and Five only
  const order: string[] = [];
  await w.getByRole("button").first().focus();
  for (let i = 0; i < 4; i++) {
    order.push((await page.evaluate(() => document.activeElement?.textContent ?? "")).replace(/\d|, đã xong/g, "").trim());
    await page.keyboard.press("Tab");
  }
  expect(order).toEqual(["One", "Two", "Four", "Five"]);
});

test("keyboard: Enter and Space choose a done and an upcoming step; the names say done", async ({ page }) => {
  await open(page);
  const w = box(page, "interactive");
  const one = w.getByRole("button", { name: /^One/ });
  await expect(one).toHaveAccessibleName(/One.*đã xong/);
  await one.focus();
  await page.keyboard.press("Enter");
  await expect(calls(page)).toHaveText("a");
  const five = w.getByRole("button", { name: /^Five/ });
  await five.focus();
  await page.keyboard.press("Space");
  await expect(calls(page)).toHaveText("a,e");
});

test("focus stays on the step after value changes", async ({ page }) => {
  await open(page);
  const w = box(page, "interactive");
  const five = w.getByRole("button", { name: /^Five/ });
  await five.focus();
  await page.keyboard.press("Enter");
  await expect(w.locator('[aria-current="step"]')).toContainText("Five");
  await expect(w.getByRole("button", { name: /^Five/ })).toBeFocused();
  await page.keyboard.press("Space"); // now the current one: still the same button, still focused, no call
  await expect(w.getByRole("button", { name: /^Five/ })).toBeFocused();
  await expect(calls(page)).toHaveText("e");
});

test("skipped: visible reason, said once, not a tab stop, never calls onChange", async ({ page }) => {
  await open(page);
  const s = box(page, "skipped");
  const li = s.locator("li").first();
  await expect(li).toBeVisible();
  await expect(li.getByText("Đã đăng nhập", { exact: true })).toBeVisible();
  expect(await li.evaluate((el) => (el.textContent ?? "").split("Đã đăng nhập").length - 1)).toBe(2); // caption + sr text, the caption is aria-hidden
  await expect(li.locator("[aria-hidden]").filter({ hasText: "Đã đăng nhập" })).toHaveCount(1);
  await expect(li).toContainText("bỏ qua: Đã đăng nhập");
  await expect(li.getByRole("button")).toHaveCount(0);
  await expect(li.locator("[tabindex]")).toHaveCount(0);
  await li.click({ force: true });
  await expect(calls(page)).toHaveText("");
  // the tab stops are Giao hàng (current) and Thanh toán only: Giỏ hàng and Xác nhận are disabled, Tài khoản is skipped
  await expect(s.getByRole("button")).toHaveCount(2);
});

test("value on a skipped step: it is current, its caption and sr text stay, one aria-current, not a tab stop", async ({ page }) => {
  await open(page);
  const s = box(page, "skippedcurrent");
  await expect(s.locator('[aria-current="step"]')).toHaveCount(1);
  const li = s.locator("li").first();
  await expect(li.locator('[aria-current="step"]')).toHaveCount(1);
  await expect(li.getByText("Đã đăng nhập", { exact: true })).toBeVisible();
  await expect(li).toContainText("bỏ qua: Đã đăng nhập");
  await expect(li.getByRole("button")).toHaveCount(0);
});

test("a reachable step's label turns strong on hover", async ({ page }) => {
  await open(page);
  const label = box(page, "interactive").getByRole("button", { name: /^Five/ }).locator("span.font-medium");
  const before = await label.evaluate((el) => getComputedStyle(el).color);
  await label.hover();
  await expect.poll(() => label.evaluate((el) => getComputedStyle(el).color)).not.toBe(before);
});

test("320px, value matches no id: the phone view is the plain list, not an empty nav", async ({ page }) => {
  await open(page, { width: 320, height: 720 });
  const n = box(page, "nomatch");
  await expect(n.locator("ol.sm\\:hidden li", { hasText: "Alpha" })).toBeVisible();
  await expect(n.locator("ol.sm\\:hidden li", { hasText: "Beta" })).toBeVisible();
  await expect(n.getByRole("button")).toHaveCount(0);
});

for (const theme of ["dark", "light"] as const) {
  test(`docs examples: axe and contrast · ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
    await page.goto("/components/step-indicator/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator('[data-example="step-indicator/states"] nav').first()).toBeVisible();
    await page.locator('[data-example="step-indicator/basic"] button').first().focus();
    expect(await a11yHits(page)).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
  });
}

test("320px: one text line and no progressbar in the a11y tree; nothing spills", async ({ page }) => {
  await open(page, { width: 320, height: 720 });
  const w = box(page, "interactive");
  await expect(w.getByRole("navigation", { name: "Interactive steps" })).toBeVisible();
  await expect(w.getByText("Step 4 of 5 · Four").or(w.getByText("Bước 4 / 5 · Four"))).toBeVisible();
  await expect(w.getByRole("button")).toHaveCount(0); // no reopening below sm
  await expect(w.getByRole("progressbar")).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  
});

test("long labels (8 steps) wrap from sm up: never scroll, never truncate", async ({ page }) => {
  await open(page, { width: 640, height: 800 });
  const l = box(page, "long");
  const r = await l.locator("ol").evaluate((ol) => ({ sw: ol.scrollWidth, cw: ol.clientWidth, h: ol.getBoundingClientRect().height, page: document.documentElement.scrollWidth <= window.innerWidth }));
  expect(r.sw).toBeLessThanOrEqual(r.cw);
  expect(r.h).toBeGreaterThan(60); // wrapped onto more than one line
  expect(r.page).toBe(true);
  for (const li of await l.locator("li > *:first-child").all() as Locator[]) {
    expect(await li.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
});
