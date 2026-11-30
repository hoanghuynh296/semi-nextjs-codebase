// prefers-contrast: more (#245): text, control borders and the theme scopes under the system's increase-contrast setting.
// Values and every text / surface pair: lint/test/contrast.test.mjs; here the browser's own computed colours.
import { expect, test, type Browser, type Page } from "@playwright/test";
import tokens from "../tokens/tokens.json" with { type: "json" };
import docs from "../examples/list.generated.json" with { type: "json" };
import { brandCss, generateBrand } from "../brand/generate.mjs";
import { PRERENDER_PORT } from "../playwright.config";
import { CONTRAST_FILLS, CONTRAST_SURFACES, contrastRatio, CONTROL_LINES, TEXT_TIERS } from "../scripts/token-css.mjs";
import { a11yAudit } from "../lint/a11y.mjs";
import { a11yHits } from "./contrast";

const PAGES = ["/", "/components/", "/foundations/", "/foundations/text-size/", "/icons/", "/brand/", "/lab/", "/demo/app-shell/", ...(docs as { id: string }[]).map((d) => `/components/${d.id}/`)];
const THEMES = ["dark", "light"] as const;
const STAGED = ["/staged/orders", "/staged2/orders"].map((p) => `http://127.0.0.1:${PRERENDER_PORT}${p}`);
type Theme = (typeof THEMES)[number];
type Scheme = { colorScheme?: Theme; contrast?: "more" | "no-preference"; forcedColors?: "active" | "none" };

test.use({ contextOptions: { contrast: "more" } });

