// ds#247 draft: bottom sheet detents on Drawer (app/demo/sheet-detents).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const H = 844;
const LARGE = H - 12;
const URL_ = "/demo/sheet-detents/";
test.use({ viewport: { width: 390, height: H }, hasTouch: true });

const sheet = (p: Page) => p.locator('[data-semi="Drawer"] [role="dialog"]');
const grab = (p: Page) => p.locator("[data-sheet-grabber]");
const height = async (p: Page) => Math.round((await sheet(p).boundingBox())!.height);
// resting: the height and, after a drag below it, the place
const settled = (p: Page, h: number, bottom = H) =>
  expect.poll(async () => { const b = (await sheet(p).boundingBox())!; return [Math.round(b.height), Math.round(b.y + b.height)]; }).toEqual([h, bottom]);
async function openCase(p: Page, id: string) {
  await p.goto(URL_);
  await p.locator(`[data-case="${id}"]`).click();
  await expect(sheet(p)).toBeVisible();
  await sheet(p).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}
/** A touch drag of the grabber (CDP, so the browser does its own gesture arbitration). */
async function touchDrag(p: Page, x: number, from: number, to: number, { steps = 20, ms = 16, release = true, hold = 0 } = {}) {
  const c = await p.context().newCDPSession(p);
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
  for (let i = 1; i <= steps; i++) {
    await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + ((to - from) * i) / steps }] });
    await p.waitForTimeout(ms);
  }
  if (hold) await p.waitForTimeout(hold);
  const end = () => c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  if (release) await end();
  return end;
}

