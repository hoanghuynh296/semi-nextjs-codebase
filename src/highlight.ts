// A small syntax highlighter for CodeBlock: no dependency, pure and synchronous, so the server and the client render the
// same spans (SSR safe) and a token only changes a colour, never a width (no layout shift: no bold, no italic).
// It is a lexer, not a parser: one list of sticky regexes per language, the first that matches at the cursor wins.
// Good for reading a snippet, not for tooling; unknown languages and very long inputs stay plain.

export type TokenType = "comment" | "string" | "number" | "keyword" | "fn" | "type" | "tag" | "attr" | "variable" | "punct";
export type Token = [type: TokenType | null, text: string];

type State = { cmd: boolean; inTag: boolean; prevKw: string };
type Classify = (text: string, code: string, end: number, st: State) => TokenType | null;
type Rule = [re: RegExp, type: TokenType | null | Classify, when?: (st: State, code: string, pos: number) => boolean];

/** Languages by name, with the usual aliases (the file extension works too). */
export const LANGUAGES = ["ts", "tsx", "js", "jsx", "json", "css", "html", "bash", "python"] as const;
const ALIASES: Record<string, string> = {
  typescript: "ts", mts: "ts", cts: "ts", javascript: "js", mjs: "js", cjs: "js", jsonc: "json", json5: "json", htm: "html", xml: "html", svg: "html", vue: "html",
  sh: "bash", shell: "bash", zsh: "bash", console: "bash", py: "python",
};

/** `language` when given, else the extension of `title` ("app/globals.css" → css); null when unknown (plain text). */
export function resolveLanguage(language?: string, title?: string): string | null {
  const raw = (language ?? title?.match(/\.([A-Za-z0-9]+)$/)?.[1] ?? "").toLowerCase();
  const name = ALIASES[raw] ?? raw;
  return (LANGUAGES as readonly string[]).includes(name) ? name : null;
}

// Above this the block stays plain: the lexer is linear, but thousands of spans are not worth a snippet viewer.
const MAX_CHARS = 40_000;

