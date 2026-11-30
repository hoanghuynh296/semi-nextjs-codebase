// #247: bottom sheet detents on Drawer, in the server-rendered app (tests/prerender-app/app/sheet-detents).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const H = 844;
const LARGE = H - 12;
const URL_ = `http://127.0.0.1:${PRERENDER_PORT}/sheet-detents/closed`;
const CLOSED = /sheet-detents\/closed$/;
test.use({ viewport: { width: 390, height: H }, hasTouch: true });

const sheet = (p: Page) => p.locator('[data-semi="Drawer"] [role="dialog"]');
const grab = (p: Page) => p.locator("[data-sheet-grabber]");
const height = async (p: Page) => Math.round((await sheet(p).boundingBox())!.height);
// resting: the height and, after a drag below it, the place
const settled = (p: Page, h: number, bottom = H) =>
  expect.poll(async () => { const b = (await sheet(p).boundingBox())!; return [Math.round(b.height), Math.round(b.y + b.height)]; }).toEqual([h, bottom]);
async function start(p: Page, id: string) {
  await p.goto(URL_);
  await p.waitForFunction(() => { const el = document.querySelector("main"); return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$")); });
  await p.locator(`[data-case="${id}"]`).click();
}
async function openCase(p: Page, id: string) {
  await start(p, id);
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
  await expect(page).toHaveURL(CLOSED);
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
  await expect(page).toHaveURL(CLOSED);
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
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).transitionProperty + getComputedStyle(el).animationName)).toBe("opacitysemi-fade-in");
});

test("a controlled detent that refuses a change: asked once per press, the sheet stays, also after a drag", async ({ page }) => {
  await openCase(page, "fixed");
  await grab(page).click();
  await page.keyboard.press("ArrowDown");
  await settled(page, H / 2);
  await expect(grab(page)).toHaveAttribute("aria-expanded", "false");
  await touchDrag(page, 195, H / 2 + 12, 100, { hold: 150 });
  await settled(page, H / 2);
  expect(await page.evaluate(() => window.__sheetAsked)).toEqual(["large", "large"]);
  expect(await sheet(page).getAttribute("style")).not.toMatch(/height|transform/);
});

test("a non-modal sheet opened from a Modal stays modal, and the Modal gets focus back", async ({ page }) => {
  await start(page, "modal");
  await page.locator("[data-open-over]").click();
  const s = page.getByRole("dialog", { name: "Danh sách người giao" });
  await expect(s).toHaveAttribute("aria-modal", "true");
  expect(await page.locator('[data-semi="Modal"]').evaluate((el: HTMLElement) => el.inert)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"))).toBe("");
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(await s.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(s).toHaveCount(0);
  await expect(page.locator("[data-open-over]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-semi="Modal"]')).toHaveCount(0);
  await expect(page.locator('[data-case="modal"]')).toBeFocused();
});

test("a Modal over a non-modal sheet: the trap is the Modal's; afterwards the page is usable again", async ({ page }) => {
  await openCase(page, "order");
  await page.locator("[data-page-modal]").click();
  const m = page.getByRole("dialog", { name: "Chọn người giao" });
  await expect(m).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await m.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(m).toHaveCount(0);
  await expect(page.locator("[data-page-modal]")).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});

test("a sheet over a sheet: the lower one is inert, Escape closes one at a time, focus goes back down", async ({ page }) => {
  await openCase(page, "stack");
  await page.locator("[data-open-upper]").click();
  const up = page.getByRole("dialog", { name: "Bảng trên" });
  const low = page.locator('[role="dialog"]', { hasText: "Bảng dưới" });
  await expect(up).toHaveAttribute("aria-modal", "true");
  expect(await low.evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  expect(await up.evaluate((el) => !!el.closest("[inert]"))).toBe(false);
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
  await expect(page.locator("[data-open-upper]")).toBeFocused();
  expect(await low.evaluate((el) => !!el.closest("[inert]"))).toBe(false);
  expect(await page.locator("main").evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  // again: the marks of the first time are gone
  await page.locator("[data-open-upper]").click();
  expect(await up.evaluate((el) => el.contains(document.activeElement) && !el.closest("[inert]"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
  await expect(page.locator('[data-case="stack"]')).toBeFocused();
});

for (const how of ["Escape", "drag"])
  test(`reopening while it slides out turns round and stays (${how})`, async ({ page }) => {
    await openCase(page, "quick");
    const before = await sheet(page).elementHandle();
    await grab(page).click();
    await settled(page, LARGE);
    await grab(page).click();
    await settled(page, H / 2);
    // frame by frame: no jump down when it turns round
    await page.evaluate(() => {
      const ys: number[] = ((window as unknown as { ys: number[] }).ys = []);
      const el = document.querySelector('[role="dialog"]')!;
      const f = () => { ys.push(el.getBoundingClientRect().y); requestAnimationFrame(f); };
      f();
    });
    if (how === "Escape") await page.keyboard.press("Escape");
    else await touchDrag(page, 195, H / 2 + 12, H / 2 + 292, { hold: 150 });
    await page.waitForTimeout(900);
    await settled(page, H / 2);
    expect(await sheet(page).evaluate((el, b) => el === b, before)).toBe(true);
    expect(await sheet(page).evaluate((el: HTMLElement) => [el.inert, el.contains(document.activeElement), el.style.transform])).toEqual([false, true, ""]);
    const ys = await page.evaluate(() => (window as unknown as { ys: number[] }).ys);
    expect(Math.max(...ys)).toBeLessThan(H); // it never reached the bottom
    expect(Math.max(...ys)).toBeGreaterThan(H / 2 + 5);
  });

test("a keyboard that shrinks the page (resizes-content): a medium sheet takes the space left, then goes back", async ({ page }) => {
  await openCase(page, "form");
  await page.setViewportSize({ width: 390, height: 508 }); // no field focused: a smaller window
  await settled(page, 320, 508);
  await page.setViewportSize({ width: 390, height: H });
  await settled(page, H / 2);
  await page.getByLabel("Họ tên").focus();
  await page.setViewportSize({ width: 390, height: 508 });
  await settled(page, 496, 508);
  await page.setViewportSize({ width: 390, height: H });
  await settled(page, H / 2);
});

test("open from the server render on: the sheet comes after hydration, without an error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL_.replace("closed", "open"));
  await expect(sheet(page)).toBeVisible();
  await settled(page, H / 2);
  expect(await sheet(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(errors.filter((e) => !/favicon|404/.test(e))).toEqual([]);
});

test("one detent: no button, the drag still closes", async ({ page }) => {
  await openCase(page, "one");
  await expect(grab(page)).toHaveCount(0);
  await touchDrag(page, 195, H / 2 + 12, H / 2 + 292, { hold: 150 });
  await expect(sheet(page)).toHaveCount(0);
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
    await openCase(page, "unset");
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
