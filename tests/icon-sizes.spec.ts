// Icon sizes by role (#248): nothing set = every icon of the components as on v1.4.0; dense / standard = the issue's
// table, on <html> and on a wrapper, in every density; a size or a stroke the app sets wins; icons stay in their button.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { classCss, isTouch, VIEWPORTS } from "./text-sizes";

const FIXTURE = join(process.cwd(), "tests/fixtures/icon-sizes-1.4.0.json");
const ROOT = process.env.SEMI_TYPE_ROOT ?? process.cwd();
const DENSITIES = ["", "compact", "regular", "airy"];

async function at(browser: Browser, [, width, height, touch]: (typeof VIEWPORTS)[number], run: (page: Page) => Promise<void>, js = true) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch, javaScriptEnabled: js, reducedMotion: "reduce" });
  await run(await context.newPage());
  await context.close();
}
const html = (attrs: Record<string, string>) => Object.entries(attrs).map(([k, v]) => (v ? ` ${k}="${v}"` : "")).join("");

// ---------- Nothing set: every call site ----------

/** Every <Icon> and <Spinner> of src with the classes that size it: "AppShell chevron#2" → "icon-sm icon-unset-4" (a choice: "a | b"). */
function sites(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const file of readdirSync(join(root, "src")).filter((f) => f.endsWith(".tsx") && f !== "Icon.tsx")) {
    const src = readFileSync(join(root, "src", file), "utf8").replace(/^\s*(\*|\/\/).*$/gm, "");
    const seen: Record<string, number> = {};
    for (const [tag, kind] of src.matchAll(/<(Icon|Spinner)\s[^>]*?\/>/g)) {
      const name = kind === "Icon" ? tag.match(/name=(?:"([^"]+)"|\{(.+?)\}\s)/)?.slice(1).find(Boolean) : "Spinner";
      const role = [...(tag.match(/\bsize=(?:"[^"]+"|\{.+?\}\s)/)?.[0] ?? "").matchAll(/"([a-z-]+)"/g)].map((m) => m[1]).filter((r) => /^(xs|sm|md|md-control|lg|xl)$/.test(r) && !(/size === /.test(tag) && r === "sm"));
      const cls = [...tag.matchAll(/(?<![\w-])(?:w-[\d.]+ h-[\d.]+|w-\[\w+\] h-\[\w+\]|icon-(?!unset)[a-z-]+|(?:\[--semi-)?icon-unset[-\d.:px\]]+)/g)].map((m) => m[0]);
      if (!name || !(cls.length + role.length)) continue; // Button's, and a comment's
      const key = `${file.slice(0, -4)} ${name}`;
      const unsets = cls.filter((c) => c.includes("unset"));
      const boxes = cls.filter((c) => !c.includes("unset")).concat(role.map((r) => `icon-${r}`));
      const all = Array.from({ length: Math.max(boxes.length, unsets.length) }, (_, i) => [boxes[i] ?? boxes[0], unsets[i] ?? unsets[0]].filter(Boolean).join(" "));
      out[`${key}#${(seen[key] = (seen[key] ?? 0) + 1)}`] = all.join(" | ");
    }
  }
  return out;
}

// Measured on v1.4.0 (f89224f) by this same test: SEMI_TYPE_ROOT=<checkout with node_modules> SEMI_TYPE_WRITE=1
test("icons · nothing set: every icon of the components has its v1.4.0 box and stroke, in every density", async ({ browser }) => {
  const all = sites(ROOT);
  const css = await classCss(ROOT, Object.values(all));
  const now: Record<string, string> = {};
  for (const v of [VIEWPORTS[0], VIEWPORTS[3]])
    await at(browser, v, async (page) => {
      for (const density of DENSITIES) {
        const svg = ([key, choices]: [string, string]) => choices.split(" | ").map((c) => `<svg data-key="${key}" class="shrink-0 ${c}" stroke-width="1.75" viewBox="0 0 24 24"></svg>`).join("");
        await page.setContent(`<!doctype html><html${html({ "data-density": density })}><head><style>${css}</style></head><body><div>${Object.entries(all).map(svg).join("")}</div></body></html>`);
        for (const [key, box] of await page.evaluate(() => [...document.querySelectorAll<SVGElement>("svg")].map((e) => [e.dataset.key!, `${+parseFloat(getComputedStyle(e).width).toFixed(2)}x${+parseFloat(getComputedStyle(e).height).toFixed(2)}/${getComputedStyle(e).strokeWidth}`])))
          now[key] = [now[key], box].filter(Boolean).join(" ");
      }
    });
  if (process.env.SEMI_TYPE_WRITE) writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + "\n");
  const was: Record<string, string> = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, "utf8")) : {};
  expect(Object.keys(now).length).toBeGreaterThan(150);
  // the error line moved to a file of its own after v1.4.0
  now["Field alert#1"] = now["fieldMessage alert#1"];
  expect(Object.keys(was).filter((k) => !now[k])).toEqual([]);
  expect(Object.fromEntries(Object.entries(now).filter(([k]) => was[k]))).toEqual(was);
});

