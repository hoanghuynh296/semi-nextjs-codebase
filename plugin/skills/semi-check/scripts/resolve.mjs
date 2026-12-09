// /semi-check page resolver (#285): which files a route page renders. A thin `page.tsx` that renders `<OrdersView />`
// keeps its list, its toolbar and its URL state in other files, so the audit judges the page on what it reaches.
// Zero external deps; reads source text only (no TypeScript parser), so it is a careful approximation:
//   - local imports only: relative, tsconfig / jsconfig `paths` (with `baseUrl`, `extends`), `baseUrl` without `paths`;
//     a folder resolves to its index file; packages and files outside the app are never followed;
//   - `import … from`, `export … from`, `export *`, a default re-export, `dynamic()` / `lazy()` / `import()`;
//   - depth ≤ 3 from the page, cycle-safe; a barrel hop (a name only re-exported) does not count toward the depth and
//     is followed only for the names imported;
//   - an `import()` whose path is computed at run time cannot be followed: it is reported as unread.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

export const MAX_DEPTH = 3;
const EXTS = [".tsx", ".ts", ".jsx", ".js", ".mjs"];
const ASSET = /\.(css|scss|sass|less|svg|png|jpe?g|gif|webp|avif|ico|json|md|mdx|txt|woff2?)$/i;

const posix = (p) => p.split(sep).join("/");
const isFile = (p) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

/** JSON with comments and trailing commas (tsconfig.json); comment markers inside strings ("@/*") stay. */
export function parseJsonc(text) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i + 2);
      if (i < 0) break;
      i++;
    } else out += c;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

