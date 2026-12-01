// The large title's hooks in an app's unit tests: a window without matchMedia (jsdom). React is stubbed, the hooks are the real ones.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("useLargeTitleOn and useLargeTitle work without matchMedia", () => {
  const src = readFileSync(new URL("../../src/largeTitle.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const react = {
    createContext: () => ({}),
    useCallback: (fn) => fn,
    useContext: () => null,
    useEffect: () => {},
    useLayoutEffect: (fn) => fn(),
    useRef: (current) => ({ current }),
    useSyncExternalStore: (subscribe, get) => (subscribe(() => {})(), get()),
  };
  const mod = { exports: {} };
  globalThis.window = {};
  try {
    new Function("require", "exports", "module", code)((id) => (id === "react" ? react : {}), mod.exports, mod);
    assert.equal(mod.exports.useLargeTitleOn(true), false);
    const store = new mod.exports.LargeTitleStore();
    assert.equal(mod.exports.useLargeTitle(true, "x", store)({}), undefined);
    assert.equal(store.get(), null);
  } finally {
    delete globalThis.window;
  }
});