// ---------- Under a text size: the table ----------

const TABLE: Record<string, { desktop: number; dense: number; standard: number; stroke: number; unset: number }> = {
  "icon-xs": { unset: 12, desktop: 12, dense: 12, standard: 12, stroke: 1.75 },
  "icon-sm": { unset: 14, desktop: 15, dense: 16, standard: 16, stroke: 1.6 },
  "icon-md": { unset: 16, desktop: 16, dense: 20, standard: 22, stroke: 1.9 },
  "icon-md-control": { unset: 16, desktop: 16, dense: 20, standard: 20, stroke: 1.9 },
  "icon-lg": { unset: 20, desktop: 20, dense: 24, standard: 28, stroke: 1.4 },
  "icon-xl": { unset: 24, desktop: 24, dense: 28, standard: 28, stroke: 1.75 },
};
const measure = (page: Page): Promise<Record<string, number[]>> =>
  page.evaluate(() => Object.fromEntries([...document.querySelectorAll<SVGElement>("svg")].map((e) => [e.dataset.k!, [getComputedStyle(e).width, getComputedStyle(e).height, getComputedStyle(e).strokeWidth].map((n) => Math.round(parseFloat(n) * 100) / 100)])));

for (const entry of ["base", "scoped"] as const)
  test(`icons · dense and standard match the table on <html> and on a wrapper, in every density (${entry}.css)`, async ({ browser }) => {
    const css = await classCss(process.cwd(), [...Object.keys(TABLE), "icon-unset-5"], entry);
    const body = Object.keys(TABLE).map((k) => `<svg data-k="${k}" class="${k} icon-unset-5" stroke-width="1.75"></svg>`).join("");
    for (const v of VIEWPORTS)
      await at(browser, v, async (page) => {
        for (const id of ["dense", "standard"] as const)
          for (const on of ["html", "wrapper"])
            for (const density of DENSITIES) {
              const a = html({ "data-text-size": id, "data-density": density });
              await page.setContent(`<!doctype html><html${on === "html" ? a : ""}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body><div${on === "wrapper" ? a : ""}>${body}</div></body></html>`);
              expect(await measure(page), `${v[0]} ${id} ${on} ${density}`).toEqual(Object.fromEntries(Object.entries(TABLE).map(([k, t]) => [k, [t[isTouch(v) ? id : "desktop"], t[isTouch(v) ? id : "desktop"], t.stroke]])));
            }
      });
  });

test("icons · a size, a stroke or a rule the app sets wins over the role, unset and under a text size; unset the stroke attribute counts", async ({ browser }) => {
  const css = (await classCss(process.cwd(), ["icon-md", "icon-lg", "icon-unset-5", "w-6", "h-6", "size-7", "w-[18px]", "h-[18px]", "stroke-2", "[stroke-width:1]", "[&_svg]:size-9", "sm:size-8"], "base")) + ".app svg{width:31px;height:31px}";
  const one = (k: string, cls: string, more = "", wrap = "") => `<div class="${wrap}"><svg data-k="${k}" class="${cls}" ${/stroke-width=/.test(more) ? "" : 'stroke-width="1.75"'} ${more}></svg></div>`;
  const body =
    one("role", "shrink-0 icon-md") + one("w h", "icon-md w-6 h-6") + one("size", "icon-md size-7") + one("px", "icon-lg w-[18px] h-[18px]") + one("sm", "icon-md sm:size-8") + one("default", "w-6 h-6") + one("stroke", "icon-md stroke-2") +
    one("stroke px", "icon-md [stroke-width:1]") + one("prop", "icon-md", 'style="--semi-icon-stroke:2.5" stroke-width="2.5"') + one("parent", "icon-md", "", "[&_svg]:size-9") + one("css", "icon-md", "", "app") + one("inline", "icon-md", 'style="width:33px;height:33px"');
  await at(browser, VIEWPORTS[1], async (page) => {
    for (const id of ["", "dense"]) {
      await page.setContent(`<!doctype html><html${html({ "data-text-size": id })}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${body}</body></html>`);
      const [box, s] = id ? [20, 1.9] : [16, 1.75];
      expect(await measure(page), id).toEqual({ role: [box, box, s], "w h": [24, 24, s], size: [28, 28, s], px: [18, 18, id ? 1.4 : 1.75], sm: [32, 32, s], default: [24, 24, 1.75], stroke: [box, box, 2], "stroke px": [box, box, 1], prop: [box, box, 2.5], parent: [36, 36, s], css: [31, 31, s], inline: [33, 33, s] });
    }
  });
});