test("the grabber is a labelled 44px button: click, Enter, Space and arrows change the detent", async ({ page }) => {
  await openCase(page, "filters");
  await settled(page, H / 2);
  const g = page.getByRole("button", { name: "Mở rộng bảng" });
  const box = (await g.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await expect(g).toBeFocused();
  await expect(g).toHaveAttribute("aria-expanded", "false");
  await g.click();
  await settled(page, LARGE);
  await expect(g).toHaveAttribute("aria-expanded", "true");
  for (const [key, h] of [["Enter", H / 2], ["Space", LARGE], ["ArrowDown", H / 2], ["ArrowDown", H / 2], ["ArrowUp", LARGE]] as const) {
    await g.focus();
    await page.keyboard.press(key);
    await settled(page, h);
  }
  // focus order and trap
  await page.keyboard.press("Tab");
  await expect(sheet(page).getByRole("button", { name: "Đóng", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Áp dụng" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('[data-case="filters"]')).toBeFocused();
});

test("a touch drag follows the finger, settles on the nearest detent and dismisses downward", async ({ page }) => {
  await openCase(page, "filters");
  const top = H / 2 + 12;
  const release = await touchDrag(page, 195, top, top - 100, { release: false, hold: 150 });
  expect(Math.abs((await height(page)) - (H / 2 + 100))).toBeLessThanOrEqual(1);
  await release();
  await settled(page, H / 2);
  await touchDrag(page, 195, top, top - 300, { hold: 150 });
  await settled(page, LARGE);
  await touchDrag(page, 195, 24, 324, { hold: 150 });
  await settled(page, H / 2);
  await touchDrag(page, 195, top, top + 80, { hold: 150 });
  await settled(page, H / 2);
  await expect(sheet(page)).toBeVisible();
  await touchDrag(page, 195, top, top + 280, { hold: 150 });
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(/sheet-detents\/$/);
});

test("a flick goes one stop; from large it stops at medium, from medium it closes", async ({ page }) => {
  await openCase(page, "large");
  await settled(page, LARGE);
  await touchDrag(page, 195, 24, 144, { steps: 6, ms: 0 });
  await settled(page, H / 2);
  await touchDrag(page, 195, H / 2 + 12, H / 2 + 112, { steps: 5, ms: 0 });
  await expect(sheet(page)).toHaveCount(0);
});

test("a mouse drag works, its click does not toggle; a refused close comes back up", async ({ page }) => {
  await openCase(page, "keep");
  const y = H / 2 + 12;
  await page.mouse.move(195, y);
  await page.mouse.down();
  await page.mouse.move(195, y + 30, { steps: 5 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await settled(page, H / 2);
  await expect(grab(page)).toHaveAttribute("aria-expanded", "false");
  await touchDrag(page, 195, y, y + 300, { hold: 150 });
  await expect.poll(async () => Math.round((await sheet(page).boundingBox())!.y)).toBe(H / 2);
  await expect(sheet(page)).toBeVisible();
});

test("scrolling the content never drags the sheet, and the page behind does not move", async ({ page }) => {
  await openCase(page, "long");
  const body = page.locator('[data-line="0"]').locator("..");
  const before = (await sheet(page).boundingBox())!;
  const y = await page.evaluate(() => window.scrollY);
  const at = (await body.boundingBox())!;
  await touchDrag(page, 195, at.y + at.height - 20, at.y + 20);
  expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  expect(await sheet(page).boundingBox()).toEqual(before);
  await touchDrag(page, 195, at.y + 20, at.y + at.height - 10); // back
  await touchDrag(page, 195, at.y + 20, at.y + at.height - 10); // past the top
  expect(await sheet(page).boundingBox()).toEqual(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
});

test("modal: everything behind is inert, the toast region is not; a confirm in the app tree still works", async ({ page }) => {
  await openCase(page, "nested");
  expect(await page.locator("main").evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  expect(await page.locator('[data-semi="ToastHost"]').evaluate((el) => !!el.closest("[inert]"))).toBe(false);
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  await page.locator("[data-open-confirm]").click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  expect(await confirm.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(sheet(page)).toBeVisible();
  await expect(page.locator("[data-open-confirm]")).toBeFocused();
  await page.locator("[data-open-modal]").click();
  await expect(page.getByRole("dialog", { name: "Chọn người giao" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Chọn người giao" })).toHaveCount(0);
  await expect(page.locator("[data-open-modal]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
});

test("non-modal at medium: the page scrolls and answers, Tab is free, Escape only from inside; large is modal", async ({ page }) => {
  await openCase(page, "order");
  expect(await sheet(page).getAttribute("aria-modal")).toBeNull();
  expect(await page.locator("[inert]").count()).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"))).toBe(`${H / 2}px`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: /Lê Phước/ }).click();
  await expect(sheet(page)).toHaveAccessibleName(/Lê Phước/);
  await page.getByLabel("Tìm đơn").focus();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeVisible();
  await expect(page.getByLabel("Tìm đơn")).toBeFocused();
  // growing to large by a drag while focus is in the page: focus comes in, the page is inert
  await touchDrag(page, 195, H / 2 + 12, 60, { hold: 150 });
  await settled(page, LARGE);
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  await expect(grab(page)).toBeFocused();
  expect(await page.locator("main").evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  await grab(page).click();
  await settled(page, H / 2);
  expect(await page.locator("[inert]").count()).toBe(0);
  await page.getByLabel("Tìm đơn").focus();
  await grab(page).focus();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"))).toBe("");
});

test("Back closes; changing the detent adds no history", async ({ page }) => {
  await openCase(page, "filters");
  const n = await page.evaluate(() => history.length);
  await grab(page).click();
  await settled(page, LARGE);
  expect(await page.evaluate(() => history.length)).toBe(n);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(/sheet-detents\/$/);
});

test("keyboard (visualViewport emulated): the sheet sits on it, is as tall as what is left, and goes back", async ({ page }) => {
  await openCase(page, "form");
  const kb = (h: number) =>
    page.evaluate((height) => {
      Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => height });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    }, h);
  await kb(508); // no field focused: nothing
  await settled(page, H / 2);
  await page.getByLabel("Họ tên").focus();
  await kb(508);
  await settled(page, 496, 508);
  await expect.poll(async () => Math.round((await sheet(page).boundingBox())!.y)).toBe(12);
  await kb(844);
  await settled(page, H / 2);
});

test("reduced motion: settles at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCase(page, "filters");
  await grab(page).evaluate((el: HTMLElement) => el.click());
  expect(await height(page)).toBe(LARGE);
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).transitionProperty + getComputedStyle(el).animationName)).toBe("nonesemi-fade-in");
});

for (const width of [820, 1280])
  test(`from sm up nothing changes (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    const shape = async () =>
      sheet(page).evaluate((el) => ({
        box: JSON.stringify(el.getBoundingClientRect()),
        html: el.outerHTML.replace(/«[^»]*»|_[rR]_\w+_/g, "id"),
        max: getComputedStyle(el).maxHeight,
      }));
    await openCase(page, "before");
    const before = await shape();
    await openCase(page, "filters");
    expect(await shape()).toEqual(before);
    await openCase(page, "order");
    await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  });

for (const theme of ["dark", "light"])
  test(`axe (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => { try { localStorage.setItem("theme", t); localStorage.setItem("semi-theme", t); } catch {} }, theme);
    for (const id of ["filters", "order", "long", "one"]) {
      await openCase(page, id);
      await page.evaluate((t) => { document.documentElement.classList.toggle("dark", t === "dark"); document.documentElement.dataset.theme = t; }, theme);
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).include('[data-semi="Drawer"]').analyze();
      expect(r.violations.map((v) => `${id}: ${v.id} ${v.nodes[0].html}`)).toEqual([]);
    }
  });
