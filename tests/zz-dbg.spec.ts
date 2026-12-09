import { test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
test("dbg", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/shell-hidden-page`);
  await page.waitForTimeout(800);
  console.log(await page.locator("[data-shell-container]").evaluate((e) => getComputedStyle(e).padding + " || " + e.innerHTML.replace(/class="[^"]*"/g,"").slice(0, 900)));
});