// ---------- The docs build ----------

const textSize = (page: Page, id: string, density = "") =>
  page.evaluate(([id, d]) => { document.documentElement.setAttribute("data-text-size", id); if (d) document.documentElement.setAttribute("data-density", d); }, [id, density]); // prettier-ignore
/** Icons drawn outside the pressable element, or the 24px box, they are in. */
const outside = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main button svg[data-semi="Icon"], main a svg[data-semi="Icon"], nav[data-semi="MobileTabBar"] svg')].flatMap((svg) => {
      const [i, b] = [svg.getBoundingClientRect(), (svg.closest('nav[data-semi="MobileTabBar"]') ? svg.parentElement! : svg.closest("button, a")!).getBoundingClientRect()];
      const gone = !i.width || !svg.checkVisibility() || getComputedStyle(svg.closest("button, a")!).display === "inline";
      return !gone && (i.left < b.left - 0.5 || i.right > b.right + 0.5 || i.top < b.top - 0.5 || i.bottom > b.bottom + 0.5) ? [`${svg.closest("button, a")!.textContent} ${i.width} in ${b.width}x${b.height}`] : [];
    }),
  );

for (const id of ["dense", "standard"])
  test(`icons · ${id}: no icon is drawn outside its button, its tab's pill or its 24px button, on every device and in both densities`, async ({ browser }) => {
    for (const v of VIEWPORTS.slice(0, 4))
      await at(browser, v, async (page) => {
        for (const path of ["/components/button/", "/components/side-panel/", "/components/chip/", "/demo/workspace/"]) {
          await page.goto(path);
          for (const density of ["regular", "compact"]) {
            await textSize(page, id, density);
            expect(await outside(page), `${v[0]} ${path} ${density}`).toEqual([]);
          }
        }
        await page.goto("/components/button/");
        await textSize(page, id);
        const xs = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main [data-semi=Button]")].filter((b) => /!h-6/.test(b.className) && b.querySelector("svg")).map((b) => b.querySelector("svg")!.getBoundingClientRect().width));
        expect(xs.length).toBeGreaterThan(0);
        expect(new Set(xs), `${v[0]} 24px buttons`).toEqual(new Set([isTouch(v) ? 16 : 15]));
      });
  });

test("icons · the text of a field starts as far from its icon as before", async ({ browser }) => {
  for (const v of VIEWPORTS.slice(0, 4))
    await at(browser, v, async (page) => {
      for (const path of ["/components/field/", "/components/search-input/"]) {
        await page.goto(path);
        const gaps = () =>
          page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>("main [data-semi] > svg.absolute")].flatMap((svg) => {
              const input = svg.parentElement!.querySelector("input")!;
              const [i, f] = [svg.getBoundingClientRect(), input.getBoundingClientRect()];
              return i.width ? [Math.round((f.left + parseFloat(getComputedStyle(input).paddingLeft) - i.right) * 10) / 10] : [];
            }),
          );
        const before = await gaps();
        expect(before.length).toBeGreaterThan(0);
        for (const id of ["dense", "standard"]) {
          await textSize(page, id);
          expect(await gaps(), `${v[0]} ${path} ${id}`).toEqual(before);
        }
      }
    });
});

test("icons · the served HTML has the final sizes (no JavaScript), and a portaled menu follows <html>", async ({ browser }) => {
  const v = VIEWPORTS[2];
  const nav = (page: Page) => page.locator("aside nav a svg, aside nav button svg").evaluateAll((all) => all.map((e) => getComputedStyle(e).width));
  let served: string[] = [];
  await at(browser, v, async (page) => {
    await page.goto("/demo/app-shell/");
    await textSize(page, "standard");
    served = await nav(page);
    expect(served.length).toBeGreaterThan(3);
    expect(served).toContain("20px");
  }, false); // prettier-ignore
  await at(browser, v, async (page) => {
    await page.goto("/demo/app-shell/");
    await textSize(page, "standard");
    expect(await nav(page)).toEqual(served);
    await page.goto("/components/menu/");
    await textSize(page, "standard");
    await page.locator("main [aria-haspopup=menu]").first().click();
    expect(await page.locator("[role=menu] svg").first().evaluate((e) => getComputedStyle(e).width)).toBe("22px");
  });
});
