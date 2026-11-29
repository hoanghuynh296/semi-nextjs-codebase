// Scroll edge effect (C-022), wrapping modal titles (#222) and a confirm dialog that fits the screen (#223), in the
// server-rendered app (tests/prerender-app/app/scroll-edge) where ConfirmHost is mounted the way an app mounts it.
// 1024x700 and a landscape phone; the edge shows only on the side with more content and is gone at the end.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;
const VIEWPORTS = [
  { name: "1024x700", width: 1024, height: 700 },
  { name: "landscape phone", width: 844, height: 390 },
] as const;
const SURFACES = [
  { name: "Modal", open: "Mở Modal", role: "dialog", button: "Đóng modal" },
  { name: "Drawer", open: "Mở Drawer", role: "dialog", button: null },
  { name: "confirmDialog", open: "Mở Confirm", role: "alertdialog", button: "Xoá" },
] as const;

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}

async function openSurface(page: Page, id: "long" | "short", open: string, role: string) {
  await page.goto(`${BASE}/scroll-edge/${id}`);
  await hydrated(page);
  await page.getByRole("button", { name: open }).click();
  const dialog = page.getByRole(role as "dialog" | "alertdialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

/** The scrolling element of a surface: the element right before its edge spans. */
const scroller = (dialog: Locator) => dialog.locator("[data-scroll-edge='top']").locator("xpath=preceding-sibling::*[1]");
const edge = (dialog: Locator, side: "top" | "bottom") => dialog.locator(`[data-scroll-edge='${side}']`);
const shown = async (dialog: Locator, side: "top" | "bottom") => (await edge(dialog, side).getAttribute("data-shown")) !== null;

for (const vp of VIEWPORTS) {
  for (const s of SURFACES) {
    test(`${s.name} at ${vp.name}: long title and body fit the screen, the edge shows only where more content is and goes at the end (#222, #223, C-022)`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const dialog = await openSurface(page, "long", s.open, s.role);

      // fits: never taller than the screen, the action buttons are inside the viewport
      const box = (await dialog.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
      if (s.name === "confirmDialog") expect(box.height).toBeLessThanOrEqual(vp.height * 0.92 + 1);
      if (s.button) {
        const b = (await dialog.getByRole("button", { name: s.button, exact: true }).boundingBox())!;
        expect(b.y).toBeGreaterThanOrEqual(box.y);
        expect(b.y + b.height).toBeLessThanOrEqual(Math.min(vp.height, box.y + box.height) + 1);
      }

      // the title wraps (never one cut line); Modal and Drawer clamp it to 3 lines
      const heading = dialog.getByRole("heading").first();
      const t = await heading.evaluate((h) => {
        const cs = getComputedStyle(h);
        return { whiteSpace: cs.whiteSpace, clamp: cs.webkitLineClamp, lines: Math.round(h.getBoundingClientRect().height / parseFloat(cs.lineHeight)), cut: h.scrollHeight > h.clientHeight + 1 };
      });
      expect(t.whiteSpace).not.toBe("nowrap");
      expect(t.lines).toBeGreaterThan(1);
      if (s.name !== "confirmDialog") {
        expect(t.clamp).toBe("3");
        expect(t.lines).toBeLessThanOrEqual(3);
      }

      // the body continues below: bottom edge only; a11y and paint
      const body = scroller(dialog);
      await expect(body).toBeVisible();
      expect(await shown(dialog, "top")).toBe(false);
      expect(await shown(dialog, "bottom")).toBe(true);
      for (const side of ["top", "bottom"] as const) {
        const e = await edge(dialog, side).evaluate((el) => {
          const cs = getComputedStyle(el);
          return { hidden: el.getAttribute("aria-hidden"), events: cs.pointerEvents, image: cs.backgroundImage, transition: cs.transitionProperty };
        });
        expect(e.hidden).toBe("true");
        expect(e.events).toBe("none");
        expect(e.image).toContain("linear-gradient");
        expect(e.transition).toContain("opacity");
      }
      await expect(edge(dialog, "bottom")).toHaveCSS("opacity", "1");
      await expect(edge(dialog, "top")).toHaveCSS("opacity", "0");

      // scrolled into the middle: both; at the end: only the top one
      await body.evaluate((el) => (el.scrollTop = el.scrollHeight / 3));
      await expect.poll(() => Promise.all([shown(dialog, "top"), shown(dialog, "bottom")])).toEqual([true, true]);
      await body.evaluate((el) => (el.scrollTop = el.scrollHeight));
      await expect.poll(() => Promise.all([shown(dialog, "top"), shown(dialog, "bottom")])).toEqual([true, false]);
      await expect(edge(dialog, "bottom")).toHaveCSS("opacity", "0");
      await body.evaluate((el) => (el.scrollTop = 0));
      await expect.poll(() => Promise.all([shown(dialog, "top"), shown(dialog, "bottom")])).toEqual([false, true]);
    });

    test(`${s.name} at ${vp.name}: short content shows no edge and is not a scroll stop`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const dialog = await openSurface(page, "short", s.open, s.role);
      await expect(edge(dialog, "top")).toHaveCount(1);
      expect(await shown(dialog, "top")).toBe(false);
      expect(await shown(dialog, "bottom")).toBe(false);
      await expect(edge(dialog, "top")).toHaveCSS("opacity", "0");
      await expect(edge(dialog, "bottom")).toHaveCSS("opacity", "0");
      await expect(scroller(dialog)).not.toHaveAttribute("tabindex", /.*/);
    });
  }
}

test("confirmDialog: the message is described by aria-describedby, focusable only while it scrolls, and arrow keys scroll it (#223)", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const dialog = await openSurface(page, "long", "Mở Confirm", "alertdialog");
  const message = scroller(dialog);
  const id = await message.getAttribute("id");
  expect(id).toBeTruthy();
  await expect(dialog).toHaveAttribute("aria-describedby", id!);
  await expect(message).toHaveAttribute("tabindex", "0");
  // the danger tone focuses Cancel first; Tab leaves the message only after it, so Shift+Tab from Cancel reaches it
  await page.keyboard.press("Shift+Tab");
  await expect(message).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => message.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  await expect.poll(() => shown(dialog, "top")).toBe(true);
  await page.keyboard.press("End");
  await expect.poll(() => shown(dialog, "bottom")).toBe(false);
  // the buttons stay reachable and Escape closes
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Huỷ" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("confirmDialog without a long message: no tabindex, aria-describedby still names the message (#223)", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const dialog = await openSurface(page, "short", "Mở Confirm", "alertdialog");
  const id = await scroller(dialog).getAttribute("id");
  await expect(dialog).toHaveAttribute("aria-describedby", id!);
  await expect(scroller(dialog)).not.toHaveAttribute("tabindex", /.*/);
});

test("Modal and Drawer: the clamped title can be read in full with the toggle, by keyboard (#222)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  for (const open of ["Mở Modal", "Mở Drawer"]) {
    const dialog = await openSurface(page, "long", open, "dialog");
    const heading = dialog.getByRole("heading").first();
    const toggle = dialog.locator("button[aria-controls]").first();
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const clamped = await heading.evaluate((h) => h.getBoundingClientRect().height);
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(await heading.evaluate((h) => h.getBoundingClientRect().height)).toBeGreaterThan(clamped);
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});

test("the fade lasts 150ms and is off under reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const dialog = await openSurface(page, "long", "Mở Modal", "dialog");
  await expect(edge(dialog, "bottom")).toHaveCSS("transition-duration", /^(0\.15s(, )?)+$/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(edge(dialog, "bottom")).toHaveCSS("transition-property", "none");
});

for (const theme of ["light", "dark"] as const) {
  test(`the edge fades from the panel surface in ${theme} (no colour of its own)`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto(`${BASE}/scroll-edge/long`);
    await hydrated(page);
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    await page.getByRole("button", { name: "Mở Modal" }).click();
    const dialog = page.getByRole("dialog");
    const panel = await dialog.evaluate((el) => getComputedStyle(el).backgroundColor);
    const image = await edge(dialog, "bottom").evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(image).toContain(panel);
    expect(image).toContain("rgba(0, 0, 0, 0)");
  });
}
