// Which browser the rendered-page audits start. Only fakes here: no test in this file launches a real browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as density from "../density.mjs";

const root = join(import.meta.dirname, "../..");
const BIN = "/fake/headless-shell";

/** A fake chromium: records each launch, and throws on the first `failures` of them. */
const fake = (failures = 0) => {
  const calls = [];
  return { calls, launch: async (opts) => { if (calls.push(opts) <= failures) throw new Error("cannot start"); return "browser"; } };
};
/** Run `fn` with PW_CHROMIUM set to `value` (undefined: unset). */
const withEnv = async (value, fn) => {
  const before = process.env.PW_CHROMIUM;
  const put = (v) => (v === undefined ? delete process.env.PW_CHROMIUM : (process.env.PW_CHROMIUM = v));
  put(value);
  try { return await fn(); } finally { put(before); }
};

test("launchChromium: PW_CHROMIUM set: that binary only, no channel", async () => {
  const pw = fake();
  assert.equal(await withEnv(BIN, () => density.launchChromium(pw)), "browser");
  assert.deepEqual(pw.calls, [{ executablePath: BIN }]);
});

test("launchChromium: PW_CHROMIUM set and it cannot start: the error names it, and nothing else is launched", async () => {
  const pw = fake(1);
  await assert.rejects(withEnv(BIN, () => density.launchChromium(pw)), /PW_CHROMIUM \(\/fake\/headless-shell\).*cannot start/);
  assert.deepEqual(pw.calls, [{ executablePath: BIN }]);
});

test("launchChromium: PW_CHROMIUM unset or empty: the installed Chrome, then Playwright's own browser", async () => {
  for (const value of [undefined, ""]) {
    const chrome = fake();
    assert.equal(await withEnv(value, () => density.launchChromium(chrome)), "browser");
    assert.deepEqual(chrome.calls, [{ channel: "chrome" }]);
    const none = fake(1);
    assert.equal(await withEnv(value, () => density.launchChromium(none)), "browser");
    assert.deepEqual(none.calls, [{ channel: "chrome" }, undefined]);
  }
});

test("launchChromium: semi a11y and semi density launch through it", () => {
  // An app whose Playwright is a fake that logs each launch and fails.
  const app = mkdtempSync(join(tmpdir(), "semi-launch-"));
  try {
    const dir = join(app, "node_modules/playwright");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(app, "package.json"), "{}");
    writeFileSync(join(dir, "package.json"), '{"name":"playwright","main":"index.cjs"}');
    writeFileSync(join(dir, "index.cjs"), 'exports.chromium = { launch: async (o) => { console.log("LAUNCH " + JSON.stringify(o)); throw new Error("cannot start"); } };');
    for (const cmd of ["a11y", "density"]) {
      const r = spawnSync(process.execPath, [join(root, "cli/semi.mjs"), cmd, "http://127.0.0.1:9/"], { cwd: app, encoding: "utf8", env: { ...process.env, PW_CHROMIUM: BIN } });
      assert.deepEqual(r.stdout.match(/^LAUNCH .*$/gm), [`LAUNCH {"executablePath":"${BIN}"}`], cmd);
      assert.notEqual(r.status, 0, cmd);
      assert.match(r.stderr, /PW_CHROMIUM \(\/fake\/headless-shell\) could not start/, cmd);
    }
  } finally {
    rmSync(app, { recursive: true, force: true });
  }
});

test("launchChromium: is the one launch of the audits and their tests", () => {
  for (const file of ["lint/a11y.mjs", "lint/density.mjs", "lint/test/a11y.test.mjs"]) {
    const launches = readFileSync(join(root, file), "utf8").match(/\.launch\(/g)?.length ?? 0;
    assert.equal(launches, file === "lint/density.mjs" ? 3 : 0, file);
  }
});
