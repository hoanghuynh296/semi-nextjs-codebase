#!/usr/bin/env node
// /semi-check static & structural analyzer for existing web projects (including multi-app monorepos). Zero external deps.
// It changes no source file: it prints a short summary and writes every issue to semi-check.md, which /semi-check works
// from (deleted again once an audit finds nothing).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { HARD, RATCHET, isSkipped, loadConfig, scan as runSemiLintScan, skipReasons } from "./vendor/semi-lint.mjs";
import { analyse } from "./vendor/classes.mjs";
import { detectTheme, migrateSource } from "./vendor/codemod.mjs";
import { findGlobalsCss, missingFonts, readBrand, readLookState, semiFonts } from "../../semi-new-app/scripts/setup.mjs";
import { findSemiGate } from "../../semi-new-app/scripts/gate.mjs";
import { compilerConfigFiles, createResolver, routeLayouts } from "./resolve.mjs";

export const REPORT_FILE = "semi-check.md";
/** The order /semi-check works in; each phase leaves the app building. */
export const PHASES = ["foundation", "tokens", "lint", "structure"];

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_TOKENS_PATH = resolve(__dirname, "../../../../tokens/tokens.json");
const VENDOR_TOKENS_PATH = resolve(__dirname, "./vendor/tokens.json");
const TOKENS_PATH = existsSync(REPO_TOKENS_PATH) ? REPO_TOKENS_PATH : VENDOR_TOKENS_PATH;
const TOKENS = existsSync(TOKENS_PATH) ? JSON.parse(readFileSync(TOKENS_PATH, "utf8")) : { color: {} };

function hexToRgb(hex) {
  const h = hex.replace("#", "").trim();
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  if (full.length !== 6) return null;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PALETTE = [];
for (const [group, entries] of Object.entries(TOKENS)) {
  if (group.startsWith("$") || typeof entries !== "object" || !entries) continue;
  for (const [name, raw] of Object.entries(entries)) {
    const hex = typeof raw === "string" ? raw : (raw?.dark || raw?.value);
    if (typeof hex === "string" && hex.startsWith("#")) {
      const rgb = hexToRgb(hex);
      if (rgb) PALETTE.push({ name: name.replace(/^color-/, ""), hex, rgb });
    }
  }
}

function nearestToken(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb || !PALETTE.length) return null;
  let best = null;
  let bestDist = Infinity;
  for (const entry of PALETTE) {
    const d =
      (rgb[0] - entry.rgb[0]) ** 2 +
      (rgb[1] - entry.rgb[1]) ** 2 +
      (rgb[2] - entry.rgb[2]) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = entry;
    }
  }
  return best ? { token: best.name, tokenHex: best.hex, distance: Math.round(Math.sqrt(bestDist)) } : null;
}

const SEMI_COMPONENT_MAP = [
  { pattern: /^(appshell|dashboardlayout|shell)$/i, semi: "AppShell (@semi/ui)" },
  { pattern: /^(mobiletabbar|bottomnav|bottombar)$/i, semi: "MobileTabBar (@semi/ui)" },
  { pattern: /^(pagetitle|pageheader|pagetabstitle)$/i, semi: "PageTitle / TextTabs (@semi/ui)" },
  { pattern: /^(subpagetoolbar|toolbar|filterbar)$/i, semi: "StickyContextBar / SubpageToolbar (@semi/ui)" },
  { pattern: /^(kpicard|kpi|statcard|metriccard)$/i, semi: "KpiCard (@semi/ui)" },
  { pattern: /^(modal|dialog)$/i, semi: "Modal (@semi/ui)" },
  { pattern: /^(ui|primitives)$/i, semi: "Direct @semi/ui + @semi/ui/styles imports (remove wrapper barrel)" },
  { pattern: /^(icon|icons|svgicon|appicon)$/i, semi: "Icon / IconTile (@semi/ui)" },
  { pattern: /^(chip|tag|filterchip)$/i, semi: "Chip / NewTag / CountBadge (@semi/ui)" },
  { pattern: /^(pill|pills|segmented|tabs|tabbar)$/i, semi: "PillTabs / SegmentedControl / TextTabs (@semi/ui)" },
  { pattern: /^(select|customselect|dropdown)$/i, semi: "CustomSelect (@semi/ui)" },
  { pattern: /^(combobox|customcombobox|autocomplete)$/i, semi: "CustomCombobox (@semi/ui)" },
  { pattern: /^(numberinput|numericinput|stepper)$/i, semi: "NumberInput (@semi/ui)" },
  { pattern: /^(numpad|numpadpopup)$/i, semi: "NumPadPopup (@semi/ui)" },
  { pattern: /^(datepicker|dateinput|calendar)$/i, semi: "DatePicker (@semi/ui)" },
  { pattern: /^(search|searchinput|searchbar|searchbox)$/i, semi: "SearchInput (@semi/ui)" },
  { pattern: /^(pagination|pager)$/i, semi: "Pagination (@semi/ui)" },
  { pattern: /^(sidepanel|sidebar|drawer)$/i, semi: "SidePanel / AppShell (@semi/ui)" },
  { pattern: /^(skeleton|shimmer|loading|loader|spinner)$/i, semi: "Skeleton / PageSkeleton (@semi/ui)" },
  { pattern: /^(refreshbutton|reloadbutton)$/i, semi: "RefreshButton (@semi/ui)" },
  { pattern: /^(pageactions|headeractions|toolbaractions)$/i, semi: "PageActions (@semi/ui)" },
  { pattern: /^(appheader|header|navbar|topbar)$/i, semi: "AppHeader (@semi/ui)" },
  { pattern: /^(confirm|confirmdialog|confirmmodal|alertdialog)$/i, semi: "confirmDialog + ConfirmHost (@semi/ui)" },
  { pattern: /^(externallink|outlink)$/i, semi: "ExternalLink (@semi/ui)" },
  { pattern: /^(markdown|mdrenderer)$/i, semi: "Markdown (@semi/ui)" },
  { pattern: /^(button|btn|iconbutton)$/i, semi: "Button / BTN_SUBTLE / BTN_PRIMARY / BTN_INVERSE (@semi/ui)" },
  { pattern: /^(card|panel|surface)$/i, semi: "CARD / CARD_HOVER (@semi/ui/styles)" },
];

/** Names a file imports from @semi/ui or @semi/ui/styles. */
function semiImports(src) {
  const names = new Set();
  for (const m of src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']@semi\/ui(?:\/styles)?["']/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
      if (name) names.add(name);
    }
  }
  return names;
}

/** The 1.6.0 tool page test on page.tsx alone (#16): kept as it was for the 1.6.0 findings. */
const legacyIsToolPage = (src) => /\bAppHeader\b/.test(src) && /<canvas\b|\bCanvas\b|\bVIEWPORT_[A-Z_]+|\bviewport\b/i.test(src);
/**
 * A tool file: AppHeader and a canvas / viewport in the same file (#16, #285): `<canvas>`, a `<…Canvas>` /
 * `<…Viewport…>` element (`<CanvasEditor`, `<Viewport3D`) or `VIEWPORT_*`. A bare `viewport` word counts only in the
 * page itself, never Next's viewport API (`export const viewport` / `generateViewport`, `import type { Viewport } from
 * "next"`, a `: Viewport` / `satisfies Viewport` type): a root layout has one in every app. For the page, its AppHeader
 * may sit in a file the page renders directly (`<ToolHeader />` next to `<Viewport3D />`).
 */
