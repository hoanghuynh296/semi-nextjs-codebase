// Panes people can hide (#250): ListReaderLayout hideList, Page hideSubNav. One toggle in the pane that stays, Alt+\ and
// Alt+[ by key position, off by default. /demo/example/list-reader/hide-panes (AppShell, static export) and /panes
// (server-rendered under Next's router).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;
const DEMO = "/demo/example/list-reader/hide-panes/";
const list = (page: Page) => page.locator("[data-reader-list]");
const nav = (page: Page) => page.locator("[data-page-subnav]");
const toggle = (page: Page, kind: "list" | "subnav") => page.locator(`[data-pane-toggle="${kind}"] button:visible`);
const focusIn = (page: Page, sel: string) => page.evaluate((s) => Boolean(document.activeElement?.closest(s)), sel);
/** No element wider than the window (the page's own scrollWidth hides what an overflow box clips). */
const noOverflow = async (page: Page, at = "") =>
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll("main *, header *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && (r.right > innerWidth + 1 || r.left < -1);
        })
        .map((el) => `${el.tagName}.${el.className}`.slice(0, 80)),
    ),
    at,
  ).toEqual([]);

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-semi=Page], [data-semi=ListReaderLayout]");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
async function open(page: Page, path: string, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await hydrated(page);
  // the key in the title comes after mount: the shortcut is bound from then on
  if (width >= 1180 && path !== `${BASE}/panes/server`) await expect(toggle(page, "subnav")).toHaveAttribute("title", /\[/);
}

test("the toggles by keyboard: Enter hides, focus stays, hidden panes are out of the tab order, Enter brings back", async ({ page }) => {
  await open(page, DEMO);
  for (const [kind, hide, show, pane] of [
    ["list", "Ẩn danh sách", "Hiện danh sách", list(page)],
    ["subnav", "Ẩn menu phụ", "Hiện menu phụ", nav(page)],
  ] as const) {
    const btn = toggle(page, kind);
    await expect(btn).toHaveCount(1);
    await expect(btn).toHaveAccessibleName(hide);
    const box = (await btn.boundingBox())!;
    await btn.focus();
    await page.keyboard.press("Enter");
    await expect(pane).toBeHidden();
    await expect(btn).toBeFocused();
    await expect(btn).toHaveAccessibleName(show);
    expect(await btn.evaluate((el) => document.getElementById(el.getAttribute("aria-controls")!)?.matches("[data-reader-list], [data-page-subnav]"))).toBe(true);
    // no vertical shift
    expect((await btn.boundingBox())!.y).toBe(box.y);
    await noOverflow(page);
  }
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    expect(await focusIn(page, "[data-reader-list], [data-page-subnav]")).toBe(false);
  }
  for (const [kind, pane] of [["list", list(page)], ["subnav", nav(page)]] as const) {
    await toggle(page, kind).focus();
    await page.keyboard.press(" ");
    await expect(pane).toBeVisible();
    await expect(toggle(page, kind)).toBeFocused();
  }
});

for (const [kind, code, key, from] of [
  ["list", "Backslash", "\\", "[data-reader-list] button >> nth=2"],
  ["subnav", "BracketLeft", "[", "[data-page-subnav] button >> nth=1"],
] as const)
  test(`Alt+${key}: from inside the pane focus moves to the toggle; fields, composing, popovers, menus, dialogs and taken keys keep it`, async ({ page }) => {
    await open(page, `${BASE}/panes?open=m-1`);
    const pane = kind === "list" ? list(page) : nav(page);
    const keys = `Alt+${code}`;
    await expect(toggle(page, kind)).toHaveAttribute("aria-keyshortcuts", `Alt+${key}`);
    await page.locator(from).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeHidden();
    await expect(toggle(page, kind)).toBeFocused();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await expect(toggle(page, kind)).toBeFocused();
    // only Alt, and not while the key repeats
    for (const other of [`Alt+Shift+${code}`, `Control+Alt+${code}`, `Alt+Meta+${code}`, code]) await page.keyboard.press(other);
    await expect(pane).toBeVisible();
    for (const init of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }])
      await page.evaluate(([code, init]) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code: code as string, altKey: true, bubbles: true, cancelable: true, ...(init as object) })), [code, init] as const);
    await expect(pane).toBeVisible();
    // by position: a layout that types something else with the key
    await page.evaluate((code) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code, key: "ơ", altKey: true, bubbles: true, cancelable: true })), code);
    await expect(pane).toBeHidden();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    // fields
    for (const name of ["Trả lời nhanh", "Soạn giàu"]) {
      await page.getByRole("textbox", { name }).focus();
      await page.keyboard.press(keys);
      await expect(pane, name).toBeVisible();
    }
    // a menu, a popover, a dialog
    await page.getByRole("button", { name: "Thao tác khác" }).click();
    await expect(page.getByRole("menuitem", { name: "Đóng thư" })).toBeFocused();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Mở khung nổi" }).click();
    await page.getByRole("button", { name: "Trong khung" }).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Mở hộp thoại" }).click();
    await page.getByRole("button", { name: "Trong hộp thoại" }).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // an app that took the key first
    const keep = page.getByRole("button", { name: "Giữ phím" });
    await keep.click();
    await page.getByRole("button", { name: "Đã giữ phím" }).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await toggle(page, kind).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeHidden();
    if (kind === "list") await expect(page.getByTestId("log")).toHaveText("HSHSH");
  });

