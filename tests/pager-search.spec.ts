// Pagination past the last page and while loading (#227, #240); SearchInput with search on Enter (#228).
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const FIXTURE = `http://127.0.0.1:${PRERENDER_PORT}/pager-search`;

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
async function open(page: Page, path: string) {
  await page.goto(path);
  await hydrated(page);
}
const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);

for (const touch of [false, true]) {
  test(`Pagination past the last page: stays, no current page, Previous goes back by keyboard${touch ? " · touch phone" : ""} (#227)`, async ({ browser }) => {
    const page = await browser.newPage(touch ? { viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true } : {});
    await open(page, "/components/pagination/");
    const ex = example(page, "pagination/past-end");
    const nav = ex.locator("nav");
    await expect(nav.getByRole("button")).toHaveText(["", "1", "2", ""]);
    await ex.getByRole("button", { name: "Xoá dòng cuối" }).click();
    // page 2 of 1: page 1 only, none current, Next disabled
    await expect(nav.getByRole("button")).toHaveText(["", "1", ""]);
    await expect(nav.locator("[aria-current]")).toHaveCount(0);
    await expect(nav.getByRole("button", { name: "Trang sau" })).toBeDisabled();
    const prev = nav.getByRole("button", { name: "Trang trước" });
    await prev.focus();
    await page.keyboard.press("Enter");
    await expect(nav).toHaveCount(0); // page 1 of 1: hidden as before
    await expect(ex.getByText("20 dòng ở trang 1")).toBeVisible();
    await page.close();
  });
}

test("Pagination disabled: every button locked, the current page stays marked, keyboard and clicks do nothing (#240)", async ({ page }) => {
  await open(page, "/components/pagination/");
  const ex = example(page, "pagination/loading");
  const nav = ex.locator("nav");
  const next = nav.getByRole("button", { name: "Trang sau" });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(ex.getByRole("status")).toHaveText("Đang tải trang 4…");
  const locked = await nav.evaluate((n) => {
    const all = [...n.querySelectorAll("button")];
    const state = { all: all.every((b) => b.disabled), current: n.querySelector('[aria-current="page"]')?.textContent };
    all.forEach((b) => b.click());
    return state;
  });
  expect(locked).toEqual({ all: true, current: "4" });
  await expect(ex.getByRole("status")).toHaveText("Trang 4 / 12");
  await expect(next).toBeEnabled();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(ex.getByRole("status")).toHaveText("Trang 5 / 12");
});

test.describe("SearchInput on Enter (#228)", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "/components/search-input/");
  });
  const parts = (page: Page) => {
    const ex = example(page, "search-input/on-enter");
    return { ex, box: ex.getByRole("searchbox"), status: ex.getByRole("status"), clear: ex.getByRole("button", { name: "Xoá tìm kiếm" }), icon: ex.getByRole("button", { name: "Tìm lớp học…" }) };
  };

  test("active: an empty draft never folds; Escape drops the applied query, then the box may fold", async ({ page }) => {
    const { box, status, clear, icon } = parts(page);
    await expect(status).toHaveText("2 lớp khớp “toán”");
    await box.fill("");
    await page.locator("h1").first().click(); // outside
    await expect(box).toBeVisible();
    await expect(clear).toBeVisible();
    await expect(status).toHaveText("2 lớp khớp “toán”");
    await box.focus();
    await page.keyboard.press("Escape");
    await expect(status).toHaveText("5 lớp");
    await expect(box).toBeVisible(); // it had focus when the search was dropped
    await box.focus();
    await page.keyboard.press("Escape");
    await expect(icon).toBeVisible();
    await expect(box).toHaveCount(0);
  });

  test("Enter submits the draft; the box is locked while the list reloads", async ({ page }) => {
    const { box, status, clear } = parts(page);
    await box.fill("văn");
    await expect(status).toHaveText("2 lớp khớp “toán”"); // typing alone does not search
    await page.keyboard.press("Enter");
    await expect(box).toBeDisabled();
    await expect(clear).toBeDisabled();
    await expect(status).toHaveText("2 lớp khớp “văn”");
    await expect(box).toBeEnabled();
  });

  test("Escape on text and the clear button (keyboard) both drop the applied query", async ({ page }) => {
    const { box, status, clear, icon } = parts(page);
    await box.focus();
    await page.keyboard.press("Escape");
    await expect(status).toHaveText("5 lớp");
    await expect(box).toHaveValue("");
    await box.fill("anh");
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("1 lớp khớp “anh”");
    await box.focus();
    await page.keyboard.press("Tab");
    await expect(clear).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("5 lớp");
    await expect(icon).toBeEnabled(); // folded, as before
  });

  test("keys of an input method are left alone", async ({ page }) => {
    const { box, status } = parts(page);
    await box.fill("văn");
    await box.evaluate((el) => {
      for (const key of ["Enter", "Escape"]) {
        el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, isComposing: true }));
        el.dispatchEvent(new KeyboardEvent("keydown", { key, keyCode: 229, bubbles: true, cancelable: true }));
      }
    });
    await expect(box).toHaveValue("văn");
    await expect(box).toBeEnabled();
    await expect(status).toHaveText("2 lớp khớp “toán”");
  });

  test("without the new props nothing changes: an empty box folds on a click outside and on Escape, Enter does nothing", async ({ page }) => {
    const ex = example(page, "search-input/basic");
    const icon = ex.getByRole("button", { name: "Tìm máy in…" });
    const box = ex.getByRole("searchbox");
    await icon.click();
    await expect(box).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(icon).toBeVisible();
    await icon.click();
    await expect(box).toBeFocused();
    await page.keyboard.type("x");
    await page.keyboard.press("Escape");
    await expect(box).toHaveValue("");
    await page.locator("h1").first().click();
    await expect(icon).toBeVisible();
  });
});

