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
  { name: "Modal", open: "Mở Modal", role: "dialog", button: "Xong" },
  { name: "Drawer", open: "Mở Drawer", role: "dialog", button: "Xong" },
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
  await page.getByRole("button", { name: open, exact: true }).click();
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

    test(`${s.name} at ${vp.name}: short content shows no edge`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const dialog = await openSurface(page, "short", s.open, s.role);
      await expect(edge(dialog, "top")).toHaveCount(1);
      expect(await shown(dialog, "top")).toBe(false);
      expect(await shown(dialog, "bottom")).toBe(false);
      await expect(edge(dialog, "top")).toHaveCSS("opacity", "0");
      await expect(edge(dialog, "bottom")).toHaveCSS("opacity", "0");
      // a confirm whose content fits is not a tab stop (the other two bodies never are)
      if (s.name === "confirmDialog") await expect(scroller(dialog)).not.toHaveAttribute("tabindex", /.*/);
    });
  }
}

test("confirmDialog: title and message scroll together, named and described, focusable only while they scroll, arrow keys scroll them (#223)", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const dialog = await openSurface(page, "long", "Mở Confirm", "alertdialog");
  const scrolling = scroller(dialog);
  const heading = dialog.getByRole("heading");
  const message = dialog.locator("p[id$='-desc']");
  // the title is inside the scroller, so it scrolls away with the message
  await expect(scrolling.getByRole("heading")).toHaveCount(1);
  await expect(dialog).toHaveAttribute("aria-labelledby", (await heading.getAttribute("id"))!);
  await expect(dialog).toHaveAttribute("aria-describedby", (await message.getAttribute("id"))!);
  await expect(scrolling).toHaveAttribute("tabindex", "0");
  await expect(scrolling).toHaveAttribute("aria-labelledby", (await heading.getAttribute("id"))!);
  // the danger tone focuses Cancel first; Shift+Tab from it reaches the scroller
  await page.keyboard.press("Shift+Tab");
  await expect(scrolling).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => scrolling.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  await expect.poll(() => shown(dialog, "top")).toBe(true);
  // pressed again until it lands: an End sent while PageDown is still animating is dropped
  await expect(async () => {
    await page.keyboard.press("End");
    expect(await shown(dialog, "bottom")).toBe(false);
  }).toPass();
  // the buttons stay reachable and Escape closes
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Huỷ" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("confirmDialog without a long message: not a tab stop, aria-describedby still names the message (#223)", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const dialog = await openSurface(page, "short", "Mở Confirm", "alertdialog");
  await expect(dialog).toHaveAttribute("aria-describedby", (await dialog.locator("p[id$='-desc']").getAttribute("id"))!);
  await expect(scroller(dialog)).not.toHaveAttribute("tabindex", /.*/);
});

