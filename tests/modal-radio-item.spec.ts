// Modal as an alertdialog, without the X and while busy (#224); RadioGroup messages and its Field (#233); Item's own
// name and locked rows (#241).
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const FIXTURE = `http://127.0.0.1:${PRERENDER_PORT}/modal-radio-item`;

/** A fake clock that stands still (as `install()` alone does not): only `runFor` moves the 10 second limit. */
async function openPaused(page: Page) {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await open(page, FIXTURE);
  await page.clock.pauseAt(new Date("2026-01-01T12:00:00Z"));
}
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
const X = (dialog: Locator) => dialog.getByRole("button", { name: "Đóng", exact: true });
const inside = (dialog: Locator) => dialog.evaluate((d) => d.contains(document.activeElement));
const end = (page: Page, id: string) => page.locator(`[data-end="${id}"]`).evaluate((b: HTMLElement) => b.click());
/** Runs the clock past the 10 second limit and waits until the Modal shows it: `runFor` returns when the timer has fired,
 *  before React has drawn the result, so an Escape sent at once may still meet the held dialog. */
async function pastLimit(page: Page, dialog: Locator, ms: number) {
  await page.clock.runFor(ms);
  await expect(dialog.getByRole("status")).toHaveText("Vẫn đang xử lý…");
}
async function openModal(page: Page, id: string, role: "dialog" | "alertdialog", button = `Mở ${id}`) {
  await page.getByRole("button", { name: button, exact: true }).click();
  const dialog = page.getByRole(role, { name: `Hộp ${id}` });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("Modal with nothing set: role dialog, X, description only, no status, no tabindex, Escape closes (#224)", async ({ page }) => {
  await open(page, FIXTURE);
  const dialog = await openModal(page, "plain", "dialog");
  await expect(X(dialog)).toBeFocused();
  await expect(dialog).toHaveAccessibleDescription("Mô tả");
  await expect(dialog.getByRole("status")).toHaveCount(0);
  await expect(dialog).not.toHaveAttribute("tabindex", /.*/);
  await expect(dialog).toHaveClass(/max-w-lg$/);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mở plain" })).toBeFocused();
});

test("a useDialog surface that a timer closes returns focus to its opener in the commit that removes it (#106)", async ({ page }) => {
  await open(page, FIXTURE);
  await page.evaluate(() => {
    new MutationObserver((list) => {
      if (list.some((m) => [...m.removedNodes].some((n) => n instanceof HTMLElement && "timed" in n.dataset)))
        document.body.dataset.focusAfterClose = document.activeElement?.textContent ?? "";
    }).observe(document.body, { childList: true, subtree: true });
  });
  await openModal(page, "timed", "dialog");
  await expect(page.locator("body")).toHaveAttribute("data-focus-after-close", "Mở timed");
});

test("alertdialog: described by description and body, no X with a footer; closeButton overrides (#224)", async ({ page }) => {
  await open(page, FIXTURE);
  const cases = [
    { id: "both", role: "alertdialog", x: 0, desc: "Mô tả Nội dung both" },
    { id: "empty", role: "alertdialog", x: 0, desc: "Mô tả" },
    { id: "nofoot", role: "alertdialog", x: 1, desc: "Nội dung nofoot" },
    { id: "withclose", role: "alertdialog", x: 1, desc: "Nội dung withclose" },
    { id: "noclose", role: "dialog", x: 0, desc: "" },
  ] as const;
  for (const c of cases) {
    const dialog = await openModal(page, c.id, c.role);
    await expect(X(dialog)).toHaveCount(c.x);
    await expect(dialog).toHaveAccessibleDescription(c.desc);
    const missing = await dialog.evaluate((d) => (d.getAttribute("aria-describedby") ?? "").split(" ").filter((i) => i && !document.getElementById(i)));
    expect(missing).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  // focus starts on the first button, or on the one marked data-autofocus
  let dialog = await openModal(page, "both", "alertdialog");
  await expect(dialog.getByRole("button", { name: "Xong" })).toBeFocused();
  await page.keyboard.press("Escape");
  dialog = await openModal(page, "safe", "alertdialog");
  await expect(dialog.getByRole("button", { name: "Giữ lại" })).toBeFocused();
});

for (const { id, role, x } of [
  { id: "alert", role: "alertdialog", x: 0 },
  { id: "form", role: "dialog", x: 1 },
] as const) {
  test(`busy ${role}: Escape, Enter, backdrop and X do nothing; focus stays inside and comes back when busy ends (#224)`, async ({ page }) => {
    await openPaused(page);
    const dialog = await openModal(page, id, role);
    const run = dialog.getByRole("button", { name: "Chạy" });
    const runs = page.getByTestId(id).locator("output");
    await run.focus();
    await page.keyboard.press("Enter");
    await expect(runs).toHaveText("1");
    await expect(run).toBeDisabled();
    await expect(dialog).toBeFocused(); // the pressed button is disabled: the panel holds focus, not the page behind
    await expect(X(dialog)).toHaveCount(x);
    if (x) await expect(X(dialog)).toBeDisabled();
    for (const key of ["Escape", "Enter", "Space", "Tab", "Shift+Tab", "Escape"]) {
      await page.keyboard.press(key);
      expect(await inside(dialog), key).toBe(true);
    }
    await page.mouse.click(4, 4);
    if (x) await X(dialog).evaluate((b: HTMLElement) => b.click());
    await expect(dialog).toBeVisible();
    await expect(runs).toHaveText("1");
    await page.clock.runFor(5000);
    await end(page, id);
    await expect(run).toBeFocused();
    // the limit of an action that ended never fires
    await page.clock.runFor(20000);
    await expect(dialog.getByRole("status")).toHaveText("");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: `Mở ${id}`, exact: true })).toBeFocused();
  });

  test(`busy ${role} that never ends: after 10 seconds the X, Escape and the backdrop close it, and that is announced (#224)`, async ({ page }) => {
    await openPaused(page);
    for (const way of ["Escape", "X", "backdrop"]) {
      const dialog = await openModal(page, id, role);
      const run = dialog.getByRole("button", { name: "Chạy" });
      await run.focus();
      await page.keyboard.press("Enter");
      await expect(run).toBeDisabled();
      await page.clock.runFor(9500);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("status")).toHaveText("");
      await page.clock.runFor(1000);
      await expect(dialog.getByRole("status")).toHaveText("Vẫn đang xử lý…");
      await expect(dialog).toBeFocused(); // nothing moves by itself
      await expect(X(dialog)).toBeEnabled();
      if (way === "Escape") await page.keyboard.press("Escape");
      else if (way === "backdrop") await page.mouse.click(4, 4);
      else {
        await page.keyboard.press("Tab");
        await expect(X(dialog)).toBeFocused();
        await page.keyboard.press("Enter");
      }
      await expect(dialog, way).toHaveCount(0);
      await expect(page.getByRole("button", { name: `Mở ${id}`, exact: true })).toBeFocused();
    }
  });
}

