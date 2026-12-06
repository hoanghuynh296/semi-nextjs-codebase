// node --test lint/test — the plugin id ui-kit and the deprecated marketplace entry semi-design (#317).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEPRECATED_IDS, marketplaceProblems, PLUGIN_ID, pluginBehindNotice, renameStep, runningPluginId } from "../../plugin/skills/semi-sync/scripts/plugin-id.mjs";

const root = new URL("../..", import.meta.url).pathname;
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

test("marketplace entries agree with the plugin manifests: ui-kit, plus the deprecated semi-design entry", () => {
  const market = read(".claude-plugin/marketplace.json");
  assert.deepEqual(marketplaceProblems(market), []);
  assert.equal(read("plugin/plugin.json").name, PLUGIN_ID);
  assert.equal(read("plugin/.claude-plugin/plugin.json").name, PLUGIN_ID);
  for (const e of market.plugins) {
    assert.ok([PLUGIN_ID, ...DEPRECATED_IDS].includes(e.name), e.name);
    assert.equal(e.source.path, "plugin", `${e.name} installs the one plugin folder`);
    assert.equal(e.version, read("plugin/.claude-plugin/plugin.json").version, `${e.name} version`);
  }
});

test("marketplaceProblems: semi-design entry required and marked, ui-kit optional, nothing else, no duplicates", () => {
  const old = { name: "semi-design", description: "deprecated: use ui-kit. Semi", source: {} };
  assert.deepEqual(marketplaceProblems({ plugins: [old] }), []);
  assert.deepEqual(marketplaceProblems({ plugins: [old, { name: "ui-kit" }] }), []);
  assert.match(marketplaceProblems({ plugins: [{ name: "ui-kit" }] }).join(), /deprecated entry "semi-design" missing/);
  assert.match(marketplaceProblems({ plugins: [{ ...old, description: "Semi" }] }).join(), /not marked/);
  assert.match(marketplaceProblems({ plugins: [old, { name: "design-system" }] }).join(), /unknown plugin entry "design-system"/);
  assert.match(marketplaceProblems({ plugins: [old, { name: "ui-kit" }, { name: "ui-kit" }] }).join(), /listed twice/);
});

test("runningPluginId: the install folder wins over the manifest; a checkout reads the manifest", () => {
  const prev = process.env.SEMI_PLUGIN_ID;
  delete process.env.SEMI_PLUGIN_ID;
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "semi-pid-")));
  try {
    const installed = join(dir, "cache", "semi-marketplace", "semi-design", "1.8.0");
    mkdirSync(join(installed, ".claude-plugin"), { recursive: true });
    writeFileSync(join(installed, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "ui-kit" }));
    assert.equal(runningPluginId(installed), "semi-design");
    const checkout = join(dir, "repo", "plugin");
    mkdirSync(join(checkout, ".claude-plugin"), { recursive: true });
    writeFileSync(join(checkout, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "semi-design" }));
    assert.equal(runningPluginId(checkout), "semi-design");
    assert.equal(runningPluginId(join(root, "plugin")), "ui-kit");
  } finally {
    if (prev !== undefined) process.env.SEMI_PLUGIN_ID = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("renameStep / pluginBehindNotice: the old id gets the uninstall + ui-kit@semi-marketplace step, never an update loop", () => {
  assert.equal(renameStep("ui-kit"), null);
  assert.match(renameStep("semi-design"), /\/plugin uninstall semi-design@semi-marketplace, rồi \/plugin install ui-kit@semi-marketplace,/);
  const old = pluginBehindNotice({ name: ".", id: "semi-design", newest: "1.9.0", version: "1.8.0" });
  assert.match(old, /install ui-kit@semi-marketplace/);
  assert.match(old, /lần này cài 1\.8\.0 và chạy tiếp/);
  const now = pluginBehindNotice({ name: ".", id: "ui-kit", newest: "1.9.0", version: "1.8.0" });
  assert.match(now, /\/plugin update ui-kit@semi-marketplace/);
  assert.doesNotMatch(now, /uninstall/);
});
