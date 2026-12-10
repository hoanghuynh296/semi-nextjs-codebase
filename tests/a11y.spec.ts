// The a11y audit (lint/a11y.mjs) on hand-made pages: each rule catches its bad case and stays quiet on the good one
// next to it.
import { expect, test, type Page } from "@playwright/test";
import { a11yAudit, touchTablet } from "../lint/a11y.mjs";

const HEAD = `<meta name="viewport" content="width=device-width, initial-scale=1">`;
const RING = "<style>.ring:focus-visible{outline:2px solid #0a6}</style>";

async function audit(page: Page, body: string, head = HEAD, lang = "vi") {
  await page.setContent(`<html lang="${lang}"><head>${head}${RING}</head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222">${body}</body></html>`);
  return (await page.evaluate(a11yAudit, {})).map((h) => h.rule);
}

const BTN = "class='ring' style='height:34px;padding:0 12px;border:0;background:#eee;color:#222'";
const CASES: [string, string, string][] = [
  // [rule, bad, good]
  ["contrast", `<p style="color:#aaa">Còn 42 phút</p>`, `<p style="color:#595959">Còn 42 phút</p>`],
  ["contrast", `<div style="background:rgba(0,174,66,.15)"><p style="color:#5c5">Đang in</p></div>`, `<div style="background:rgba(0,174,66,.15)"><p style="color:#13612f">Đang in</p></div>`],
  [
    "edge",
    `<label>Tên máy <input class="ring" style="border:1px solid #eee;background:#fff;height:34px"></label>`,
    `<label>Tên máy <input class="ring" style="border:1px solid #8a8a8a;background:#fff;height:34px"></label>`,
  ],
  [
    "edge",
    `<div style="background:#f6f6f6;padding:16px"><label>Ghi chú <input class="ring" style="border:0;background:#fff;height:34px"></label></div>`,
    `<div style="background:#f6f6f6;padding:16px"><label>Ghi chú <input class="ring" style="border:1px solid #767676;background:#fff;height:34px"></label></div>`,
  ],
  [
    // 1.0 quiet field edge (< 3:1 resting border): allowed only when :focus-visible draws a 2px ≥ 3:1 outline
    "edge",
    `<style>.thin:focus-visible{outline:1px solid #0a6}</style><label>Ghi chú <input class="thin" style="border:1px solid rgba(0,0,0,.1);background:#fff;height:34px"></label>`,
    `<label>Ghi chú <input class="ring" style="border:1px solid rgba(0,0,0,.1);background:#fff;height:34px"></label>`,
  ],
  ["name", `<button ${BTN}><svg width="16" height="16" aria-hidden="true"></svg></button>`, `<button ${BTN} aria-label="Cài đặt"><svg width="16" height="16" aria-hidden="true"></svg></button>`],
  [
    "name",
    `<input class="ring" placeholder="Tìm đơn hàng" style="border:1px solid #767676;height:34px">`,
    `<label for="q">Tìm đơn hàng</label><input id="q" class="ring" placeholder="SO-1042" style="border:1px solid #767676;height:34px">`,
  ],
  ["focus-ring", `<button style="height:34px;outline:none;border:0;background:#eee;color:#222">Lưu</button>`, `<button ${BTN}>Lưu</button>`],
  [
    // outline-none + focus-visible:outline-2 (Tailwind 4): the width changes, the style stays none, nothing is drawn
    "focus-ring",
    `<style>.o{outline:none}.o:focus-visible{outline-width:2px;outline-color:#111}</style><button class="o" style="height:34px;border:0;background:#eee;color:#222">Lưu</button>`,
    `<style>.o{outline:none}.o:focus-visible{outline-style:solid;outline-width:2px;outline-color:#111}</style><button class="o" style="height:34px;border:0;background:#eee;color:#222">Lưu</button>`,
  ],
  [
    // a hit area translated away from its control: the control is still 8px, crowded by its neighbours
    "target-size",
    `<style>.m{position:relative}.m::before{content:"";position:absolute;top:50%;left:50%;width:24px;height:24px;translate:40px -50%}</style><div>${"<button class='ring m' aria-label='Trang' style='width:8px;height:8px;margin:2px;padding:0;border:0;background:#888'></button>".repeat(3)}</div>`,
    `<style>.m{position:relative}.m::before{content:"";position:absolute;top:50%;left:50%;width:24px;height:24px;translate:-50% -50%}</style><div>${"<button class='ring m' aria-label='Trang' style='width:8px;height:8px;margin:2px;padding:0;border:0;background:#888'></button>".repeat(3)}</div>`,
  ],
  [
    "target-size",
    `<div>${"<button class='ring' aria-label='Trang' style='width:8px;height:8px;margin:2px;padding:0;border:0;background:#888'></button>".repeat(3)}</div>`,
    `<div>${"<button class='ring' aria-label='Trang' style='width:8px;height:8px;margin:10px;padding:0;border:0;background:#888'></button>".repeat(3)}</div>`,
  ],
  ["img-alt", `<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40">`, `<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40" alt="">`],
];