const CANVAS_RX = /<\w*(?:canvas|Canvas|Viewport)\w*\b|\bCanvas\b|\bVIEWPORT_[A-Z_]+/;
const stripNextViewport = (src) =>
  src
    .replace(/\bexport\s+(?:const|let|async\s+function|function)\s+(?:viewport|generateViewport)\b/g, "")
    .replace(/\bimport\s+(?:type\s+)?\{[^}]*\}\s*from\s*["']next["']/g, "")
    .replace(/(?::|\bsatisfies)\s*(?:Promise<\s*)?Viewport\b/g, "");
const isToolFile = (src, { page = false, header = false } = {}) => {
  if (!header && !/\bAppHeader\b/.test(src)) return false;
  if (CANVAS_RX.test(src)) return true;
  return page && /\bviewport\b/i.test(stripNextViewport(src));
};
/** The page anatomy that carries a list's search / filters / actions (#115, #139). */
const TOOLBAR_RX = /\b(SubpageToolbar|StickyContextBar|STICKY_TOOLBAR)\b/;
/** The 1.6.0 verdict on the page file alone: such a page is flagged and blocking, whatever the new rules say (#285). */
const legacyIsListPage = (src) => !legacyIsToolPage(src) && /\.map\(/.test(src) && /<(?:table|Table|DataTable|ul|ol|Card|Item)\b|\bgrid\b|\bgrid-cols-|\bCARD\b/.test(src);
/**
 * A navigation file by its name (a menu, a sidebar, a header, tabs): its mapped links are no list of records (#285).
 * A file holding `<DataTable … rows=` is a list view whatever its name (`ProductTabs.tsx`).
 */
const isNavFile = (abs, src) =>
  /(?:nav|menu|sidebar|header|footer|breadcrumbs?|tabbar|tabs)(?:\.[jt]sx?)$/i.test(basename(abs)) && !DATA_TABLE_RX.test(src);
/** The [start, end) spans of the `<nav>` / `role="navigation"` elements of a file. */
function navSpans(src) {
  const spans = [];
  for (const m of src.matchAll(/<(nav)\b|<(\w+)\b[^<>]*?\brole=\{?["']navigation["']/g)) {
    const tag = m[1] || m[2];
    const rx = new RegExp(String.raw`<${tag}\b(?![^<>]*/>)|</${tag}\s*>`, "g");
    rx.lastIndex = m.index + 1;
    let depth = 1;
    let end = src.length;
    for (let x; (x = rx.exec(src)); ) {
      depth += x[0][1] === "/" ? -1 : 1;
      if (depth === 0) {
        end = rx.lastIndex;
        break;
      }
    }
    spans.push([m.index, end]);
  }
  return spans;
}
/** listLine of a reached file, not counting a list mapped inside its `<nav>` (a pagination `<nav>` next to it is no nav list). */
function listLineOutsideNav(src) {
  const spans = navSpans(src);
  return listLine(src, (i) => spans.some(([a, b]) => i > a && i < b));
}

const DATA_TABLE_RX = /<DataTable\b(?:=>|[^>])*?\brows=/;
// a list container: a table, a list, a card grid (a grid with columns, not a centring `grid place-items-center`)
const LIST_BOX_RX = /<(?:table|Table|DataTable|ul|ol|CardGrid|ItemGroup)\b|\bgrid-cols-|\bgrid-template-columns\b|\bauto-(?:fill|fit)\b/;
// what a list maps each item to: a row, a list item, a card / item / tile component
const LIST_ITEM = String.raw`<(?:tr|li|TableRow|Card|Item|[A-Z]\w*(?:Card|Item|Row|Tile))\b|<\w+[^>]*\bclassName=\{?\s*(?:cn\()?CARD(?:_HOVER)?\b`;
// the callback of a .map( returns that element: `(r) => <tr`, `r => (<li`, `(r, i) => { …; return (<Card`
const MAP_TO_ITEM_RX = new RegExp(
  String.raw`^\.map\(\s*(?:async\s+)?(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[\w$]+)\s*(?::[^=]*)?=>\s*(?:\(\s*)?(?:${LIST_ITEM}|\{(?:[^{}]|\{[^{}]*\}){0,600}?return\s*\(?\s*(?:${LIST_ITEM}))`,
);

/**
 * Line (1-based) where a file renders a list: `<DataTable … rows=`, or a `.map(` whose callback renders a row, a list
 * item or a card inside a table / list / card grid. 0 when it renders none.
 */
export function listLine(src, skip = () => false) {
  const at = (index) => src.slice(0, index).split("\n").length;
  const dt = src.match(DATA_TABLE_RX);
  if (dt) return at(dt.index);
  if (!LIST_BOX_RX.test(src)) return 0;
  for (const m of src.matchAll(/\.map\(/g)) if (!skip(m.index) && MAP_TO_ITEM_RX.test(src.slice(m.index, m.index + 800))) return at(m.index);
  return 0;
}

/**
 * A detail route shows one record: the last segment is a parameter (`orders/[id]/page.tsx`) AND the parent folder is a
 * route of its own (`orders/page.tsx`, the list it opens from). A table of its lines is part of the record, not a list
 * people search and filter (§4d); its header is #304's `detail-header`. `shop/[category]/page.tsx` with no
 * `shop/page.tsx` is a list route. Only for findings new in 1.x: a 1.6.0 finding is never dropped (#285).
 */
export function isDetailRoute(abs) {
  if (!/(?:^|[\\/])\[[^\].\\/]+\][\\/]page\.tsx$/.test(abs)) return false;
  const parent = dirname(dirname(abs));
  return ["page.tsx", "page.jsx", "page.js"].some((f) => existsSync(join(parent, f)));
}

/**
 * A file that renders a list or grid of items, so the page needs a SubpageToolbar / StickyContextBar.
 * A tool page (AppHeader with a canvas / viewport) is not one, whatever it maps (#16).
 */
export function isListPage(src) {
  return !isToolFile(src, { page: true }) && listLine(src) > 0;
}

const UI_LIBS = [
  ["@mui/material", "Material UI (MUI)"],
  ["antd", "Ant Design"],
  ["@chakra-ui/react", "Chakra UI"],
  ["@mantine/core", "Mantine"],
  ["@radix-ui/react-dialog", "Radix UI / shadcn"],
  ["@headlessui/react", "Headless UI"],
  ["styled-components", "styled-components"],
  ["@emotion/react", "Emotion CSS-in-JS"],
  ["lucide-react", "lucide-react icons"],
  ["@heroicons/react", "Heroicons"],
  ["react-icons", "react-icons"],
];

function walkCode(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".next", "out", "dist", "build", ".git", "venv", ".venv"].includes(name) || name.startsWith(".")) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkCode(p, out);
    else if (/\.(tsx?|jsx?|mjs|css)$/.test(name) && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** Folders git ignores under root (absolute, no trailing slash), or an empty set outside a git work tree. */
function gitIgnoredDirs(root) {
  const r = spawnSync("git", ["-C", root, "ls-files", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" });
  if (r.status !== 0 || !r.stdout) return new Set();
  return new Set(r.stdout.split("\n").filter((l) => l.endsWith("/")).map((l) => resolve(root, l.slice(0, -1))));
}

/**
 * Discover all Next.js / React frontend packages under rawCwd (up to depth 4). Skips what the repository does not ship:
 * folders git ignores (scratch copies, cloned data) and nested repositories (their own .git: submodules, vendored
 * editors), each listed in `skipped`, unless a path in `include` asks for it. Returns the app dirs, with `.skipped`.
 */
export function discoverFrontendApps(rawCwd = process.cwd(), { include = [] } = {}) {
  const root = resolve(rawCwd);
  const found = [];
  const skipped = [];
  const ignored = gitIgnoredDirs(root);
  const included = include.map((d) => resolve(root, d));
  const isIncluded = (dir) => included.some((d) => dir === d || dir.startsWith(d + sep) || d.startsWith(dir + sep));

  function search(dir, depth) {
    if (depth > 4 || !existsSync(dir)) return;
    if (dir !== root && !isIncluded(dir)) {
      if (ignored.has(dir)) return skipped.push({ dir: relative(root, dir), reason: "git-ignored" });
      if (existsSync(join(dir, ".git"))) return skipped.push({ dir: relative(root, dir), reason: "nested-repo" });
    }
    const pkgPath = join(dir, "package.json");
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        if (deps.next || deps.react) {
          found.push(dir);
          return; // don't recurse inside an app's own subdirs
        }
      } catch {
        // ignore
      }
    }
    for (const name of readdirSync(dir)) {
      if (["node_modules", ".next", "out", "dist", "build", ".git", "venv", ".venv", "backend"].includes(name) || name.startsWith(".")) {
        continue;
      }
      const sub = join(dir, name);
      try {
        if (statSync(sub).isDirectory()) search(sub, depth + 1);
      } catch {
        // ignore
      }
    }
  }

  search(root, 0);
  // Only the skipped folders that hold an app are worth a line.
  found.skipped = skipped.filter((x) => hasApp(join(root, x.dir)));
  return found;
}

/** Whether a folder holds a Next.js / React package within depth 3 (for the "skipped" lines). */
function hasApp(dir, depth = 0) {
  if (depth > 3 || !existsSync(dir)) return false;
  try {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    if ({ ...pkg.dependencies, ...pkg.devDependencies }.next || { ...pkg.dependencies, ...pkg.devDependencies }.react) return true;
  } catch {
    // no package.json
  }
  try {
    return readdirSync(dir).some((n) => !["node_modules", ".git", ".next", "dist", "build", "out"].includes(n) && statSync(join(dir, n)).isDirectory() && hasApp(join(dir, n), depth + 1));
  } catch {
    return false;
  }
}

/** The dirs and files the audit reads in one app (semi-lint.json "scan" when present). */
export function scanTargets(cwd) {
  const cfg = loadConfig(cwd);
  const dirs = cfg._found
    ? cfg.scan.filter((d) => existsSync(join(cwd, d)))
    : ["src/app", "src/components", "src/pages", "src/modules", "app", "components", "pages", "modules"].filter(
        (d, idx, arr) => existsSync(join(cwd, d)) && !arr.slice(0, idx).some((prev) => d.startsWith(prev + "/")),
      );
  const files = [...new Set((dirs.length ? dirs.map((d) => join(cwd, d)) : [cwd]).flatMap((d) => walkCode(d, [])))].sort();
  return { cfg, scanDirs: dirs, files };
}

const isRoutePage = (rel) => /(?:^|\/)page\.tsx$/.test(rel);

/**
 * What each route page renders (#285): the page and the local files it imports (depth ≤ 3, resolve.mjs), plus its
 * route's layout.tsx / template.tsx and what they import ("chrome": a header or a URL hook there counts for the page,
 * a nav there does not make it a list page). A file that 3 pages or more AND more than half of the pages reach is
 * shared (a menu, a page frame): it neither makes a page a list page nor gives it a toolbar. A `<DataTable … rows=`
 * view is never shared.
 */
export function pageGraph(cwd, pageFiles) {
  const resolver = createResolver(cwd);
  const pages = pageFiles.map((abs) => {
    const own = resolver.walk(abs);
    const layouts = routeLayouts(abs, cwd);
    // the layouts of the page's own route segments, up to (not including) the root layout / template in app/: only
    // these can give the page its toolbar (a toolbar in the root layout would clear every page of the app)
    const segmentLayouts = layouts.filter((l) => dirname(l).split(sep).pop() !== "app" && dirname(l) !== cwd);
    const chrome = new Map();
    const segmentChrome = new Set();
    const barrels = new Set(own.barrels);
    const unread = [...own.unread];
    for (const l of layouts) {
      const w = resolver.walk(l);
      for (const [f, info] of w.files) {
        if (!chrome.has(f)) chrome.set(f, info);
        if (segmentLayouts.includes(l)) segmentChrome.add(f);
      }
      w.barrels.forEach((b) => barrels.add(b));
      unread.push(...w.unread);
    }
    return { abs, rel: relative(cwd, abs).split(sep).join("/"), files: own.files, chrome, segmentChrome, layouts, segmentLayouts, barrels, unread };
  });
  const reach = new Map();
  for (const p of pages) for (const f of p.files.keys()) if (f !== p.abs) reach.set(f, (reach.get(f) || 0) + 1);
  // shared: reached by 3 pages or more AND by more than half of them; a file holding `<DataTable … rows=` is a list
  // view, never shared chrome (two list pages on one view are both list pages)
  const shared = new Set([...reach].filter(([f, n]) => n >= 3 && n > pages.length / 2 && !DATA_TABLE_RX.test(resolver.read(f))).map(([f]) => f));
  const all = new Set(pages.flatMap((p) => [...p.files.keys(), ...p.chrome.keys(), ...p.barrels]));
  return { pages, shared, all, read: resolver.read };
}

/** Hash of everything the audit reads, so /semi-check can tell whether semi-check.md is still current. */
export function fingerprint(cwd) {
  const h = createHash("sha1");
  const { files } = scanTargets(cwd);
  // the files a page renders outside the scan dirs (a view in components/ with "scan": ["app"]) count too (#285)
  const reached = pageGraph(cwd, files.filter((p) => isRoutePage(relative(cwd, p).split(sep).join("/")))).all;
  // and the tsconfig `extends` parents the resolver reads (a `paths` change there moves what a page reaches)
  const rels = [...new Set([...files, ...reached, ...compilerConfigFiles(cwd)])].map((p) => relative(cwd, p)).sort();
  for (const f of ["package.json", "semi-lint.json", "tsconfig.json", "jsconfig.json", "node_modules/@semi/ui/package.json", ...rels]) {
    const p = join(cwd, f);
    if (existsSync(p)) h.update(f).update("\0").update(readFileSync(p)).update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

/** The plugin's own version: an app on an older @semi/ui is checked against rules it does not have yet. */
const PLUGIN_VERSION = (() => {
  for (const p of ["../../../plugin.json", "../../../.claude-plugin/plugin.json"]) {
    try {
      return JSON.parse(readFileSync(resolve(__dirname, p), "utf8")).version || null;
    } catch {}
  }
  return null;
})();
export function compareVersions(a, b) {
  const pa = String(a).split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}
/**
 * The app's own @semi/ui: only when its package.json declares @semi/ui itself, read from its own node_modules, else
 * the tag it pins (`#v1.6.0`). Never a copy a brand kit brings (a kit that pins an older @semi/ui is not the app's,
 * and /semi-sync could never clear it) nor one hoisted from another app of the monorepo (#285).
 */
export function installedVersion(cwd, deps) {
  const spec = deps?.["@semi/ui"];
  if (!spec) return null;
  try {
    return JSON.parse(readFileSync(join(cwd, "node_modules/@semi/ui/package.json"), "utf8")).version || null;
  } catch {
    return String(spec).match(/#v?(\d+\.\d+\.\d+)/)?.[1] || null;
  }
}

export function auditSingleApp(cwd) {
  const pkgPath = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const nextVersion = deps.next || null;
  const reactVersion = deps.react || null;
  const twVersion = deps.tailwindcss || null;
  const isTailwindV4 = twVersion ? /^[\^~]?4/.test(twVersion) || twVersion === "latest" : false;
  const hasSemiUi = Boolean(deps["@semi/ui"]);

  const detectedLibs = UI_LIBS.filter(([k]) => Boolean(deps[k])).map(([k, label]) => ({ pkg: k, label, version: deps[k] }));
  if (existsSync(join(cwd, "components.json"))) {
    detectedLibs.push({ pkg: "components.json", label: "shadcn/ui", version: "local" });
  }

  const { cfg: lintCfg, scanDirs, files: allFiles } = scanTargets(cwd);
  const tsFiles = allFiles.filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f));
  const pageFiles = tsFiles.filter((f) => isRoutePage(relative(cwd, f).split(sep).join("/")));

  const hexCounts = new Map();
  const physicalCounts = new Map();
  let totalPhysical = 0;
  const semanticCounts = new Map();
  let totalSemantic = 0;
  // Literal colours come from the same class-token analysis semi-lint runs (vendor/classes.mjs), so they never disagree.
  const inventoryFiles = [];
  const SEMANTIC_RX =
    /\b((?:bg|from|via|to)-(?:canvas|app|panel|field|field-focus|raised|raised-2|card|card-field|primary|primary-hover|secondary|secondary-hover|new-tag|item-hover|item-selected|item-checked|subtle-button|inverted|inverted-hover|overlay|(?:danger|success|warning|info)-(?:bg|border|solid))|text-(?:strong|body|muted|faint|on-primary|on-secondary|on-new-tag|on-inverted|danger-fg|success-fg|warning-fg|info-fg|tone-[a-z]+)|(?:border|divide)-(?:line|divider|line-hover|outline-line|field-line|field-line-focus|control-line)|(?:ring|outline)-focus|decoration-primary)\b/g;

  const CHROMATIC_TONAL_RX = /\b(?:(?:hover:|active:)?(?:bg|border)|divide|ring|text)-(amber|yellow|orange|red|rose|pink|fuchsia|purple|violet|indigo|blue|sky|cyan|teal|emerald|green)-(?:50|100|200|300|600|700|800|900)\b/g;
  const tonalCounts = new Map();
  let totalTonal = 0;
  const tonalFilesByColor = new Map();

  let vnStringHits = 0;
  let enStringHits = 0;
  const importUsage = new Map();

  // Structural checks
  let usesAppShell = false;
  let legacySidebarFile = null;
  let paginationPagesCount = 0;
  let usesKpiCard = false;
  let customKpiCardFile = null;
  const wrapperFiles = [];
  const tablePages = [];
  const standIns = [];
  const sources = [];

  for (const file of allFiles) {
    const text = readFileSync(file, "utf8");
    const rel = relative(cwd, file).split(sep).join("/");
    sources.push({ rel, src: text, css: file.endsWith(".css") });
    // Detect sales-hub-style 1.0 stand-ins: semi-pending-*.css, */components/semi-pending/*, and TODO(semi-pending)
    if (/(?:^|\/)semi-pending-[^/]+\.css$/.test(rel)) {
      standIns.push({ file: rel, kind: "css", detail: "file CSS stand-in tạm (semi-pending-*.css)" });
    } else if (/(?:^|\/)components\/semi-pending\//.test(rel)) {
      standIns.push({ file: rel, kind: "component", detail: "component stand-in tạm (components/semi-pending/*)" });
    } else {
      const pendingTodos = (text.match(/TODO\(\s*semi-pending\s*\)/g) || []).length;
      if (pendingTodos > 0) standIns.push({ file: rel, kind: "todo", count: pendingTodos, detail: `TODO(semi-pending) ×${pendingTodos}` });
    }
    const hexMatches = text.match(/#[0-9a-fA-F]{6}\b/g) || [];
    for (const h of hexMatches) {
      const upper = h.toUpperCase();
      hexCounts.set(upper, (hexCounts.get(upper) || 0) + 1);
    }
    const findings = analyse(text, { css: file.endsWith(".css") });
    for (const f of findings) {
      if (f.rule !== "no-literal-palette") continue;
      physicalCounts.set(f.token, (physicalCounts.get(f.token) || 0) + 1);
      totalPhysical++;
    }
    const byRule = {};
    for (const f of findings) byRule[f.rule] = (byRule[f.rule] || 0) + 1;
    const semanticHere = (text.match(SEMANTIC_RX) || []).length;
    if (findings.length || semanticHere) inventoryFiles.push({ file: rel, findings: byRule, total: findings.length, semantic: semanticHere });
    const semMatches = text.match(SEMANTIC_RX) || [];
    for (const s of semMatches) {
      semanticCounts.set(s, (semanticCounts.get(s) || 0) + 1);
      totalSemantic++;
    }
    for (const match of text.matchAll(CHROMATIC_TONAL_RX)) {
      const t = match[0];
      const color = match[1];
      tonalCounts.set(t, (tonalCounts.get(t) || 0) + 1);
      totalTonal++;
      if (!tonalFilesByColor.has(color)) tonalFilesByColor.set(color, new Set());
      tonalFilesByColor.get(color).add(rel);
    }
    if (/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(text)) {
      vnStringHits++;
    } else {
      enStringHits++;
    }
    const imps = text.matchAll(/from\s+["']([^"']+)["']/g);
    for (const m of imps) {
      const spec = m[1];
      const base = basename(spec).replace(/\.(tsx?|jsx?)$/, "");
      importUsage.set(base, (importUsage.get(base) || 0) + 1);
    }

    if (/\b(AppShell|AppHeader)\b/.test(text)) usesAppShell = true; // AppHeader: the Semi frame of tool apps
    if (/<aside[^>]*\b(border-r|-translate-x-full)\b/.test(text)) legacySidebarFile = rel;
    if (/\bPagination\b/.test(text)) paginationPagesCount++;
    if (/\bKpiCard\b/.test(text)) usesKpiCard = true;
    if (/function\s+KPICard\b/.test(text)) customKpiCardFile = rel;
    if (/export\s+function\s+(PageHeader|Select|Modal|Input|Textarea|Button|EmptyState)\b/.test(text)) {
      wrapperFiles.push(rel);
    }
    if (/<table\b/.test(text)) {
      tablePages.push(rel);
    }
  }

  const topHexColours = [...hexCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([hex, count]) => ({ hex, count, nearest: nearestToken(hex) }));

  const topPhysicalColours = [...physicalCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cls, count]) => ({ cls, count }));
  const topSemanticTokens = [...semanticCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cls, count]) => ({ cls, count }));
  const semanticAdoptionRate =
    totalPhysical + totalSemantic > 0
      ? Math.round((totalSemantic / (totalPhysical + totalSemantic)) * 1000) / 10
      : 100;

  const duplicateComponents = [];
  for (const file of tsFiles) {
    const rel = relative(cwd, file).split(sep).join("/");
    const stem = basename(file, extname(file));
    const src = readFileSync(file, "utf8");
    // A duplicate defines its own component. A file that imports the @semi/ui component it is named like composes it
    // (Header.tsx rendering <AppHeader> with the page's buttons), so it is not a copy (#16).
    if (!/export\s+(?:default\s+)?(?:function|const)\s+[A-Z]/.test(src) || !/<[A-Za-z]/.test(src)) continue;
    const fromSemi = semiImports(src);
    for (const item of SEMI_COMPONENT_MAP) {
      if (item.pattern.test(stem)) {
        if ((item.semi.match(/[A-Za-z_]+/g) || []).some((n) => fromSemi.has(n))) break;
        const lines = src.split(/\r?\n/).length;
        duplicateComponents.push({
          file: rel,
          name: stem,
          lines,
          importsCount: importUsage.get(stem) || 0,
          semiEquivalent: item.semi,
        });
        break;
      }
    }
  }
  duplicateComponents.sort((a, b) => b.importsCount - a.importsCount);

  // Route pages, judged on what they render (#285): a thin page.tsx that renders <OrdersView /> has its list there.
  // A list page has a StickyContextBar or SubpageToolbar (#115, #139), in the page, a file it renders or its layout.
  // The 1.6.0 verdict (page.tsx alone) is kept as a floor: a page it flagged stays flagged and blocking, whatever the
  // new exemptions (detail route, tool file, shared file, toolbar in a reached file) say; only the page itself or the
  // layout / template files of its own route segments (not the root layout) clear it.
  const graph = pageGraph(cwd, pageFiles);
  const relOf = (abs) => relative(cwd, abs).split(sep).join("/");
  const pages = graph.pages.map((p) => {
    const rendered = [...p.files.keys()];
    // the page and the files only it (or a few pages) renders; shared chrome neither makes a list nor clears one
    const own = rendered.filter((f) => f === p.abs || !graph.shared.has(f));
    const chrome = [...p.chrome.keys()].filter((f) => !graph.shared.has(f));
    // the page's header: AppHeader in the page or in a file it renders directly (not a layout, not shared)
    const header = own.some((f) => (f === p.abs || p.files.get(f).depth === 1) && /\bAppHeader\b/.test(graph.read(f)));
    const tool = [...own, ...chrome].some((f) => (f === p.abs ? isToolFile(graph.read(f), { page: true, header }) : isToolFile(graph.read(f))));
    let list = null;
    if (!isDetailRoute(p.abs) && !tool)
      for (const f of own) {
        if (f !== p.abs && (p.chrome.has(f) || isNavFile(f, graph.read(f)))) continue;
        const line = f === p.abs ? listLine(graph.read(f)) : listLineOutsideNav(graph.read(f));
        if (line) {
          list = { file: relOf(f), line };
          break;
        }
      }
    // the toolbar: in the page, a non-shared file it renders, or its route segments' layouts (not the root layout)
    const tb = [...new Set([...own, ...chrome.filter((f) => p.segmentChrome.has(f))])].find((f) => TOOLBAR_RX.test(graph.read(f)));
    const pageSrc = graph.read(p.abs);
    const legacyList = legacyIsListPage(pageSrc);
    // the 1.6.0 finding: page.tsx alone maps a list and has no toolbar, and neither have its route segments' own
    // layout / template files (the root layout does not count)
    const legacy = legacyList && ![p.abs, ...p.segmentLayouts].some((f) => TOOLBAR_RX.test(graph.read(f)));
    if (legacy && !list) list = { file: p.rel, line: listLine(pageSrc) || 0 };
    return {
      file: p.rel,
      files: rendered.length,
      list,
      toolbar: legacy ? null : tb ? relOf(tb) : null,
      // a finding 1.6.0 did not make is new and does not fail --ci in 1.x
      legacy,
      unread: p.unread.map((u) => `${relOf(u.file)} (${u.spec})`),
    };
  });
  const listPages = pages.filter((p) => p.list);
  const pagesWithoutToolbar = listPages.filter((p) => !p.toolbar);
  const toolbarPagesCount = listPages.length - pagesWithoutToolbar.length;
  // What the static audit cannot judge, said next to a clean result so it does not read as "the app follows Semi".
  const limits = [];
  const otherPages = tsFiles.map(relOf).filter((f) => /(?:^|\/)page\.(?:jsx|js)$/.test(f));
  if (otherPages.length) limits.push(`${otherPages.length} trang .jsx / .js (chỉ đọc page.tsx)`);
  const pagesRouter = tsFiles.map(relOf).filter((f) => /^(?:src\/)?pages\//.test(f));
  if (pagesRouter.length) limits.push(`thư mục pages/ (${pagesRouter.length} file: Pages Router / router khác không đánh giá cấu trúc)`);
  if (!pageFiles.length) limits.push("không có page.tsx: không đánh giá cấu trúc trang");
  const unread = [...new Set(pages.flatMap((p) => p.unread))];
  if (unread.length) limits.push(`màn hình nạp bằng import() tính lúc chạy (${unread.slice(0, 3).join(", ")}${unread.length > 3 ? ", …" : ""})`);

  const { hard, counts, hits, warnings } = runSemiLintScan(tsFiles, { ...lintCfg, scan: scanDirs }, cwd);
  // semi-lint warnings (#285): not issues and never in the --ci exit code, but listed in semi-check.md, so a clean
  // audit does not hide them.
  const warnRules = new Map();
  for (const w of warnings) {
    const r = warnRules.get(w.rule) || { rule: w.rule, count: 0, files: new Map(), message: w.message };
    r.count++;
    if (!r.files.has(w.file)) r.files.set(w.file, w.line);
    warnRules.set(w.rule, r);
  }
  const lintWarnings = {
    total: warnings.length,
    byRule: [...warnRules.values()]
      .sort((a, b) => b.count - a.count || a.rule.localeCompare(b.rule))
      .map((r) => ({ rule: r.rule, count: r.count, files: r.files.size, first: [...r.files].slice(0, 5).map(([f, l]) => `${f}:${l}`), message: r.message })),
  };
  const hardByRule = {};
  const hardByDir = {};
  for (const h of hard) {
    hardByRule[h.rule] = (hardByRule[h.rule] || 0) + 1;
    const topDir = h.file.split("/").slice(0, 2).join("/");
    hardByDir[topDir] = (hardByDir[topDir] || 0) + 1;
  }
  const ratchetByRule = {};
  for (const [rid, perFile] of Object.entries(counts)) {
    const sum = Object.values(perFile).reduce((a, b) => a + b, 0);
    if (sum > 0) ratchetByRule[rid] = sum;
  }

  const questions = [
    {
      id: "framework-versions",
      question: `Which version of Next.js and Tailwind CSS should we install in ${basename(cwd)} (currently next: ${nextVersion || "none"}, tailwindcss: ${twVersion || "none"})?`,
      options: [
        "(Recommended) Latest versions (next@latest + tailwindcss@latest)",
        ...(isTailwindV4 && nextVersion ? [`Keep current versions (next ${nextVersion}, tailwindcss ${twVersion})`] : []),
        "Specify custom Next.js / Tailwind CSS versions",
      ],
    },
  ];

  if (!usesAppShell || legacySidebarFile) {
    questions.push({
      id: "app-shell",
      question: `Layout shell (${legacySidebarFile || "layout.tsx"}) does not use @semi/ui's floating Bento AppShell + collapsible rail sidebar + MobileTabBar. Replace with AppShell?`,
      options: [
        "(Recommended) Replace layout with AppShell + RouteHeader + grouped sidebar sections + MobileTabBar",
        "Keep current layout shell",
      ],
    });
  }

  // Built from the same list pages as the subpage-toolbar issues (#285): one source for the verdict.
  if (wrapperFiles.length > 0 || pagesWithoutToolbar.length > 0) {
    questions.push({
      id: "page-headers-and-wrappers",
      question: `Found ${wrapperFiles.length ? `legacy UI wrapper file(s) (${wrapperFiles.join(", ")}) and ` : ""}${pagesWithoutToolbar.length}/${listPages.length} list pages without SubpageToolbar / StickyContextBar. Refactor to Semi page structure?`,
      options: [
        "(Recommended) Remove ui.tsx wrappers and standardize all pages on Page + PageTitle + StickyContextBar / SubpageToolbar + Modal + FIELD_INPUT",
        "Keep local ui.tsx wrappers and only fix lint errors",
      ],
    });
  }

  if (tablePages.length > 0) {
    questions.push({
      id: "tables-vs-bento-cards",
      question: `Found ${tablePages.length} view(s) using HTML <table> (${tablePages.slice(0, 4).join(", ")}) and ${paginationPagesCount} using <Pagination>. How should we style list views?`,
      options: [
        "(Recommended) Convert entity overview grids to Bento CARDs (with IconTile/STATUS_DOT), keep dense transactional tables inside CARD with <Pagination> + tabular-nums",
        "Convert all list views to Bento CARD grids",
        "Keep existing tables and only add <Pagination> + SubpageToolbar",
      ],
    });
  }

  if (detectedLibs.length > 0) {
    const names = detectedLibs.map((d) => d.label).join(", ");
    questions.push({
      id: "third-party-ui",
      question: `Detected existing UI/icon libraries (${names}). How should we handle them?`,
      options: [
        "(Recommended) Replace all usages with @semi/ui components and remove the old libraries",
        "Keep alongside @semi/ui for now and migrate screen-by-screen",
      ],
    });
  }

  const customHex = topHexColours.filter((c) => c.nearest && c.nearest.distance > 18);
  if (customHex.length > 0) {
    const sample = customHex.slice(0, 4).map((c) => `${c.hex} (${c.count}x)`).join(", ");
    questions.push({
      id: "brand-colours",
      question: `Found custom hex colours off the default Semi palette: ${sample}. How should we map them?`,
      options: [
        "(Recommended) Map to the nearest Semi surface/status/primary tokens",
        "Configure primary (and optional secondary) in brand.json via /semi-brand",
      ],
    });
  }

  if (totalPhysical > 0) {
    const topSample = topPhysicalColours.slice(0, 4).map((c) => `${c.cls} (${c.count}x)`).join(", ");
    questions.push({
      id: "semantic-tokens-codemod",
      question: `Found ${totalPhysical} literal colour classes (${topSample}) that break Dark/Light theme switching. Run automated codemod to migrate them to Semantic Tokens?`,
      options: [
        "(Recommended) Automatically map to Semantic Tokens (bg-panel, bg-field, text-strong, text-body, text-muted, border-line)",
        "Keep literal classes and record in semi-lint-baseline.json",
      ],
    });
  }

  if (totalTonal > 0) {
    questions.push({
      id: "tonal-matching-codemod",
      question: `Found ${totalTonal} chromatic tonal class usages (cards, callouts, alert banners, rows, buttons, badges, chips) across ${tonalFilesByColor.size} color families. How should they be adapted?`,
      options: [
        "(Recommended) Automatically adapt to Semi Dual-Theme Tone Matching (bg-<color>-500/10 border-<color>-500/20 text-tone-<color>, hover:bg-<color>-500/15)",
        "Convert to neutral gray surfaces (bg-field border-line text-muted)",
        "Keep existing classes as-is",
      ],
    });
  }

  // Migration inventory: every file with colour / size debt, grouped by module, plus a coverage figure. The refactor
  // plan is built from this (one module per PR) and "done" means zero findings, not a frozen baseline.
  const modules = {};
  for (const f of inventoryFiles) {
    const mod = f.file.split("/").slice(0, f.file.split("/").length > 2 ? 2 : 1).join("/");
    const m = (modules[mod] ||= { files: 0, debtFiles: 0, findings: 0, semantic: 0 });
    m.files++;
    if (f.total) m.debtFiles++;
    m.findings += f.total;
    m.semantic += f.semantic;
  }
  const debtTotal = inventoryFiles.reduce((n, f) => n + f.total, 0);
  const inventory = {
    generatedBy: "semi-audit",
    coverage: {
      semanticTokens: totalSemantic,
      findings: debtTotal,
      percent: totalSemantic + debtTotal ? Math.round((totalSemantic / (totalSemantic + debtTotal)) * 1000) / 10 : 100,
    },
    modules: Object.fromEntries(Object.entries(modules).sort((a, b) => b[1].findings - a[1].findings)),
    files: inventoryFiles.filter((f) => f.total).sort((a, b) => b.total - a.total),
  };

  // Every issue, one entry each, for semi-check.md and /semi-check, in the order /semi-check works:
  //   phase "foundation": install and wire Semi (kind "setup": fix.mjs foundation does it; "manual": by hand)
  //   phase "tokens":     kind "auto", the token codemod rewrites it
  //   phase "lint":       kind "manual", a rule hit no codemod can fix safely
  //   phase "structure":  kind "decision", fix or keep (semi-lint.json "keep"), the team decides
  // The app's own theme (dark-first apps are common): from what its page paints, the class count only as a last resort.
  // "unknown" previews the light mapping; fix.mjs then asks for --theme instead of guessing.
  const themeSources = [...sources];
  for (const f of [relative(cwd, findGlobalsCss(cwd)), "app/layout.tsx", "src/app/layout.tsx", "app/layout.jsx", "src/app/layout.jsx"]) {
    const rel = f.split(sep).join("/");
    if (existsSync(join(cwd, f)) && !themeSources.some((x) => x.rel === rel)) themeSources.push({ rel, p: rel, src: readFileSync(join(cwd, f), "utf8"), css: f.endsWith(".css") });
  }
  const theme = detectTheme(themeSources.map((x) => ({ p: x.p ?? x.rel, src: x.src, css: x.css })));
  const mode = theme.theme === "dark" ? "dark" : "light";
  const keep = lintCfg.keep || {};
  const kept = [];
  const issues = [];
  // extra: { where } (the file:line a page's finding lives in, when not the page itself), { warnOnly } (#285: new in
  // 1.x, reported but left out of the --ci / --verify exit code until 2.0).
  const decide = (check, file, what, fix, extra = {}) => {
    const k = keep[check];
    if (k && (!Array.isArray(k) || k.some((prefix) => (file || "").startsWith(prefix)))) return kept.push({ check, file, reason: Array.isArray(k) ? "" : String(k) });
    issues.push({ phase: "structure", kind: "decision", check, file, what, fix, ...extra });
  };
  const setup = (check, file, what, fix, kind = "setup", extra = {}) => issues.push({ phase: "foundation", kind, check, file, what, fix, ...extra });

  if (!hasSemiUi) setup("semi-ui", "package.json", "@semi/ui chưa được cài", "cài @semi/ui (giữ nguyên Next / Tailwind)");
  const semiUiVersion = installedVersion(cwd, deps);
  if (semiUiVersion && PLUGIN_VERSION && compareVersions(semiUiVersion, PLUGIN_VERSION) < 0)
    setup("semi-version", "package.json", `@semi/ui ${semiUiVersion} cũ hơn plugin ${PLUGIN_VERSION}: luật và kiểm tra của plugin là của bản mới`, "chạy /semi-sync (nâng @semi/ui, chạy migration)", "manual", { warnOnly: true });
  if (twVersion && !isTailwindV4) setup("tailwind-v4", "package.json", `Tailwind ${twVersion}, Semi cần v4`, "npx @tailwindcss/upgrade (công cụ chính thức), rồi kiểm tra giao diện", "manual");
  const nextConfig = ["next.config.ts", "next.config.mjs", "next.config.js"].find((f) => existsSync(join(cwd, f)));
  if (nextVersion && (!nextConfig || !readFileSync(join(cwd, nextConfig), "utf8").includes("@semi/ui")))
    setup("transpile", nextConfig || "next.config.ts", "chưa có @semi/ui trong transpilePackages", 'transpilePackages: ["@semi/ui"]');
  const cssPath = findGlobalsCss(cwd);
  const cssRel = relative(cwd, cssPath).split(sep).join("/");
  // Apps moving to Semi in stages (#184, docs/BRANDS.md "Migrating an app in stages") keep their own Tailwind build
  // and link Semi's CSS from a second file on the migrated routes only. That file must use the scoped entry: with
  // tokens.css / base.css next to its own `@import "tailwindcss"`, both builds write `@layer utilities` and the sheet
  // loaded later wins (AppShell's md: variants break, differently in dev and production).
  const cssFiles = sources.filter((s) => s.css);
  if (existsSync(cssPath) && !cssFiles.some((s) => s.rel === cssRel)) cssFiles.push({ rel: cssRel, src: readFileSync(cssPath, "utf8"), css: true });
  const TW_IMPORT = /@import\s+["']tailwindcss["']/;
  const SEMI_IMPORT = /@import\s+["'][^"']*@semi\/ui\/(?:tokens|base)\.css["']/;
  const SCOPED_IMPORT = /@import\s+["'][^"']*@semi\/ui\/scoped\.css["']/;
  const appBuilds = cssFiles.filter((s) => TW_IMPORT.test(s.src) && !SEMI_IMPORT.test(s.src) && !SCOPED_IMPORT.test(s.src));
  const semiSheets = cssFiles.filter((s) => s.rel !== cssRel && (SEMI_IMPORT.test(s.src) || SCOPED_IMPORT.test(s.src)));
  if (!semiSheets.length && (!existsSync(cssPath) || !readFileSync(cssPath, "utf8").includes("@semi/ui/tokens.css")))
    setup("semi-css", cssRel, "chưa import tokens.css + base.css của Semi", "khối semi-design-system trong globals.css (đổi giao diện: so ảnh trước / sau)");
  // A Semi sheet that an app build @imports is part of that one build (globals.css: `@import "tailwindcss";
  // @import "./semi.css";`), not a second build: follow the app builds' relative imports.
  const inAppBuild = new Set();
  const follow = (s) => {
    for (const m of s.src.matchAll(/@import\s+["'](\.{1,2}\/[^"']+\.css)["']/g)) {
      const rel = relative(cwd, join(cwd, dirname(s.rel), m[1])).split(sep).join("/");
      if (inAppBuild.has(rel)) continue;
      inAppBuild.add(rel);
      const next = cssFiles.find((x) => x.rel === rel);
      if (next) follow(next);
    }
  };
  appBuilds.forEach(follow);
  if (appBuilds.length)
    for (const s of semiSheets.filter((x) => !SCOPED_IMPORT.test(x.src) && !inAppBuild.has(x.rel)))
      setup(
        "second-build",
        s.rel,
        `second Tailwind build: Semi utilities share @layer utilities with the app's (${appBuilds.map((a) => a.rel).join(", ")}); sheet nào nạp sau thắng, nên md: của AppShell vỡ (dev khác production)`,
        `đổi ${s.rel} thành @import "@semi/ui/scoped.css" + @source các thư mục đã chuyển (docs/BRANDS.md "Migrating an app in stages"); chuyển xong màn cuối thì về một globals.css`,
        "manual",
      );
  if (!lintCfg._found) setup("semi-lint-config", "semi-lint.json", "chưa có semi-lint.json", "semi-lint.json + baseline lint");
  // The gate outside Claude Code: semi-lint in the lint script, and `semi-lint --ci` in any CI workflow (#231).
  {
    let lintScript = "";
    try {
      lintScript = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).scripts?.lint ?? "";
    } catch {}
    const wf = findSemiGate(cwd);
    if (!/\bsemi-lint\b/.test(lintScript) || !wf)
      setup("semi-gate", "package.json", `luật Semi chỉ được kiểm khi có plugin Claude Code: thiếu ${[!/\bsemi-lint\b/.test(lintScript) && "semi-lint trong script lint", !wf && "bước `semi-lint --ci` trong .github/workflows/*.yml"].filter(Boolean).join(", ")}`, "nối semi-lint vào lint + workflow CI (semi-lint --ci, tsc)");
  }
  // Agent rules: the Semi block in AGENTS.md, and CLAUDE.md importing it (Claude Code reads CLAUDE.md, not AGENTS.md).
  if (hasSemiUi) {
    const near = (f) => [cwd, dirname(cwd), dirname(dirname(cwd))].map((d) => join(d, f)).filter((p) => existsSync(p)).map((p) => readFileSync(p, "utf8"));
    const missingRules = [];
    if (!near("AGENTS.md").some((t) => t.includes("<!-- semi-design-system:start -->"))) missingRules.push("khối luật Semi trong AGENTS.md");
    if (!near("CLAUDE.md").some((t) => /^@AGENTS\.md\s*$/m.test(t))) missingRules.push("@AGENTS.md trong CLAUDE.md (Claude Code chỉ đọc CLAUDE.md)");
    if (missingRules.length) setup("agent-rules", "AGENTS.md", `agent chưa đọc được luật Semi: thiếu ${missingRules.join(", ")}`, "foundation (ghi luật và nối CLAUDE.md)");
  }
  const layout = ["app/layout.tsx", "src/app/layout.tsx", "app/layout.jsx", "src/app/layout.jsx"].find((f) => existsSync(join(cwd, f)));
  if (layout && !/\bThemeProvider\b/.test(readFileSync(join(cwd, layout), "utf8")))
    setup("providers", layout, "layout chưa có ThemeScript / ThemeProvider / ToastHost / ConfirmHost", theme.theme === "unknown" ? `bọc layout; chưa rõ app sáng hay tối (${theme.evidence}): hỏi người dùng, rồi foundation --theme dark|light` : `bọc layout, defaultTheme="${mode}" theo giao diện hiện tại (${theme.evidence})`, "manual");
  // Brand kit (docs/BRANDS.md): installed, 1.0 brand.json schema, its brand.css in the Semi CSS block, its rules in AGENTS.md.
  const brand = readBrand(cwd);
  const brandKit = brand?.kit ?? null;
  if (brand && !brandKit) setup("brand", "package.json", `brand kit ${brand.pkg} chưa cài`, "npm install, hoặc foundation --brand <github:owner/repo>");
  else if (brand) {
    const missing = [];
    // the brand's CSS sits next to Semi's: globals.css, or the scoped sheet of an app moving in stages (#184)
    const brandSheets = [...(existsSync(cssPath) ? [readFileSync(cssPath, "utf8")] : []), ...semiSheets.map((s) => s.src)];
    if (!brandSheets.some((t) => t.includes(`${brand.pkg}/dist/brand.css`))) missing.push(`brand.css trong ${semiSheets[0]?.rel ?? cssRel}`);
    const agents = [cwd, dirname(cwd), dirname(dirname(cwd))].map((d) => join(d, "AGENTS.md")).filter((p) => existsSync(p));
    if (!agents.some((p) => readFileSync(p, "utf8").includes("<!-- semi-brand:start -->"))) missing.push("luật brand trong AGENTS.md");
    if (missing.length) setup("brand", semiSheets[0]?.rel ?? cssRel, `chưa nối brand ${brandKit.name}: ${missing.join(", ")}`, "foundation (nối lại brand)");
    // 1.0 brand.json schema: primary (required), optional secondary, fonts (sans + optional display), logo, voice; no 0.x fields.
    const srcBrandPath = join(brand.dir, "brand.json");
    let srcBrand = null;
    if (existsSync(srcBrandPath)) {
      try {
        srcBrand = JSON.parse(readFileSync(srcBrandPath, "utf8"));
      } catch {}
    }
    const oldBrandKeys = new Set();
    for (const obj of [brandKit, srcBrand].filter(Boolean)) {
      for (const k of ["neutral", "primaryStyle", "styles", "accent", "color", "palettes"]) if (k in obj) oldBrandKeys.add(k);
      if (obj.fonts && !Array.isArray(obj.fonts) && "figure" in obj.fonts) oldBrandKeys.add("fonts.figure");
      if (Array.isArray(obj.fonts) && obj.fonts.some((f) => f.roles?.includes("figure"))) oldBrandKeys.add("fonts.figure");
    }
    const missingBrandKeys = [];
    if (!brandKit.primary) missingBrandKeys.push("primary");
    const hasSans = Array.isArray(brandKit.fonts) ? brandKit.fonts.some((f) => f.roles?.includes("sans")) : Boolean(brandKit.fonts?.sans);
    if (!hasSans) missingBrandKeys.push("fonts.sans");
    if (oldBrandKeys.size || missingBrandKeys.length) {
      const why = [
        oldBrandKeys.size && `field cũ 0.x: ${[...oldBrandKeys].join(", ")}`,
        missingBrandKeys.length && `thiếu: ${missingBrandKeys.join(", ")}`,
      ]
        .filter(Boolean)
        .join("; ");
      setup(
        "brand-schema",
        `${brand.pkg}/brand.json`,
        `brand kit ${brandKit.name || brand.pkg} chưa theo schema 1.0 (${why}; 1.0: primary, optional secondary, fonts.sans + optional display, logo, voice)`,
        "chạy /semi-brand update trong repo brand và phát hành bản 1.0 (docs/MIGRATION-1.0.md)",
        "manual",
      );
    }
  }

  // One look since 1.0: a "style" / "palette" left in semi-lint.json or on <html> is ignored by Semi; foundation removes it.
  const look = readLookState(cwd);
  if (look.legacyStyle || look.legacyPalette)
    setup("legacy-look", look.layout || "semi-lint.json", `còn ${look.legacyStyle ? `style "${look.legacyStyle}"` : `palette "${look.legacyPalette}"`} cũ (semi-lint.json / data-style): Semi 1.0 chỉ có một diện mạo`, "foundation (xoá)");
  const missingFontList = semiFonts(cwd) ? missingFonts(cwd) : [];
  if (missingFontList.length) setup("fonts", look.layout, `layout chưa tải font ${missingFontList.map((f) => f.family).join(", ")}${brandKit ? ` của brand ${brandKit.name}` : ""}`, "next/font như foundation in ra", "manual");

  if (!usesAppShell || legacySidebarFile)
    decide("app-shell", legacySidebarFile || layout || "layout.tsx", legacySidebarFile ? "sidebar cũ (aside border-r / drawer)" : "chưa có khung AppShell / AppHeader", "AppShell + MobileTabBar (app nhiều trang) hoặc AppHeader (app công cụ)");
  for (const f of wrapperFiles) decide("ui-wrappers", f, "file wrapper UI riêng che @semi/ui", "import thẳng từ @semi/ui, xoá wrapper");
  if (customKpiCardFile) decide("kpi-card", customKpiCardFile, "KPICard tự viết", "KpiCard");
  for (const p of pagesWithoutToolbar)
    decide("subpage-toolbar", p.file, "trang danh sách không có SubpageToolbar / StickyContextBar", "PageTitle + SubpageToolbar, hoặc PageTitle actions + StickyContextBar (semi add list-page)", {
      ...(p.list.line ? { where: `${p.list.file}:${p.list.line}` } : {}),
      ...(p.legacy ? {} : { warnOnly: true }),
    });
  for (const f of tablePages) decide("tables", f, "bảng `<table>` HTML", "Table của @semi/ui, hoặc lưới Card cho danh sách thực thể");
  for (const d of duplicateComponents) if (!wrapperFiles.includes(d.file)) decide("duplicates", d.file, `component riêng ${d.name} (${d.importsCount} chỗ import)`, d.semiEquivalent);
  for (const l of detectedLibs) decide("third-party-ui", "package.json", `thư viện UI ${l.label}`, "thay bằng @semi/ui rồi gỡ thư viện");
  for (const s of standIns) decide("semi-pending", s.file, s.detail, "xoá stand-in và chuyển sang component / token 1.0 (xem docs/MIGRATION-1.0.md)");

  for (const h of hard) issues.push({ phase: "lint", kind: "manual", rule: h.rule, file: h.file, line: h.line, text: h.text });
  // Class-token findings: what the codemod rewrites is "auto", what it cannot map is "manual".
  const autoAt = new Set();
  for (const { rel, src, css } of sources) {
    if (isSkipped(lintCfg, "no-literal-palette", rel)) continue; // illustration / data colours: the codemod leaves them
    for (const c of migrateSource(src, { css, mode }).changes) {
      issues.push({ phase: "tokens", kind: "auto", file: rel, line: c.line, from: c.from, to: c.to });
      autoAt.add(`${rel}:${c.line}:${c.from}`);
    }
  }
  // An HTML table the team decided to keep ("keep": { "tables": … }, e.g. a report) is not a raw control to fix.
  const keptTables = Boolean(keep.tables);
  const isTableLine = (h) => {
    try {
      return /<table\b/.test(readFileSync(join(cwd, h.file), "utf8").split("\n")[h.line - 1] ?? "");
    } catch {
      return false;
    }
  };
  for (const h of hits) {
    if (h.token && autoAt.has(`${h.file}:${h.line}:${h.token}`)) continue;
    if (h.rule === "raw-control" && keptTables && isTableLine(h)) continue;
    issues.push({ phase: "lint", kind: "manual", rule: h.rule, file: h.file, line: h.line, token: h.token });
  }
  // CSS files are not linted by semi-lint; their @apply findings still count.
  for (const { rel, src, css } of sources) {
    if (!css) continue;
    for (const f of analyse(src, { css: true })) if (!autoAt.has(`${rel}:${f.line}:${f.token}`)) issues.push({ phase: "lint", kind: "manual", rule: f.rule, file: rel, line: f.line, token: f.token });
  }
  const STEP = ["semi-ui", "semi-version", "tailwind-v4", "transpile", "semi-css", "second-build", "semi-lint-config", "semi-gate", "providers", "brand", "brand-schema", "legacy-look", "fonts"];
  issues.sort(
    (a, b) =>
      PHASES.indexOf(a.phase) - PHASES.indexOf(b.phase) ||
      (a.phase === "foundation" ? STEP.indexOf(a.check) - STEP.indexOf(b.check) : 0) ||
      (a.file || "").localeCompare(b.file || "") ||
      (a.line || 0) - (b.line || 0),
  );

  return {
    exists: true,
    cwd,
    issues,
    kept,
    content: skipReasons(lintCfg),
    legacyMode: mode,
    theme,
    inventory,
    stack: {
      nextVersion,
      reactVersion,
      tailwindVersion: twVersion,
      isTailwindV4,
      hasSemiUi,
      brand: brand?.pkg ?? null,
      semiUiVersion,
      pluginVersion: PLUGIN_VERSION,
      detectedLibs,
      uiLanguage: vnStringHits >= enStringHits ? "Vietnamese" : "Mixed / English",
      tsFileCount: tsFiles.length,
      pageFileCount: pageFiles.length,
      scanDirs,
    },
    structure: {
      usesAppShell,
      legacySidebarFile,
      toolbarPagesCount,
      listPagesCount: listPages.length,
      // list pages whose list lives in another file than page.tsx (a view, found by following imports)
      listInViewCount: listPages.filter((p) => p.list.file !== p.file).length,
      pages,
      limits,
      pageFileCount: pageFiles.length,
      paginationPagesCount,
      usesKpiCard,
      customKpiCardFile,
      wrapperFiles,
      tablePages,
    },
    colours: {
      topHexColours,
      offPaletteCount: customHex.length,
      physicalColours: {
        total: totalPhysical,
        topClasses: topPhysicalColours.slice(0, 10),
      },
      semanticTokens: {
        total: totalSemantic,
        topClasses: topSemanticTokens.slice(0, 10),
      },
      totalTonal,
      tonalColors: [...tonalFilesByColor.entries()]
        .map(([color, filesSet]) => {
          const sampleClasses = [...tonalCounts.entries()]
            .filter(([cls]) => cls.includes(`-${color}-`))
            .map(([cls, cnt]) => `${cls} (${cnt}x)`)
            .slice(0, 4);
          const count = [...tonalCounts.entries()]
            .filter(([cls]) => cls.includes(`-${color}-`))
            .reduce((sum, [, cnt]) => sum + cnt, 0);
          return {
            color,
            count,
            files: [...filesSet].slice(0, 5),
            sampleClasses,
          };
        })
        .sort((a, b) => b.count - a.count),
      semanticAdoptionRate,
    },
    duplicateComponents,
    standIns,
    lint: {
      hardTotal: hard.length,
      hardByRule,
      hardByDir,
      ratchetByRule,
      ratchetTotal: Object.values(ratchetByRule).reduce((a, b) => a + b, 0),
      warnings: lintWarnings,
    },
    questions,
  };
}

export function auditProject(rawCwd = process.cwd(), { include = [] } = {}) {
  const apps = discoverFrontendApps(rawCwd, { include });
  const skipped = apps.skipped;
  if (apps.length === 0) {
    return { exists: false, cwd: resolve(rawCwd), apps: [], skipped, message: "No package.json found — treat as a new project." };
  }
  const reports = apps.map((dir) => auditSingleApp(dir));
  if (reports.length === 1) {
    return { ...reports[0], root: resolve(rawCwd), apps: reports, skipped };
  }
  const multiAppQuestion = {
    id: "monorepo-target-apps",
    question: `Detected ${reports.length} frontend apps in this repository (${reports.map((r) => relative(resolve(rawCwd), r.cwd)).join(", ")}). Which app(s) should we refactor to the Semi Design System?`,
    options: [
      `(Recommended) All ${reports.length} frontend apps (${reports.map((r) => basename(r.cwd)).join(" + ")})`,
      ...reports.map((r) => `Only ${relative(resolve(rawCwd), r.cwd)}`),
    ],
  };
  return {
    exists: true,
    isMonorepo: true,
    cwd: resolve(rawCwd),
    root: resolve(rawCwd),
    apps: reports,
    skipped,
    questions: [multiAppQuestion, ...reports.flatMap((r) => r.questions)],
  };
}

const RULE_HINTS = Object.fromEntries([...HARD, ...RATCHET].map(([id, , msg]) => [id, msg]));
const CHECK_NAMES = {
  "app-shell": "khung AppShell",
  "ui-wrappers": "wrapper UI riêng",
  "kpi-card": "KPICard riêng",
  "subpage-toolbar": "trang thiếu SubpageToolbar / StickyContextBar",
  tables: "bảng HTML",
  duplicates: "component trùng @semi/ui",
  "third-party-ui": "thư viện UI khác",
  "semi-pending": "stand-in tạm (docs/MIGRATION-1.0.md)",
  "semi-version": "@semi/ui cũ hơn plugin (/semi-sync)",
};
const PHASE_NAMES = { foundation: "Nền móng", tokens: "Token (codemod)", lint: "Sửa tay", structure: "Cấu trúc (cần quyết định)" };
const SETUP_NAMES = {
  "semi-ui": "cài @semi/ui",
  "semi-version": "@semi/ui cũ (/semi-sync)",
  "tailwind-v4": "Tailwind v4",
  transpile: "transpilePackages",
  "semi-css": "CSS của Semi",
  "second-build": "Tailwind thứ hai (scoped.css)",
  "semi-lint-config": "semi-lint.json",
  "semi-gate": "semi-lint trong lint + CI",
  providers: "provider trong layout",
  brand: "brand kit",
  "brand-schema": "brand.json schema 1.0",
  "legacy-look": "style / palette cũ",
  fonts: "font trong layout",
};
const appsOf = (r) => (r.apps?.length ? r.apps : r.exists ? [r] : []);
const rootOf = (r) => r.root || r.cwd;
const nameOf = (r, a) => relative(rootOf(r), a.cwd) || basename(a.cwd);
const countBy = (list, key) => {
  const m = new Map();
  for (const x of list) m.set(x[key], (m.get(x[key]) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const phaseOf = (a) => PHASES.find((ph) => a.issues.some((i) => i.phase === ph)) || null;
/**
 * Issue counts. `blocking` is what the --ci / --verify exit code counts: a finding marked warnOnly (a check or a page
 * resolution new in 1.x, #285) is reported but does not fail CI until 2.0. `warnings`: semi-lint warnings, never issues.
 */
export function totals(r) {
  const all = appsOf(r).flatMap((a) => a.issues);
  return {
    total: all.length,
    blocking: all.filter((i) => !i.warnOnly).length,
    warnOnly: all.filter((i) => i.warnOnly).length,
    warnings: appsOf(r).reduce((n, a) => n + (a.lint?.warnings?.total || 0), 0),
    ...Object.fromEntries(PHASES.map((ph) => [ph, all.filter((i) => i.phase === ph).length])),
  };
}
/** What the static audit leaves to the agent: the screen review (4b), density (5) and accessibility (6) (#285). */
export const NOT_CHECKED = "Chưa kiểm: rà màn hình (4b), mật độ (5), tiếp cận (6)";

/** One line per phase that has issues, for the summary. */
function phaseLines(a) {
  const of = (ph) => a.issues.filter((i) => i.phase === ph);
  const out = [];
  const f = of("foundation");
  if (f.length) out.push(`nền móng: ${f.map((i) => SETUP_NAMES[i.check] || i.check).join(", ")}`);
  const t = of("tokens");
  if (t.length) out.push(`token: ${t.length} class trong ${new Set(t.map((i) => i.file)).size} file (codemod)`);
  const l = of("lint");
  if (l.length) {
    const by = countBy(l, "rule");
    out.push(`sửa tay: ${by.slice(0, 5).map(([c, n]) => `\`${c}\` ×${n}`).join(", ")}${by.length > 5 ? ", …" : ""}`);
  }
  const d = of("structure");
  if (d.length) out.push(`cần quyết định: ${countBy(d, "check").map(([c, n]) => `${CHECK_NAMES[c] || c}${n > 1 ? ` ×${n}` : ""}`).join(", ")}`);
  return out;
}

/** Short Vietnamese summary for the chat: one table, the next command, then the issues grouped in a few lines. */
export function formatSummary(r, reportPath = REPORT_FILE) {
  if (!r.exists) return `# Semi audit\n\nKhông thấy app Next.js / React nào. App mới: chạy **/semi-new-app**.\n`;
  const apps = appsOf(r);
  const t = totals(r);
  const stage = (a) => {
    const ph = phaseOf(a);
    return ph ? `${PHASES.indexOf(ph) + 1}/4 ${PHASE_NAMES[ph]}` : "tĩnh xong, còn 4b–6";
  };
  const lines = [
    `# Semi audit`,
    ``,
    `| App | @semi/ui | Next · Tailwind | Token | Giai đoạn | Vấn đề |`,
    `|---|---|---|---:|---|---:|`,
    ...apps.map(
      (a) =>
        `| \`${nameOf(r, a)}\` | ${a.stack.semiUiVersion || (a.stack.hasSemiUi ? "có" : "chưa cài")} | ${a.stack.nextVersion || "—"} · ${a.stack.tailwindVersion || "—"} | ${a.inventory.coverage.percent}% | ${stage(a)} | ${a.issues.length} |`,
    ),
    ``,
  ];
  // A clean static audit is not a clean app (#285): say what is still to check.
  if (!t.total) lines.push(`Kiểm tra tĩnh: 0 vấn đề. ${NOT_CHECKED}.`);
  else {
    lines.push(
      `**${t.total} vấn đề:** ${PHASES.filter((ph) => t[ph]).map((ph) => `${t[ph]} ${PHASE_NAMES[ph].toLowerCase()}`).join(" · ")}${t.warnOnly ? ` (${t.warnOnly} mới từ 1.7, chưa tính vào --ci)` : ""}. Chi tiết: \`${reportPath}\`.`,
      ``,
      `**Tiếp theo:** đồng ý để /semi-check sửa theo từng giai đoạn.`,
      ``,
      `## Vấn đề`,
    );
    for (const a of apps) if (a.issues.length) lines.push(`- **\`${nameOf(r, a)}\`**`, ...phaseLines(a).map((p) => `  - ${p}`));
  }
  const limits = apps.flatMap((a) => (a.structure?.limits || []).map((l) => (apps.length > 1 ? `\`${nameOf(r, a)}\`: ${l}` : l)));
  if (limits.length) lines.push(``, `Audit không đọc được: ${limits.join("; ")}.`);
  if (t.warnings) lines.push(``, `Cảnh báo semi-lint: ${t.warnings} (không tính là vấn đề, không đổi --ci; danh sách theo luật trong \`${reportPath}\`).`);
  const kept = apps.flatMap((a) => a.kept);
  if (kept.length) lines.push(``, `Giữ nguyên theo \`keep\` trong semi-lint.json: ${countBy(kept, "check").map(([c, n]) => `${CHECK_NAMES[c] || c} ×${n}`).join(", ")}.`);
  lines.push(...contentLines(r));
  lines.push(...skippedLines(r));
  return lines.join("\n") + "\n";
}

/** One line per file `skip` names with a reason (illustration / data colours), so it stays visible, not baselined. */
function contentLines(r) {
  const list = appsOf(r).flatMap((a) => (a.content || []).map((c) => ({ ...c, app: nameOf(r, a) })));
  if (!list.length) return [];
  const multi = appsOf(r).length > 1;
  return ["", ...list.map((c) => `Minh hoạ / màu dữ liệu: \`${multi ? `${c.app}/` : ""}${c.path}\` (\`${c.rule}\`): ${c.reason}`)];
}

/** One line per app folder the audit left out (git-ignored, nested repository); --include <dir> checks it. */
function skippedLines(r) {
  if (!r.skipped?.length) return [];
  const why = { "git-ignored": "Bỏ qua thư mục git bỏ qua", "nested-repo": "Bỏ qua repo con" };
  return ["", ...r.skipped.map((x) => `${why[x.reason]}: \`${x.dir}\``), "(Muốn kiểm tra: --include <thư mục>.)"];
}

/** semi-check.md: every issue by phase with file:line and what to do, plus a meta line /semi-check uses to detect a stale file. */
export function formatDetails(r) {
  const apps = appsOf(r);
  const t = totals(r);
  const meta = { generatedAt: new Date().toISOString(), apps: apps.map((a) => ({ cwd: relative(rootOf(r), a.cwd) || ".", fingerprint: fingerprint(a.cwd) })) };
  // a page's finding: `page.tsx:12`, or `page.tsx` (ở `components/OrdersView.tsx:12`) when the list is in a view
  const at = (i) => {
    const cut = i.where ? i.where.lastIndexOf(":") : -1;
    const where = cut < 0 ? "" : i.where.slice(0, cut) === i.file ? `\`${i.where}\`` : `\`${i.file}\` (ở \`${i.where}\`)`;
    return `${where || `\`${i.file}${i.line ? `:${i.line}` : ""}\``}${i.warnOnly ? " *(mới, chưa tính --ci)*" : ""}`;
  };
  const lines = [
    `<!-- semi-audit ${JSON.stringify(meta)} -->`,
    `# Semi audit: chi tiết`,
    ``,
    `Sinh bởi /semi-check; lệnh này cũng sửa theo đó, từng giai đoạn một (mỗi giai đoạn xong app vẫn build được). Đừng sửa tay: chạy lại /semi-check sau khi đổi code. File được xoá khi audit không còn vấn đề và không còn cảnh báo semi-lint.`,
    ``,
    t.total
      ? `**${t.total} vấn đề:** ${PHASES.filter((ph) => t[ph]).map((ph) => `${t[ph]} ${PHASE_NAMES[ph].toLowerCase()}`).join(" · ")}${t.warnOnly ? ` (${t.warnOnly} mới từ 1.7, chưa tính vào --ci)` : ""}`
      : `Kiểm tra tĩnh: 0 vấn đề. ${NOT_CHECKED}.`,
  ];
  const usedRules = new Set();
  const HOW = {
    foundation: "`fix.mjs foundation` làm các mục *tự động*; mục *tay* làm theo đề xuất. Giai đoạn này đổi giao diện: chụp vài trang trước và sau.",
    tokens: "`fix.mjs tokens` (thêm `--only <thư mục>` để làm từng module) đổi hết các dòng này; xem lại diff.",
    lint: "Sửa theo luật ở cuối file; không thêm `skip`, không nâng baseline.",
    structure: 'Sửa theo đề xuất, hoặc giữ nguyên: thêm `"keep": { "<check>": "lý do" }` (hoặc mảng đường dẫn) vào `semi-lint.json`.',
  };
  for (const a of apps) {
    const warns = a.lint?.warnings?.byRule || [];
    if (!a.issues.length && !warns.length) continue;
    lines.push(``, `## App \`${nameOf(r, a)}\``);
    PHASES.forEach((ph, n) => {
      const list = a.issues.filter((i) => i.phase === ph);
      if (!list.length) return;
      lines.push(``, `### ${n + 1}. ${PHASE_NAMES[ph]} (${list.length})`, ``, HOW[ph]);
      if (ph === "foundation" || ph === "structure") {
        lines.push(``);
        list.forEach((i, k) =>
          lines.push(`- [ ] ${ph === "structure" ? `D${k + 1}` : `F${k + 1}`} \`${i.check}\` ${at(i)}${ph === "foundation" ? ` (${i.kind === "setup" ? "tự động" : "tay"})` : ""}: ${i.what} → ${i.fix}`),
        );
        return;
      }
      let file = null;
      for (const i of list) {
        if (i.file !== file) lines.push(``, `#### \`${(file = i.file)}\``);
        if (ph === "tokens") lines.push(`- [ ] L${i.line} \`${i.from}\` → ${i.to ? `\`${i.to}\`` : "bỏ (token gốc đã đổi theo theme)"}`);
        else {
          usedRules.add(i.rule);
          lines.push(`- [ ] L${i.line} \`${i.rule}\`${i.token ? ` \`${i.token}\`` : ""}${i.text ? `: \`${i.text.replace(/`/g, "'")}\`` : ""}`);
        }
      }
    });
    if (warns.length) {
      lines.push(``, `### Cảnh báo semi-lint (${a.lint.warnings.total}, không tính là vấn đề)`, ``, "Không đổi exit code của `--ci` / `--verify`. Mỗi luật: số lần, số file, vài chỗ đầu tiên.", ``);
      for (const w of warns) lines.push(`- \`${w.rule}\` ×${w.count} trong ${w.files} file: ${w.first.map((f) => `\`${f}\``).join(", ")}${w.files > w.first.length ? ", …" : ""}. ${String(w.message || "").split(/(?<=\.)\s/)[0].slice(0, 220)}`);
    }
  }
  if (usedRules.size) {
    lines.push(``, `## Luật`, ``);
    for (const id of [...usedRules].sort()) lines.push(`- \`${id}\`: ${RULE_HINTS[id] || ""}`);
  }
  return lines.join("\n") + "\n";
}

/**
 * Write semi-check.md under root, or delete it when the audit found nothing (no issue and no semi-lint warning).
 * Returns the path, or null when clean.
 */
export function writeAuditFile(r, root = rootOf(r)) {
  const path = join(root, REPORT_FILE);
  const t = r.exists ? totals(r) : null;
  if (!r.exists || (!t.total && !t.warnings)) {
    rmSync(path, { force: true });
    return null;
  }
  writeFileSync(path, formatDetails(r));
  return path;
}

/** Meta line of an existing semi-check.md (null when missing), and whether every app still has the same sources. */
export function auditFileState(root) {
  const path = join(root, REPORT_FILE);
  if (!existsSync(path)) return { path, exists: false, fresh: false };
  const m = readFileSync(path, "utf8").match(/^<!-- semi-audit (.*) -->/);
  let meta = null;
  try {
    meta = m ? JSON.parse(m[1]) : null;
  } catch {
    meta = null;
  }
  const fresh = Boolean(meta?.apps?.length) && meta.apps.every((a) => existsSync(join(root, a.cwd)) && fingerprint(join(root, a.cwd)) === a.fingerprint);
  return { path, exists: true, fresh, meta };
}

const isMain = process.argv[1] && resolve(process.argv[1]).endsWith("audit.mjs");
if (isMain) {
  let cwd = process.cwd();
  let asJson = false;
  let write = true;
  let ci = false;
  let inventoryPath = null;
  const include = [];
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--cwd" && argv[i + 1]) cwd = argv[++i];
    else if (argv[i] === "--json") asJson = true;
    else if (argv[i] === "--no-write") write = false;
    else if (argv[i] === "--ci") {
      ci = true;
      write = false;
    }
    else if (argv[i] === "--inventory" && argv[i + 1]) inventoryPath = argv[++i];
    else if (argv[i] === "--include" && argv[i + 1]) include.push(argv[++i]);
  }
  const report = auditProject(cwd, { include });
  if (inventoryPath) {
    const apps = report.apps?.length ? report.apps : [report];
    writeFileSync(inventoryPath, JSON.stringify({ apps: apps.map((a) => ({ cwd: a.cwd, ...a.inventory })) }, null, 2) + "\n");
  }
  const written = write ? writeAuditFile(report, resolve(cwd)) : null;
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    const rel = written ? relative(process.cwd(), written) : REPORT_FILE;
    process.stdout.write(formatSummary(report, rel && !rel.startsWith("..") ? rel : written));
  }
  // --ci: summary only, exit 1 while anything is left (a periodic check in the app's CI). Findings new in 1.x
  // (warnOnly) and semi-lint warnings do not count (#285).
  if (ci && totals(report).blocking) process.exitCode = 1;
}