for (const touch of [false, true]) {
  test(`Pagination far past the end${touch ? " · touch phone" : ""}: no inert page button, Previous clamps to the last page, all locked when disabled (#227, #240)`, async ({ browser }) => {
    const page = await browser.newPage(touch ? { viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true } : {});
    await open(page, FIXTURE);
    const far = page.getByTestId("far");
    await expect(far.getByRole("button")).toHaveText(touch ? ["", "1", "12", ""] : ["", "1", "8", "9", "10", "11", "12", ""]);
    // page 2 of none: only the arrows, Previous leads back
    const none = page.getByTestId("none").getByRole("button");
    await expect(none).toHaveText(["", ""]);
    await expect(none.nth(0)).toHaveAccessibleName("Trang trước");
    await expect(none.nth(0)).toBeEnabled();
    await expect(none.nth(1)).toHaveAccessibleName("Trang sau");
    await expect(none.nth(1)).toBeDisabled();
    // page 0: no "0" button
    await expect(page.getByTestId("zero").getByRole("button")).toHaveText(touch ? ["", "1", "12", ""] : ["", "1", "2", "3", "4", "5", "12", ""]);
    for (const [id, want] of [["far", "12"], ["three", "3"], ["none", "1"]]) {
      const box = page.getByTestId(id);
      await expect(box.locator("[aria-current]")).toHaveCount(0);
      await box.getByRole("button", { name: "Trang trước" }).focus();
      await page.keyboard.press("Enter");
      await expect(box.locator("output")).toHaveText(want);
    }
    await expect(page.getByTestId("one").locator("nav")).toHaveCount(0);
    await expect(page.getByTestId("locked").locator("button:enabled")).toHaveCount(0);
    await page.close();
  });
}

test("SearchInput: disabled folded box, server HTML of an active one, Enter in a form only searches (#228)", async ({ page, request }) => {
  expect(await (await request.get(FIXTURE)).text()).toContain('placeholder="Tìm trong form"'); // open in the server HTML
  await open(page, FIXTURE);
  await expect(page.getByRole("button", { name: "Tìm đã khoá" })).toBeDisabled();
  const form = page.getByTestId("form");
  await form.getByRole("searchbox").fill("mực");
  await page.keyboard.press("Enter");
  await expect(form.locator("output")).toHaveText("0|mực");
  // an active box with no text: Tab reaches the clear button, named "clear", not "close"
  await form.getByRole("searchbox").fill("");
  await page.keyboard.press("Tab");
  await expect(form.getByRole("button", { name: "Xoá tìm kiếm" })).toBeFocused();
});