for (const [rule, bad, good] of CASES) {
  test(`a11y · ${rule} · catches ${bad.slice(0, 50)}`, async ({ page }) => {
    expect(await audit(page, bad)).toContain(rule);
  });
  test(`a11y · ${rule} · passes ${good.slice(0, 50)}`, async ({ page }) => {
    expect(await audit(page, good)).toEqual([]);
  });
}

test("a11y · field-size: under 16px is a hit at phone width only", async ({ page }) => {
  const field = (px: number) => `<input aria-label="Tên" style="font-size:${px}px;border:1px solid #767676;height:34px">`;
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await audit(page, field(14))).toEqual(["field-size"]);
  expect(await audit(page, field(16))).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await audit(page, field(14))).toEqual([]);
});

test("a11y · lang and zoom-lock come from the document", async ({ page }) => {
  const body = `<p>Xin chào</p>`;
  expect(await audit(page, body, HEAD, "")).toEqual(["lang"]);
  expect(await audit(page, body, `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">`)).toEqual(["zoom-lock"]);
  expect(await audit(page, body, `<meta name="viewport" content="width=device-width, user-scalable=no">`)).toEqual(["zoom-lock"]);
});

test("a11y · what it leaves alone: a hit area from a pseudo-element, inline links, disabled text, skipped specimens, a ring on the wrapper", async ({ page }) => {
  const hits = await audit(
    page,
    `<style>.dot{position:relative}.dot::before{content:"";position:absolute;top:50%;left:50%;width:24px;height:24px;transform:translate(-50%,-50%)}
            .field:focus-within{box-shadow:0 0 0 2px #0a6}</style>
     <div>${"<button class='ring dot' aria-label='Trang' style='width:6px;height:6px;margin:3px;padding:0;border:0;background:#888'></button>".repeat(3)}</div>
     <p>Đọc <a class="ring" href="#">điều khoản</a> trước khi in.</p>
     <button disabled style="color:#ccc;height:34px">Đang lưu</button>
     <div data-a11y-skip="contrast specimen"><span style="color:#eee">Aa</span></div>
     <label>Tin nhắn <span class="field" style="display:inline-flex;border:1px solid #767676"><input style="border:0;outline:none;height:32px"></span></label>`,
  );
  expect(hits).toEqual([]);
});

test("a11y · a hit area centred with the translate property (Tailwind 4's -translate-1/2, HIT_AREA) sits on its button, not beside it", async ({ page }) => {
  // The ::before is the button's own size, centred with `translate: -50% -50%`: read without the translate it would
  // start halfway across the button and cover the small link 8px to its right.
  const hits = await audit(
    page,
    `<style>.hit{position:relative}.hit::before{content:"";position:absolute;top:50%;left:50%;min-width:100%;min-height:100%;translate:-50% -50%}</style>
     <div style="display:flex;align-items:center;gap:8px"><button class="ring hit" style="width:100px;height:28px">Copy page</button><a class="ring" href="#" style="display:inline-flex;height:22px">x.md</a></div>`,
  );
  expect(hits).toEqual([]);
  // A calc() translate (`calc(-50% + 1px) calc(-50% - 1px)`) is two values, each worked out: the 24px hit areas of
  // three 6px dots then reach 24px, so none is too small.
  const calc = await audit(
    page,
    `<style>.dot{position:relative}.dot::before{content:"";position:absolute;top:50%;left:50%;width:24px;height:24px;translate:calc(-50% + 1px) calc(-50% - 1px)}</style>
     <div>${"<button class='ring dot' aria-label='Trang' style='width:6px;height:6px;margin:3px;padding:0;border:0;background:#888'></button>".repeat(3)}</div>`,
  );
  expect(calc).toEqual([]);
});

