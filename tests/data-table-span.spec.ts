// DataTable cells over several columns (#237). tests/prerender-app/app/table-span.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/table-span`;
const STATUS = "Đang làm bài, chưa có kết quả";

async function open(page: Page) {
  await page.goto(URL);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
const part = (page: Page, id: string) => page.getByTestId(id);
/** Header texts, each row as "text×span", and whether every row adds up to the header's cells. */
const shape = (page: Page, id: string) =>
  part(page, id).evaluate((el) => {
    const heads = [...el.querySelectorAll("thead th")] as HTMLTableCellElement[];
    const rows = [...el.querySelectorAll("tbody tr")].map((r) => [...r.children] as HTMLTableCellElement[]);
    const sum = (c: HTMLTableCellElement[]) => c.reduce((n, x) => n + x.colSpan, 0);
    return {
      heads: heads.filter((h) => h.dataset.col).map((h) => h.dataset.col!),
      rows: rows.map((r) => r.map((c) => `${c.querySelector("[data-folded]") ? c.firstElementChild!.textContent : c.textContent}×${c.colSpan}`)),
      folded: rows.map((r) => r[0].parentElement!.querySelector("[data-folded]")?.textContent ?? ""),
      adds: rows.every((r) => sum(r) === sum(heads)),
      scrolls: !!el.querySelector("[data-edges]"),
    };
  });
/** The doing row's status cell and the headers over it, as x ranges. */
const over = (page: Page, id: string, text = STATUS) =>
  part(page, id).evaluate((el, text) => {
    const td = [...el.querySelectorAll("tbody td")].find((c) => c.textContent!.includes(text))!.getBoundingClientRect();
    return [...el.querySelectorAll<HTMLElement>("thead th[data-col]")]
      .filter((h) => {
        const r = h.getBoundingClientRect();
        return Math.min(r.right, td.right) - Math.max(r.left, td.left) > 2;
      })
      .map((h) => h.dataset.col);
  }, text);
const setWidth = (page: Page, id: string, w: number) =>
  part(page, id).locator("[data-box]").evaluate(async (el, w) => {
    (el as HTMLElement).style.width = `${w}px`;
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  }, w);

test("one cell over two columns: header and cell counts agree, in server HTML too, with selection and an action column (#237)", async ({ browser }) => {
  for (const javaScriptEnabled of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, javaScriptEnabled });
    if (javaScriptEnabled) await open(page);
    else await page.goto(URL);
    if (!javaScriptEnabled) {
      expect(await page.getByTestId("plain").locator("tbody tr").nth(1).locator("td").count()).toBe(6);
    } else {
      const s = await shape(page, "plain");
      expect(s.heads).toEqual(["name", "score", "time", "owner", "note", "actions"]);
      expect(s.rows[0]).toEqual(["×1", "Lần 1×1", "8×1", "12:30×1", "Lan×1", "Tốt×1", "Mở×1"]);
      expect(s.rows[1]).toEqual(["×1", "Lần 2×1", `${STATUS}×2`, "Minh×1", "×1", "Mở×1"]);
      expect(s.adds).toBe(true);
      expect(await over(page, "plain")).toEqual(["score", "time"]);
    }
    await page.close();
  }
});

test("assistive technology: the cell keeps its column index and span, the next one its own column (#237)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send("Accessibility.getFullAXTree");
  const name = (n: (typeof nodes)[number]) => String(n.name?.value ?? "");
  const cell = nodes.find((n) => n.role?.value === "cell" && name(n) === STATUS)!;
  expect(cell).toBeTruthy();
  // every row of a table with a span is a row with cells; the headers are column headers
  expect(await part(page, "plain").getByRole("columnheader").count()).toBe(7);
  expect(await part(page, "plain").getByRole("row").nth(2).getByRole("cell").count()).toBe(6);
  // what a screen reader uses: the cell's place in the HTML table model
  const model = await part(page, "plain").locator("tbody tr").nth(1).evaluate((tr) => {
    let x = 0;
    return ([...tr.children] as HTMLTableCellElement[]).map((c) => {
      const at = x;
      x += c.colSpan;
      return [...tr.closest("table")!.querySelectorAll("thead th")].slice(at, x).map((h) => h.textContent).join("+");
    });
  });
  expect(model).toEqual(["", "Lần làm", "Điểm+Thời gian", "Người làm", "Ghi chú", "Thao tác"]);
});

