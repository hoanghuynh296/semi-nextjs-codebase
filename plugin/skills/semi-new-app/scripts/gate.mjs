// The Semi gate in an app's CI: which workflow under .github/workflows runs `semi-lint --ci` (#231). Read by the audit
// (semi-gate), by the setup (semi.yml is written only when no workflow has the step) and by the rules block in AGENTS.md.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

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

/** package.json scripts of those folders: name → bodies (a workspace root and an app may share a name). */
function scriptsOf(dirs) {
  const scripts = new Map();
  for (const dir of dirs) {
    try {
      for (const [name, body] of Object.entries(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).scripts ?? {}))
        scripts.set(name, [...(scripts.get(name) ?? []), String(body)]);
    } catch {}
  }
  return scripts;
}

const LEAD = String.raw`^(?:[\w.]+=(?:"[^"]*"|'[^']*'|\S*)\s+)*`; // VAR=value before the command
const SEMI_LINT = new RegExp(`${LEAD}(?:(?:npx|bunx|npm|pnpm|yarn|bun|node)\\s+(?:\\S+\\s+)*?)?(?:\\S*/)?semi-lint(?:\\.mjs)?(?=\\s|$)`);
const RUNNER = new RegExp(`${LEAD}(?:npx\\s+|pnpm\\s+exec\\s+|yarn\\s+)?(npm|pnpm|yarn|bun|turbo|nx)\\s+(.*)$`);
const CI = /(?:^|\s)--ci(?=\s|$)/;

/** The commands of a shell line; one whose failure is swallowed (`|| true`) gates nothing and is left out. */
function commands(line) {
  const out = [];
  for (const chain of line.split(/&&|;/)) {
    const [head, ...rest] = chain.split("||").map((s) => s.trim());
    if (!rest.some((s) => /^(?:true|:|exit 0)\b|^:$/.test(s))) out.push(head.split("|")[0].trim());
  }
  return out.filter(Boolean);
}

/** Does this shell text run `semi-lint --ci`, directly or through a package script? */
function gates(text, scripts, seen = new Set()) {
  return commands(text).some((cmd) => {
    const direct = cmd.match(SEMI_LINT);
    if (direct) return CI.test(cmd.slice(direct[0].length));
    const run = cmd.match(RUNNER);
    if (!run) return false;
    const [, tool, rest] = run;
    const words = rest.split(/\s+/);
    // npm needs `run` before the name (or a lifecycle name); nx names a target as project:target
    if (tool === "npm" && !words.some((w) => /^(?:run|run-script|test|t|start)$/.test(w))) return false;
    const target = (w) => (scripts.has(w) ? w : tool === "nx" ? w.split(":").slice(1).join(":") : "");
    const at = words.findIndex((w) => scripts.has(target(w)));
    if (at < 0) return false;
    const name = target(words[at]);
    // npm and the task runners hand on only what follows `--`; pnpm, yarn and bun everything after the script name
    const tail = words.slice(at + 1);
    const dashes = tail.indexOf("--");
    const passed = (dashes >= 0 ? tail.slice(dashes + 1) : /^(?:pnpm|yarn|bun)$/.test(tool) ? tail : []).join(" ");
    // the arguments land on the end of the script, so on its last command only
    return scripts.get(name).some((body) => {
      const key = `${name}\n${body}\n${passed}`;
      return !seen.has(key) && gates(`${body} ${passed}`, scripts, new Set(seen).add(key));
    });
  });
}

const indentOf = (line) => line.match(/^\s*/)[0].length;

/** The shell lines of every `run:` step of a workflow (comments, `if: false` and `continue-on-error: true` steps left out). */
export function workflowRuns(yaml) {
  const lines = yaml.split(/\r?\n/);
  const runs = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*(?:-\s+)?)run:(?:\s+(.*))?$/);
    if (!m) continue;
    const column = m[1].length;
    let value = (m[2] ?? "").trim();
    const body = [];
    let j = i + 1;
    for (; j < lines.length && (!lines[j].trim() || indentOf(lines[j]) > column); j++) body.push(lines[j].trim());
    const block = value.match(/^([|>])[-+\d]*(?:\s+#.*)?$/);
    let text;
    if (block) text = body.filter((l) => !l.startsWith("#")).join(block[1] === ">" ? " " : "\n");
    else {
      const quoted = value.match(/^(["'])(.*?)\1\s*(?:#.*)?$/);
      if (quoted) value = quoted[2];
      else value = value.replace(/(?:^|\s)#.*$/, "");
      text = [value, ...body.map((l) => l.replace(/(?:^|\s)#.*$/, ""))].join(" ");
    }
    // the other keys of the same step, above and below `run:`
    const keys = [lines[i]];
    if (!/^\s*-\s/.test(lines[i]))
      for (let k = i - 1; k >= 0; k--) {
        keys.push(lines[k]);
        if (/^\s*-\s/.test(lines[k]) && indentOf(lines[k]) < column) break;
      }
    for (let k = j; k < lines.length && (!lines[k].trim() || indentOf(lines[k]) >= column); k++) keys.push(lines[k]);
    const off = keys.some((l) => {
      const key = l.replace(/^(\s*)-(\s)/, "$1 $2");
      return indentOf(key) === column && /^\s*(?:if:\s*(?:false|\$\{\{\s*false\s*\}\})|continue-on-error:\s*true)\s*(?:#.*)?$/.test(key);
    });
    if (!off)
      runs.push(
        ...text
          .replace(/\\\n/g, " ")
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith("#")),
      );
    if (value) i = j - 1; // an empty `run:` may be a mapping (`defaults: run:`, a job called run): its lines are read too
  }
  return runs;
}

/**
 * The workflow that runs `semi-lint --ci` for this app: any .yml / .yaml file in .github/workflows of the app's folder
 * or a parent up to the git root, with a step that runs semi-lint with --ci (npx, a package script that wraps it, …).
 * semi.yml wins when several do. Returns its path from the folder that holds .github (".github/workflows/ci.yml"), or null.
 */
export function findSemiGate(appDir) {
  const dirs = searchDirs(appDir);
  const scripts = scriptsOf(dirs);
  for (const dir of dirs) {
    let files = [];
    try {
      files = readdirSync(join(dir, ".github", "workflows")).filter((f) => /\.ya?ml$/.test(f));
    } catch {}
    files.sort((a, b) => Number(b === "semi.yml") - Number(a === "semi.yml") || (a < b ? -1 : 1));
    for (const f of files) {
      let yaml = "";
      try {
        yaml = readFileSync(join(dir, ".github", "workflows", f), "utf8");
      } catch {}
      if (workflowRuns(yaml).some((line) => gates(line, scripts))) return `.github/workflows/${f}`;
    }
  }
  return null;
}