test("SearchInput without onSubmit: Enter still submits the form around it", async ({ page }) => {
  await open(page, FIXTURE);
  const form = page.getByTestId("plain-form");
  await form.getByRole("searchbox").focus();
  await page.keyboard.press("Enter");
  await expect(form.locator("output")).toHaveText("1");
});

test.describe("focus while locked (#228, #240)", () => {
  const parts = (page: Page) => {
    const box = page.getByTestId("locking");
    return {
      input: box.getByRole("searchbox"),
      folded: box.getByRole("button", { name: "Tìm và khoá" }),
      nav: box.locator("nav"),
      other: box.getByRole("button", { name: "Xoá lọc" }),
      past: box.getByRole("button", { name: "Quá trang cuối" }),
      beforeLast: box.getByRole("button", { name: "Trang áp chót" }),
      // without focusing the button, as the app's request would
      unlock: () => box.getByRole("button", { name: "Mở khoá" }).evaluate((b: HTMLElement) => b.click()),
      drop: () => box.getByRole("button", { name: "Xoá lọc" }).evaluate((b: HTMLElement) => b.click()),
    };
  };
  const onBody = (page: Page) => page.waitForFunction(() => document.activeElement === document.body);
  test.beforeEach(async ({ page }) => {
    await open(page, FIXTURE);
  });

  test("SearchInput: the box gets focus back after Enter, without scrolling", async ({ page }) => {
    const { input, unlock } = parts(page);
    await input.focus();
    await page.keyboard.press("Enter");
    await expect(input).toBeDisabled();
    await onBody(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(0);
    await unlock();
    await expect(input).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });

  test("SearchInput: Escape drops the search; the box stays for its focus, the next Escape folds it", async ({ page }) => {
    const { input, folded, unlock } = parts(page);
    await input.focus();
    await page.keyboard.press("Escape");
    await onBody(page);
    await expect(input).toHaveValue("");
    await unlock();
    await expect(input).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(folded).toBeVisible();
  });

  test("Pagination: the button that had focus gets it back, so Next works twice by keyboard", async ({ page }) => {
    const { nav, unlock } = parts(page);
    const next = nav.getByRole("button", { name: "Trang sau" });
    await next.focus();
    for (const want of ["4", "5"]) {
      await page.keyboard.press("Enter");
      await onBody(page);
      await expect(next).toBeDisabled();
      await unlock();
      await expect(next).toBeFocused();
      await expect(nav.locator('[aria-current="page"]')).toHaveText(want);
    }
    const six = nav.getByRole("button", { name: "Trang 6", exact: true });
    await six.focus();
    await page.keyboard.press("Enter");
    await onBody(page);
    await unlock();
    await expect(six).toBeFocused();
  });

  test("Pagination: Next on the last page gives focus to the current page; a button that is gone, with none current, to Previous", async ({ page }) => {
    const { nav, past, beforeLast, unlock } = parts(page);
    const current = nav.locator('[aria-current="page"]');
    await beforeLast.evaluate((b: HTMLElement) => b.click());
    await nav.getByRole("button", { name: "Trang sau" }).focus();
    await page.keyboard.press("Enter");
    await onBody(page);
    await unlock();
    await expect(nav.getByRole("button", { name: "Trang sau" })).toBeDisabled();
    await expect(current).toHaveText("12");
    await expect(current).toBeFocused();
    // page 4 is pressed, then the list jumps to page 20 of 12: no page 4 button, none current
    await page.reload();
    await hydrated(page);
    await nav.getByRole("button", { name: "Trang 4", exact: true }).focus();
    await page.keyboard.press("Enter");
    await onBody(page);
    await past.evaluate((b: HTMLElement) => b.click());
    await expect(current).toHaveCount(0);
    await unlock();
    await expect(nav.getByRole("button", { name: "Trang trước" })).toBeFocused();
  });

  test("focus the user moved meanwhile is never taken, and a lock without focus takes none", async ({ page }) => {
    const { input, nav, past, unlock } = parts(page);
    await input.focus();
    await page.keyboard.press("Enter");
    await past.focus();
    await unlock();
    await expect(input).toBeEnabled();
    await expect(past).toBeFocused();
    await nav.getByRole("button", { name: "Trang trước" }).focus();
    await page.keyboard.press("Enter");
    await past.focus();
    await unlock();
    await expect(input).toBeEnabled();
    await expect(past).toBeFocused();
    // the pager had focus, the search did not: only the pager gets it
    await nav.getByRole("button", { name: "Trang 1", exact: true }).focus();
    await page.keyboard.press("Enter");
    await onBody(page);
    await unlock();
    await expect(nav.getByRole("button", { name: "Trang 1", exact: true })).toBeFocused();
  });

  test("SearchInput folds when the search is dropped from outside, not while it has focus", async ({ page }) => {
    const { input, folded, past, drop } = parts(page);
    await input.focus();
    await drop();
    await expect(input).toHaveValue("");
    await expect(input).toBeFocused();
    await page.reload();
    await hydrated(page);
    await input.focus();
    await past.focus();
    await expect(input).toBeVisible();
    await drop();
    await expect(folded).toBeVisible();
    await expect(past).toBeFocused();
  });

  test("SearchInput folds on unlock when the search was dropped while locked and the user moved on", async ({ page }) => {
    const { input, folded, past, unlock, drop } = parts(page);
    await input.focus();
    await page.keyboard.press("Enter");
    await past.focus();
    await drop();
    await unlock();
    await expect(folded).toBeVisible();
    await expect(past).toBeFocused();
  });
});

test("DataTable: rows that no longer reach the page show the last page that has some; an emptied list keeps its page (#227)", async ({ page }) => {
  await open(page, FIXTURE);
  const s = page.getByTestId("dropping");
  const nav = s.getByRole("navigation", { name: "Phân trang" });
  const rows = s.locator("tbody tr");
  const to = (n: number) => s.getByRole("button", { name: `Còn ${n}`, exact: true }).click();
  await nav.getByRole("button", { name: "Trang sau" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(rows).toHaveText(["R-21", "R-22", "R-23", "R-24", "R-25"]);
  await to(0); // a reload that empties the list, then the rows again: same page
  await expect(nav).toHaveCount(0);
  await to(21);
  await expect(rows).toHaveText(["R-21"]);
  await to(12); // page 3 of 2
  await expect(rows).toHaveText(["R-11", "R-12"]);
  await expect(nav.locator("[aria-current]")).toHaveText("2");
  await to(5); // one page: every row, no pager
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toHaveText("R-1");
  await expect(nav).toHaveCount(0);
  await to(25); // rows again: still page 1
  await expect(rows.first()).toHaveText("R-1");
  await expect(nav.locator("[aria-current]")).toHaveText("1");
});

/** The table's first cells after every commit from now on (a MutationObserver runs before the next paint). */
const commits = (page: Page) =>
  page.getByTestId("resetting").evaluate((el) => {
    const w = window as unknown as { seen: string[] };
    w.seen = [];
    const read = () => w.seen.push([...el.querySelectorAll("tbody tr")].map((r) => r.firstElementChild!.textContent).join());
    new MutationObserver(read).observe(el, { childList: true, subtree: true, characterData: true });
  });
const lastPage = async (page: Page) => {
  await open(page, FIXTURE);
  const s = page.getByTestId("resetting");
  const nav = s.getByRole("navigation", { name: "Phân trang" });
  await nav.getByRole("button", { name: "Trang 6", exact: true }).click();
  await expect(s.locator("tbody tr").first()).toContainText("R-51");
  await commits(page);
  return { s, nav, rows: s.locator("tbody tr") };
};
// where v1.4.0 lands: page 1. Never by way of another page or an empty one.
for (const [name, first, pages] of [
  ["Tìm mực", "R-1", 3],
  ["25 dòng", "R-1", 3],
  ["Tìm và bớt dòng", "R-1", 2],
] as const)
  test(`DataTable: from the last page, "${name}" lands on page 1 in one commit (#227)`, async ({ page }) => {
    const { s, nav, rows } = await lastPage(page);
    await s.getByRole("button", { name, exact: true }).click();
    await expect(rows.first()).toContainText("R-1");
    await expect(nav.locator("[aria-current]")).toHaveText("1");
    await expect(nav.getByRole("button")).toHaveCount(pages + 2);
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    expect([...new Set(seen)]).toHaveLength(1);
    expect(seen[0].split(",")[0]).toBe(first);
  });

test("DataTable: a sort, a search without results and back land on page 1; the app's own filter clamps (#227)", async ({ page }) => {
  let { s, nav, rows } = await lastPage(page);
  await s.getByRole("button", { name: "Mã" }).click();
  await expect(nav.locator("[aria-current]")).toHaveText("1");
  await expect(rows.first()).toContainText("R-1");
  ({ s, nav, rows } = await lastPage(page));
  await s.getByRole("button", { name: "Tìm không có" }).click();
  await expect(rows).toHaveCount(0);
  await expect(nav).toHaveCount(0);
  await s.getByRole("button", { name: "Bỏ tìm" }).click();
  await expect(nav.locator("[aria-current]")).toHaveText("1");
  ({ s, nav, rows } = await lastPage(page));
  await s.getByRole("button", { name: "Lọc mực" }).click(); // only rows go away: v1.4.0 showed an empty page 6 of 3
  await expect(nav.locator("[aria-current]")).toHaveText("3");
  await expect(rows).toHaveCount(5);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.filter((x) => x === ""))).toEqual([]);
});

test("DataTable: rows deleted on the last page show the last page that has some, with no empty frame (#227)", async ({ page }) => {
  const { s, nav, rows } = await lastPage(page);
  for (const [name, current, first] of [
    ["Còn 51 dòng", "6", "R-51"],
    ["Còn 42 dòng", "5", "R-41"],
  ] as const) {
    await s.getByRole("button", { name, exact: true }).click();
    await expect(nav.locator("[aria-current]")).toHaveText(current);
    await expect(rows.first()).toContainText(first);
  }
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.filter((x) => x === ""))).toEqual([]);
});