test("folding: the same columns are covered at every width, narrow to wide gives what wide to narrow gave (#237)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const widths = [900, 760, 700, 640, 600, 560, 520, 480, 440, 400, 360, 320];
  const seen: string[] = [];
  for (const w of widths) {
    await setWidth(page, "box", w);
    const s = await shape(page, "box");
    expect(s.adds, `${w}`).toBe(true);
    const [score, time] = [s.heads.includes("score"), s.heads.includes("time")];
    const n = Number(score) + Number(time);
    const status = s.rows[1].find((c) => c.startsWith(STATUS));
    if (n) {
      expect(status, `${w}`).toBe(`${STATUS}×${n}`);
      expect(await over(page, "box"), `${w}`).toEqual([score && "score", time && "time"].filter(Boolean));
      expect(s.folded[1], `${w}`).not.toContain(STATUS);
    } else {
      expect(status, `${w}`).toBeUndefined();
      expect(s.folded[1], `${w}`).toContain(`Điểm: ${STATUS}`);
    }
    expect(s.folded[1]).not.toContain("Thời gian"); // covered: no value of its own anywhere
    // scrolling only when there is nothing left to fold
    if (s.scrolls) expect(s.heads, `${w}`).toEqual(["name", "owner", "actions"]);
    seen.push(s.heads.join());
  }
  expect(new Set(seen).size).toBeGreaterThanOrEqual(3); // the sweep folded, in steps
  for (const [i, w] of [...widths.entries()].reverse()) {
    await setWidth(page, "box", w);
    expect((await shape(page, "box")).heads.join(), `back at ${w}`).toBe(seen[i]);
  }
});

for (const [sorted, other] of [
  ["Điểm", "time"],
  ["Thời gian", "score"],
])
  test(`folding one of the covered columns: the cell sits on the other, sorted by ${sorted} (#237)`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    await part(page, "box").getByRole("button", { name: sorted }).click(); // the sorted column never folds
    await setWidth(page, "box", 420);
    const s = await shape(page, "box");
    const kept = other === "time" ? "score" : "time";
    expect(s.heads).toContain(kept);
    expect(s.heads).not.toContain(other);
    expect(s.rows.flat()).toContain(`${STATUS}×1`);
    expect(await over(page, "box")).toEqual([kept]);
    expect(s.adds).toBe(true);
  });

test("a pinned first column stays as wide as its header: a row over several columns is split there and lines up while it scrolls (#237)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const t = part(page, "pinned");
  const s = await shape(page, "pinned");
  expect(s.scrolls).toBe(true);
  expect(s.adds).toBe(true);
  expect(s.rows[1].slice(0, 3)).toEqual(["×1", "Lần 2×1", "×2"]);
  const box = t.locator("[data-edges]");
  const at = () =>
    t.evaluate((el) => {
      const x = (e: Element) => Math.round(e.getBoundingClientRect().x);
      const heads = [...el.querySelectorAll("thead th")];
      const cells = [...el.querySelectorAll("tbody tr:nth-child(2) td")];
      return { pinned: [x(heads[0]), x(heads[1]), x(cells[0]), x(cells[1])], owner: [x(heads[4]), x(cells[3])], w: [heads[1], cells[1]].map((e) => Math.round(e.getBoundingClientRect().width)) };
    });
  const before = await at();
  await box.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(20);
  const after = await at();
  expect(after.pinned).toEqual(before.pinned);
  expect(after.owner[0]).toBe(after.owner[1]);
  expect(after.owner[0]).toBeLessThan(before.owner[0]);
  expect(after.w[0]).toBe(after.w[1]);
  // wide enough: nothing scrolls, one cell over the three columns again
  await setWidth(page, "pinned", 1200);
  const wide = await shape(page, "pinned");
  expect(wide.scrolls).toBe(false);
  expect(wide.rows[1].slice(0, 2)).toEqual(["×1", "Lần 2×3"]);
  expect(wide.adds).toBe(true);
});