// Browsers draw border and outline widths in whole device pixels, and report those: at 110% zoom a 1px border reads
// 0.91px, at 90% a 1px and a 2px outline both read 1.11px. CSS zoom rounds them as the browser's own zoom does.
const edges = async (page: Page, body: string, zoom: number, head = "") => {
  await page.setContent(`<html lang="vi" style="zoom:${zoom}"><head>${HEAD}<style>
    input{height:34px;border:1px solid rgba(0,0,0,.1);background:#fff;outline:none}
    .quiet:focus-visible{outline:2px solid #222}.thin:focus-visible{outline:1px solid #222}.faint:focus-visible{outline:2px solid #ddd}
  </style>${head}</head><body style="margin:0;padding:24px;background:#fff;color:#222">${body}</body></html>`);
  return (await page.evaluate(a11yAudit, { only: ["edge"] })).map((h) => h.value);
};

for (const zoom of [0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]) {
  test(`a11y · edge at ${Math.round(zoom * 100)}% zoom: a 1px quiet edge with a 2px focus outline passes, a 1px or faint outline and no edge do not (#234)`, async ({ page }) => {
    const field = (attrs: string) => `<label>Ghi chú <input ${attrs}></label>`;
    const body = field(`class="quiet"`);
    expect(await edges(page, body, zoom)).toEqual([]);
    expect(await page.locator("input").getAttribute("style"), "the zoom used to read widths is put back").toBeNull();
    for (const cls of ["thin", "faint", ""]) expect(await edges(page, field(`class="${cls}"`), zoom), cls).toEqual([expect.stringMatching(/^quiet edge .* without a 2px/)]);
    expect(await edges(page, field(`class="quiet" style="border:0"`), zoom)).toEqual(["no visible edge"]);
  });

  test(`a11y · edge at ${Math.round(zoom * 100)}% zoom: an app control that copies Semi's class or data-semi is judged by what it draws (#234)`, async ({ page }) => {
    const copied = `class="bg-field border border-field-line rounded-control thin" data-semi="Input" data-semi-field data-field-frame`;
    expect(await edges(page, `<label>Ghi chú <input ${copied}></label>`, zoom)).toEqual([expect.stringMatching(/^quiet edge .* without a 2px/)]);
    expect(await edges(page, `<label>Ghi chú <input ${copied.replace(" thin", " quiet")} style="border-color:#f4f4f4"></label>`, zoom)).toEqual([expect.stringMatching(/^edge 1\.\d\d:1 against the surface, needs 3:1/)]);
  });
}

test("a11y · edge: a data-field-frame wrapper is the field's edge however tall the rows under the field; an unmarked one is not (#293)", async ({ page }) => {
  // A HintTextarea at 375: the frame's border draws the edge, a 3-line hint row under the textarea makes it 80px taller.
  const framed = (attr: string, border = "#767676") =>
    `<div ${attr} style="border:1px solid ${border}"><textarea aria-label="Trả lời" rows="3" style="display:block;width:100%;border:0;outline:none;background:transparent"></textarea><p style="height:80px;margin:0">Gõ @ để nhắc</p></div>`;
  expect(await edges(page, framed("data-field-frame"), 1)).toEqual([]);
  expect(await edges(page, framed(""), 1)).toEqual(["no visible edge"]);
  expect(await edges(page, framed("data-field-frame", "#eee"), 1)).toEqual([expect.stringMatching(/^quiet edge|^edge 1\.\d\d:1/)]);
});