async function open(page: Page, path: string, theme: string) {
  await page.addInitScript((t) => {
    localStorage.setItem("semi-theme", t);
    localStorage.setItem("theme", t);
    new MutationObserver((_, o) => {
      if (document.documentElement) {
        document.documentElement.dataset.theme = t;
        o.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  }, theme);
  await page.goto(path);
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
}

/** A page of the docs site (or of the prerender app) under a chosen setting: the server's HTML and the sheets, no scripts, so nothing sets the theme after the test does. */
async function under(browser: Browser, scheme: Scheme = {}, path = "/components/field/") {
  const page = await (await browser.newContext({ contrast: "more", ...scheme })).newPage();
  await page.route(/\.js(\?|$)/, (r) => r.abort());
  await page.goto(path.startsWith("http") ? path : `${test.info().project.use.baseURL}${path}`);
  return page;
}
/** Every colour token as written (computed custom properties, so forced colours do not change the reading). */
const raw = (page: Page, names: string[], selector = "html") =>
  page.locator(selector).first().evaluate((el, names) => Object.fromEntries(names.map((n) => [n, getComputedStyle(el).getPropertyValue(n).trim()])), names);

/** Custom properties of one element as the browser paints them: "r,g,b,a" (a colour) or the text as written. */
const read = (page: Page, names: string[], selector = "html") =>
  page.evaluate(
    ([names, selector]) => {
      const el = document.querySelector(selector as string)!;
      const probe = document.createElement("i");
      el.append(probe);
      const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
      const out: Record<string, string> = {};
      for (const n of names as string[]) {
        probe.style.color = "";
        probe.style.color = `var(${n})`;
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = getComputedStyle(probe).color;
        ctx.fillRect(0, 0, 1, 1);
        out[n] = [...ctx.getImageData(0, 0, 1, 1).data].join(",");
      }
      probe.remove();
      return out;
    },
    [names, selector] as const,
  );

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255).join(",");
const src = (k: string) => `--semi-${k.replace(/^color-/, "")}`;
const SET = Object.entries(tokens.contrast).filter(([, e]) => typeof e === "object" && "dark" in e) as [string, Record<Theme, string>][];
const HEX = SET.filter(([, e]) => e.dark.startsWith("#"));
const BRAND = ["primary", "primary-hover", "on-primary", "secondary", "secondary-hover", "on-secondary", "new-tag", "on-new-tag"].map((k) => `--semi-${k}`);
const COLORS = Object.entries(tokens.semantic).filter(([k]) => k.startsWith("color-")).map(([k]) => src(k));
/** The hex values of the contrast group, as `read` reports them. */
const want = (theme: Theme) => Object.fromEntries(HEX.map(([k, e]) => [src(k), hex(e[theme])]));

for (const path of PAGES)
  for (const theme of THEMES)
    test(`contrast more · ${theme} · ${path}: the a11y audit passes and every control border is 3:1 against what it sits on`, async ({ page }) => {
      await open(page, path, theme);
      expect(await read(page, HEX.map(([k]) => src(k)))).toEqual(want(theme));
      expect(await a11yHits(page)).toEqual([]);
      expect(await page.evaluate(weakBorders)).toEqual([]);
    });

test("contrast more: the border check sees the quiet borders that show without the setting", async ({ browser }) => {
  for (const theme of THEMES) {
    for (const [contrast, weak] of [["no-preference", true], ["more", false]] as const) {
      const page = await (await browser.newContext({ contrast })).newPage();
      await open(page, `${test.info().project.use.baseURL}/components/field/`, theme);
      expect((await page.evaluate(weakBorders)).length > 0, `${theme} ${contrast}`).toBe(weak);
      await page.context().close();
    }
  }
});

for (const theme of THEMES) {
  test(`contrast more · ${theme}: every way of choosing the theme, on the root and on a wrapper`, async ({ browser }) => {
    const page = await under(browser, { colorScheme: theme });
    const scopes: [string, string][] = [["data-theme", theme], ["data-theme", "system"], ["class", theme]];
    for (const [attr, value] of scopes) {
      await page.evaluate(
        ([attr, value]) => {
          const html = document.documentElement;
          html.removeAttribute("data-theme");
          html.className = html.className.replace(/(^|\s)(dark|light)(?=\s|$)/g, "");
          if (attr === "class") html.classList.add(value);
          else html.setAttribute(attr, value);
        },
        [attr, value] as const,
      );
      expect(await read(page, HEX.map(([k]) => src(k))), `html ${attr}=${value}`).toEqual(want(theme));
      expect((await read(page, ["--color-line"]))["--color-line"], "the app's --color-* follows").toBe(want(theme)["--semi-line"]);
    }
    // a wrapper of the other theme takes its own values, also under a class
    const other = theme === "dark" ? "light" : "dark";
    for (const attr of ["data-theme", "class"]) {
      await page.evaluate(([attr, value]) => { const d = Object.assign(document.createElement("div"), { id: "w" }); d.setAttribute(attr, value); document.querySelector("#w")?.remove(); document.body.append(d); }, [attr, other] as const);
      expect(await read(page, HEX.map(([k]) => src(k)), "#w"), `wrapper ${attr}`).toEqual(want(other));
    }
    await page.context().close();
  });

  test(`contrast more · ${theme}: only the tokens of the contrast group (and the focus ring's) move; brand fills and surfaces stay`, async ({ browser }) => {
    const [more, none] = [await under(browser, {}), await under(browser, { contrast: "no-preference" })];
    for (const p of [more, none]) await p.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    const [a, b] = [await read(more, COLORS), await read(none, COLORS)];
    const moved = COLORS.filter((k) => a[k] !== b[k]).sort();
    expect(moved).toEqual(SET.map(([k]) => src(k)).sort());
    for (const k of BRAND) expect(a[k], k).toBe(b[k]);
    expect(a["--semi-focus"]).toBe(b["--semi-focus"]);
    await more.context().close();
    await none.context().close();
  });

  test(`contrast more · ${theme}: as the browser paints them, text is 4.5:1 and control lines 3:1 on every surface and item fill`, async ({ page }) => {
    await open(page, "/components/field/", theme);
    const status = Object.keys(tokens.semantic).filter((k) => /^color-(tone-[a-z]+|(danger|success|warning|info)-fg)$/.test(k));
    const c = await read(page, [...CONTRAST_SURFACES, ...CONTRAST_FILLS.filter((f) => f !== null), ...TEXT_TIERS, ...status, ...CONTROL_LINES].map(src));
    const num = (k: string) => c[src(k)].split(",").map(Number);
    const solid = (v: number[]) => `#${v.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;
    const bad: string[] = [];
    let pairs = 0;
    for (const s of CONTRAST_SURFACES)
      for (const f of CONTRAST_FILLS) {
        if (f && s === "color-raised-2") continue;
        const [base, fill] = [num(s), f ? num(f) : [0, 0, 0, 0]];
        const ground = solid(base.slice(0, 3).map((b, i) => fill[i] * (fill[3] / 255) + b * (1 - fill[3] / 255)));
        for (const k of [...TEXT_TIERS, ...status, ...CONTROL_LINES]) {
          pairs++;
          const r = contrastRatio(solid(num(k)), ground);
          if (num(k)[3] !== 255 || r < (CONTROL_LINES.includes(k) ? 3 : 4.5)) bad.push(`${k} on ${f ?? ""} ${s}: ${r.toFixed(2)}`);
        }
      }
    expect(bad).toEqual([]);
    expect(pairs).toBe(71 * (TEXT_TIERS.length + status.length + CONTROL_LINES.length));
  });

  test(`contrast more · ${theme}: wins over a brand.css for the neutrals, not for the brand fills`, async ({ browser }) => {
    const kit = generateBrand({ name: "Blue Co", package: "@blue/brand", primary: "#2563EB", secondary: "#FF8A00", fonts: { sans: "Inter" } }, { tokens });
    const fills = [...kit.css.matchAll(/(--semi-[a-z-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]);
    expect(fills.map(([k]) => k)).toEqual(expect.arrayContaining(["--semi-primary", "--semi-secondary", "--semi-on-primary"]));
    const sheet = kit.css + `:root, [data-theme], .dark, .light { --semi-line: #123456; --semi-text-muted: #123456; --semi-canvas: #123456; }`;
    for (const contrast of ["more", "no-preference"] as const) {
      const page = await under(browser, { contrast });
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      await page.addStyleTag({ content: sheet });
      const got = await read(page, [...fills.map(([k]) => k), "--semi-line", "--semi-text-muted", "--semi-canvas"]);
      for (const [k, v] of fills) expect(got[k], `${contrast} ${k}`).toBe(hex(v));
      for (const k of ["--semi-line", "--semi-text-muted"]) expect(got[k], `${contrast} ${k}`).toBe(contrast === "more" ? want(theme)[k] : hex("#123456"));
      expect(got["--semi-canvas"], "not in the contrast group: the later sheet's value").toBe(hex("#123456"));
      await page.context().close();
    }
  });

  test(`contrast more · ${theme}: forced colours read the values of no setting at all`, async ({ browser }) => {
    const [forced, none] = [await under(browser, { forcedColors: "active" }), await under(browser, { contrast: "no-preference", forcedColors: "active" })];
    for (const p of [forced, none]) await p.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    expect(await forced.evaluate(() => matchMedia("(prefers-contrast: more) and (forced-colors: active)").matches)).toBe(true);
    expect(await raw(forced, COLORS)).toEqual(await raw(none, COLORS));
    await forced.context().close();
    await none.context().close();
  });

  test(`contrast more · ${theme}: the scoped sheet (staged migration) takes the same values`, async ({ browser }) => {
    for (const url of STAGED) {
      const page = await under(browser, {}, url);
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      expect(await read(page, HEX.map(([k]) => src(k))), url).toEqual(want(theme));
      expect((await read(page, ["--color-line"]))["--color-line"], url).toBe(want(theme)["--semi-line"]);
      await page.context().close();
    }
  });

  test(`contrast more · ${theme}: a pressed number key keeps its quiet fill and readable text; a nav group's 1px line is a divider`, async ({ page }) => {
    await open(page, "/components/field/", theme);
    const got = await page.evaluate(() => {
      const make = (html: string) => {
        document.body.insertAdjacentHTML("beforeend", html);
        return getComputedStyle(document.body.lastElementChild!).backgroundColor;
      };
      const fill = (v: string) => make(`<i style="background-color:${v}"></i>`);
      return {
        button: [make(`<button class="bg-line">1</button>`), fill("var(--semi-line-fill)")],
        // the same class on a box is a line: full strength
        box: [make(`<div class="bg-line"></div>`), fill("var(--semi-line)")],
        group: [make(`<div class="h-px flex-1 bg-raised"></div>`), fill("var(--semi-divider)")],
        surface: [make(`<div class="bg-raised"></div>`), fill("var(--semi-raised)")],
      };
    });
    for (const [what, [is, should]] of Object.entries(got)) expect(is, what).toBe(should);
    expect(got.button[0]).not.toBe(got.box[0]);
  });

  test(`contrast more · ${theme}: a number key held down reads at 4.5:1`, async ({ browser }) => {
    const page = await (await browser.newContext({ contrast: "more", isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })).newPage();
    await open(page, `${test.info().project.use.baseURL}/components/number-input/`, theme);
    await page.locator("main input:not([disabled])").first().click();
    const key = page.locator('[data-semi="NumPadPopup"]').getByRole("button", { name: "5", exact: true });
    await key.hover();
    await page.mouse.down();
    expect(await key.evaluate((e) => e.matches(":active") && getComputedStyle(e).backgroundColor)).toBe(theme === "dark" ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)");
    expect(await page.evaluate(a11yAudit, { scope: '[data-semi="NumPadPopup"]', only: ["contrast"] })).toEqual([]);
    await page.mouse.up();
    await page.context().close();
  });
}

test("contrast more: density, type scale and text size keep their sizes", async ({ browser }) => {
  const [more, none] = [await under(browser, {}), await under(browser, { contrast: "no-preference" })];
  const names = ["--semi-spacing", "--spacing", "--text-ui", "--text-chrome", "--text-section", "--semi-touch-target", "--spacing-control", "--semi-icon-md"];
  for (const set of [{}, { density: "compact" }, { textSize: "dense" }, { textSize: "standard", density: "compact" }, { typeScale: "contrast", density: "airy" }]) {
    const at = async (p: Page) => {
      await p.evaluate((set) => { for (const k of ["density", "textSize", "typeScale"]) delete document.documentElement.dataset[k]; Object.assign(document.documentElement.dataset, set); }, set);
      return raw(p, names);
    };
    expect(await at(more), JSON.stringify(set)).toEqual(await at(none));
    expect((await read(more, ["--semi-line"]))["--semi-line"]).not.toBe((await read(none, ["--semi-line"]))["--semi-line"]);
  }
});

/** Control borders (resting, enabled, 1px or more) below 3:1 against the composited background behind the control. Runs in the page. */
function weakBorders() {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  const rgba = (c: string) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (t: number[], b: number[]) => [0, 1, 2].map((i) => t[i] * t[3] + b[i] * (1 - t[3]));
  const lum = (c: number[]) => [0.2126, 0.7152, 0.0722].reduce((s, w, i) => s + w * (c[i] / 255 <= 0.04045 ? c[i] / 255 / 12.92 : ((c[i] / 255 + 0.055) / 1.055) ** 2.4), 0);
  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const behind = (el: Element | null): number[] => (el ? over(rgba(getComputedStyle(el).backgroundColor), behind(el.parentElement)) : [255, 255, 255]);
  const controls = "button, a[href], input, select, textarea, [role=button], [role=switch], [role=checkbox], [role=radio], [role=combobox], [role=spinbutton], [data-field-frame], [data-semi-field]";
  const hits: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>(controls)) {
    const s = getComputedStyle(el);
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.matches(":disabled, [aria-disabled=true], [inert] *") || el.closest("[data-a11y-skip]")) continue;
    for (const side of ["Top", "Bottom"] as const) {
      const line = rgba(s[`border${side}Color`]);
      if (s[`border${side}Style`] === "none" || parseFloat(s[`border${side}Width`]) < 0.5 || line[3] === 0) continue;
      const outer = behind(el.parentElement);
      const r = ratio(over(line, over(rgba(s.backgroundColor), outer)), outer);
      if (r < 3) hits.push(`${r.toFixed(2)} ${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").slice(0, 30)}" .${el.className.slice(0, 90)}`);
    }
  }
  return hits;
}