test("columns the app hides or reorders, counts of 0, −1, NaN and 99 (#237)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  for (const [set, covered] of [
    ["hidden", ["score"]],
    ["reordered", ["score", "time"]],
    ["last", ["score"]], // the last column: cut
    ["all", ["score", "time"]],
  ] as const) {
    await page.getByRole("button", { name: set, exact: true }).click();
    const s = await shape(page, "changing");
    expect(s.adds, set).toBe(true);
    expect(await over(page, "changing"), set).toEqual(covered);
  }
  for (const n of ["0", "-1", "NaN"]) {
    const s = await shape(page, `n${n}`);
    expect(s.adds, n).toBe(true);
    expect(s.rows[0], n).toEqual(["Lần 1×1", "8×1", "12:30×1", "Lan×1", "Tốt×1", "Mở×1"]);
  }
  const all = await shape(page, "n99");
  expect(all.rows[0]).toEqual(["Lần 1×1", "8×5"]);
  expect(all.adds).toBe(true);
});

test("keyboard, sort, search and selection read the rows as before; axe finds nothing (#237)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const t = part(page, "plain");
  const sort = t.getByRole("columnheader", { name: "Điểm" });
  await sort.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(sort).toHaveAttribute("aria-sort", "ascending");
  await expect(t.locator("tbody tr").last()).toContainText(STATUS); // no score: last
  await page.keyboard.press("Tab");
  await expect(t.getByRole("button", { name: "Thời gian" })).toBeFocused();
  await page.keyboard.press("Tab"); // then the first row's checkbox, as without a span
  await expect(t.locator("tbody tr").first().getByRole("checkbox")).toBeFocused();
  await t.locator("tbody tr").last().getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  await expect(t.locator("tbody tr").last()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Tab");
  await expect(t.locator("tbody tr").last().getByRole("button", { name: "Mở" })).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("a spanning cell with `wrap` wraps in its columns and spills nothing (#237)", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await open(page);
  const spill = await part(page, "wrap").evaluate((el) => {
    const td = [...el.querySelectorAll("td")].find((c) => c.colSpan > 1)!;
    const r = td.getBoundingClientRect();
    const b = td.firstElementChild!.getBoundingClientRect();
    return { inside: b.left >= r.left - 1 && b.right <= r.right + 1, tall: b.height > 24 };
  });
  expect(spill).toEqual({ inside: true, tall: true });
});

for (const id of ["own", "ownspan"])
  test(`an app's own data-span in a cell is left alone, ${id === "own" ? "without" : "with"} colSpan (#237)`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    for (const w of [900, 420, 320, 900]) await setWidth(page, id, w);
    expect(errors).toEqual([]);
    const own = part(page, id).locator("i[data-span]");
    await expect(own).toHaveCount(3);
    expect(await own.evaluateAll((els) => els.map((el) => [getComputedStyle(el).color, getComputedStyle(el).position]))).toEqual(Array(3).fill(["rgb(1, 2, 3)", "static"]));
    expect((await shape(page, id)).adds).toBe(true);
  });

/** What a pinned table looks like at a width. */
const pinnedAt = (page: Page, id: string) =>
  part(page, id).evaluate((el) => {
    const w = (e: Element) => Math.round(e.getBoundingClientRect().width * 10) / 10;
    const box = el.querySelector("table")!.parentElement!;
    const td = [...el.querySelectorAll("tbody td")].find((c) => c.textContent!.startsWith("Đang chờ"))!;
    const text = document.createRange();
    text.selectNodeContents(td);
    return {
      scrolls: !!el.querySelector("[data-edges]"),
      heads: [...el.querySelectorAll<HTMLElement>("thead th[data-col]")].map((h) => `${h.dataset.col} ${w(h)}`).join(),
      span: (td as HTMLTableCellElement).colSpan,
      pinned: w(el.querySelector("thead th[data-col]")!),
      cell: w(td),
      box: box.clientWidth,
      inside: text.getBoundingClientRect().right <= td.getBoundingClientRect().right + 1,
      tall: td.getBoundingClientRect().height,
    };
  });
