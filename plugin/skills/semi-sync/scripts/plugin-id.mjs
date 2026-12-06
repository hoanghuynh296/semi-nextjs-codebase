// The plugin's id (#317): `ui-kit`. The marketplace is `semi`, held in hoanghuynh296/semi-plugins (#320); installs under
// the old id `semi-design` or the old marketplace `semi-marketplace` are told once how to move to `ui-kit@semi`.
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export const PLUGIN_ID = "ui-kit";
export const DEPRECATED_IDS = ["semi-design"];
export const MARKETPLACE = "semi";
export const MARKETPLACE_REPO = "hoanghuynh296/semi-plugins";
export const LEGACY_MARKETPLACE = "semi-marketplace";

/**
 * The id this copy of the plugin runs as. Claude Code installs a marketplace plugin at
 * `.../plugins/cache/<marketplace>/<id>/<version>/`, so the install id is the folder above the version folder, whatever
 * the manifest inside says (UNVERIFIED: that cache layout is inferred, not checked on a real install); a checkout or another host falls back to the manifest name. SEMI_PLUGIN_ID overrides (tests).
 */
export function runningPluginId(root) {
  if (process.env.SEMI_PLUGIN_ID) return process.env.SEMI_PLUGIN_ID;
  const parent = basename(dirname(root));
  if ([MARKETPLACE, LEGACY_MARKETPLACE].includes(basename(dirname(dirname(root)))) && parent) return parent;
  for (const p of [join(root, ".claude-plugin", "plugin.json"), join(root, "plugin.json")]) {
    try {
      const name = JSON.parse(readFileSync(p, "utf8")).name;
      if (name) return name;
    } catch {}
  }
  return PLUGIN_ID;
}

/** The step that moves an install under a deprecated id to `ui-kit`, or null when it already runs as `ui-kit`. */
export function renameStep(id) {
  if (!DEPRECATED_IDS.includes(id)) return null;
  return (
    `Plugin đang cài với tên cũ \`${id}\` (nay là \`${PLUGIN_ID}\`, #317). Một lần: ` +
    `/plugin uninstall ${id}@${LEGACY_MARKETPLACE}, rồi /plugin marketplace add ${MARKETPLACE_REPO}, ` +
    `/plugin install ${PLUGIN_ID}@${MARKETPLACE}, rồi khởi động lại phiên.`
  );
}

/**
 * The plugin-behind notice: said once per run, with every step it takes, and it says this run goes on with the
 * version the plugin knows, so re-running /semi-sync without those steps is not the fix.
 */
export function pluginBehindNotice({ name, id, newest, version }) {
  const update = DEPRECATED_IDS.includes(id)
    ? renameStep(id)
    : `Cập nhật plugin: /plugin marketplace update ${MARKETPLACE}, /plugin update ${id}@${MARKETPLACE}, khởi động lại phiên, rồi /semi-sync lại.`;
  return (
    `${name}: đã có @semi/ui ${newest}, nhưng plugin ${id} này viết cho ${version}: lần này cài ${version} và chạy tiếp. ` +
    `${update} Chạy lại /semi-sync mà chưa cập nhật plugin sẽ vẫn dừng ở ${version}.`
  );
}