test("a11y · edge: reading a width keeps the field's own inline zoom", async ({ page }) => {
  expect(await edges(page, `<label>Ghi chú <input class="quiet" style="zoom: 1.2 !important; color: red;"></label>`, 1.1)).toEqual([]);
  const style = await page.locator("input").evaluate((e: HTMLElement) => [e.style.getPropertyValue("zoom"), e.style.getPropertyPriority("zoom"), e.style.color]);
  expect(style).toEqual(["1.2", "important", "red"]);
});

for (const theme of ["dark", "light"] as const)
  test(`a11y · edge: Semi's own fields pass at every browser zoom, ${theme} (#234)`, async ({ page }) => {
    for (const id of ["field", "number-input", "select", "combobox", "date-picker", "search-input", "input-group"]) {
      await page.goto(`/components/${id}/`);
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      for (const zoom of [0.9, 1, 1.1, 1.25, 1.5]) {
        await page.evaluate((z) => (document.documentElement.style.zoom = String(z)), zoom);
        expect(await page.evaluate(a11yAudit, { scope: "main", only: ["edge"] }), `${id} ${zoom}`).toEqual([]);
      }
    }
  });

test("a11y · edge: an outline of 1.9px or 1.95px, drawn 1px, is not a 2px one (#234)", async ({ page }) => {
  for (const zoom of [0.33, 1, 1.1])
    for (const w of ["1.9px", "1.95px"])
      expect(await edges(page, `<label>Ghi chú <input class="w"></label>`, zoom, `<style>.w:focus-visible{outline:${w} solid #222}</style>`), `${w} ${zoom}`).toEqual([expect.stringMatching(/^quiet edge .* without a 2px/)]);
});

test("a11y · edge: keyword and container widths, at every zoom (#234)", async ({ page }) => {
  for (const zoom of [0.5, 0.9, 1, 1.1, 1.5]) {
    const field = (outline: string) => edges(page, `<div style="container-type:inline-size;width:400px"><label>Ghi chú <input class="k"></label></div>`, zoom, `<style>.k:focus-visible{outline:${outline} #222}</style>`);
    for (const ok of ["solid", "medium solid", "thick solid", "1cqi solid"]) expect(await field(ok), `${ok} ${zoom}`).toEqual([]);
    expect(await field("thin solid"), `thin ${zoom}`).toEqual([expect.stringMatching(/^quiet edge .* without a 2px/)]);
  }
});

// Firefox's misreading under the zoom (medium reads 0.03px), played in Chrome: the reported width is used instead.
test("a11y · edge: a zoomed width that does not round to the reported one is not used (#234)", async ({ page }) => {
  for (const zoom of [0.5, 0.67, 1.1, 1.5]) {
    const lie = `<script>
      const real = window.getComputedStyle;
      window.getComputedStyle = (el, ps) => {
        const s = real(el, ps);
        if (s.zoom !== "100") return s;
        return new Proxy(s, { get: (o, k) => (k === "outlineWidth" ? "0.03px" : typeof o[k] === "function" ? o[k].bind(o) : o[k]) });
      };
    </script>`;
    expect(await edges(page, `<label>Ghi chú <input class="m"></label>`, zoom, `<style>input{border:3px solid rgba(0,0,0,.1)}.m:focus-visible{outline:solid #222}</style>${lie}`), String(zoom)).toEqual([]);
  }
});

const geometry = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll("body *")].map((e) => [e.tagName, ...[e.getBoundingClientRect()].flatMap((r) => [r.x, r.y, r.width, r.height]), e.scrollTop, e.scrollLeft, e.getAttribute("style")].join(" ")));
const settled = async (page: Page, run: () => Promise<unknown>) => {
  const before = await geometry(page);
  await run();
  for (const wait of [0, 120]) {
    await page.waitForTimeout(wait);
    expect(await geometry(page)).toEqual(before);
  }
};

