// Modal as an alertdialog, without the X and while busy (#224); RadioGroup messages and its Field (#233); Item's own
// name and locked rows (#241).
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const FIXTURE = `http://127.0.0.1:${PRERENDER_PORT}/modal-radio-item`;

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
    await page.clock.install();
    await open(page, FIXTURE);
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
    await page.clock.install();
    await open(page, FIXTURE);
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
  await page.clock.install();
  await open(page, FIXTURE);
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
    await page.clock.runFor(2000);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
});

test("busy on a touch phone: a tapped button keeps focus in the dialog; the late X can be tapped (#224)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true });
  await page.clock.install();
  await open(page, FIXTURE);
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
      const at = () =>
        row.evaluate(async (el) => {
          const top = el.getBoundingClientRect().top;
          await new Promise((r) => setTimeout(r, 80));
          const b = el.getBoundingClientRect();
          const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
          return b.top === top && el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
        });
      await expect.poll(at).not.toBeNull();
      const point = (await at())!;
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
