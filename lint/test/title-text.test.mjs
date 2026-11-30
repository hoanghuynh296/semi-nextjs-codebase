// node --test lint/test — which work titles are plain text and wrap (src/buttonText.ts, #242), and that Button's own rule
// beside it is as it was.
import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { isPlainText, showsText } from "../../src/buttonText.ts";

const h = React.createElement;
const F = React.Fragment;
const Comp = () => "text";

test("plain text: strings, numbers, arrays, nested fragments, unclassed inline elements (#242)", () => {
  for (const [name, node] of Object.entries({
    string: "Đơn hàng",
    number: 1042,
    zero: 0,
    bigint: 10n,
    "<>Hello, {name}</>": h(F, null, "Hello, ", "An"),
    array: ["Đơn ", 1042],
    "keyed array": [h(F, { key: 1 }, "a"), h("b", { key: 2 }, "b")],
    "nested fragments": h(F, null, h(F, null, "a", h(F, { key: "k" }, 1)), ["b", ["c"]]),
    "null / false / undefined beside text": h(F, null, null, false, true, undefined, "a"),
    "<b>": h("b", null, "a"),
    "<b><i> in a fragment": h(F, null, "a ", h("b", null, "b ", h("i", null, "c"))),
    "<span>": h("span", null, "a"),
    "<strong>, <em>, <mark>, <time>": h(F, null, ...["strong", "em", "mark", "time"].map((t) => h(t, { key: t }, t))),
    "<time dateTime>": h("time", { dateTime: "2026-11-30" }, "30/11"),
    "empty className": h("span", { className: "" }, "a"),
    "an empty <b/> beside text": h(F, null, "a", h("b")),
  }))
    assert.equal(isPlainText(node), true, name);
});

test("not plain text: components, classes, styles, blocks, pictures, br, nothing to show (#242)", () => {
  for (const [name, node] of Object.entries({
    "a component": h(Comp),
    "a component child": h(F, null, "a ", h(Comp)),
    "a component deep": h("b", null, h(F, null, "a", [h(Comp, { key: 1 })])),
    "a memo component": h(React.memo(Comp)),
    "a forwardRef component": h(React.forwardRef(() => "a")),
    "a lazy node": React.lazy(async () => ({ default: Comp })),
    "<Suspense>": h(React.Suspense, null, "a"),
    "a context provider": h(React.createContext(null).Provider, { value: 1 }, "a"),
    "<span className>": h("span", { className: "truncate" }, "a"),
    "<b className> beside text": h(F, null, "a", h("b", { className: "x" }, "b")),
    "<span style>": h("span", { style: { display: "flex" } }, "a"),
    "<span hidden>": h(F, null, "a", h("span", { hidden: true }, "b")),
    "<b dangerouslySetInnerHTML>": h(F, null, "a", h("b", { dangerouslySetInnerHTML: { __html: "<br>" } })),
    "<br>": h(F, null, "a", h("br"), "b"),
    "<div>": h("div", null, "a"),
    "<p>": h("p", null, "a"),
    "<h1>": h("h1", null, "a"),
    "<a>": h("a", { href: "/" }, "a"),
    "<button>": h("button", null, "a"),
    "<img>": h(F, null, "a", h("img", { alt: "" })),
    "<svg>": h(F, null, "a", h("svg")),
    "a custom element": h("my-title", null, "a"),
    "a promise": Promise.resolve("a"),
    "a set": new Set(["a"]),
    null: null,
    false: false,
    undefined: undefined,
    "empty string": "",
    "only spaces": "  ",
    "an empty array": [],
    "an empty fragment": h(F, null, false, null),
    "an empty <b>": h("b"),
  }))
    assert.equal(isPlainText(node), false, name);
});

test("Button's text rule is as before: text anywhere in plain elements counts, whatever stands beside it", () => {
  for (const [want, node] of [
    [true, "a"],
    [true, 0],
    [true, h(F, null, h(Comp), "a")],
    [true, h("div", { className: "flex" }, "a")],
    [true, h("b", null, h("br"), "a")],
    [false, h(Comp)],
    [false, h("span", { className: "hidden sm:inline" }, "a")],
    [false, h("span", { hidden: true }, "a")],
    [false, h("svg", null, "a")],
    [false, ["", null, false]],
  ])
    assert.equal(showsText(node), want);
});