for (const zoom of [1, 1.1]) {
  for (const [what, css, csp] of [
    ["a page that blocks inline styles", "", true],
    ["a more specific transition !important", "body form div{transition:all 5s!important}body form div input.quiet{transition:all 5s!important}body form span{transition:all 5s!important}", false],
  ] as const)
    test(`a11y · edge at ${Math.round(zoom * 100)}%: the audit leaves every box where it was: ${what}`, async ({ page }) => {
      const sheet = `html{zoom:${zoom}}body{margin:0;padding:24px;background:#fff;color:#222}div{border:1px solid #eee;border-radius:6px}input{height:34px;border:1px solid rgba(0,0,0,.1);background:#fff;outline:none;transition:all 5s}div,span{transition:all 5s}.quiet:focus-visible{outline:2px solid #222}.box{border:0}${css}`;
      await page.route("http://audit.test/**", (r) =>
        r.request().url().endsWith(".css")
          ? r.fulfill({ contentType: "text/css", body: sheet })
          : r.fulfill({ contentType: "text/html", headers: csp ? { "content-security-policy": "style-src 'self'" } : {}, body: `<!doctype html><html lang="vi"><head>${HEAD}<link rel="stylesheet" href="/a.css"></head><body><form><input name="style" type="hidden"><label for="a">Ghi chú</label><div><span>đ</span><input id="a" class="quiet"></div><div class="box"><span><input aria-label="B" class="quiet"></span></div></form></body></html>` }),
      );
      await page.goto("http://audit.test/");
      await settled(page, async () => expect((await page.evaluate(a11yAudit, { only: ["edge"] })).map((h) => h.value)).toEqual([]));
    });
}

test("a11y · edge: scroll positions stay, a form control named style does not get in the way", async ({ page }) => {
  const big = `<textarea class="quiet" aria-label="T" style="width:120px;height:80px;white-space:pre">${"dòng rất dài để cuộn ngang thật xa\n".repeat(60)}</textarea>`;
  const html = `<div id="s" style="height:200px;width:300px;overflow:auto;scroll-behavior:smooth"><div style="width:900px;height:900px;padding:200px"><form style="display:block">${big}<input name="style" type="hidden"></form></div></div>`;
  for (const zoom of [1, 1.1, 1.5]) {
    expect(await edges(page, html, zoom)).toEqual([]);
    await page.evaluate(() => {
      document.querySelector("#s")!.scrollTo({ top: 150, left: 120, behavior: "instant" });
      document.querySelector("textarea")!.scrollTo({ top: 300, left: 60, behavior: "instant" });
    });
    await settled(page, () => page.evaluate(a11yAudit, { only: ["edge"] }));
  }
});

