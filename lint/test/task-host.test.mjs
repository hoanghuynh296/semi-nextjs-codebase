// startTask() in an app's own node unit tests: no DOM. The component's imports are stubbed, the function is the real one.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("startTask(), update() and done() work without a document", () => {
  const src = readFileSync(new URL("../../src/TaskHost.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function("require", "exports", "module", code)((id) => (id === "./sheetInset" ? { sheetCovers: () => false } : {}), mod.exports, mod);
  assert.equal(typeof document, "undefined");
  const task = mod.exports.startTask({ label: "x" });
  task.update({ value: 50 });
  task.done();
});