test("nothing open: the list shows, by keyboard the next opening hides it again and closing focuses its row (?open=)", async ({ page }) => {
  await open(page, `${BASE}/panes?open=m-2`);
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeHidden();
  await page.getByRole("button", { name: "Thao tác khác" }).click();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeVisible();
  await expect(toggle(page, "list")).toHaveCount(0);
  await expect(list(page).getByRole("button").nth(1)).toBeFocused();
  await page.keyboard.press("Alt+Backslash"); // nothing to hide
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeHidden();
  await expect(page.locator("[data-reader-focus]")).toBeFocused();
  await page.goBack();
  await expect(list(page)).toBeVisible();
  expect(await focusIn(page, "[data-reader-list]")).toBe(true);
  expect(await toggle(page, "subnav").count()).toBe(1);
});

test("hidden on a wide window, then narrow: Back, the sheet trigger and the stacked sub-nav are as without the props; wide again, still hidden", async ({ page }) => {
  await open(page, DEMO);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeHidden();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator("[data-page-subnav-trigger]")).toBeVisible();
  await expect(toggle(page, "subnav")).toHaveCount(0);
  await page.keyboard.press("Alt+BracketLeft");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const kind of ["list", "subnav"] as const) await expect(toggle(page, kind)).toHaveCount(0);
  await expect(page.locator("[data-page-subnav-trigger]")).toBeVisible();
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect(list(page)).toBeVisible();
  expect(await focusIn(page, "[data-reader-list]")).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-reader-focus]")).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeHidden();
});

test("not remembered without a storageKey; with one, read after mount, without a hydration error", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, `${BASE}/panes?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeHidden();
  await open(page, `${BASE}/panes?open=m-1`);
  await expect(list(page)).toBeVisible();
  await expect(nav(page)).toBeVisible();
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(nav(page)).toBeHidden();
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeHidden();
  await expect(page.getByTestId("log")).toHaveText(""); // reading is not a change by the person
  await toggle(page, "subnav").click();
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("a server page: the sub-nav hidden in the server HTML, a row of its own for the toggle, no shortcut", async ({ browser }) => {
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: js });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/panes/server`);
    await expect(toggle(page, "subnav")).toHaveAccessibleName("Hiện menu phụ");
    await expect(nav(page)).toBeHidden();
    if (js) {
      await hydrated(page);
      await expect(toggle(page, "subnav")).toHaveAttribute("title", "Hiện menu phụ");
      await page.keyboard.press("Alt+BracketLeft");
      await expect(nav(page)).toBeHidden();
      await toggle(page, "subnav").click();
      await expect(nav(page)).toBeVisible();
      await toggle(page, "subnav").click();
      await expect(nav(page)).toBeHidden();
    }
    await page.setViewportSize({ width: 700, height: 900 });
    await expect(nav(page)).toBeVisible(); // stacked
    await expect(toggle(page, "subnav")).toHaveCount(0);
    await ctx.close();
  }
});

test("boxes: 727 one pane and no toggle, 728 the toggle; without ReaderHeader a row of its own; an app's columns; one layout per key press", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/panes/box`);
  await hydrated(page);
  const box = (id: string) => page.locator(`[data-box="${id}"]`);
  const btn = (id: string) => box(id).locator("[data-pane-toggle] button:visible");
  await expect(btn("727")).toHaveCount(0);
  await expect(box("727").getByRole("button", { name: "Về danh sách" })).toBeVisible();
  for (const [id, width] of [["728", 728], ["bare", 900], ["columns", 900]] as const) {
    await expect(btn(id)).toHaveCount(1);
    await btn(id).focus();
    await page.keyboard.press("Enter");
    await expect(box(id).locator("[data-reader-list]")).toBeHidden();
    await expect(btn(id)).toBeFocused();
    expect((await box(id).locator("[data-reader-pane]").boundingBox())!.width, id).toBe(width);
    await noOverflow(page, id);
    await page.keyboard.press("Enter");
    await expect(box(id).locator("[data-reader-list]")).toBeVisible();
  }
  const ids = await page.evaluate(() => [...document.querySelectorAll("[data-reader-list]")].map((el) => el.id));
  expect(new Set(ids).size).toBe(4);
  expect(ids.every(Boolean)).toBe(true);
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Alt+Backslash");
  await expect(page.locator("[data-reader-list]:visible")).toHaveCount(2); // 727 shows one pane: the reader; one of three hid
});

for (const theme of ["dark", "light"] as const)
  test(`axe, no overflow and reader width, shown and hidden, 390 / 820 / 1180 touch / 1440 · ${theme}`, async ({ browser }) => {
    for (const [width, height, touch] of [[390, 844, true], [820, 1180, true], [1180, 820, true], [1440, 900, false]] as const) {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: theme });
      const page = await ctx.newPage();
      await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
      await page.goto(DEMO);
      await hydrated(page);
      await page.waitForTimeout(800); // the breadcrumb fade
      for (const hide of [false, true]) {
        if (hide) for (const kind of ["list", "subnav"] as const) if (await toggle(page, kind).count()) await toggle(page, kind).click();
        if (hide && width === 1440) await expect(list(page)).toBeHidden();
        await noOverflow(page, `${width} ${hide}`);
        const r = await new AxeBuilder({ page }).include("main").analyze();
        expect(r.violations.map((v) => `${width} ${hide} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
      }
      // the title keeps the 70% of the reader's row it has without the toggle
      const [pane, title] = [await page.locator("[data-reader-pane]").boundingBox(), await page.locator("[data-reader-title]").boundingBox()];
      expect(title!.width).toBeGreaterThan(pane!.width * 0.65);
      await ctx.close();
    }
  });

test("unset: no toggle, no id, and the keys do nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo/list-reader/");
  await hydrated(page);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeVisible();
  await expect(nav(page)).toBeVisible();
  await expect(page.locator("[data-pane-toggle]")).toHaveCount(0);
  for (const pane of [list(page), nav(page)]) expect(await pane.getAttribute("id")).toBeNull();
});
