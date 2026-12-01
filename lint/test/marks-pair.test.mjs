// node --test lint/test — the one arbitrary spacing the lint accepts (#281): `pt-[0.12em] -mt-[0.12em]` as a pair in one
// class string (docs/TOKENS.md, "Text size"). The expected findings of tests 2, 3, 5 and 6 are those of v1.5.0.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyse, tokenRule } from "../classes.mjs";
import { scan } from "../semi-lint.mjs";

const PT = "pt-[0.12em]";
const MT = "-mt-[0.12em]";
/** The tokens `arbitrary-value` reports, in order; any other rule fails the test. */
const found = (src, opts) =>
  analyse(src, opts).map((f) => {
    assert.equal(f.rule, "arbitrary-value", `${f.rule} ${f.token} in ${src}`);
    return f.token;
  });

test("1: both classes in one class list are no finding, in any order and place", () => {
  for (const list of [`truncate ${PT} ${MT}`, `truncate ${MT} ${PT}`, `${PT} min-w-0 truncate ${MT} text-ui`, `${MT} line-clamp-2 hover:bg-item-hover ${PT}`, `${PT} ${MT}`]) {
    assert.deepEqual(found(`<p className="${list}">x</p>`), [], list);
    assert.deepEqual(found(`cn("${list}", on && "p-2")`), [], list);
    assert.deepEqual(found(`const a = '${list}';`), [], list);
    assert.deepEqual(found(`<p className={\`\${a} ${list} \${b}\`}>x</p>`), [], list);
    assert.deepEqual(found(`<p className={\`\${a}\n  ${list}\n\${b}\`}>x</p>`), [], list);
  }
  assert.deepEqual(found(`"before:content-[\\"x\\"] ${PT} ${MT}"`), [], "an escape elsewhere in the string");
  assert.deepEqual(found(`"${PT} ${MT} ${PT}"`), [], "a whole duplicate");
});

test("1: through scan, as an app sees it", () => {
  const dir = mkdtempSync(join(tmpdir(), "semi-marks-"));
  const file = join(dir, "page.tsx");
  writeFileSync(file, `export const A = () => <p className="truncate ${PT} ${MT}">x</p>;\nexport const B = () => <p className="truncate ${PT}">x</p>;\n`);
  const { hard, hits } = scan([file], {}, dir);
  rmSync(dir, { recursive: true });
  assert.deepEqual([hard, hits], [[], [{ file: "page.tsx", line: 2, rule: "arbitrary-value", token: PT }]]);
});

test("2: one half alone, or the halves in two strings, stay findings", () => {
  for (const [src, tokens] of [
    [`<p className="truncate ${PT}">x</p>`, [PT]],
    [`<p className="truncate ${MT}">x</p>`, [MT]],
    [`"${PT} ${PT}"`, [PT, PT]],
    [`cn("truncate ${PT}", "${MT}")`, [PT, MT]],
    [`cn(on ? "a ${PT}" : "a ${MT}")`, [PT, MT]],
    [`\`truncate ${PT} \${x} ${MT}\``, [PT, MT]],
    [`<p className="truncate ${PT}\n  ${MT}">x</p>`, [PT]], // the rest of a quoted string after its line end is read as code
    [`<p>Don't <b className="a ${PT} b">x</b><b className="a ${MT} b">`, [PT, MT]],
    [`"Dùng ${PT} ${MT}"`, [PT, MT]], // prose
    [`\`h-[\${n}px] ${PT} ${MT}\``, [PT, MT]], // a ${} inside brackets in the same part
  ])
    assert.deepEqual(found(src), tokens, src);
});

const OTHER = ["md:pt-[0.12em]", "md:-mt-[0.12em]", "!pt-[0.12em]", "!-mt-[0.12em]", "pt-[0.12em]!", "-mt-[0.12em]!", "pt-[.12em]", "-mt-[.12em]", "pt-[0.13em]", "pt-[0.12rem]", "mt-[-0.12em]", "-mt-[2px]", "py-[0.12em]", "pb-[0.12em]", "-mb-[0.12em]"];
for (const token of OTHER)
  test(`3: another spelling is neither a half nor excused: ${token}`, () => {
    assert.deepEqual(found(`"truncate ${token}"`), [token]);
    assert.deepEqual(found(`"truncate ${PT} ${token} ${MT}"`), [token]);
    for (const half of [PT, MT]) {
      assert.deepEqual(found(`"truncate ${half} ${token}"`), [half, token]);
      assert.deepEqual(found(`"truncate ${token} ${half}"`), [token, half]);
    }
  });

