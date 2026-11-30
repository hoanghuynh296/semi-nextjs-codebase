// node --test lint/test — the product's text size (data-text-size, #249): the tokens, the generated CSS, semi-lint's
// warnings. The computed sizes (nothing set = v1.4.0; the table per device) are in tests/text-size.spec.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { iconRoles, iconUtilities, textSizeCompact, textSizeContrast, textSizeCss, textSizeIds, textSizeTable } from "../../scripts/token-css.mjs";
import { scan, TEXT_SIZES, WARN } from "../semi-lint.mjs";

const root = join(import.meta.dirname, "../..");
const tokens = JSON.parse(readFileSync(join(root, "tokens/tokens.json"), "utf8"));
const css = readFileSync(join(root, "tokens/tokens.css"), "utf8");

const warn = (code, { file = "app/layout.tsx", cfg = {} } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "semi-text-size-"));
  mkdirSync(join(dir, file, ".."), { recursive: true });
  writeFileSync(join(dir, file), code);
  const r = scan([join(dir, file)], cfg, dir);
  rmSync(dir, { recursive: true });
  return r.warnings.filter((w) => /^text-(?:size|control-place|chrome-pressed)$/.test(w.rule));
};
const px = (table) => Object.fromEntries(Object.entries(table).map(([k, { size, line }]) => [k.slice(5), line ? `${size}/${line}` : `${size}`]));

test("text size: the owner's table (C-025, C-027)", () => {
  const desktop = { ui: "15/22", lead: "16", input: "15/22", control: "13/18", chrome: "12/16", overline: "11", "nav-label": "11", tag: "11", badge: "11" };
  const touch = { hero: "34/41", "title-xl": "34/41", "tab-xl": "28/34", figure: "20/25", lead: "17/22", input: "17/22", control: "15/20", chrome: "13/18", overline: "12/16", "nav-label": "12/16", tag: "12/16", badge: "11" };
  assert.deepEqual(textSizeIds(tokens), ["dense", "standard"]);
  for (const id of ["dense", "standard"]) assert.deepEqual(px(textSizeTable(tokens, id, "desktop")), desktop);
  assert.deepEqual(px(textSizeTable(tokens, "dense", "touch")), { ...touch, ui: "15/20", section: "20/25" });
  assert.deepEqual(px(textSizeTable(tokens, "standard", "touch")), { ...touch, ui: "17/22", section: "22/28" });
  assert.equal(tokens.product.textSize.$touch, "(width < 64rem), (pointer: coarse)");
});

test("text size: compact is 14 / 15 on desktop and the plain table on touch; contrast keeps its headings, never under the table", () => {
  assert.deepEqual(px(textSizeCompact(tokens, "dense", "desktop")), { ui: "14/22", lead: "15/24", input: "14/22" });
  assert.deepEqual(px(textSizeCompact(tokens, "dense", "touch")), { ui: "15/20", lead: "17/22", input: "17/22" });
  assert.deepEqual(px(textSizeCompact(tokens, "standard", "touch")), { ui: "17/22", lead: "17/22", input: "17/22" });
  for (const id of textSizeIds(tokens)) {
    assert.deepEqual(px(textSizeContrast(tokens, id, false)), { figure: "22", section: "24", "tab-xl": "32", "title-xl": "52", hero: "44" });
    assert.deepEqual(px(textSizeContrast(tokens, id, true)), { figure: "22", section: "24", "tab-xl": "28/34", "title-xl": "52", hero: "34/41" });
  }
});

