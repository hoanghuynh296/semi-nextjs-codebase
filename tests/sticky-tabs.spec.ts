// `sticky` on the four tab bars (#353): the bar stays at the top of the page's one scroller.
import { expect, test } from "@playwright/test";

const KINDS = [
  { kind: "text", role: "tablist" },
  { kind: "pill", role: "tablist" },
  { kind: "tabs", role: "tablist" },
  { kind: "segmented", role: "radiogroup" },
] as const;

for (const { kind, role } of KINDS)
  for (const width of [390, 1280])
    test(`a sticky ${kind} bar stays at the top while the page scrolls · ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(`/demo/sticky-tabs/?kind=${kind}`);
      const bar = page.getByRole(role).first();
      await expect(bar).toBeVisible();
      const state = () =>
        bar.evaluate((el) => {
          const m = document.getElementById("main")!;
          return { scroll: m.scrollTop, offset: el.getBoundingClientRect().top - m.getBoundingClientRect().top };
        });
      const rest = await state();
      await page.evaluate(() => void (document.getElementById("main")!.scrollTop = 600));
      await expect.poll(async () => (await state()).scroll).toBe(600);
      const stuck = await state();
      expect(stuck.offset).toBeGreaterThanOrEqual(0);
      expect(stuck.offset).toBeLessThanOrEqual(Math.min(rest.offset, 40));
      await page.evaluate(() => void (document.getElementById("main")!.scrollTop = 1000));
      await expect.poll(async () => (await state()).scroll).toBe(1000);
      expect((await state()).offset).toBeCloseTo(stuck.offset, 0);
    });
