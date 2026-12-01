// Class-token analysis shared by semi-lint, /semi-check and the /semi-new-app codemod. No dependencies.
//
// Regex over raw lines missed every new spelling of a colour (border-*-50, divide-*, from-*, …: issues #1–#4).
// Instead, this reads every string literal of a file (className="…", cn("…"), const X = "…", template parts, object
// values) plus @apply lines in CSS, splits them into class tokens, strips variants (hover:, dark:, md:, [&>*]:, !)
// and classifies the colour utility itself. A colour is only allowed when it is a Semi token; the palette rules below
// say which literal spellings are debt.

/** Utility prefixes that take a colour value (longest first so ring-offset wins over ring). */
const COLOUR_PREFIXES = [
  "ring-offset", "decoration", "placeholder", "outline", "divide", "border-x", "border-y", "border-t", "border-r",
  "border-b", "border-l", "border-s", "border-e", "border", "stroke", "accent", "shadow", "caret", "ring", "fill",
  "text", "from", "via", "bg", "to",
];
const NEUTRALS = new Set(["slate", "gray", "zinc", "neutral", "stone"]);
export const HUES = new Set([
  "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet",
  "purple", "fuchsia", "pink", "rose", "primary",
]);
const TEXTLIKE = new Set(["text", "fill", "stroke", "decoration", "placeholder", "caret", "accent"]);
const SURFACE = new Set(["bg", "divide", "ring", "border", "border-x", "border-y", "border-t", "border-r", "border-b", "border-l", "border-s", "border-e"]);

