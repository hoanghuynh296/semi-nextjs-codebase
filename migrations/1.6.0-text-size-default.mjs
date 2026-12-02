// 1.6.0 (#287, #289): dense is the default text size. An app that sets no data-text-size on <html> now renders as
// data-text-size="dense" did on 1.5.x; "legacy" on <html> (and "textSize": "legacy" in semi-lint.json) keeps the v1.4.0
// sizes. Nothing here is renamed, so this migration changes no file: keeping the old sizes is the app's choice (/semi-sync
// prints the one command that writes the opt-out). It flags what now reads differently:
//   - every data-text-size the app's code computes (data-text-size={x}, "data-text-size": x in a props object): a branch
//     that gives undefined / null (or "") used to mean the 1.4.0 sizes and now means dense;
//   - data-text-size set after mount (setAttribute / dataset.textSize / dataset["textSize"]): the first paint is dense,
//     then it switches; removed after mount (removeAttribute / delete dataset.textSize): that meant the 1.4.0 sizes and
//     now means dense, with no warning on screen;
//   - "legacy" on an element other than <html>: the opt-out works on <html> only.
export const version = "1.6.0";
export const id = "text-size-default";
export const description =
  'nothing set on <html> = dense text size (was the 1.4.0 sizes); data-text-size="legacy" on <html> + "textSize": "legacy" keeps them. Changes no file: flags computed data-text-size values (an undefined / null branch is now dense), ones set or removed after mount and legacy on a wrapper';

/** The text of a balanced {...} starting at src[i] === "{" (without the braces), or null. */
function braced(src, i) {
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) return src.slice(i + 1, j);
  }
  return null;
}

/** The end (exclusive) of the JSX opening tag starting at src[start] === "<": a `>` inside {...} (an arrow prop) or a
 * string does not end it. src.length if it never closes. */
function tagEnd(src, start) {
  let depth = 0;
  for (let i = start + 1; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const close = src.indexOf(c, i + 1);
      if (close < 0) return src.length;
      i = close;
    } else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth <= 0) return i + 1;
  }
  return src.length;
}

const line = (src, i) => src.slice(0, i).split("\n").length;
const short = (expr) => expr.replace(/\s+/g, " ").trim().slice(0, 80);
/** A computed value that can be undefined / null / "": a branch the old default covered. */
export const hasEmptyBranch = (expr) => /\bundefined\b|\bnull\b|&&|(?:^|[?:]\s*)(["'`])\1/.test(expr);

/** Messages for one source file (exported for the test). */
export function textSizeFlags(src) {
  const out = [];
  const say = (i, expr, how) =>
    out.push(
      `dòng ${line(src, i)}: data-text-size ${how} \`${short(expr)}\`${hasEmptyBranch(expr) ? ": nhánh undefined / null / rỗng giờ là dense (trước là cỡ 1.4.0); muốn cỡ cũ ở nhánh đó: \"legacy\"" : ": kiểm tra mỗi giá trị (không đặt / lạ = dense)"}`,
    );
  for (const m of src.matchAll(/\bdata-text-size=\{/g)) {
    const expr = braced(src, m.index + m[0].length - 1);
    if (expr !== null && !/^\s*["'][^"']*["']\s*$/.test(expr)) say(m.index, expr, "do code tính");
  }
  for (const m of src.matchAll(/["']data-text-size["']\s*:\s*([^,}\n]+)/g)) if (!/^["'][^"']*["']\s*$/.test(m[1].trim())) say(m.index, m[1], "do code tính (props)");
  const DATASET = String.raw`\.dataset(?:\.textSize|\[\s*["']textSize["']\s*\])`;
  for (const m of src.matchAll(new RegExp(String.raw`setAttribute\(\s*["']data-text-size["']\s*,\s*([^)\n]+)\)|${DATASET}\s*=(?!=)\s*([^;\n]+)`, "g")))
    out.push(`dòng ${line(src, m.index)}: data-text-size đặt sau khi tải (\`${short(m[1] ?? m[2])}\`): trang hiện dense trước rồi mới đổi; đặt nó trong <html> do server render`);
  for (const m of src.matchAll(new RegExp(String.raw`removeAttribute\(\s*["']data-text-size["']\s*\)|\bdelete\s+[\w$.\]\[]*?${DATASET}`, "g")))
    out.push(`dòng ${line(src, m.index)}: data-text-size bị bỏ sau khi tải: trước là cỡ 1.4.0, từ 1.6.0 là dense (không còn gì báo trên màn hình); muốn cỡ cũ: đặt "legacy" thay vì bỏ`);
  for (const m of src.matchAll(/<(?!html\b)([A-Za-z][\w.]*)(?=[\s/>])/g)) {
    const tag = src.slice(m.index, tagEnd(src, m.index));
    if (/\sdata-text-size=(?:["']legacy["']|\{\s*["']legacy["']\s*\})/.test(tag))
      out.push(`dòng ${line(src, m.index)}: data-text-size="legacy" trên <${m[1]}>: chỉ có tác dụng trên <html>`);
  }
  return out;
}

export default function migrate({ files, read, flag }) {
  if (!flag) return;
  for (const f of files) if (/\.(tsx?|jsx?|mjs|cjs)$/.test(f)) for (const msg of textSizeFlags(read(f))) flag(f, msg);
}