test("text size: opt-in. Every selector it adds needs the attribute, and nothing else in tokens.css mentions it", () => {
  const block = textSizeCss(tokens);
  assert.ok(css.includes(block));
  assert.doesNotMatch(css.replace(block, "").replace(iconUtilities(tokens), "").replace(/\/\*.*?\*\//gs, ""), /data-text-size|--semi-text-[\w-]+-(?:compact|contrast|even)/);
  const selectors = [...block.replace(/\/\*.*?\*\//gs, "").matchAll(/([^{}]+)\{(?=[^{}]*\})/g)].flatMap((m) => m[1].trim().split(/,\n\s*/));
  assert.ok(selectors.length > 8);
  for (const s of selectors) assert.match(s, /\[data-text-size="(?:dense|standard)"\]/, s);
  assert.doesNotMatch(block, /\d+px|:root/); // rem only
});

test("text size: semi-touch and the bare-field rule are the tokens' touch widths inside a text size, and every 44px class of the components is behind semi-touch", () => {
  const ids = textSizeIds(tokens);
  const global = readFileSync(join(root, "styles/base-global.css"), "utf8");
  const variant = /@custom-variant semi-touch \{\s*@media ([^{]+) \{\s*&:where\(([^{]+)\) \{/.exec(global);
  assert.equal(variant[1], tokens.product.textSize.$touch);
  assert.equal(variant[2], ids.map((id) => `[data-text-size="${id}"], [data-text-size="${id}"] *`).join(", "));
  const layers = readFileSync(join(root, "styles/base-layers.css"), "utf8");
  assert.ok(layers.includes(`@media ${tokens.product.textSize.$touch} {\n    :where(${ids.map((id) => `[data-text-size="${id}"]`).join(", ")}) :is(input`));
  assert.ok(css.includes("--semi-touch-target: 2.75rem;"));
  let classes = 0;
  for (const dir of ["src", "styles"])
    for (const f of readdirSync(join(root, dir)).filter((f) => /\.tsx?$/.test(f))) {
      const code = readFileSync(join(root, dir, f), "utf8").replace(/\/\*.*?\*\//gs, "").replace(/^\s*\/\/.*$/gm, "");
      for (const [c] of code.matchAll(/[^\s"'`]*\(--semi-touch-target\)[^\s"'`]*/g)) {
        classes++;
        assert.match(c, /^semi-touch:/, `${f}: ${c}`);
      }
      // the phone-only touch size always has its pair, so a tablet under a text size gets it too
      for (const line of code.split("\n"))
        for (const [, u] of line.matchAll(/pointer-coarse:max-sm:(min-h-11|min-w-11|size-11|before:h-11)(?![\w.])/g))
          assert.ok(line.includes(`semi-touch:${u.replace("-11", "-(--semi-touch-target)")}`), `${f}: ${u}`);
    }
  assert.ok(classes > 60);
});

test("text size: every truncating label of the components carries semi-marks, and none of them a margin or padding that would replace half of it", () => {
  // boxes that need no room above: their own padding, a fixed height around centred digits, a slot for any content
  const without = ["pt-2 pb-1 text-chrome font-medium text-muted truncate", "flex-1 min-w-0 truncate\">{left}", "text-section tabular-nums truncate flex-1", "h-9 rounded-control flex items-center justify-center text-ui", "max-w-[150px] truncate"];
  let labels = 0;
  for (const f of readdirSync(join(root, "src")).filter((f) => /\.tsx?$/.test(f)))
    for (const line of readFileSync(join(root, "src", f), "utf8").split("\n")) {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
      for (const [, cls] of line.matchAll(/["`]([^"`]*)/g)) {
        if (!/(^|\s)(truncate|line-clamp-\d)(?=\s|$)/.test(cls) || without.some((w) => line.includes(w))) continue;
        if (/[.,;:]\s/.test(cls)) continue; // prose in a template
        labels++;
        assert.match(cls, /(^|\s)semi-marks(?=\s|$)/, `${f}: ${cls}`);
        assert.doesNotMatch(cls.replace("-mt-[calc(var(--spacing)+var(--semi-marks,0px))]", ""), /(^|\s)-?(m|mt|my|p|pt|py)-[\w\[.]/, `${f}: ${cls}`);
      }
    }
  assert.ok(labels > 80, String(labels));
});

test("text size: a wrong entry in tokens.json fails the build", () => {
  const bad = structuredClone(tokens);
  bad.product.textSize.dense.touch["text-ui"] = "15/20";
  assert.throws(() => textSizeCss(bad), /text|px/);
  const unknown = structuredClone(tokens);
  unknown.product.textSize.dense.touch["text-nope"] = "15px";
  assert.throws(() => textSizeCss(unknown), /text-nope is not a type token/);
});

test("semi-lint: knows the values of tokens.json; its rules are warnings", () => {
  assert.deepEqual(TEXT_SIZES, textSizeIds(tokens));
  for (const id of ["text-size", "text-control-place", "text-chrome-pressed"]) assert.ok(WARN.some(([w]) => w === id), id);
});

test("text-size: <html> and semi-lint.json say the same; unknown values; wrappers and dynamic values pass", () => {
  const html = (a) => `export default function L({ children }) {\n  return <html lang="vi"${a}><body>{children}</body></html>;\n}\n`;
  const PASS = [
    [html(""), {}],
    [html(' data-text-size="dense"'), { textSize: "dense" }],
    [html(` data-text-size={"standard"}`), { textSize: "standard" }],
    [html(" data-text-size={size}"), { textSize: "dense" }],
    [html(" {...look}"), { textSize: "dense" }],
    [`<div data-text-size="standard" />`, { textSize: "dense" }], // a wrapper
    [`// <html data-text-size="dense">\n`, {}],
    [html(' data-text-size="dense"'), { textSize: "dense", density: "compact" }],
  ];
  for (const [code, cfg] of PASS) assert.deepEqual(warn(code, { cfg }), [], code);
  const FAIL = [
    [html(""), { textSize: "dense" }, /no data-text-size.*"textSize": "dense"/],
    [html(' data-text-size="dense"'), {}, /data-text-size="dense" but semi-lint\.json has no "textSize"/],
    [html(' data-text-size="dense"'), { textSize: "standard" }, /data-text-size="dense".*"textSize": "standard"/],
    [html(' data-text-size="large"'), {}, /data-text-size="large" is not "dense" or "standard"/],
    [`<div data-text-size="compact" />`, {}, /does nothing/],
    [`<p />`, { textSize: "big" }, /"textSize": "big" is not/],
  ];
  for (const [code, cfg, message] of FAIL) {
    const hits = warn(code, { cfg });
    assert.equal(hits.length, 1, `${code} ${JSON.stringify(hits)}`);
    assert.equal(hits[0].rule, "text-size");
    assert.match(hits[0].message, message);
  }
  assert.deepEqual(warn(html(""), { cfg: { textSize: "dense", disable: ["text-size"] } }), []);
  assert.deepEqual(warn(`// semi-lint-allow text-size: print layout\n<html>`, { cfg: { textSize: "dense" } }), []);
});

test("text-size: only the first <html> of an app layout is compared; email and print templates are not", () => {
  const html = `export default () => <html lang="vi"><body /></html>;\n`;
  const cfg = { textSize: "dense" };
  for (const file of ["app/layout.tsx", "src/app/layout.jsx", "app/(site)/layout.tsx", "apps/web/app/[locale]/layout.tsx"]) assert.equal(warn(html, { file, cfg }).length, 1, file);
  for (const file of ["emails/OrderEmail.tsx", "emails/layout.tsx", "lib/print/template.tsx", "app/api/invoice/route.tsx", "app/print/page.tsx", "components/app-layout.tsx", "app/mylayout.tsx"]) assert.deepEqual(warn(html, { file, cfg }), [], file);
  assert.deepEqual(warn(`const PRINT = <html data-text-size="dense" />;\nconst EMAIL = <html />;\n`, { cfg }), []);
  assert.equal(warn(`const A = <html />;\nconst B = <html data-text-size="dense" />;\n`, { cfg }).length, 1);
  // an unknown value is told wherever it is
  assert.equal(warn(`<html data-text-size="big" />`, { file: "emails/OrderEmail.tsx", cfg }).length, 1);
});

const all = (code, file = "page.tsx") => {
  const dir = mkdtempSync(join(tmpdir(), "semi-text-size-"));
  writeFileSync(join(dir, file), code);
  const r = scan([join(dir, file)], {}, dir);
  rmSync(dir, { recursive: true });
  return r.warnings;
};

test("text-control: passes where it is pressed; on an element nobody presses it is a warning", () => {
  for (const code of [`<button className="text-control">Lọc</button>`, `<Link className="text-control" href="/a">A</Link>`, `<span className="text-control">A</span>`, `<li className="text-control" onClick={go}>A</li>`, `<p role="tab" className="text-control">A</p>`, `const TAB = "h-8 text-control";`, `<p className="my-text-control-x text-control-line">A</p>`])
    assert.deepEqual(all(code).filter((w) => /text-control|removed/.test(w.rule + w.message)), [], code);
  for (const code of [`<label className="text-control">Tên</label>`, `<p className="text-control text-muted">Gợi ý</p>`, `<td className="px-2 text-control">1</td>`, `<h2 className={cn("text-control")}>A</h2>`])
    assert.deepEqual(all(code).map((h) => h.rule), ["text-control-place"], code);
  assert.deepEqual(all(`.a { @apply text-control; font-size: var(--text-control); }\n`, "globals.css"), []);
});

test("text-chrome-pressed: only in an app with a text size, on the className of an element people press", () => {
  const hits = (code, cfg = { textSize: "dense" }, file = "app/page.tsx") => warn(code, { cfg, file });
  const FAIL = [
    `<button className="h-8 text-chrome">Lọc</button>`,
    `<Link href="/a" className={cn("text-chrome", on && "text-strong")}>A</Link>`,
    `<a href={url} className="max-sm:text-chrome">A</a>`,
    `<Button size="sm" className="!text-chrome">A</Button>`,
    `<div role="tab" className="text-chrome">A</div>`,
    `<div role={"menuitemcheckbox"} className="text-chrome">A</div>`,
    `<li role="option" onClick={() => go(a > b)} className={\`px-2 text-chrome \${x}\`}>A</li>`,
    `<Tab className="text-chrome">A</Tab>`,
    `<Tabs.Tab id="a" className="text-chrome">A</Tabs.Tab>`,
    `<NavLink href="/a" className="text-chrome">A</NavLink>`,
    `<motion.button whileTap={{ scale: 0.98 }} className="text-chrome">A</motion.button>`,
    `<button icon={<Icon name="x" className="w-4" />} className="text-chrome">A</button>`,
    `<Button icon={on ? <Icon className="w-4" /> : <X />} onClick={() => go(a > b)} className="text-chrome">A</Button>`,
    `<button className={cn("text-chrome", big && "text-control")}>A</button>`,
    `<sup>1</sup><a href="/a#b" className="text-chrome">A</a>`,
    `<a href="#refunds" className="text-chrome">A</a>`,
    `<button aria-label="text-control" className="text-chrome">A</button>`,
    `<summary className="text-chrome/5">A</summary>`,
    `<button\n  type="button"\n  title="text"\n  className={on ? "text-chrome" : "text-ui"}\n>A</button>`,
  ];
  for (const code of FAIL) {
    for (const textSize of TEXT_SIZES) assert.deepEqual(hits(code, { textSize }).map((h) => h.rule), ["text-chrome-pressed"], code);
    for (const cfg of [{}, { textSize: "" }, { density: "compact" }]) assert.deepEqual(hits(code, cfg).filter((h) => h.rule !== "text-size"), [], code); // no text size: the two are one size
  }
  const PASS = [
    `<button className="text-control">A</button>`,
    `<button className="text-ui"><span className="text-chrome">3 mục</span></button>`, // a count or a hint inside it
    `<p className="text-chrome text-muted">10:30</p>`,
    `<button className="text-chrome text-muted tabular-nums">12 / 40</button>`, // a pressed count is meta
    `<Item onClick={go} titleClassName="text-chrome" className="px-2">A</Item>`,
    `<Button icon={<span className="text-chrome" />} className="text-ui">A</Button>`,
    `<Item onClick={go} className="px-2" meta={\`text-chrome\`} />`,
    `<a href="/a" className="before:text-chrome hover:placeholder:text-chrome [&_svg]:text-chrome *:text-chrome">A</a>`,
    `<Button labelClassName="text-chrome" className="text-ui">A</Button>`,
    `<div onClick={go} className="text-chrome">A</div>`, // a row or a box: its text is content or meta, not pressed chrome
    `<tr onClick={go} className="text-chrome"><td>A</td></tr>`,
    `<Item onClick={go} href="/a" className="text-chrome">A</Item>`,
    `<label onClick={go} className="text-chrome">Tên</label>`,
    `<label role="button" className="text-chrome">Tên</label>`,
    `<div icon={<b role="tab" />} className="text-chrome">A</div>`, // another element's role
    `<button className="text-chrome max-lg:text-control">A</button>`, // it says where it is pressed chrome
    `<a href="/a" className={cn("px-2 max-lg:text-control lg:text-chrome", on && "x")}>A</a>`,
    `<sup><a href={url} className="text-chrome">1</a></sup>`, // a footnote mark
    `<a href="#fn-1" className="text-chrome">1</a>`,
    `<a href={\`#ref-\${i}\`} className="text-chrome">1</a>`,
    `<Link role="doc-noteref" href={to} className="text-chrome">1</Link>`,
    `<button className="my-text-chrome text-chrome-x">A</button>`,
    `const TAB = "h-8 text-chrome cursor-pointer";`, // a constant: where it lands is not visible
    `// <button className="text-chrome">A</button>`,
    `// semi-lint-allow text-chrome-pressed: a source mark\n<button className="text-chrome">A</button>`,
  ];
  for (const code of PASS) assert.deepEqual(hits(code), [], code);
  assert.deepEqual(hits(FAIL[0], { textSize: "dense", disable: ["text-chrome-pressed"] }), []);
  assert.deepEqual(hits(FAIL[0], { textSize: "dense", skip: { "text-chrome-pressed": { "app/": "reason" } } }), []);
});

test("text-chrome-pressed and text-control-place never fire on Semi's own code (package, docs site, examples, brand book, the code the skills write)", () => {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === "vendor" || e.name.startsWith(".")) continue;
      if (e.isDirectory()) walk(join(dir, e.name));
      else if (/\.(?:tsx|jsx|ts|mjs)$/.test(e.name)) files.push(join(root, dir, e.name));
    }
  };
  for (const d of ["src", "styles", "app", "site", "examples", "brand", "plugin"]) walk(d);
  assert.ok(files.length > 200, String(files.length));
  const { warnings } = scan(files, { textSize: "dense", disable: ["text-size"] }, root);
  assert.deepEqual(warnings.filter((w) => /^text-/.test(w.rule)), []);
});

test("text-label stays removed: class, @apply and variable are removed-token, as in 1.0", () => {
  for (const [code, file] of [[`<button className="text-label">A</button>`, "page.tsx"], [`.a { @apply text-label; }\n`, "globals.css"], [`.a { font-size: var(--text-label); }\n`, "globals.css"]])
    assert.equal(all(code, file).filter((w) => w.rule === "removed-token" && /text-label/.test(w.message)).length, 1, code);
  assert.ok(!("text-label" in tokens.type));
  assert.doesNotMatch(css, /text-label/);
});

test("migrations: a rerun of 1.0.0-foundation, and of every migration of a 1.x release, changes nothing in a tree that uses text-control and data-text-size", async () => {
  const tree = {
    "app/layout.tsx": `export default function L({ children }) {\n  return <html lang="vi" data-text-size="dense"><body>{children}</body></html>;\n}\n`,
    "app/page.tsx": `import { Button } from "@semi/ui";\nexport const TAB = cn("h-8 text-control max-sm:text-control hover:text-strong", on && "!text-control");\nexport default () => <Button className="text-control/6">A</Button>;\n`,
    "app/globals.css": `.a { @apply text-control; font-size: var(--text-control); line-height: var(--text-control--line-height); }\n@theme { --text-control: 13px; }\n`,
  };
  const names = readdirSync(join(root, "migrations")).filter((f) => /^1\.\d+\.\d+-.*\.mjs$/.test(f));
  assert.ok(names.includes("1.0.0-foundation.mjs"));
  for (const name of names) {
    const { default: migrate } = await import(`../../migrations/${name}`);
    for (const run of [1, 2]) {
      const out = { ...tree };
      const flags = [];
      await migrate({ files: Object.keys(tree), read: (f) => out[f], write: (f, s) => (out[f] = s), flag: (...a) => flags.push(a) });
      assert.deepEqual(out, tree, `${name} run ${run}`);
      assert.deepEqual(flags.filter((f) => /text-control/.test(JSON.stringify(f))), [], name);
    }
  }
});

test("every <Icon> of the components takes a role, never a hand-written size (#248)", () => {
  const bad = [];
  for (const file of readdirSync(join(root, "src")).filter((f) => f.endsWith(".tsx") && f !== "Icon.tsx")) {
    const src = readFileSync(join(root, "src", file), "utf8").replace(/^\s*(\*|\/\/).*$/gm, "");
    for (const [tag] of src.matchAll(/<Icon\s+name=[^>]*?\/>/g)) if (/(?<![\w-])(?:w|h|size)-(?:\d|\[|\()/.test(tag) || !/\bsize=|className=\{(?:iconCls|CHIP_CHECK)\}/.test(tag)) bad.push(`${file}: ${tag}`);
  }
  assert.deepEqual(bad, []);
});

test("icon sizes: one utility per role, its size and stroke from tokens.json only under a text size (#248)", () => {
  for (const role of iconRoles(tokens)) {
    assert.match(css, new RegExp(`@utility ${role} \\{\\n  --tw-sort: size;\\n  width: var\\(--semi-${role}, var\\(--semi-icon-unset, --spacing\\(${tokens.icon[role].unset}\\)\\)\\)`));
    assert.ok(css.includes(`--semi-${role}-stroke: ${tokens.icon[role].stroke};`), role);
    assert.ok(tokens.icon[role].stroke < 2, `${role}: thick-stroke blocks 2`);
  }
  // the utilities read the sizes and never set them; inside them the attribute only guards the stroke
  const utilities = iconUtilities(tokens);
  assert.ok(css.includes(utilities));
  assert.doesNotMatch(utilities, /--semi-icon-(?!unset:)[\w-]+:/);
  assert.equal(utilities.match(/&:where\([^{]*data-text-size[^{]*\) \{\s*stroke-width: [^;]+;\s*\}/g).length, iconRoles(tokens).length);
  assert.doesNotMatch(css.replace(textSizeCss(tokens), ""), /--semi-icon-(?!unset:)[\w-]+: [\d.]/);
});

test("Icon: without a role its markup is v1.4.0's, whatever the app passes; with one the stroke an app sets is kept (#248)", async () => {
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const utils = await import("../../styles/utils.ts");
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const code = ts.transpileModule(readFileSync(join(root, "src/Icon.tsx"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const mod = {};
  new Function("exports", "require", code)(mod, (id) => (id.endsWith("styles/utils") ? utils : require(id)));
  const open = (props) => renderToStaticMarkup(createElement(mod.Icon, { name: "check", ...props })).match(/^<svg[^>]*>/)[0];
  const svg = (cls, { stroke = 1.75, style = "", title } = {}) => `<svg data-semi="Icon" class="${cls}" fill="none" stroke="currentColor" stroke-width="${stroke}"${style ? ` style="${style}"` : ""} viewBox="0 0 24 24" aria-hidden="${!title}"${title ? ' role="img"' : ""}>`;
  // what v1.4.0 wrote: `shrink-0 ${className}`, "w-4 h-4" by default, no style
  assert.equal(open({}), svg("shrink-0 w-4 h-4"));
  assert.equal(open({ className: "w-5 h-5 text-muted" }), svg("shrink-0 w-5 h-5 text-muted"));
  assert.equal(open({ className: "text-muted" }), svg("shrink-0 text-muted"));
  assert.equal(open({ strokeWidth: 1.5 }), svg("shrink-0 w-4 h-4", { stroke: 1.5 }));
  assert.equal(open({ className: "w-5 h-5", strokeWidth: 2.5 }), svg("shrink-0 w-5 h-5", { stroke: 2.5 }));
  assert.equal(open({ title: "Xong" }), svg("shrink-0 w-4 h-4", { title: true }));
  // a role: its class alone, no size class of the default beside it
  assert.equal(open({ size: "md" }), svg("shrink-0 icon-md"));
  assert.equal(open({ size: "lg", className: "icon-unset-4 text-muted" }), svg("shrink-0 icon-lg icon-unset-4 text-muted"));
  assert.equal(open({ size: "sm", strokeWidth: 2.5 }), svg("shrink-0 icon-sm", { stroke: 2.5, style: "--semi-icon-stroke:2.5" }));
  assert.equal(open({ className: "icon-md", strokeWidth: 2.5 }), svg("shrink-0 icon-md", { stroke: 2.5, style: "--semi-icon-stroke:2.5" }));
});