/** compilerOptions.baseUrl (absolute) and paths of a tsconfig / jsconfig, following relative `extends` (string or array). */
function readCompilerConfig(file, seen = new Set()) {
  if (seen.has(file) || !isFile(file)) return {};
  seen.add(file);
  let json;
  try {
    json = parseJsonc(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
  let base = {};
  for (const ext of [json.extends].flat().filter((e) => typeof e === "string" && e.startsWith("."))) {
    const p = resolve(dirname(file), ext);
    const parent = readCompilerConfig(isFile(p) ? p : `${p}.json`, seen);
    base = { ...base, ...parent };
  }
  const co = json.compilerOptions || {};
  const own = {};
  if (typeof co.baseUrl === "string") own.baseUrl = resolve(dirname(file), co.baseUrl);
  if (co.paths && typeof co.paths === "object") {
    own.paths = co.paths;
    // paths without baseUrl are relative to the config that declares them (TS ≥ 4.1)
    own.pathsBase = own.baseUrl ?? dirname(file);
  }
  const merged = { ...base, ...own };
  if (own.baseUrl && !own.paths && base.paths && base.pathsBase === undefined) merged.pathsBase = own.baseUrl;
  return merged;
}

export function compilerConfig(appDir) {
  for (const name of ["tsconfig.json", "jsconfig.json"]) {
    const p = join(appDir, name);
    if (isFile(p)) return readCompilerConfig(p);
  }
  return {};
}

/** The config files compilerConfig reads: tsconfig.json / jsconfig.json and every relative `extends` parent (staleness). */
export function compilerConfigFiles(appDir) {
  for (const name of ["tsconfig.json", "jsconfig.json"]) {
    const p = join(appDir, name);
    if (!isFile(p)) continue;
    const seen = new Set();
    readCompilerConfig(p, seen);
    return [...seen];
  }
  return [];
}

/** The file an existing path stands for: itself, with an extension, or a folder's index. */
function asFile(p) {
  if (isFile(p)) return EXTS.some((e) => p.endsWith(e)) ? p : null;
  for (const e of EXTS) if (isFile(p + e)) return p + e;
  // `./Button.js` written for a `.tsx` source (ESM-style TypeScript imports)
  const m = p.match(/\.(?:js|jsx|mjs)$/);
  if (m) for (const e of EXTS) if (isFile(p.slice(0, -m[0].length) + e)) return p.slice(0, -m[0].length) + e;
  for (const e of EXTS) if (isFile(join(p, `index${e}`))) return join(p, `index${e}`);
  return null;
}

/** A specifier → an absolute file inside appDir, or null (package, asset, outside the app, not found). */
export function resolveSpecifier(spec, fromFile, appDir, cfg) {
  if (!spec || ASSET.test(spec)) return null;
  const inside = (p) => p && !posix(relative(appDir, p)).startsWith("..") && !p.split(sep).includes("node_modules");
  let cands = [];
  if (spec.startsWith(".")) cands = [resolve(dirname(fromFile), spec)];
  else if (spec.startsWith("/")) return null;
  else {
    for (const [key, targets] of Object.entries(cfg.paths || {})) {
      const star = key.indexOf("*");
      const hit = star < 0 ? spec === key : spec.startsWith(key.slice(0, star)) && spec.endsWith(key.slice(star + 1)) && spec.length >= key.length - 1;
      if (!hit) continue;
      const mid = star < 0 ? "" : spec.slice(star, spec.length - (key.length - star - 1));
      for (const t of [targets].flat()) cands.push(resolve(cfg.pathsBase, String(t).replace("*", mid)));
    }
    if (cfg.baseUrl) cands.push(resolve(cfg.baseUrl, spec));
  }
  for (const c of cands) {
    const f = asFile(c);
    if (f && inside(f)) return f;
  }
  return null;
}

/** Imports of a source file: { spec, names: Set | "*" (whole module), kind: "import" | "reexport" | "star" | "dynamic" }. */
export function parseModule(src) {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
  const imports = [];
  const reexports = []; // { spec, map: Map<exported, original> } or { spec, star: true }
  const unread = [];
  const bindings = new Map(); // local name -> { spec, orig } of a named / default import (the wrapper-hook lookup, #341)
  const parseNames = (list) => {
    const map = new Map();
    for (const part of list.split(",")) {
      const p = part.trim().replace(/^type\s+/, "");
      if (!p) continue;
      const [orig, alias] = p.split(/\s+as\s+/).map((s) => s.trim());
      map.set(alias || orig, orig);
    }
    return map;
  };
  for (const m of code.matchAll(/(?:^|[;\n}])\s*import\s+(type\s+)?([^"'`;]*?)\s*from\s*["']([^"']+)["']/g)) {
    if (m[1]) continue; // import type
    const clause = m[2].trim();
    const names = new Set();
    let whole = false;
    const braces = clause.match(/\{([^}]*)\}/);
    if (braces) for (const [, orig] of parseNames(braces[1])) if (!/^type\s/.test(orig)) names.add(orig);
    const head = clause.replace(/\{[^}]*\}/, "").replace(/,/g, " ").trim();
    if (/\*\s+as\s+\w+/.test(head)) whole = true;
    else if (head) names.add("default");
    if (braces && !names.size && !head) continue; // only type names
    imports.push({ spec: m[3], names: whole ? "*" : names, kind: "import" });
    if (braces) for (const [local, orig] of parseNames(braces[1])) if (!/^type\s/.test(orig)) bindings.set(local, { spec: m[3], orig });
    if (head && !whole) {
      const def = head.match(/^[A-Za-z_$][\w$]*/);
      if (def) bindings.set(def[0], { spec: m[3], orig: "default" });
    }
  }
  for (const m of code.matchAll(/(?:^|[;\n}])\s*import\s*["']([^"']+)["']/g)) imports.push({ spec: m[1], names: "*", kind: "import" });
  for (const m of code.matchAll(/\bexport\s+(type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    if (m[1]) continue;
    reexports.push({ spec: m[3], map: parseNames(m[2]) });
  }
  for (const m of code.matchAll(/\bexport\s+\*\s+as\s+(\w+)\s+from\s*["']([^"']+)["']/g)) reexports.push({ spec: m[2], map: new Map([[m[1], "*"]]) });
  for (const m of code.matchAll(/\bexport\s+\*\s+from\s*["']([^"']+)["']/g)) reexports.push({ spec: m[1], star: true });
  for (const m of code.matchAll(/\bimport\s*\(\s*(["'`])([^"'`]*)\1\s*\)/g)) imports.push({ spec: m[2], names: "*", kind: "dynamic" });
  for (const m of code.matchAll(/\bimport\s*\(\s*`([^`]*\$\{[^`]*)`/g)) unread.push(m[1]);
  for (const m of code.matchAll(/\bimport\s*\(\s*(?![\s"'`)])([A-Za-z_$][\w$.]*)/g)) unread.push(m[1]);
  // names this file defines itself (export function X, export const X, export default …, export { X })
  const local = new Set();
  for (const m of code.matchAll(/\bexport\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|enum)\s+([A-Za-z_$][\w$]*)/g)) local.add(m[1]);
  if (/\bexport\s+default\b/.test(code)) local.add("default");
  for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}(?!\s*from)/g)) for (const [alias] of parseNames(m[1])) local.add(alias);
  return { imports, reexports, unread, local, bindings };
}

/**
 * The file graph of one app, cached per file. pageFiles(page) gives what a route page renders:
 *   files: Map<abs file, { depth, via }> reached from the page (the page itself at depth 0),
 *   barrels: Set of re-export-only hops it passed through (read for staleness, not judged),
 *   unread: [{ file, spec }] computed dynamic imports it could not follow.
 */
export function createResolver(appDir) {
  const cfg = compilerConfig(appDir);
  const mods = new Map();
  const mod = (file) => {
    if (!mods.has(file)) {
      let src = "";
      try {
        src = readFileSync(file, "utf8");
      } catch {}
      mods.set(file, { src, ...parseModule(src) });
    }
    return mods.get(file);
  };
  const res = (spec, from) => resolveSpecifier(spec, from, appDir, cfg);

  /** Where `name` exported by `file` is defined: [{ file, barrels }] (a barrel only re-exports it). */
  function defining(file, name, barrels, seen = new Set(), trace = {}) {
    const key = `${file}\0${name}`;
    if (seen.has(key)) return [];
    seen.add(key);
    const m = mod(file);
    if (name === "*" || m.local.has(name)) return [file];
    for (const r of m.reexports) {
      if (r.star || !r.map.has(name)) continue;
      const target = res(r.spec, file);
      if (!target) return [];
      barrels.add(file);
      const orig = r.map.get(name);
      if (orig !== "*") trace.name = orig;
      return orig === "*" ? [target] : defining(target, orig, barrels, seen, trace);
    }
    const found = [];
    for (const r of m.reexports.filter((x) => x.star)) {
      const target = res(r.spec, file);
      if (!target) continue;
      const sub = new Set();
      const hit = defining(target, name, sub, seen, trace);
      if (hit.length) {
        barrels.add(file);
        for (const b of sub) barrels.add(b);
        found.push(...hit);
        break;
      }
    }
    // A name the file neither defines nor re-exports visibly (a pattern this reader misses): judge the file itself.
    return found.length ? found : [file];
  }

  function walk(entry, maxDepth = MAX_DEPTH) {
    const files = new Map([[entry, { depth: 0, via: null }]]);
    const barrels = new Set();
    const unread = [];
    const queue = [entry];
    while (queue.length) {
      const file = queue.shift();
      const { depth } = files.get(file);
      const m = mod(file);
      for (const spec of m.unread) unread.push({ file, spec });
      if (depth >= maxDepth) continue;
      // a file's own `export … from` hands a name on, it renders nothing: only the hop through a barrel follows those
      for (const imp of m.imports) {
        const target = res(imp.spec, file);
        if (!target) continue;
        const targets = imp.names === "*" ? [target] : [...imp.names].flatMap((n) => defining(target, n, barrels));
        for (const t of targets) {
          if (files.has(t)) continue;
          files.set(t, { depth: depth + 1, via: file });
          queue.push(t);
        }
      }
    }
    return { files, barrels, unread };
  }

  /**
   * Where the name `local`, imported by `file`, is defined, whatever the depth from any page (#341): { file, name, barrels }
   * (`name` is the exported name in the defining file, after re-export renames), or null (a package, not imported).
   */
  function definitionOf(file, local) {
    const b = mod(file).bindings.get(local);
    if (!b) return null;
    const target = res(b.spec, file);
    if (!target) return null;
    const barrels = new Set();
    const trace = { name: b.orig };
    const [def] = defining(target, b.orig, barrels, new Set(), trace);
    return def ? { file: def, name: trace.name, barrels: [...barrels] } : null;
  }

  return { cfg, walk, definitionOf, read: (f) => mod(f).src };
}

/** The route's own layout.tsx / template.tsx files, from the page's folder up to the app router root (`app/` or `src/app/`). */
export function routeLayouts(pageFile, appDir) {
  const appRoot = [join(appDir, "src", "app"), join(appDir, "app")].find((d) => pageFile === d || pageFile.startsWith(d + sep)) || appDir;
  const out = [];
  let dir = dirname(pageFile);
  while (!posix(relative(appDir, dir)).startsWith("..")) {
    for (const name of ["layout", "template"]) {
      const f = asFile(join(dir, name));
      if (f && f !== pageFile) out.push(f);
    }
    if (dir === appRoot || dir === appDir) break;
    dir = dirname(dir);
  }
  return out;
}