/** Split "md:hover:!bg-white/10" into { variants: ["md", "hover"], utility: "bg-white/10", important } (brackets aware). */
export function splitToken(token) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of token) {
    if (ch === "[" || ch === "(") depth++;
    else if (ch === "]" || ch === ")") depth = Math.max(0, depth - 1);
    if (ch === ":" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  let utility = cur;
  let important = false;
  if (utility.startsWith("!")) (utility = utility.slice(1)), (important = true);
  if (utility.endsWith("!")) (utility = utility.slice(0, -1)), (important = true);
  return { variants: parts, utility, important };
}

/**
 * Colour part of a utility, or null. kind: "white-black" | "neutral" | "hue" | "arbitrary".
 * e.g. "border-t-slate-200/50" → { prefix: "border-t", kind: "neutral", family: "slate", shade: 200, alpha: "50" }
 */
export function parseColour(utility) {
  for (const prefix of COLOUR_PREFIXES) {
    if (!utility.startsWith(prefix + "-")) continue;
    const value = utility.slice(prefix.length + 1);
    let m = value.match(/^(white|black)(?:\/([\w.[\]%]+))?$/);
    if (m) return { prefix, kind: "white-black", family: m[1], shade: null, alpha: m[2] ?? null };
    m = value.match(/^([a-z]+)-(\d{2,3})(?:\/([\w.[\]%]+))?$/);
    if (m && (NEUTRALS.has(m[1]) || HUES.has(m[1]))) {
      return { prefix, kind: NEUTRALS.has(m[1]) ? "neutral" : "hue", family: m[1], shade: Number(m[2]), alpha: m[3] ?? null };
    }
    m = value.match(/^\[(#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb|color-mix)\(.*\))\](?:\/[\w.]+)?$/);
    if (m) return { prefix, kind: "arbitrary", family: m[1], shade: null, alpha: null };
    return null;
  }
  return null;
}

/** Which colour rule a utility breaks, or null. Mirrors docs/DESIGN_SYSTEM.md §2–§3c. */
export function colourRule(utility) {
  const c = parseColour(utility);
  if (!c) return null;
  if (c.kind === "arbitrary") return "hex-colour-class";
  if (c.kind === "white-black") return c.alpha ? null : "no-literal-palette"; // white/10 overlays and sheens stay allowed
  if (c.kind === "neutral") return "no-literal-palette";
  // Brand scale as a solid fill or border (bg-primary-500, border-primary-500): there is no brand scale in 1.0. The
  // brand fill is bg-primary (+ text-on-primary) for the main button and attention marks; borders border-outline-line /
  // border-focus (skip illustration files).
  if (c.family === "primary" && !c.alpha && (c.prefix === "bg" || c.prefix.startsWith("border"))) return "primary-fill";
  // Brand scale as a state colour (ring-primary-500/50, bg-primary-500/15, border-primary-500/30): not themed, so it
  // vanishes for light brands on light surfaces (yellow ring ≈ 1.3:1). The neutral focus / item-* tokens are themed and checked.
  if (c.family === "primary" && !TEXTLIKE.has(c.prefix) && (c.alpha || c.prefix === "ring" || c.prefix === "outline" || c.prefix.startsWith("border")))
    return "accent-state-token";
  // Chromatic hue
  if (TEXTLIKE.has(c.prefix)) return "no-fixed-tone-text";
  if (SURFACE.has(c.prefix) && c.shade <= 200 && !c.alpha) return "no-solid-pastel-surfaces";
  // A chromatic focus or state ring (ring-blue-500, outline-sky-400): focus is ring-focus, selection bg-item-selected / border-outline-line.
  if ((c.prefix === "ring" || c.prefix === "outline") && c.kind === "hue") return "accent-state-token";
  return null;
}

/** text-[13px] / text-[0.8rem] → "arbitrary-text-size" (use the type scale). */
export function sizeRule(utility) {
  return /^text-\[\d+(?:\.\d+)?(?:px|rem|em)\]$/.test(utility) ? "arbitrary-text-size" : null;
}

const RADIUS = /^rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?(?:-(sm|md|lg|xl|2xl|3xl|\[[^\]]+\]))?$/;
/**
 * rounded / rounded-lg / rounded-t-xl / rounded-[10px] → "radius-token". Radii are shape tokens (rounded-chip ·
 * control · card · panel, plus rounded-full / rounded-none), docs/TOKENS.md.
 */
export function radiusRule(utility) {
  return RADIUS.test(utility) ? "radius-token" : null;
}

/** Raw radius utility → its style token (rounded-t-2xl → rounded-t-panel), or null for an arbitrary value. */
export function radiusToken(utility) {
  const m = utility.match(/^(rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?)(?:-(sm|md|lg|xl|2xl|3xl|\[[^\]]+\]))?$/);
  if (!m) return undefined;
  const to = { undefined: "chip", sm: "chip", md: "chip", lg: "control", xl: "card", "2xl": "panel", "3xl": "panel" }[m[2]];
  return to ? `${m[1]}-${to}` : null;
}

/**
 * Escape hatches around the tokens, one rule each (ratchet):
 * - arbitrary-value: p-[13px], gap-[7px], z-[9999], leading-[1.7], bg-panel/[0.05] (arbitrary alpha on a token),
 *   bg-[var(--semi-panel)]. Widths, heights, grid templates, positions and transforms stay allowed: layouts need them.
 *   This sees one utility, so it also reports both halves of the one allowed pair; analyse drops them (marksPair).
 * - tw-shadow: Tailwind's shadow-sm…2xl / shadow / shadow-inner (Semi: shadow-card, shadow-overlay, shadow-float).
 * - text-case: uppercase (labels are sentence case).
 * - leading-override: leading-* other than leading-tight / leading-none (every text size carries its line height).
 */
const SPACING_ARBITRARY = /^-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|z|tracking|opacity)-\[/;
const COLOUR_UTILITY = /^(?:bg|text|border(?:-[xytrblse])?|ring|ring-offset|divide|fill|stroke|outline|from|via|to|decoration|placeholder|caret|accent|shadow)-/;
export function tokenRule(utility) {
  // A bare number (13px, 0.05, 9999) bypasses the scale; env(safe-area-inset-*), max(), vh and calc() are layout.
  if (SPACING_ARBITRARY.test(utility) && /-\[-?\d*\.?\d+(?:px|rem|em)?\]$/.test(utility)) return "arbitrary-value";
  if (COLOUR_UTILITY.test(utility) && (/\/\[[^\]]+\]$/.test(utility) || /-\[(?:var|color-mix)\(/.test(utility))) return "arbitrary-value";
  if (/^shadow(?:-(?:sm|md|lg|xl|2xl|inner))?$/.test(utility)) return "tw-shadow";
  if (utility === "uppercase") return "text-case";
  if (/^leading-/.test(utility) && !/^leading-(?:tight|none)$/.test(utility)) return "leading-override";
  return null;
}

const CSS_COLOUR_LITERAL = /^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|(?:rgb|rgba|hsl|hsla|oklch)\([^)]*\))$/;
/** A whole string literal that is a CSS colour ("#fff", "rgb(0 0 0 / .5)"): inline styles, chart configs. */
export const isColourLiteral = (s) => CSS_COLOUR_LITERAL.test(s.trim());

/**
 * Every string literal of a JS/TS(X) source with the line it starts on, its raw [start, end) offsets and the offset
 * of its opening quote / backtick (`open`): '…', "…", `…` (template text outside ${…}).
 * Comments, regex literals and JSX text are skipped. A tokenizer, not a parser: it only has to find strings.
 */
export function extractStrings(src) {
  const out = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  let prevSignificant = ""; // last non-space char outside strings/comments, to tell a regex from a division
  // No `<` / `>` / `}`: in JSX those precede `</tag>` and `/>`, never a regex.
  const regexCanStart = () => !prevSignificant || /[(,=:[!&|?{;+\-*%~^]$/.test(prevSignificant) || /\b(?:return|typeof|case|do|else|in|of|void|yield|await)$/.test(prevSignificant);
  const pushWord = () => {
    const m = src.slice(Math.max(0, i - 12), i).match(/[A-Za-z_$][\w$]*$/);
    return m ? m[0] : src[i - 1];
  };

  function readQuoted(q) {
    const startLine = line;
    let s = "";
    i++;
    const start = i;
    while (i < n && src[i] !== q) {
      if (src[i] === "\\") {
        s += src[i + 1] ?? "";
        if (src[i + 1] === "\n") line++;
        i += 2;
        continue;
      }
      if (src[i] === "\n") {
        if (q !== "`") break; // unterminated ' or " string: stop at the line end
        line++;
      }
      s += src[i++];
    }
    out.push({ value: s, line: startLine, start, end: i, open: start - 1 });
    i++;
  }

  function readTemplate() {
    let startLine = line;
    let s = "";
    const open = i;
    i++;
    let start = i;
    while (i < n && src[i] !== "`") {
      if (src[i] === "\\") {
        s += src[i + 1] ?? "";
        i += 2;
        continue;
      }
      if (src[i] === "$" && src[i + 1] === "{") {
        out.push({ value: s, line: startLine, start, end: i, open });
        s = "";
        i += 2;
        skipExpression();
        startLine = line;
        start = i;
        continue;
      }
      if (src[i] === "\n") line++;
      s += src[i++];
    }
    out.push({ value: s, line: startLine, start, end: i, open });
    i++;
  }

  function skipExpression() {
    let depth = 1;
    while (i < n && depth > 0) {
      const ch = src[i];
      if (ch === "{") depth++, i++;
      else if (ch === "}") depth--, i++;
      else if (!step()) i++;
    }
  }

  // Consumes one comment / string / regex at i; returns false when src[i] is ordinary code.
  function step() {
    const ch = src[i];
    if (ch === "\n") {
      line++;
      i++;
      return true;
    }
    if (ch === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      return true;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") line++;
        i++;
      }
      i += 2;
      return true;
    }
    if (ch === "'" || ch === '"') {
      readQuoted(ch);
      prevSignificant = "x";
      return true;
    }
    if (ch === "`") {
      readTemplate();
      prevSignificant = "x";
      return true;
    }
    if (ch === "/" && regexCanStart()) {
      i++;
      let inClass = false;
      while (i < n && src[i] !== "\n") {
        if (src[i] === "\\") i += 2;
        else if (src[i] === "[") inClass = true, i++;
        else if (src[i] === "]") inClass = false, i++;
        else if (src[i] === "/" && !inClass) break;
        else i++;
      }
      i++;
      while (i < n && /[a-z]/.test(src[i])) i++;
      prevSignificant = "x";
      return true;
    }
    return false;
  }

  while (i < n) {
    if (step()) continue;
    const ch = src[i];
    if (!/\s/.test(ch)) {
      i++;
      prevSignificant = /[A-Za-z_$\d]/.test(ch) ? pushWord() : ch;
      continue;
    }
    i++;
  }
  return out;
}

/** @apply contents of a CSS file, with their lines. */
export function extractApply(src) {
  const out = [];
  let offset = 0;
  src.split(/\n/).forEach((l, idx) => {
    const m = l.match(/@apply\s+([^;]+);?/);
    if (m) out.push({ value: m[1], line: idx + 1, start: offset + m.index + m[0].indexOf(m[1]), end: offset + m.index + m[0].indexOf(m[1]) + m[1].length });
    offset += l.length + 1;
  });
  return out;
}

// SVG geometry and inline style values ("0 0 24 24", "M 8 4 C …", "opacity 0.2s ease") and the bodies of tagged
// templates (glsl`…`, /* glsl */ `…`, css`…`, sql`…`) are never class lists.
const NOT_CLASS_ATTR = /(?:^|[\s{(,])(?:viewBox|d|points|transform|gradientTransform|patternTransform|pathLength|strokeDasharray|stroke-dasharray|style|path|transition|boxShadow|transform|filter|backgroundImage|clipPath|fontFamily|animation|gridTemplateColumns|gridTemplateRows|gridTemplateAreas)\s*[=:]\s*\{?\s*$/;
const TAGGED_TEMPLATE = /(?:\b(?:glsl|wgsl|css|sql|gql|graphql|html|svg|md)|\/\*\s*(?:glsl|wgsl|css|sql|gql|graphql|html|svg)\s*\*\/)\s*$/;
/** True when a string from extractStrings sits where no class list can be: an SVG / style attribute or a tagged template. */
export function inNonClassPosition(src, s) {
  if (s.open === undefined) return false;
  const before = src.slice(Math.max(0, s.open - 60), s.open);
  return src[s.open] === "`" ? TAGGED_TEMPLATE.test(before) || NOT_CLASS_ATTR.test(before) : NOT_CLASS_ATTR.test(before);
}

const UTILITY = /^-?@?[a-z][a-z0-9.-]*(?:\[[^\s\]]*\]|\([^\s)]*\))?(?:\/(?:[\w.%-]+|\[[^\s\]]*\]))?$|^\[[^\s\]]+\]$/;
const VARIANT = /^[a-z0-9@*[][\w@*&>+~=.:/()%#,'"^$|![\]-]*$/;
/**
 * True when every token of a string is shaped like a Tailwind class (lower-case utility, optional variants and !).
 * Prose ("Máy in và Job in"), numbers ("0 0 24 24"), SVG paths, CSS values and code that the tokenizer mistook for a
 * string all fail, so the codemod never rewrites them.
 */
export function isClassList(value) {
  const tokens = tokensOf(value);
  return tokens.length > 0 && tokens.every((t) => {
    if (t.length > 160 || /[^\x21-\x7e]/.test(t)) return false;
    const { variants, utility } = splitToken(t);
    return UTILITY.test(utility) && variants.every((v) => VARIANT.test(v));
  });
}

/** Class-like tokens of one string (drops prose: only tokens shaped like utilities survive later checks). */
export const tokensOf = (value) => value.split(/\s+/).filter(Boolean);

/**
 * Offsets (in the string's value) of a whole `pt-[0.12em] -mt-[0.12em]`: room for a stacked capital above an app's own
 * truncated text (docs/TOKENS.md, "Text size"). Empty unless both are in this one class list, each spelled exactly so.
 */
function marksPair(src, { value, start, end, open }) {
  if (!value.includes("-mt-[0.12em]") || !value.includes("pt-[0.12em]") || !isClassList(value)) return new Set();
  const template = src[open] === "`";
  // As long as `value` plus one character before it: an escape is a "\\", a `${}` that touches an edge is a "$".
  const text = (template && src[start - 1] === "}" ? "$" : " ") + src.slice(start, end).replace(/\\[^]?/g, "\\") + (template && src[end] === "$" ? "$" : " ");
  const halves = [...text.matchAll(/(?<=[ \t\n\r\f])(?:pt|-mt)-\[0\.12em\](?=[ \t\n\r\f])/g)];
  return new Set(new Set(halves.map((m) => m[0])).size === 2 ? halves.map((m) => m.index - 1) : []);
}

/**
 * All colour / size / radius findings of a file: [{ rule, line, token }].
 * `css` selects @apply extraction; everything else is treated as JS/TS.
 */
export function analyse(src, { css = false } = {}) {
  const findings = [];
  const strings = css ? extractApply(src) : extractStrings(src).filter((s) => !inNonClassPosition(src, s));
  for (const s of strings) {
    const { value, line } = s;
    if (!css && isColourLiteral(value)) {
      findings.push({ rule: "literal-colour-value", line, token: value.trim() });
      continue;
    }
    const excused = css ? new Set() : marksPair(src, s);
    for (const { 0: token, index } of value.matchAll(/\S+/g)) {
      if (excused.has(index) || token.length > 80 || !/^[!\w[\-:&>*.#%/()@,=\]]+$/.test(token)) continue;
      const { utility } = splitToken(token);
      const rule = colourRule(utility) ?? sizeRule(utility) ?? radiusRule(utility) ?? tokenRule(utility);
      if (rule) findings.push({ rule, line, token });
    }
  }
  return findings;
}