for (const [what, fails] of [
  ["the read of the width", `k === "outlineWidth"`],
  ["the flush after it", `k === "zoom" && s.transitionProperty === "none"`],
] as const)
  test(`a11y · edge: an error in ${what} leaves the element's style and scroll as they were (#234)`, async ({ page }) => {
    const stub = `<script>
      const real = window.getComputedStyle;
      window.getComputedStyle = (el, ps) => {
        const s = real(el, ps);
        const inline = el.style && el.style.getPropertyPriority("transition-property") === "important";
        if (!inline) return s;
        return new Proxy(s, { get: (o, k) => { if (${fails}) throw new Error("clobbered"); return typeof o[k] === "function" ? o[k].bind(o) : o[k]; } });
      };
    </script>`;
    const html = `<textarea class="quiet" aria-label="T" style="width: 120px; height: 80px; zoom: 1.2 !important;">${"dòng\n".repeat(60)}</textarea><input class="quiet" aria-label="B">`;
    for (const bare of [html, html.replace(/ style="[^"]*"/, "")]) {
      const run = edges(page, bare, 1.1, `<style>textarea{border:3px solid rgba(0,0,0,.1);outline:none}</style>${stub}`);
      await expect(run).rejects.toThrow("clobbered");
      const before = bare.includes("zoom: 1.2") ? "width: 120px; height: 80px; zoom: 1.2 !important;" : null;
      expect(await page.locator("textarea").getAttribute("style")).toBe(before);
      await page.locator("textarea").evaluate((e) => e.scrollTo({ top: 200, behavior: "instant" }));
      const at = await page.locator("textarea").evaluate((e) => e.scrollTop);
      await expect(page.evaluate(a11yAudit, { only: ["edge"] })).rejects.toThrow("clobbered");
      expect(await page.locator("textarea").evaluate((e) => [e.scrollTop, e.getAttribute("style")])).toEqual([at, before]);
    }
  });

// #250: icon-only controls next to each other on touch: a warning, never an error, and nothing with a mouse
test("a11y · touch-spacing: warns about hit areas that overlap and centres under 44px apart, on touch only", async ({ browser }) => {
  const icon = (size: number, extra = "", name = "Xoá") => `<button class="ring ${extra}" aria-label="${name}" style="width:${size}px;height:${size}px;padding:0;border:0;background:#888"></button>`;
  const row = (gap: number, html: string) => `<div style="display:flex;gap:${gap}px;padding:24px">${html}</div>`;
  const AREA = "<style>.hit{position:relative}.hit::before{content:'';position:absolute;top:50%;left:50%;width:44px;height:44px;translate:-50% -50%}</style>";
  const run = async (body: string, touch: boolean, wrap = "", width = 390) => {
    const page = await browser.newPage({ viewport: { width, height: 800 }, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
    await page.setContent(`<html lang="vi"><head>${HEAD}${RING}${AREA}</head><body style="font:14px sans-serif;margin:0;background:#fff;color:#222"><div ${wrap}>${body}</div></body></html>`);
    const hits = await page.evaluate(a11yAudit, {});
    await page.close();
    return hits.filter((h) => h.rule === "touch-spacing").map((h) => [h.level, h.value.replace(/".*"/, "…")]);
  };
  const near = row(8, icon(34) + icon(34, "", "Sửa"));
  const overlap = row(4, icon(20, "hit") + icon(20, "hit", "Sửa"));
  expect(await run(near, true)).toEqual([["warn", "42px from the centre of …, 44 needed on touch"]]);
  expect(await run(overlap, true)).toEqual([["warn", "its hit area overlaps the one of … by 20px"]]);
  expect(await run(`<div style="display:flex;flex-direction:column;gap:4px">${icon(32) + icon(32, "", "Sửa")}</div>`, true)).toEqual([["warn", "36px from the centre of …, 44 needed on touch"]]);
  // a disabled neighbour takes the same place (‹ at the start of a pager)
  expect(await run(row(4, icon(28).replace("<button", "<button disabled") + icon(28, "", "Sau")), true)).toHaveLength(1);
  // enough room; a button with a label; one choice of several; far apart
  expect(await run(row(12, icon(34, "hit") + icon(34, "hit", "Sửa")) + row(24, icon(20, "hit") + icon(20, "hit", "Sửa")), true)).toEqual([]);
  expect(await run(row(4, icon(34) + `<button class="ring" style="height:34px;border:0;background:#eee;color:#222">Lưu</button>`), true)).toEqual([]);
  expect(await run(near, true, 'role="radiogroup" aria-label="Kiểu xem"')).toEqual([]);
  expect(await run(near, true, 'data-a11y-skip="specimen"')).toEqual([]);
  // with a mouse: nothing
  expect(await run(near + overlap, false)).toEqual([]);
  // from 640px a touch screen has the desktop spacing (1.12.0): only overlapping areas warn
  expect(await run(near, true, "", 820)).toEqual([]);
  expect(await run(overlap, true, "", 820)).toHaveLength(1);
});

test("a11y · the 820px touch pass runs in the theme it names", async ({ browser }) => {
  // two 20px buttons whose 44px hit areas overlap in the dark theme only
  const icon = (name: string) => `<button aria-label="${name}" style="width:20px;height:20px;border:0;padding:0"></button>`;
  const url = `data:text/html,${encodeURIComponent(`<html lang="vi"><style>div{display:flex;gap:4px;padding:24px}button{position:relative}button::before{content:'';position:absolute;top:50%;left:50%;width:44px;height:44px;translate:-50% -50%}@media (prefers-color-scheme: light){div{gap:40px}}</style><body><div>${icon("Xoá")}${icon("Sửa")}</div>`)}`;
  const dark = await touchTablet(browser, url, "dark");
  expect(dark.map((r) => [r.theme, r.width, r.hits.length, r.warnings.map((h) => h.rule)])).toEqual([["dark", 820, 0, ["touch-spacing"]]]);
  expect(await touchTablet(browser, url, "light")).toEqual([]);
});