test("a Modal opened while busy: the panel takes focus, then its first button when busy ends; reopening holds 10 seconds again (#224)", async ({ page }) => {
  await openPaused(page);
  let dialog = await openModal(page, "alert", "alertdialog", "Mở bận alert");
  await expect(dialog).toBeFocused();
  await end(page, "alert");
  await expect(dialog.getByRole("button", { name: "Để sau" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  for (let i = 0; i < 2; i++) {
    dialog = await openModal(page, "alert", "alertdialog", "Mở bận alert");
    await page.clock.runFor(9000);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await pastLimit(page, dialog, 2000);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
});

test("opened while busy with a disabled data-autofocus button: the panel takes focus, Enter never reaches the opener, also when reopened (#224)", async ({ page }) => {
  await openPaused(page);
  const opener = page.getByRole("button", { name: "Mở safebusy" });
  const opened = page.getByTestId("safebusy").locator("output");
  const dialog = page.getByRole("alertdialog", { name: "Hộp safebusy" });
  for (let i = 1; i <= 2; i++) {
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeFocused();
    for (const key of ["Enter", "Space", "Tab", "Enter"]) await page.keyboard.press(key);
    expect(await inside(dialog)).toBe(true);
    await expect(opened).toHaveText(String(i));
    await pastLimit(page, dialog, 10500);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

for (const order of ["before", "after"]) {
  test(`a footer button that disables itself ${order} busy: focus stays in the dialog and goes back to it (#224)`, async ({ page }) => {
    await openPaused(page);
    const dialog = await openModal(page, "late", "alertdialog");
    const run = dialog.getByRole("button", { name: `Chạy ${order}` });
    await run.focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(300);
    await expect(run).toBeDisabled();
    await expect(dialog).toBeFocused();
    await page.clock.runFor(4000);
    await expect(run).toBeFocused();
  });
}

test("nested: the busy Modal underneath never takes focus from the top one; it gets its own back when that closes (#224)", async ({ page }) => {
  await openPaused(page);
  const outer = await openModal(page, "outer", "dialog");
  await outer.getByRole("button", { name: "Chạy outer" }).focus();
  await page.keyboard.press("Enter");
  const inner = page.getByRole("alertdialog", { name: "Hộp inner" });
  const run = inner.getByRole("button", { name: "Chạy inner" });
  await expect(run).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(inner).toBeFocused();
  // even with focus on the page body, the Modal underneath leaves it alone when its busy ends
  await inner.evaluate((d: HTMLElement) => d.blur());
  await end(page, "outer");
  await expect(outer.getByRole("button", { name: "Chạy outer" })).toBeEnabled();
  expect(await outer.evaluate((d) => d.contains(document.activeElement))).toBe(false);
  await page.keyboard.press("Escape");
  await expect(outer).toBeVisible();
  await pastLimit(page, inner, 10500);
  await page.keyboard.press("Escape");
  await expect(inner).toHaveCount(0);
  expect(await inside(outer)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(outer).toHaveCount(0);
});

test("busy on a touch phone: a tapped button keeps focus in the dialog; the late X can be tapped (#224)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true });
  await openPaused(page);
  await page.getByRole("button", { name: "Mở alert", exact: true }).tap();
  const dialog = page.getByRole("alertdialog", { name: "Hộp alert" });
  await dialog.getByRole("button", { name: "Chạy" }).tap();
  expect(await inside(dialog)).toBe(true);
  await expect(X(dialog)).toHaveCount(0);
  await page.clock.runFor(10500);
  await X(dialog).tap();
  await expect(dialog).toHaveCount(0);
  await page.close();
});

test("Modal doc: the confirmation stays open on failure with focus on the action, closes on success (#224)", async ({ page }) => {
  await open(page, "/components/modal/");
  const ex = page.locator('[data-example="modal/confirm"]');
  const opener = ex.getByRole("button", { name: "Xuất bản" });
  await opener.click();
  const dialog = page.getByRole("alertdialog", { name: "Xuất bản bài viết?" });
  await expect(dialog.getByRole("button", { name: "Để sau" })).toBeFocused();
  await expect(dialog).toHaveAccessibleDescription(/Mọi người/);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(dialog.getByText("Chưa xuất bản được, thử lại.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Xuất bản" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(ex.getByRole("status")).toHaveText("Đã xuất bản");
  await expect(opener).toBeFocused();
});

test("RadioGroup: hint, error, aria-describedby and the surrounding Field; one message each, ids unique and real (#233)", async ({ page }) => {
  await open(page, FIXTURE);
  const group = (id: string) => page.getByTestId(id).getByRole("radiogroup");
  const cases: Array<{ id: string; name: string; desc: string; invalid?: boolean; required?: boolean; alerts?: number }> = [
    { id: "bare", name: "Trần", desc: "" },
    { id: "own-hint", name: "Riêng", desc: "Ghi chú Gợi ý riêng" },
    { id: "own-error", name: "Riêng", desc: "Lỗi riêng", invalid: true, alerts: 1 },
    { id: "field", name: "Nhóm * (bắt buộc)", desc: "Gợi ý của Field", required: true },
    { id: "field-error", name: "Nhóm", desc: "Lỗi của Field", invalid: true, alerts: 1 },
    { id: "field-mixed", name: "Riêng", desc: "Lỗi riêng Gợi ý của Field", invalid: true, alerts: 1 },
  ];
  for (const c of cases) {
    const g = group(c.id);
    if (c.id === "field") await expect(g).toHaveAccessibleName(/^Nhóm/);
    else await expect(g, c.id).toHaveAccessibleName(c.name);
    await expect(g, c.id).toHaveAccessibleDescription(c.desc);
    expect(await g.getAttribute("aria-invalid"), c.id).toBe(c.invalid ? "true" : null);
    expect(await g.getAttribute("aria-required"), c.id).toBe(c.required ? "true" : null);
    await expect(page.getByTestId(c.id).getByRole("alert"), c.id).toHaveCount(c.alerts ?? 0);
  }
  await expect(page.getByText("Gợi ý riêng")).toHaveCount(1); // hidden under an error, and in a Field with a hint
  // nothing set: no new attribute, and the Field's text control keeps the Field's id alone
  expect(await group("bare").evaluate((g) => g.getAttributeNames().filter((a) => a !== "class").sort())).toEqual(["aria-label", "data-semi", "role"]);
  const ids = await page.evaluate(() => [...document.querySelectorAll("[id]")].map((e) => e.id));
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  await expect(page.getByTestId("field").getByRole("textbox", { name: /^Nhóm/ })).toBeVisible();
  // options called "error" and "hint" do not take the message's id
  await expect(page.getByRole("radiogroup", { name: "Trùng", exact: true })).toHaveAccessibleDescription("Lỗi trùng");
  await expect(page.getByRole("radiogroup", { name: "Trùng hai" })).toHaveAccessibleDescription("Gợi ý trùng");
  // keyboard: Tab enters on the chosen option, the arrows choose
  await group("field").getByRole("radio", { name: "Có" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(group("field").getByRole("radio", { name: "Không" })).toBeChecked();
  await expect(group("field").getByRole("radio", { name: "Không" })).toBeFocused();
});

test("RadioGroup doc: the error goes when an option is chosen by keyboard (#233)", async ({ page }) => {
  await open(page, "/components/radio-group/");
  const pay = page.getByRole("radiogroup", { name: /^Thanh toán/ });
  await expect(pay).toHaveAccessibleDescription("Chọn một cách thanh toán.");
  await pay.getByRole("radio", { name: "Thẻ" }).focus();
  await page.keyboard.press("Space");
  await expect(pay).toHaveAccessibleDescription("");
  await expect(pay).not.toHaveAttribute("aria-invalid", /.*/);
  const bill = page.getByRole("radiogroup", { name: "Xuất hoá đơn" });
  await expect(bill).toHaveAccessibleDescription("Chọn có hoặc không.");
  await bill.getByRole("radio", { name: "Không" }).focus();
  await page.keyboard.press("Space");
  await expect(bill).toHaveAccessibleDescription("Hoá đơn gửi qua email.");
});

test("Item locked: reachable by Tab, does not act by click, Enter or Space, as button or as link; the checkbox works (#241)", async ({ page, context }) => {
  await open(page, FIXTURE);
  const items = page.getByTestId("items");
  const acted = page.getByTestId("acted");
  const button = items.getByRole("button", { name: "Nút khoá Chưa mở" });
  const link = items.getByRole("link", { name: "Link khoá riêng" });
  await items.getByRole("checkbox").focus();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  for (const key of ["Enter", "Space"]) await page.keyboard.press(key);
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  for (const key of ["Enter", "Space"]) await page.keyboard.press(key);
  for (const row of [button, link]) {
    await expect(row).toHaveAttribute("aria-disabled", "true");
    // Playwright waits for ever on an aria-disabled control: click its centre, once the scroll has settled there
    await row.scrollIntoViewIfNeeded();
    for (const opts of [{}, { button: "middle" }, { modifier: "ControlOrMeta" }] as Array<{ button?: "middle"; modifier?: string }>) {
      let point = { x: 0, y: 0 };
      await expect(async () => {
        const settled = await row.evaluate(async (el) => {
          const top = el.getBoundingClientRect().top;
          await new Promise((r) => setTimeout(r, 80));
          const box = el.getBoundingClientRect();
          const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
          return box.top === top && el.contains(document.elementFromPoint(at.x, at.y)) ? at : null;
        });
        expect(settled).not.toBeNull();
        if (settled) point = settled;
      }).toPass();
      if (opts.modifier) await page.keyboard.down(opts.modifier);
      await page.mouse.click(point.x, point.y, { button: opts.button });
      if (opts.modifier) await page.keyboard.up(opts.modifier);
    }
    await row.evaluate((el: HTMLElement) => el.click());
    // no hover, no chevron
    const root = row.locator("xpath=..");
    await expect(root).not.toHaveClass(/hover:/);
    await expect(row.locator("svg")).toHaveCount(0);
  }
  await expect(acted).toHaveText("0");
  expect(page.url()).toBe(FIXTURE);
  expect(context.pages()).toHaveLength(1);
  expect(await link.getAttribute("href")).toBeNull();
  // the reason is read once: in the name without an aria-label, as the description with one
  await expect(button).toHaveAccessibleDescription("");
  await expect(link).toHaveAccessibleDescription("Cần gói Pro");
  await items.getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  await expect(acted).toHaveText("10");
});

test("Item with nothing new set acts as before; aria-label names the link; a static row ignores aria-disabled (#241)", async ({ page }) => {
  await open(page, FIXTURE);
  const items = page.getByTestId("items");
  const button = items.getByRole("button", { name: "Nút thường" });
  expect(await button.evaluate((b) => b.getAttributeNames().sort())).toEqual(["class", "type"]);
  await button.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("acted")).toHaveText("2");
  await expect(items.locator('[data-semi="Item"]').last().locator("[aria-disabled]")).toHaveCount(0);
  await expect(page.getByText("Không hiện")).toHaveCount(0);
  await items.getByRole("link", { name: "Link tên riêng" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/pager-search");
});

test("Item: a focused link row keeps focus when it is unlocked and locked again; the string aria-disabled works (#241)", async ({ page }) => {
  await open(page, FIXTURE);
  const row = page.getByTestId("unlock").getByRole("link", { name: "Mở dần" });
  const flip = () => page.locator("[data-unlock]").evaluate((b: HTMLElement) => b.click());
  await expect(row).toHaveAttribute("aria-disabled", "true");
  await row.focus();
  await flip();
  await expect(row).toHaveAttribute("href", "/pager-search");
  await expect(row).toBeFocused();
  await flip();
  await expect(row).not.toHaveAttribute("href", /.*/);
  await expect(row).toBeFocused();
  // a row without focus does not take it
  await page.locator("[data-unlock]").focus();
  await flip();
  await expect(page.locator("[data-unlock]")).toBeFocused();
});