for (const vp of [
  { width: 844, height: 390 },
  { width: 320, height: 180 },
]) {
  test(`confirmDialog with an icon and a 600+ character title, no message, at ${vp.width}x${vp.height}: buttons visible, the title scrolls and is reachable by keyboard (#223)`, async ({ page }) => {
    await page.setViewportSize(vp);
    const dialog = await openSurface(page, "long", "Mở Confirm icon", "alertdialog");
    const heading = dialog.getByRole("heading");
    expect((await heading.textContent())!.length).toBeGreaterThan(600);
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(-1);
    expect(box.height).toBeLessThanOrEqual(vp.height * 0.92 + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    for (const name of ["Huỷ", "Đồng ý"]) {
      const b = (await dialog.getByRole("button", { name }).boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(box.y - 1);
      expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 1);
      expect(b.x + b.width).toBeLessThanOrEqual(vp.width + 1);
    }
    const scrolling = scroller(dialog);
    expect(await scrolling.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(scrolling).toHaveAttribute("tabindex", "0");
    await expect(dialog).toHaveAttribute("aria-labelledby", (await heading.getAttribute("id"))!);
    expect(await dialog.getAttribute("aria-describedby")).toBeNull();
    // the confirm button has focus (default tone): Shift+Tab twice passes Cancel and lands on the scroller
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(scrolling).toBeFocused();
    await page.keyboard.press("End");
    await expect.poll(() => shown(dialog, "bottom")).toBe(false);
    expect(await shown(dialog, "top")).toBe(true);
    // the last words of the title are readable: its end is inside the scroller's view
    const sb = (await scrolling.boundingBox())!;
    const hb = (await heading.boundingBox())!;
    expect(hb.y + hb.height).toBeLessThanOrEqual(sb.y + sb.height + 1);
  });
}

test("a confirm that replaces another starts at the top (scroller is keyed, #223)", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  const dialog = await openSurface(page, "long", "Mở Confirm A", "alertdialog");
  await expect(dialog.getByRole("heading")).toHaveText("Confirm A");
  const scrolling = scroller(dialog);
  await scrolling.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(() => shown(dialog, "top")).toBe(true);
  await page.evaluate(() => window.__edgeLab!.replaceConfirm());
  await expect(dialog.getByRole("heading")).toHaveText("Confirm B");
  await expect.poll(() => scroller(dialog).evaluate((el) => el.scrollTop)).toBe(0);
  await expect.poll(() => shown(dialog, "top")).toBe(false);
  await expect.poll(() => shown(dialog, "bottom")).toBe(true);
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

declare global {
  interface Window {
    __edgeLab?: { replaceConfirm: () => void; setRows: (n: number) => void; setText: (n: number) => void; setOwnRows: (n: number) => void };
  }
}

for (const vp of [
  { width: 844, height: 390 },
  { width: 360, height: 700 },
]) {
  for (const s of [
    { name: "Modal", open: "Mở Modal" },
    { name: "Drawer (side)", open: "Mở Drawer" },
    { name: "Drawer (bottom sheet)", open: "Mở Sheet" },
  ]) {
    test(`${s.name} at ${vp.width}x${vp.height}: an expanded very long title is capped at 40dvh and scrolls, the footer stays on screen (#222)`, async ({ page }) => {
      await page.setViewportSize(vp);
      const dialog = await openSurface(page, "huge", s.open, "dialog");
      const heading = dialog.getByRole("heading").first();
      const toggle = dialog.locator("button[aria-controls]").first();
      await expect(toggle).toBeVisible();
      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      const h = (await heading.boundingBox())!;
      expect(h.height).toBeLessThanOrEqual(vp.height * 0.4 + 2);
      expect(await heading.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      await expect(heading).toHaveAttribute("tabindex", "0");
      const foot = (await dialog.getByRole("button", { name: "Xong", exact: true }).boundingBox())!;
      expect(foot.y).toBeGreaterThanOrEqual(0);
      expect(foot.y + foot.height).toBeLessThanOrEqual(vp.height + 1);
      // and by keyboard the title scrolls
      await heading.focus();
      await page.keyboard.press("End");
      await expect.poll(() => heading.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  }
}

test("content that grows while a Modal is open shows the edge: nodes in a display:contents wrapper, and text in a text node", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  const dialog = await openSurface(page, "short", "Mở Grow", "dialog");
  expect(await shown(dialog, "bottom")).toBe(false);
  // at the height cap the box no longer changes size, so only the mutation is seen: scroll to the end, then grow
  const end = () => scroller(dialog).evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.evaluate(() => window.__edgeLab!.setText(80));
  await expect.poll(() => shown(dialog, "bottom")).toBe(true);
  await end();
  await expect.poll(() => shown(dialog, "bottom")).toBe(false);
  await page.evaluate(() => window.__edgeLab!.setText(200));
  await expect.poll(() => shown(dialog, "bottom")).toBe(true);
  await page.evaluate(() => window.__edgeLab!.setText(1));
  await page.evaluate(() => window.__edgeLab!.setRows(60));
  await expect.poll(() => shown(dialog, "bottom")).toBe(true);
  await end();
  await expect.poll(() => shown(dialog, "bottom")).toBe(false);
  await page.evaluate(() => window.__edgeLab!.setRows(160));
  await expect.poll(() => shown(dialog, "bottom")).toBe(true);
  await page.evaluate(() => window.__edgeLab!.setRows(0));
  await expect.poll(() => shown(dialog, "bottom")).toBe(false);
});

test("reopening a Modal measures again: scrolled to the end, closed, opened: top edge gone, bottom edge back", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  let dialog = await openSurface(page, "long", "Mở Modal", "dialog");
  await scroller(dialog).evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(() => Promise.all([shown(dialog, "top"), shown(dialog, "bottom")])).toEqual([true, false]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Mở Modal" }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await scroller(dialog).evaluate((el) => el.scrollTop)).toBe(0);
  await expect.poll(() => Promise.all([shown(dialog, "top"), shown(dialog, "bottom")])).toEqual([false, true]);
});

test("a scroller that stops scrolling while it has focus stays focusable (focus is not lost); it drops out of the tab order once left", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto(`${BASE}/scroll-edge/long`);
  await hydrated(page);
  const own = page.getByTestId("own");
  await expect(own).toHaveAttribute("tabindex", "0");
  await own.focus();
  await page.evaluate(() => window.__edgeLab!.setOwnRows(1));
  await expect.poll(() => own.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await expect(own).toBeFocused();
  await expect(own).toHaveAttribute("tabindex", "0");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect(own).not.toHaveAttribute("tabindex", /.*/);
});
