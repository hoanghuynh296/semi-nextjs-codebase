"use client";

// A colour the user owns as data (a label colour, the text colour of a template field, a filament or LED colour): a
// swatch and its hex in one field, and a themed popover with the app's preset swatches, Hue / Saturation / Lightness
// sliders and the hex (#256). The browser's <input type="color"> popup is white and ignores the theme. The picker has
// no gradient area (flat UI, C-022): the sliders reuse Slider's keyboard, touch and a11y work. The user's colour is the
// only literal colour, set as the CSS custom property --semi-swatch: the app writes no style and needs no lint skip.
import React, { useEffect, useId, useRef, useState } from "react";
import { useField } from "./Field";
import { Icon } from "./Icon";
import { Popover } from "./Popover";
import { Slider } from "./Slider";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { ensureFocusModality } from "./a11y";
import { hexToHsl, hslToHex, normalizeHex, type Hsl } from "./colorValue";
import { FIELD_INPUT } from "../styles/surfaces";
import { FOCUS_RING, HIT_AREA, cn } from "../styles/utils";

export { normalizeHex } from "./colorValue";

const INVALID = "aria-invalid:border-danger-fg aria-invalid:focus:border-danger-fg";
/** The user's colour as a fill: `--semi-swatch` is set on the element; the control-line border keeps white on a light
 * field and black on a dark one visible (≥ 3:1, WCAG 1.4.11). */
const SWATCH = "bg-(--semi-swatch) border border-control-line";
const swatchVar = (hex: string | null) => (hex ? ({ "--semi-swatch": hex } as React.CSSProperties) : undefined);

/** Hex text of a colour: shows what is typed while it has focus, the value otherwise; reports a valid colour as typed. */
function HexField({
  value,
  onChange,
  invalid,
  className,
  ...rest
}: {
  value: string;
  onChange: (hex: string) => void;
  invalid?: boolean;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "className">) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? normalizeHex(value) ?? value;
  const bad = draft !== null && normalizeHex(draft) === null;
  return (
    <input
      type="text"
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      {...rest}
      value={shown}
      aria-invalid={invalid || bad || undefined}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const hex = normalizeHex(text);
        if (hex && hex !== normalizeHex(value)) onChange(hex);
      }}
      onBlur={(e) => {
        setDraft(null); // invalid text goes back to the last valid colour
        rest.onBlur?.(e);
      }}
      className={cn(FIELD_INPUT, INVALID, "tabular-nums", className)}
    />
  );
}

