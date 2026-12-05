// ColorInput's colour values (#256): typed hex in, lower-case #rrggbb out, and the HSL round trip of the sliders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hexToHsl, hslToHex, normalizeHex } from "../../src/colorValue.ts";

test("normalizeHex reads #rgb / #rrggbb with or without #, any case, trimmed", () => {
  assert.equal(normalizeHex("#1D4ED8"), "#1d4ed8");
  assert.equal(normalizeHex("1d4ed8"), "#1d4ed8");
  assert.equal(normalizeHex("#abc"), "#aabbcc");
  assert.equal(normalizeHex(" ABC "), "#aabbcc");
  assert.equal(normalizeHex("#FFF"), "#ffffff");
});

test("normalizeHex rejects anything else", () => {
  for (const bad of ["", "#", "#ab", "#abcd", "#abcde", "#abcdefa", "#ggg", "rgb(0 0 0)", "red", "##abc", "#12 345"]) {
    assert.equal(normalizeHex(bad), null, bad);
  }
});

test("hexToHsl gives the expected channels", () => {
  assert.deepEqual(hexToHsl("#ff0000"), { h: 0, s: 100, l: 50 });
  assert.deepEqual(hexToHsl("#00ff00"), { h: 120, s: 100, l: 50 });
  assert.deepEqual(hexToHsl("#0000ff"), { h: 240, s: 100, l: 50 });
  assert.deepEqual(hexToHsl("#ffffff"), { h: 0, s: 0, l: 100 });
  assert.deepEqual(hexToHsl("#000000"), { h: 0, s: 0, l: 0 });
  assert.equal(hexToHsl("nope"), null);
});

test("hslToHex wraps the hue, clamps the rest and writes lower case", () => {
  assert.equal(hslToHex({ h: 360, s: 100, l: 50 }), "#ff0000");
  assert.equal(hslToHex({ h: -120, s: 100, l: 50 }), "#0000ff");
  assert.equal(hslToHex({ h: 0, s: 150, l: -5 }), "#000000");
  assert.equal(hslToHex({ h: 210, s: 50, l: 40 }), "#336699");
});

test("hex → HSL → hex is exact for every 7th colour of the 24-bit cube", () => {
  for (let i = 0; i < 1 << 24; i += 7) {
    const hex = `#${i.toString(16).padStart(6, "0")}`;
    assert.equal(hslToHex(hexToHsl(hex)), hex);
  }
});