for (const id of ["long", "longfold"])
  for (const phone of [false, true])
    test(`a long message over a pinned first column: as wide as its header, the same at a width whichever way it was reached · ${id}${phone ? " · phone" : ""} (#237)`, async ({ browser }) => {
      const page = await browser.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
      await open(page);
      const widths = phone ? [358, 340, 320, 300, 288] : [1000, 800, 700, 600, 560, 520, 500, 482, 481, 480, 479, 478, 477, 476, 475, 474, 473, 472, 471, 470, 460, 440, 420, 400, 380, 350, 320, 300];
      const seen: Awaited<ReturnType<typeof pinnedAt>>[] = [];
      for (const w of widths) {
        await setWidth(page, id, w);
        const at = await pinnedAt(page, id);
        expect(at.inside, `${w}`).toBe(true);
        if (at.scrolls) {
          expect(at.span, `${w}`).toBe(1);
          expect(at.cell, `${w}`).toBe(at.pinned);
          expect(at.pinned, `${w}`).toBeLessThan(at.box / 2); // the other columns can be reached
        } else if (id === "long") expect(at.span, `${w}`).toBe(3);
        seen.push(at);
      }
      expect(seen.at(-1)!.scrolls).toBe(true);
      if (!phone) expect(seen[0].scrolls).toBe(false);
      for (const [i, w] of [...widths.entries()].reverse()) {
        await setWidth(page, id, w);
        expect(await pinnedAt(page, id), `back at ${w}`).toEqual(seen[i]);
      }
      // jumping straight to a width is the same too
      for (const w of phone ? [300, 358] : [350, 1000, 520, 300, 600]) {
        await setWidth(page, id, w);
        expect(await pinnedAt(page, id), `jump to ${w}`).toEqual(seen[widths.indexOf(w)]);
      }
      await page.close();
    });

// Without colSpan: whether a table scrolls, a few px around what its columns need. Over 1px (what a rounded width can be
// off by) it scrolls, with its edge lines, a focusable region and the pinned column; the edge lines' own width never keeps
// one that fits scrolling. Tables have no card border (1.12.0): the scroll box is as wide as the table's wrapper.
for (const id of ["flat", "flat-fold", "flat-pin", "flat-pin-fold"])
  for (const deviceScaleFactor of [1, 1.25, 2])
    test(`scrolls from 2px of overflow, the same down and up · ${id} · ${deviceScaleFactor}x (#237)`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor });
      await open(page);
      await setWidth(page, id, 100);
      const need = await part(page, id).locator("table").evaluate((el) => (el as HTMLElement).offsetWidth);
      const at = async (over: number) => {
        await setWidth(page, id, need - over);
        return part(page, id).evaluate((el) => {
          const box = el.querySelector("table")!.parentElement!;
          return {
            scrolls: box.hasAttribute("data-edges"),
            region: box.getAttribute("role") === "region" && box.tabIndex === 0,
            lines: parseFloat(getComputedStyle(box).borderRightWidth) >= 1,
            pinned: getComputedStyle(el.querySelector("thead th")!).position === "sticky",
            left: box.scrollWidth - box.clientWidth,
          };
        });
      };
      const widths = [-1, 0, 1, 2, 3, 4];
      for (const order of [widths, [...widths].reverse()])
        for (const over of order) {
          const s = await at(over);
          const yes = over >= 2;
          expect(s, `${over}`).toMatchObject({ scrolls: yes, region: yes, lines: yes, pinned: yes && id.includes("pin") });
          if (!yes) expect(s.left, `${over}`).toBeLessThanOrEqual(1);
        }
      await page.close();
    });
