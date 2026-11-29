// The Semi gate in an app's CI: which workflow under .github/workflows runs `semi-lint --ci` for it (#231). Read by the
// audit (semi-gate), by the setup (a workflow is written only when none has the step) and by the rules block in AGENTS.md.
// Reads lines, not YAML. Not read: flow-style steps (`- { run: … }`), composite actions, reusable workflows of other
// repositories, make / just and other wrappers outside package.json, `yarn workspace`, a checkout `path:`. An app gated
// that way adds a plain `run: npx semi-lint --ci` step (plugin/skills/semi-check/SKILL.md).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";

/** Folders to search: the app and its parents up to the git root (outside git: four levels). */
function searchDirs(appDir) {
  const dirs = [];
  let d = resolve(appDir);
  for (;;) {
    dirs.push(d);
    if (existsSync(join(d, ".git"))) return dirs;
    const parent = dirname(d);
    if (parent === d) return dirs.slice(0, 4);
    d = parent;
  }
}

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
};
const rel = (from, to) => relative(from, to).split(sep).join("/") || ".";
const unquote = (s) => s.replace(/^(["'])(.*)\1$/, "$2");

/** A folder named in a workflow, from `from`; null (unknown) when it is templated, absolute or a variable. */
function folder(from, to) {
  const dir = unquote(to);
  if (from === null || /[$~*]|^[-/\\]/.test(dir)) return null;
  return posix.normalize(posix.join(from, dir)).replace(/(.)\/$/, "$1");
}

const LEAD = String.raw`^(?:[\w.]+=(?:"[^"]*"|'[^']*'|\S*)\s+)*`; // VAR=value before the command
const SEMI_LINT = new RegExp(`${LEAD}(?:(?:npx|bunx|npm|pnpm|yarn|bun|node)\\s+(?:\\S+\\s+)*?)?(?:\\S*/)?semi-lint(?:\\.mjs)?(?=\\s|$)`);
const RUNNER = new RegExp(`${LEAD}(?:npx\\s+|pnpm\\s+exec\\s+|yarn\\s+)?(npm|pnpm|yarn|bun|turbo|nx)\\s+(.*)$`);
const CI = /(?:^|\s)--ci(?=\s|$)/;
const SWALLOWED = /\|\|\s*(?:true\b|:(?=\s|$)|exit 0\b)/;

/**
 * Does this shell text, started in folder `start`, run `semi-lint --ci` for the app? `app`: { path, name, scripts } with
 * its path from the folder that holds .github, its package name, and the package scripts (name → [{ dir, body }]).
 */
function gates(text, app, start, seen = new Set()) {
  const covers = (dir) => dir === null || dir === "." || app.path === dir || app.path.startsWith(`${dir}/`);
  let dir = start;
  return text.split("\n").some((raw) => {
    // what is inside quotes is neither a comment nor a separator
    const line = raw.replace(/"[^"]*"|'[^']*'/g, (q) => q.replace(/[;&|#]/g, " ")).replace(/(?:^|\s)#.*$/, "");
    if (/(?:[})]|\bdone|\bfi)\s*\|\|\s*(?:true\b|:|exit 0\b)/.test(line)) return false;
    let outer = dir;
    return line.split(/&&|;/).some((chain) => {
      const part = chain.trim();
      if (part.startsWith("(")) outer = dir;
      const cmd = part.replace(/^(?:(?:then|do|else)\s+|[({]\s*)+/, "").split("|")[0].replace(/\s*\)+\s*$/, "").trim();
      const found = !SWALLOWED.test(part) && runs(cmd);
      if (/\)\s*(?:\||$)/.test(part)) dir = outer; // a ( … ) group's cd ends with it
      return found;
    });
  });

  function runs(cmd) {
    const cd = cmd.match(/^cd\s+("[^"]*"|'[^']*'|\S+)/);
    if (cd) return (dir = folder(dir, cd[1])), false;
    const at = cmd.match(/\s(?:--prefix|-C|--dir|--cwd)[\s=]("[^"]*"|'[^']*'|\S+)/);
    if (!covers(at ? folder(dir, at[1]) : dir)) return false;
    // a workspace filter that names another package
    const filter = cmd.match(/\s(?:--filter|-F|--workspace|(?<=\bnpm\b.*\s)-w)[\s=](\S+)/)?.[1];
    const to = filter && unquote(filter).replace(/^\.\/|\.{3}$/g, "");
    if (to && !/[*$[{!]/.test(to) && ![app.name, app.path, app.path.split("/").pop()].includes(to)) return false;

    const direct = cmd.match(SEMI_LINT);
    if (direct) return CI.test(cmd.slice(direct[0].length));
    const run = cmd.match(RUNNER);
    if (!run) return false;
    const [, tool, rest] = run;
    const words = rest.split(/\s+/);
    // npm needs `run` before the name (or a lifecycle name); nx names a target as project:target
    if (tool === "npm" && !words.some((w) => /^(?:run|run-script|test|t|start)$/.test(w))) return false;
    const target = (w) => (app.scripts.has(w) ? w : tool === "nx" ? w.split(":").slice(1).join(":") : "");
    const i = words.findIndex((w) => app.scripts.has(target(w)));
    if (i < 0) return false;
    const name = target(words[i]);
    // npm and the task runners hand on only what follows `--`; pnpm, yarn and bun everything after the script name
    const tail = words.slice(i + 1);
    const dashes = tail.indexOf("--");
    const passed = (dashes >= 0 ? tail.slice(dashes + 1) : /^(?:pnpm|yarn|bun)$/.test(tool) ? tail : []).join(" ");
    // the arguments land on the end of the script, so on its last command only
    return app.scripts.get(name).some((s) => {
      const key = `${name}\n${s.dir}\n${passed}`;
      return !seen.has(key) && gates(`${s.body} ${passed}`, app, s.dir, new Set(seen).add(key));
    });
  }
}

const indentOf = (line) => line.match(/^\s*/)[0].length;
const WORKDIR = /\bworking-directory:\s*("[^"]*"|'[^']*'|[^\s,}]+)/;
const OFF = /^\s*(?:if:\s*(?:false|\$\{\{\s*false\s*\}\})|continue-on-error:\s*true)\s*(?:#.*)?$/;

/** The `run:` steps of a workflow: { text, dir }, without those switched off or allowed to fail (the step or its job). */
export function workflowRuns(yaml) {
  const lines = yaml.split(/\r?\n/).map((l) => (/^\s*#/.test(l) ? "" : l));
  // the line and the deeper ones under it
  const under = (i) => {
    let j = i + 1;
    while (j < lines.length && (!lines[j].trim() || indentOf(lines[j]) > indentOf(lines[i]))) j++;
    return lines.slice(i, j).join("\n");
  };
  // `working-directory` of a `defaults:` at this indent between two lines
  const defaultDir = (from, to, indent) => {
    for (let i = from; i < to; i++) if (indentOf(lines[i]) === indent && /^\s*defaults:/.test(lines[i])) return under(i).match(WORKDIR)?.[1];
  };
  const runs = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*(?:-\s+)?)run:(?:\s+(.*))?$/);
    if (!m) continue;
    const column = m[1].length;
    const value = (m[2] ?? "").trim();
    const body = [];
    let j = i + 1;
    for (; j < lines.length && (!lines[j].trim() || indentOf(lines[j]) > column); j++) body.push(lines[j].trim());
    const block = value.match(/^([|>])[-+\d]*(?:\s+#.*)?$/);
    let text = [...(block ? [] : [value]), ...body].join(block?.[1] === "|" ? "\n" : " ").trim();
    const quoted = !block && text.match(/^(["'])(.*)\1\s*(?:#.*)?$/);
    if (quoted) text = quoted[1] === '"' ? quoted[2].replace(/\\(["\\])/g, "$1") : quoted[2].replace(/''/g, "'");

    // the step: up to its "- " line and down to the next one; the job: the lines around it as deep as its `steps:`
    let a = i;
    while (a > 0 && !(/^\s*-\s/.test(lines[a]) && indentOf(lines[a]) < column)) a--;
    let b = j;
    while (b < lines.length && (!lines[b].trim() || indentOf(lines[b]) >= column)) b++;
    const step = lines.slice(a, b).map((l) => l.replace(/^(\s*)-(\s)/, "$1 $2")).filter((l) => l.trim() && indentOf(l) === column);
    let s = a;
    while (s > 0 && !/^\s*steps:\s*(?:#.*)?$/.test(lines[s])) s--;
    const depth = indentOf(lines[s]);
    let from = s;
    while (from > 0 && (!lines[from - 1].trim() || indentOf(lines[from - 1]) >= depth)) from--;
    let to = s;
    while (to < lines.length && (!lines[to].trim() || indentOf(lines[to]) >= depth)) to++;
    const job = lines.slice(from, to).filter((l) => indentOf(l) === depth);

    if (![...step, ...job].some((l) => OFF.test(l))) {
      const dir = step.map((l) => l.match(WORKDIR)?.[1]).find(Boolean) ?? defaultDir(from, to, depth) ?? defaultDir(0, lines.length, 0);
      runs.push({ text: text.replace(/\\\n/g, " "), dir: folder(".", dir ?? ".") });
    }
    if (value) i = j - 1; // an empty `run:` may be a mapping (`defaults: run:`, a job called run): its lines are read too
  }
  return runs;
}

/**
 * The workflow that runs `semi-lint --ci` for this app: any .yml / .yaml file in .github/workflows of the app's folder
 * or a parent up to the git root, with such a step (npx, a package script that wraps it, …) in the app's folder or a
 * parent of it. semi.yml wins when several do. Returns its path from the folder that holds .github
 * (".github/workflows/ci.yml"), or null.
 */
export function findSemiGate(appDir) {
  const dirs = searchDirs(appDir);
  for (const root of dirs) {
    const flows = join(root, ".github", "workflows");
    let files = [];
    try {
      files = readdirSync(flows).filter((f) => /\.ya?ml$/.test(f));
    } catch {}
    if (!files.length) continue;
    const scripts = new Map();
    for (const dir of dirs)
      for (const [name, body] of Object.entries(readJson(join(dir, "package.json")).scripts ?? {}))
        scripts.set(name, [...(scripts.get(name) ?? []), { dir: rel(root, dir), body: String(body) }]);
    const app = { path: rel(root, resolve(appDir)), name: readJson(join(appDir, "package.json")).name, scripts };
    files.sort((a, b) => Number(b === "semi.yml") - Number(a === "semi.yml") || (a < b ? -1 : 1));
    for (const f of files) {
      let yaml = "";
      try {
        yaml = readFileSync(join(flows, f), "utf8");
      } catch {}
      if (workflowRuns(yaml).some((r) => gates(r.text, app, r.dir))) return `.github/workflows/${f}`;
    }
  }
  return null;
}
