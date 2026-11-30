// #247: AppShell makes room for a non-modal bottom sheet (--semi-sheet-inset) and its phone nav opens above it, in the
// server-rendered app (tests/prerender-app/app/sheet-inset).
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const SIZES = [{ width: 390, height: 844 }, { width: 320, height: 568 }];
test.use({ viewport: SIZES[0], hasTouch: true });

const sheet = (p: Page) => p.locator('[data-semi="Drawer"] [role="dialog"]').first();
const grab = (p: Page) => p.locator("[data-sheet-grabber]").first();
const nav = (p: Page) => p.locator('[role="dialog"]:has([data-drawer-row], [data-drawer-back])');
const navButton = (p: Page) => p.getByRole("button", { name: "Mở menu" });
const inset = (p: Page) => p.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"));
const still = (p: Page) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))));

async function go(p: Page, mode: string, theme?: string) {
  await p.goto(`http://127.0.0.1:${PRERENDER_PORT}/sheet-inset/${mode}`);
  await p.waitForFunction(() => { const el = document.querySelector("main"); return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$")); });
  if (theme) await p.evaluate((t) => { document.documentElement.classList.toggle("dark", t === "dark"); document.documentElement.dataset.theme = t; }, theme);
  await p.waitForTimeout(250); // the default theme lands after hydration and fades in
  await still(p);
}
async function open(p: Page) {
  await p.locator("[data-open]").click();
  await expect(sheet(p)).toBeVisible();
  await expect.poll(() => inset(p)).not.toBe("");
  await still(p);
}
async function safeArea(p: Page, bottom: number) {
  const c = await p.context().newCDPSession(p);
  await c.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom } } as never);
}
/** Where the sheet starts, and the lowest thing of the page once everything is scrolled to its end. */
const ends = (p: Page) =>
  p.evaluate(() => {
    const main = document.querySelector("main")!;
    main.scrollTop = 1e6;
    const list = document.querySelector("[data-reader-list]");
    if (list) list.scrollTop = 1e6;
    const last = Math.max(...[...main.querySelectorAll("button,input,textarea,p")].map((e) => e.getBoundingClientRect().bottom));
    return { last: Math.round(last), sheet: Math.round(document.querySelector('[data-semi="Drawer"] [role="dialog"]')!.getBoundingClientRect().top) };
  });
const scrolls = (p: Page) => p.evaluate(() => document.querySelector("main")!.scrollHeight);
/** Boxes and paddings of everything in the shell, unscrolled. */
const boxes = (p: Page) =>
  p.evaluate(() =>
    [...document.querySelectorAll('[data-semi="AppShell"], [data-semi="AppShell"] *')].map((e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return [e.tagName, r.x, r.y, r.width, r.height, s.padding, s.scrollPadding, s.bottom, s.color, e.scrollHeight, getComputedStyle(e, "::after").content, e.hasAttribute("inert")].join(" ");
    }),
  );

const MODES = ["scroll", "flush", "fixed", "form", "work", "chat", "tabs", "tabs-flush", "tabs-fixed", "tabs-form", "tabs-work"];
for (const size of SIZES)
  for (const mode of MODES)
    test(`${mode} at ${size.width}: the last rows and every focused control clear the sheet, nothing above it moves`, async ({ page }) => {
      await page.setViewportSize(size);
      await go(page, mode);
      const shut = await boxes(page);
      const range = await scrolls(page);
      const at = () => page.evaluate(() => [...document.querySelectorAll("main button")].slice(0, 2).map((e) => JSON.stringify(e.getBoundingClientRect())));
      const before = await at();
      await open(page);
      expect(await at()).toEqual(before);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(size.height); // the document never scrolls
      const end = await ends(page);
      expect(end.sheet).toBe(size.height - Math.round(parseFloat(await inset(page))));
      expect(end.last).toBeLessThanOrEqual(end.sheet);
      // not more room than the sheet takes
      if (["scroll", "flush", "tabs", "tabs-flush", "work"].includes(mode))
        expect(await scrolls(page)).toBeLessThanOrEqual(range + parseFloat(await inset(page)));
      // Tab through the page from its top
      await page.evaluate(() => { document.querySelectorAll("main, [data-reader-list]").forEach((e) => (e.scrollTop = 0)); document.querySelector<HTMLElement>("[data-open]")!.focus(); });
      let seen = 0;
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        const f = await page.evaluate(() => {
          const el = document.activeElement!;
          if (!el.closest("main")) return null;
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom };
        });
        if (!f) break;
        seen++;
        expect(f.bottom).toBeLessThanOrEqual(end.sheet);
        expect(f.top).toBeGreaterThanOrEqual(56);
      }
      expect(seen).toBeGreaterThan(mode === "chat" ? 0 : 8);
      // closed: as before
      await grab(page).focus();
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toHaveCount(0);
      await page.evaluate(() => document.querySelectorAll("main, [data-reader-list]").forEach((e) => (e.scrollTop = 0)));
      expect(await boxes(page)).toEqual(shut);
    });