/** The app's preset colours: a radio group (arrow keys move and pick, Home / End), the chosen one marked with a check. */
function SwatchRow({ swatches, value, onChange, label }: { swatches: string[]; value: string | null; onChange: (hex: string) => void; label: string }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const list = swatches.map((s) => normalizeHex(s)).filter((s): s is string => s !== null);
  const current = value ? list.indexOf(value) : -1;
  const pick = (i: number) => {
    onChange(list[i]);
    refs.current[i]?.focus();
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const last = list.length - 1;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(to > last ? 0 : to < 0 ? last : to);
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {list.map((hex, i) => {
        const on = i === current;
        return (
          <button
            key={`${hex}-${i}`}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={hex}
            title={hex}
            tabIndex={i === (current >= 0 ? current : 0) ? 0 : -1}
            onClick={() => pick(i)}
            onKeyDown={(e) => onKey(e, i)}
            style={swatchVar(hex)}
            className={cn("relative grid place-items-center size-7 rounded-chip", SWATCH, HIT_AREA, FOCUS_RING)}
          >
            {on && (
              <span className="grid place-items-center size-4 rounded-full bg-panel text-strong">
                <Icon name="check" size="xs" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

type EyeDropperApi = new () => { open: () => Promise<{ sRGBHex: string }> };

/**
 * A colour field: a swatch button that opens the picker, then the hex (`#rgb` / `#rrggbb`, with or without `#`).
 * `onChange` always gets lower-case `#rrggbb`. Invalid text marks the field `aria-invalid` and goes back to the last
 * valid colour on blur. Inside a `Field` it takes the field's id, label, hint / error and `aria-invalid`.
 */
export function ColorInput({
  value,
  onChange,
  swatches,
  disabled = false,
  id,
  "aria-label": ariaLabel,
  className,
}: {
  /** The colour, `#rrggbb` (`#rgb` and no `#` are read too). */
  value: string;
  /** Called with a lower-case `#rrggbb` (typed, picked from a swatch, the sliders or the screen). */
  onChange: (value: string) => void;
  /** The app's preset colours (data: keep them in one file with a `literal-colour-value` skip, reason "data colours"). */
  swatches?: string[];
  disabled?: boolean;
  /** Id of the hex field (a `Field` gives one). */
  id?: string;
  /** Name of the hex field when there is no `Field` label. */
  "aria-label"?: string;
  className?: string;
}) {
  ensureFocusModality();
  const t = useSemiLocale();
  const field = useField();
  const own = useId();
  const hex = normalizeHex(value);
  const [open, setOpen] = useState(false);
  // HSL kept while it still gives the value: a grey keeps its hue, so moving Saturation up again restores it
  const [hsl, setHsl] = useState<Hsl | null>(() => hexToHsl(value));
  const shownHsl = hsl && hex && hslToHex(hsl) === hex ? hsl : (hexToHsl(value) ?? { h: 0, s: 0, l: 0 });
  const [dropper, setDropper] = useState<EyeDropperApi | null>(null);
  useEffect(() => {
    const api = (window as unknown as { EyeDropper?: EyeDropperApi }).EyeDropper;
    if (api) setDropper(() => api);
  }, []);

  const emit = (next: string) => {
    if (next !== hex) onChange(next);
  };
  const setChannel = (key: keyof Hsl, v: number) => {
    const next = { ...shownHsl, [key]: v };
    setHsl(next);
    emit(hslToHex(next));
  };
  const fromScreen = () => {
    if (!dropper) return;
    new dropper()
      .open()
      .then((r) => {
        const picked = normalizeHex(r.sRGBHex);
        if (picked) emit(picked);
      })
      .catch(() => {}); // the person pressed Escape
  };
  const inputId = id ?? field?.id ?? `color-${own}`;

  return (
    <div data-semi="ColorInput" className={cn("relative", className)}>
      <Popover
        label={t.colourPicker}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-label={t.pickColour(hex ?? value)}
            style={swatchVar(hex)}
            className={cn("absolute left-2.5 top-1/2 -translate-y-1/2 size-5 rounded-chip disabled:opacity-40 disabled:cursor-not-allowed", SWATCH, HIT_AREA, FOCUS_RING)}
          />
        }
      >
        <div className="w-64 max-w-full space-y-4">
          <div className="flex items-center gap-2">
            <span aria-hidden style={swatchVar(hex)} className={cn("shrink-0 size-9 rounded-control", SWATCH)} />
            <HexField value={value} onChange={emit} aria-label={t.colourHex} className="min-w-0" />
            {dropper && <Button variant="ghost" iconOnly icon="pipette" aria-label={t.eyeDropper} onClick={fromScreen} />}
          </div>
          {swatches && swatches.length > 0 && <SwatchRow swatches={swatches} value={hex} onChange={emit} label={t.colourSwatches} />}
          <Slider label={t.hue} min={0} max={359} value={Math.round(shownHsl.h) % 360} onChange={(v) => setChannel("h", v)} showValue format={(v) => `${v}°`} />
          <Slider label={t.saturation} value={Math.round(shownHsl.s)} onChange={(v) => setChannel("s", v)} showValue format={(v) => `${v}%`} />
          <Slider label={t.lightness} value={Math.round(shownHsl.l)} onChange={(v) => setChannel("l", v)} showValue format={(v) => `${v}%`} />
        </div>
      </Popover>
      <HexField
        id={inputId}
        value={value}
        onChange={emit}
        disabled={disabled}
        invalid={field?.invalid}
        aria-label={field ? undefined : ariaLabel}
        aria-describedby={field?.describedBy}
        required={field?.required}
        className="pl-10"
      />
    </div>
  );
}