// Rows deleted while the pager has focus. Focus goes to the body only where the button itself is gone or disabled, as
// before 1.5.0: the button of a page that is no more, Next on what became the last page, or the whole pager.
for (const [button, name, focused] of [
  ["Trang trước", "Còn 51 dòng", "Trang trước"],
  ["Trang trước", "Còn 42 dòng", "Trang trước"],
  ["Trang 5", "Còn 42 dòng", "Trang 5"],
  ["Trang 6", "Còn 42 dòng", null],
  ["Trang trước", "Còn 7 dòng", null],
  ["Trang 1", "Còn 7 dòng", null],
] as const)
  test(`DataTable: focus on "${button}", then ${name.toLowerCase()}: ${focused ? "kept" : "gone with the button"} (#227)`, async ({ page }) => {
    const { s, nav, rows } = await lastPage(page);
    await nav.getByRole("button", { name: button, exact: true }).focus();
    await s.getByRole("button", { name, exact: true }).evaluate((el: HTMLElement) => el.click()); // a click that moves no focus
    await expect(rows.first()).toContainText(name === "Còn 7 dòng" ? "R-1" : name === "Còn 51 dòng" ? "R-51" : "R-41");
    if (focused) await expect(nav.getByRole("button", { name: focused, exact: true })).toBeFocused();
    else expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  });

test("SubpageToolbar: search on Enter, clear and lock reach its search (#228)", async ({ page }) => {
  await open(page, FIXTURE);
  const s = page.getByTestId("toolbar-search");
  await s.getByRole("button", { name: "Tìm trong bảng" }).click();
  const box = s.getByRole("searchbox");
  await box.fill("mực in");
  await expect(s.locator("output")).toHaveText("không lọc"); // only a draft
  await box.press("Enter");
  await expect(s.locator("output")).toHaveText("mực in");
  await box.fill("");
  await page.mouse.click(5, 5);
  await expect(box).toBeVisible(); // a search is applied: it stays open
  await s.getByRole("button", { name: "Khoá" }).click();
  await expect(box).toBeDisabled();
  await s.getByRole("button", { name: "Khoá" }).click();
  await box.focus();
  await box.press("Escape");
  await expect(s.locator("output")).toHaveText("không lọc");
});