for (const text of ["dense", "standard"])
  test(`text size ${text}: the last row clears the sheet`, async ({ page }) => {
    for (const mode of ["flush", "tabs", "form"]) {
      await go(page, mode);
      await page.evaluate((t) => document.documentElement.setAttribute("data-text-size", t), text);
      await open(page);
      const end = await ends(page);
      expect(end.last).toBeLessThanOrEqual(end.sheet);
      expect(end.last).toBeGreaterThan(end.sheet - 80);
    }
  });

test("large, 640 and closing take the inset away, medium brings it back", async ({ page }) => {
  await go(page, "flush");
  const pad = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector("main")!); return [s.paddingBottom, s.scrollPaddingBottom, getComputedStyle(document.querySelector("[data-shell-container]")!, "::after").content]; });
  const OFF = ["0px", "auto", "none"];
  const ON = ["422px", "422px", '""'];
  expect(await pad()).toEqual(OFF);
  await open(page);
  expect(await pad()).toEqual(ON);
  await grab(page).press("Enter");
  await expect.poll(pad).toEqual(OFF);
  await grab(page).press("Enter");
  await expect.poll(pad).toEqual(ON);
  await page.setViewportSize({ width: 640, height: 844 });
  await expect.poll(pad).toEqual(OFF);
  await page.setViewportSize({ width: 639, height: 844 });
  await expect.poll(pad).toEqual(ON);
  // two sheets: the upper one closes, the room stays; then both
  await page.setViewportSize(SIZES[0]);
  await page.locator("[data-two]").click();
  await expect(page.getByRole("dialog", { name: "Bảng trên" })).toBeVisible();
  expect(await pad()).toEqual(ON);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Bảng trên" })).toHaveCount(0);
  expect(await pad()).toEqual(ON);
  await page.keyboard.press("Escape");
  await expect.poll(pad).toEqual(OFF);
});

for (const [mode, bar, shut, under] of [["form", "[data-form-actions]", "34px", "12px"], ["work", "[data-workspace-action]", "34px", "16px"], ["chat", '[data-semi="ChatComposer"]', "34px", "12px"]] as const)
  test(`${mode}: the bottom bar sits on the sheet and does not add the safe area again`, async ({ page }) => {
    await safeArea(page, 34);
    await go(page, mode);
    const b = page.locator(bar);
    const padding = () => b.evaluate((e) => getComputedStyle(e).paddingBottom);
    expect(await padding()).toBe(shut);
    await open(page);
    expect(await padding()).toBe(under);
    const bottom = await b.evaluate((e) => Math.round(e.getBoundingClientRect().bottom));
    expect(bottom).toBe(422);
  });

for (const [mode, bar] of [["tabs-form", "[data-form-actions]"], ["tabs-work", "[data-workspace-action]"]] as const)
  test(`${mode}: the bar sits on the sheet, not a tab bar's height above it`, async ({ page }) => {
    await safeArea(page, 34);
    await go(page, mode);
    await open(page);
    expect(await page.locator(bar).evaluate((e) => Math.round(e.getBoundingClientRect().bottom))).toBe(422);
  });

test("a keyboard opened by a page field does not lift the form bar by the sheet's height again", async ({ page }) => {
  await go(page, "form");
  const bottom = () => page.locator("[data-form-actions]").evaluate((e) => getComputedStyle(e).bottom);
  const keyboard = (h: number) => page.evaluate((k) => { Object.defineProperty(window.visualViewport!, "height", { value: window.innerHeight - k, configurable: true }); window.visualViewport!.dispatchEvent(new Event("resize")); }, h);
  await keyboard(336);
  await expect.poll(bottom).toBe("336px");
  await open(page);
  await expect.poll(bottom).toBe("0px");
  await keyboard(500);
  await expect.poll(bottom).toBe("78px");
});

test("tabs: focus does not go under the sheet into the tab bar; it is back when the sheet closes or turns large and closes", async ({ page }) => {
  await go(page, "tabs");
  const bar = page.locator('[data-semi="MobileTabBar"]');
  const inert = () => bar.evaluate((e) => !!e.closest("[inert]"));
  expect(await bar.evaluate((e) => e.outerHTML.includes("inert"))).toBe(false);
  await open(page);
  expect(await inert()).toBe(true);
  const stops = new Set<string>();
  for (let i = 0; i < 50; i++) {
    await page.keyboard.press("Shift+Tab");
    stops.add(await page.evaluate(() => (document.activeElement?.closest('[data-semi="MobileTabBar"]') ? "bar" : document.activeElement?.closest("main") ? "main" : "other")));
  }
  expect([...stops]).not.toContain("bar");
  expect([...stops]).toContain("main");
  await page.locator("[data-open]").evaluate((e: HTMLElement) => e.focus());
  await grab(page).press("Enter");
  await expect.poll(() => inset(page)).toBe("");
  expect(await inert()).toBe(true); // the modal sheet's own walk
  await grab(page).press("Enter");
  await expect.poll(() => inset(page)).not.toBe("");
  await expect.poll(inert).toBe(true);
  await grab(page).press("Enter");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(inert).toBe(false);
  await bar.getByRole("button", { name: "Kho" }).focus();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("button", { name: "Kho" })).toHaveAttribute("aria-current", "page");
});

