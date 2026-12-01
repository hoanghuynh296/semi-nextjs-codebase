// The sample app of lint/test/fixtures/text-size-app (#287) through a semi-lint `scan`: <html> gets `attr` in place of the
// placeholder, semi-lint.json is `cfg`. Shared by text-size.test.mjs and the recording of its v1.5.1 output.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const SAMPLE = join(import.meta.dirname, "fixtures/text-size-app");
export function lintSample(scan, attr, cfg) {
  const dir = mkdtempSync(join(tmpdir(), "semi-text-size-app-"));
  cpSync(SAMPLE, dir, { recursive: true });
  const layout = join(dir, "app/layout.tsx");
  writeFileSync(layout, readFileSync(layout, "utf8").replace("TEXT_SIZE", attr));
  const { hard, counts, warnings } = scan([layout, join(dir, "app/page.tsx")], cfg, dir);
  rmSync(dir, { recursive: true });
  return { hard, counts, warnings };
}