test("3: both halves with a variant or !, or with an escape inside, are no pair", () => {
  for (const pair of [["md:pt-[0.12em]", "md:-mt-[0.12em]"], ["!pt-[0.12em]", "!-mt-[0.12em]"], ["pt-[0.12em]!", "-mt-[0.12em]!"]])
    assert.deepEqual(found(`"truncate ${pair.join(" ")}"`), pair);
  for (const src of [`"p\\t-[0.12em] ${MT}"`, `"${PT} -mt-[\\0.12em]"`, `"${PT} truncate\\\n${MT}"`]) assert.deepEqual(found(src), [PT, MT], src);
});

test("3: a no-break space does not separate two classes in HTML: no pair", () => {
  for (const src of [`"truncate ${PT}\u00a0${MT}"`, `"truncate\u00a0${PT} ${MT}"`, `"${PT} ${MT}\u00a0truncate"`]) assert.deepEqual(found(src), [PT, MT], src);
  for (const ws of ["\t", "\r\n", "\f"]) assert.deepEqual(found(`\`${PT}${ws}${MT}\``), [], JSON.stringify(ws));
});

test("4: the pair excuses only itself", () => {
  const src = `\n<p className="p-[13px] ${PT} bg-white gap-[7px] ${MT} text-[13px] rounded-lg">x</p>`;
  assert.deepEqual(analyse(src), [
    { rule: "arbitrary-value", line: 2, token: "p-[13px]" },
    { rule: "no-literal-palette", line: 2, token: "bg-white" },
    { rule: "arbitrary-value", line: 2, token: "gap-[7px]" },
    { rule: "arbitrary-text-size", line: 2, token: "text-[13px]" },
    { rule: "radius-token", line: 2, token: "rounded-lg" },
  ]);
  assert.equal(tokenRule(PT), "arbitrary-value");
  assert.equal(tokenRule(MT), "arbitrary-value");
});

test("5: a token that a template expression touches is not exact", () => {
  for (const [src, tokens] of [
    [`\`truncate ${PT} ${MT}\${x}\``, [PT, MT]],
    [`\`truncate ${MT} ${PT}\${x}\``, [MT, PT]],
    [`\`\${v}${PT} ${MT}\``, [PT, MT]],
    [`\`\${v}${MT} ${PT}\``, [MT, PT]],
    [`\`a ${PT} ${MT} ${PT}\${x}\``, [PT]], // the unfinished third token only
    [`\`\${v}${MT} ${PT} ${MT}\``, [MT]],
  ])
    assert.deepEqual(found(src), tokens, src);
  // unfinished or odd sources do not crash
  for (const src of ["", "``", '""', `"${PT} ${MT}`, `\`${PT} ${MT}`, `\`${PT} ${MT} \${`, `"${PT} ${MT} \\`]) assert.doesNotThrow(() => analyse(src), src);
});

test("6: @apply in a CSS file is never excused", () => {
  for (const [src, tokens] of [
    [`.a { @apply truncate ${PT} ${MT}; }`, [PT, MT]],
    [`.a { @apply ${PT} ${MT} !important; }`, [PT, MT]],
    [`.a { @apply ${PT}; } .b { @apply ${MT}; }`, [PT]], // extractApply reads one @apply per line, to its first ;
    [`.a { @apply ${PT} } .b { @apply ${MT}; }`, [PT, MT]],
    [`.a {\n  @apply ${PT};\n  @apply ${MT};\n}`, [PT, MT]],
  ])
    assert.deepEqual(found(src, { css: true }), tokens, src);
});

test("7: documented limit: the box's other classes are not checked", () => {
  assert.deepEqual(found(`"${PT} ${MT} text-ui"`), []);
  assert.deepEqual(found(`"mt-4 truncate ${PT} ${MT}"`), []);
});