test("toasts stay at the top on a phone, the sheet does not move them", async ({ page }) => {
  await go(page, "scroll");
  const host = page.locator('[data-semi="ToastHost"]');
  const y = await host.evaluate((e) => e.getBoundingClientRect().top);
  await open(page);
  expect(await host.evaluate((e) => e.getBoundingClientRect().top)).toBe(y);
});

/* ── the phone nav over a non-modal sheet ── */

const onTop = (p: Page) => p.evaluate(() => [[20, 820], [195, 600], [195, 430], [195, 30]].map(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[role="dialog"]')?.querySelector("[data-drawer-row]")));

test("the nav covers the sheet, traps focus, Escape steps back, then the sheet is there again", async ({ page }) => {
  await go(page, "scroll");
  await open(page);
  const box = await sheet(page).boundingBox();
  await navButton(page).click();
  await expect(nav(page)).toBeVisible();
  expect(await onTop(page)).toEqual([true, true, true, true]);
  expect(await nav(page).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press("Tab");
    expect(await nav(page).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  }
  expect(await nav(page).evaluate((e) => !!e.closest("[inert]"))).toBe(false);
  // a level, Escape back, Escape closes the nav only
  await nav(page).getByRole("button", { name: "Kho" }).click();
  await expect(nav(page).getByRole("link", { name: "Xuất kho" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(nav(page).getByRole("link", { name: "Xuất kho" })).toHaveCount(0);
  await expect(nav(page).locator('[data-drawer-row="stock"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(nav(page)).toHaveCount(0);
  await expect(navButton(page)).toBeFocused();
  expect(await sheet(page).boundingBox()).toEqual(box);
  await expect(sheet(page)).not.toHaveAttribute("aria-modal", "true");
  expect(await inset(page)).toBe("422px");
  expect(await page.locator("[inert]").count()).toBe(0);
  await page.keyboard.press("Escape"); // from the page: not the sheet's
  await expect(sheet(page)).toBeVisible();
  await grab(page).focus();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
});

test("the last row of the nav can be tapped where the sheet is", async ({ page }) => {
  await go(page, "scroll");
  await open(page);
  await navButton(page).click();
  const row = nav(page).getByRole("button", { name: "Mục 12", exact: true });
  await row.scrollIntoViewIfNeeded();
  await row.tap();
  await expect(nav(page)).toHaveCount(0);
  await expect(sheet(page)).toBeVisible();
});

test("a dialog opened from the nav is above it, and goes back to it", async ({ page }) => {
  await go(page, "scroll");
  await open(page);
  await navButton(page).click();
  await nav(page).getByRole("button", { name: "Mở từ menu" }).click();
  const modal = page.getByRole("dialog", { name: "Hộp thoại" });
  await expect(modal).toBeVisible();
  expect(await modal.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(nav(page)).toBeVisible();
  expect(await nav(page).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(nav(page)).toHaveCount(0);
  await expect(sheet(page)).toBeVisible();
});

test("a sheet that turns large or crosses 640 under the open nav: the nav stays usable, then focus is the sheet's", async ({ page }) => {
  await go(page, "scroll");
  await open(page);
  await navButton(page).click();
  await page.setViewportSize({ width: 660, height: 844 });
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  expect(await nav(page).evaluate((e) => !!e.closest("[inert]"))).toBe(false);
  expect(await nav(page).evaluate((e) => e.contains(document.elementFromPoint(300, 600)))).toBe(true);
  await page.keyboard.press("Tab");
  expect(await nav(page).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(nav(page)).toHaveCount(0);
  await expect.poll(() => sheet(page).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
});

for (const theme of ["light", "dark"])
  test(`the nav looks the same over a sheet as without one (${theme})`, async ({ page }) => {
    await go(page, "scroll", theme);
    // a scoped app: the page's own colour is not Semi's, the shell's is
    await page.addStyleTag({ content: "body { color: rgb(255, 0, 0) }" });
    const look = async () => {
      await navButton(page).click();
      await still(page);
      const out = await nav(page).evaluate((root) =>
        [root, ...root.querySelectorAll("*")].map((e) => {
          const r = e.getBoundingClientRect();
          const s = getComputedStyle(e);
          return [e.tagName, r.x, r.y, r.width, r.height, s.color, s.backgroundColor, s.fontSize, s.fontFamily, s.lineHeight, s.letterSpacing, s.userSelect].join(" ");
        }),
      );
      const place = await nav(page).evaluate((e) => [getComputedStyle(e).zIndex, e.parentElement === document.body]);
      await page.keyboard.press("Escape");
      await expect(nav(page)).toHaveCount(0);
      return { out, place };
    };
    const plain = await look();
    expect(plain.place).toEqual(["40", false]); // as before, without a sheet
    await open(page);
    const over = await look();
    expect(over.place).toEqual(["50", true]);
    expect(over.out).toEqual(plain.out);
  });