const sticky = (re: RegExp) => new RegExp(re.source, re.flags.replace("y", "") + "y");
// `re` must be a module-level sticky regex (hoisted below), never a literal written at the call site: that would be a new object per call.
const after = (code: string, end: number, re: RegExp) => {
  re.lastIndex = end;
  return re.test(code);
};
const AFTER_0 = sticky(/\s*(?:<[^<>()\n]*>)?\(/);
const AFTER_1 = sticky(/\s*:/);
const AFTER_2 = sticky(/\s*:(?!:)[^{};\n]*(?:[;}\n]|$)/);
const AFTER_3 = sticky(/\(/);
const AFTER_4 = sticky(/\s*\(/);
const words = (s: string) => new Set(s.split(" "));
const r = (re: RegExp, type: Rule[1], when?: Rule[2]): Rule => [sticky(re), type, when];

const JS_KEYWORDS = words(
  "as async await break case catch class const continue debugger declare default delete do else enum export extends finally for from function get if implements import in instanceof interface is keyof let namespace new of readonly return satisfies set static super switch throw try type typeof var void while with yield abstract private protected public override infer",
);
const JS_LITERALS = words("true false null undefined this NaN Infinity");
const jsIdent: Classify = (t, code, end) => {
  if (JS_KEYWORDS.has(t)) return "keyword";
  if (JS_LITERALS.has(t)) return "number";
  if (after(code, end, AFTER_0)) return "fn";
  if (/^[A-Z]/.test(t) && /[a-z]/.test(t)) return "type";
  return null;
};
const jsRules = (jsx: boolean): Rule[] => [
  r(/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/, "comment"),
  r(/"(?:[^"\\\n]|\\[\s\S])*"?|'(?:[^'\\\n]|\\[\s\S])*'?|`(?:[^`\\]|\\[\s\S])*`?/, "string"),
  ...(jsx ? [r(/<\/?(?=[A-Za-z])[\w.]*/, "tag", (_s, c, p) => !/[\w)\]]/.test(c[p - 1] ?? "")), r(/[\w-]+(?==["{])/, "attr", (_s, c, p) => /\s/.test(c[p - 1] ?? ""))] : []),
  r(/0[xX][\da-fA-F_]+n?|0[bB][01_]+n?|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?/, "number", (_s, c, p) => !/[\w$]/.test(c[p - 1] ?? "")),
  r(/[A-Za-z_$][\w$]*/, jsIdent),
  r(/[{}()[\];,.:?<>=!+\-*/%&|^~@]+/, "punct"),
];

const jsonRules: Rule[] = [
  r(/"(?:[^"\\\n]|\\[\s\S])*"?/, (_t, code, end) => (after(code, end, AFTER_1) ? "attr" : "string")),
  r(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"),
  r(/true|false|null/, "number"),
  r(/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/, "comment"),
  r(/[{}[\],:]+/, "punct"),
];

const cssRules: Rule[] = [
  r(/\/\*[\s\S]*?(?:\*\/|$)/, "comment"),
  r(/"(?:[^"\\\n]|\\[\s\S])*"?|'(?:[^'\\\n]|\\[\s\S])*'?/, "string"),
  r(/@[\w-]+/, "keyword"),
  r(/#[\da-fA-F]{3,8}\b/, "number"),
  r(/[.#][A-Za-z_][\w-]*/, "type"),
  // A declaration: `name:` followed on the same line by a value that ends in `;`, `}` or the line (a selector like `a:hover {` does not).
  r(/--?[A-Za-z_][\w-]*|[A-Za-z_][\w-]*/, (t, code, end) => (t.startsWith("--") || after(code, end, AFTER_2) ? "attr" : after(code, end, AFTER_3) ? "fn" : null)),
  r(/-?(?:\d+\.?\d*|\.\d+)[a-zA-Z%]*/, "number"),
  r(/[{}()[\];,:>+~*=!]+/, "punct"),
];

const htmlRules: Rule[] = [
  r(/<!--[\s\S]*?(?:-->|$)/, "comment"),
  r(/<![\w\s]*>?/, "keyword"),
  r(/<\/?[A-Za-z][\w:.-]*/, (_t, _c, _e, st) => ((st.inTag = true), "tag")),
  r(/\/?>/, (_t, _c, _e, st) => ((st.inTag = false), "tag"), (st) => st.inTag),
  r(/"[^"]*"?|'[^']*'?/, "string", (st) => st.inTag),
  r(/=/, "punct", (st) => st.inTag),
  r(/[\w:@.-]+/, "attr", (st) => st.inTag),
  r(/&#?\w+;/, "number"),
];

const SH_KEYWORDS = words("if then else elif fi for while until do done case esac in function select time");
const SH_CMD_KEEP = words("if then else elif do while until time");
const bashRules: Rule[] = [
  r(/\\\n/, null),
  r(/#[^\n]*/, "comment", (_s, c, p) => p === 0 || /\s/.test(c[p - 1])),
  r(/"(?:[^"\\]|\\[\s\S])*"?|'[^']*'?/, "string"),
  r(/\$(?:\{[^}\n]*\}?|\([^()\n]*\)?|[\w@#?*!$-]+)/, "variable"),
  r(/\s+/, (t, _c, _e, st) => ((st.cmd ||= t.includes("\n")), null)),
  r(/[|&;(]+/, (_t, _c, _e, st) => ((st.cmd = true), "punct")),
  r(/[<>)]+/, "punct"),
  r(/--?[A-Za-z][\w-]*/, "attr", (_s, c, p) => p === 0 || /\s/.test(c[p - 1])),
  r(/[^\s|&;<>()$"'`\\]+/, (t, _c, _e, st) => {
    if (SH_KEYWORDS.has(t)) return ((st.cmd = SH_CMD_KEEP.has(t)), "keyword");
    if (st.cmd && /^[A-Za-z_]\w*=/.test(t)) return "variable";
    const wasCmd = st.cmd;
    st.cmd = false;
    if (wasCmd) return "fn";
    return /^\d+$/.test(t) ? "number" : null;
  }),
  r(/[\s\S]/, null),
];

const PY_KEYWORDS = words(
  "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case",
);
const PY_LITERALS = words("True False None self cls");
const pyRules: Rule[] = [
  r(/#[^\n]*/, "comment"),
  r(/[rRbBfFuU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$))/, "string"),
  r(/[rRbBfFuU]{0,2}(?:"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)/, "string"),
  r(/@[\w.]+/, "fn"),
  r(/0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?j?/, "number", (_s, c, p) => !/\w/.test(c[p - 1] ?? "")),
  r(/[A-Za-z_]\w*/, (t, code, end, st) => {
    const prev = st.prevKw;
    st.prevKw = t;
    if (PY_KEYWORDS.has(t)) return "keyword";
    if (PY_LITERALS.has(t)) return "number";
    if (prev === "def") return "fn";
    if (prev === "class") return "type";
    if (after(code, end, AFTER_4)) return /^[A-Z]/.test(t) ? "type" : "fn";
    return /^[A-Z]/.test(t) && /[a-z]/.test(t) ? "type" : null;
  }),
  r(/[{}()[\];,.:<>=!+\-*/%&|^~]+/, "punct"),
];

const RULES: Record<string, Rule[]> = {
  ts: jsRules(false), tsx: jsRules(true), js: jsRules(true), jsx: jsRules(true), json: jsonRules, css: cssRules, html: htmlRules, bash: bashRules, python: pyRules,
};

/** The tokens of `code` in `language` (a name or alias from LANGUAGES); one plain token when it is unknown or too long. */
export function highlight(code: string, language: string | null): Token[] {
  const rules = language ? RULES[language] : undefined;
  if (!rules || code.length > MAX_CHARS) return [[null, code]];
  const st: State = { cmd: true, inTag: false, prevKw: "" };
  const out: Token[] = [];
  const push = (type: TokenType | null, text: string) => {
    const last = out[out.length - 1];
    if (last && last[0] === type) last[1] += text;
    else out.push([type, text]);
  };
  let pos = 0;
  while (pos < code.length) {
    let hit = false;
    for (const [re, type, when] of rules) {
      if (when && !when(st, code, pos)) continue;
      re.lastIndex = pos;
      const m = re.exec(code);
      if (!m || !m[0]) continue;
      const end = pos + m[0].length;
      push(typeof type === "function" ? type(m[0], code, end, st) : type, m[0]);
      pos = end;
      hit = true;
      break;
    }
    if (!hit) push(null, code[pos++]);
  }
  return out;
}

// Utilities are spelled out so Tailwind finds them. Every colour is a themed tone (contrast >= 4.5:1 on the block surface in both themes).
export const TOKEN_CLASS: Record<TokenType, string> = {
  comment: "text-muted",
  punct: "text-body",
  keyword: "text-tone-purple",
  string: "text-tone-emerald",
  number: "text-tone-orange",
  fn: "text-tone-blue",
  type: "text-tone-teal",
  tag: "text-tone-rose",
  attr: "text-tone-sky",
  variable: "text-tone-amber",
};
