// Colour values of ColorInput (#256): hex text in, lower-case `#rrggbb` out, and HSL for the picker's sliders.
// Pure functions, no React and no window: they run on the server, in a test or in an app's own save check.

/** Hue 0–360, saturation and lightness 0–100 (not rounded: a round trip through `hslToHex` keeps the hex). */
export interface Hsl {
  h: number;
  s: number;
  l: number;
}

const SHORT = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i;
const LONG = /^#?([0-9a-f]{6})$/i;

/**
 * A typed colour as lower-case `#rrggbb`, or null when it is not one. Accepts `#rgb` / `#rrggbb`, with or without the
 * `#`, in any case, with spaces around: `normalizeHex(" ABC ")` → `"#aabbcc"`. Use it to check a stored value on save.
 */
export function normalizeHex(text: string): string | null {
  const t = text.trim();
  const short = SHORT.exec(t);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  const long = LONG.exec(t);
  return long ? `#${long[1].toLowerCase()}` : null;
}

/** `#rrggbb` (or anything `normalizeHex` accepts) → HSL; null when it is not a colour. */
export function hexToHsl(hex: string): Hsl | null {
  const n = normalizeHex(hex);
  if (!n) return null;
  const r = parseInt(n.slice(1, 3), 16) / 255;
  const g = parseInt(n.slice(3, 5), 16) / 255;
  const b = parseInt(n.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s: s * 100, l: l * 100 };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const byte = (v: number) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0");

/** HSL → lower-case `#rrggbb`. Out-of-range input is clamped (hue wraps). */
export function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  const [r, g, b] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return `#${byte(r + m)}${byte(g + m)}${byte(b + m)}`;
}
