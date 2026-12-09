"use client";

// Internal (#332): search inside a long filter option list. The field and matching are shared by the multi popover,
// FilterPanel and the single-choice combobox + listbox. What is typed is local state, never the URL.
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Checkbox } from "./Choice";
import { Icon } from "./Icon";
import { normalizeSearch } from "./listQuery";
import { useSemiLocale } from "./locale";
import type { FilterDef, FilterOption } from "./filterParams";
import { FIELD_INPUT } from "../styles/surfaces";
import { cn } from "../styles/utils";

export function useOptionSearch(options: FilterOption[] | undefined) {
  const [query, setQuery] = useState("");
  // normalised once per list, not per key stroke
  const index = useMemo(() => (options ?? []).map((o) => ({ o, hay: `${normalizeSearch(o.label)}\n${normalizeSearch(o.value)}` })), [options]);
  const needle = normalizeSearch(query.trim());
  const shown = useMemo(() => (needle ? index.filter((x) => x.hay.includes(needle)) : index).map((x) => x.o), [index, needle]);
  return { query, setQuery, shown };
}

export const composing = (e: React.KeyboardEvent) => e.nativeEvent.isComposing || e.keyCode === 229;

/** The search field over a filter's options; `className` styles its wrapper (padding, sticky). */
export function SearchField({ label, className, onKeyDown, onChange, ...rest }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> & { label: string; onChange: (v: string) => void }) {
  const t = useSemiLocale();
  const word = t.search.replace(/…$/, "");
  return (
    <div className={cn("shrink-0", className)}>
      <div className="relative">
      <Icon name="search" size="sm" className="text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        aria-label={`${word} ${label.toLocaleLowerCase("vi")}`}
        placeholder={t.search}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // keys of an input method (Vietnamese Telex / VNI) belong to it: its Escape does not close the popover
          if (composing(e)) return e.stopPropagation();
          onKeyDown?.(e);
        }}
        className={cn(FIELD_INPUT, "pl-[calc(--spacing(4.5)+var(--semi-icon-sm,--spacing(3.5)))]")}
        {...rest}
      />
      </div>
    </div>
  );
}

/** Padding of the field at the top of a popover. */
export const POPOVER_SEARCH = "p-1.5 pb-1";
/** In FilterPanel: pinned to the top of the panel's scroller while its facet is in view. */
export const PANEL_SEARCH = "sticky top-0 z-10 bg-panel px-4 py-2";

export function NoResults() {
  const t = useSemiLocale();
  return (
    <div role="status" className="px-2.5 py-2 text-ui text-muted">
      {t.noResults}
    </div>
  );
}

const Option = React.memo(function Option({ id, index, option, checked, active, onPick, onActive }: { id: string; index: number; option: FilterOption; checked: boolean; active: boolean; onPick: (v: string) => void; onActive: (i: number) => void }) {
  return (
    <div
      id={id}
      data-idx={index}
      role="option"
      aria-selected={checked}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPick(option.value)}
      onPointerMove={() => !active && onActive(index)}
      className={cn(
        "w-full shrink-0 min-h-control semi-touch:min-h-(--semi-touch-target) px-2.5 py-1.5 rounded-control text-ui flex items-center gap-2.5 select-none cursor-pointer [content-visibility:auto] [contain-intrinsic-size:auto_36px]",
        active ? "bg-item-hover text-strong" : checked ? "text-strong" : "text-body",
      )}
    >
      {option.icon && <Icon name={option.icon} size="md" className="text-muted shrink-0" />}
      <span className="flex-1 min-w-0 break-words semi-marks">{option.label}</span>
      {option.count !== undefined && <span className="text-chrome text-muted tabular-nums">{option.count}</span>}
      <span aria-hidden className="w-4 h-4 flex items-center justify-center shrink-0">
        {checked && <Icon name="check" size="sm" />}
      </span>
    </div>
  );
});

/** The single-choice popover: a combobox over a listbox (↑/↓, Home/End, Enter picks, Escape clears then closes). */
export function FilterSingleSearch({ def, onPick }: { def: FilterDef; onPick: (value: string) => void }) {
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const current = def.selected[0] ?? def.clearValue;
  const { query, setQuery, shown } = useOptionSearch(def.options);
  const [active, setActive] = useState(() => (def.options ?? []).findIndex((o) => o.value === current));
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const pick = React.useCallback((v: string) => pickRef.current(v), []);
  const optionId = (i: number) => `${listId}-${i}`;

  // opens on the chosen option; later only keyboard moves scroll
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, []);
  const move = (i: number) => {
    setActive(i);
    listRef.current?.querySelector(`[data-idx="${i}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <SearchField
        className={POPOVER_SEARCH}
        label={def.label}
        data-autofocus=""
        role="combobox"
        aria-expanded
        aria-autocomplete="list"
        aria-controls={listId}
        aria-activedescendant={active >= 0 && shown[active] ? optionId(active) : undefined}
        value={query}
        onChange={(v) => {
          setQuery(v);
          setActive(v.trim() ? 0 : -1);
          listRef.current?.scrollTo({ top: 0 });
        }}
        onKeyDown={(e) => {
          const n = shown.length;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (n) move(e.key === "ArrowDown" ? (active + 1) % n : (active <= 0 ? n : active) - 1);
          } else if ((e.key === "Home" || e.key === "End") && !query && n) {
            e.preventDefault();
            move(e.key === "Home" ? 0 : n - 1);
          } else if (e.key === "Enter") {
            e.preventDefault();
            const o = shown[active] ?? shown[0];
            if (o) pick(o.value);
          } else if (e.key === "Escape" && query) {
            e.preventDefault();
            e.stopPropagation();
            setQuery("");
            setActive(-1);
          }
        }}
      />
      <div ref={listRef} id={listId} role="listbox" aria-label={def.label} className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-0.5 p-1.5 pt-0.5">
        {shown.map((o, i) => (
          <Option key={o.value} id={optionId(i)} index={i} option={o} checked={o.value === current} active={i === active} onPick={pick} onActive={setActive} />
        ))}
      </div>
      {shown.length === 0 && <NoResults />}
    </>
  );
}

/**
 * Internal: FilterOptions with the place of its search field (`def.searchable`): the popover's padding, or pinned in
 * FilterPanel. ↑/↓ walk the field and the boxes; Escape clears the query first (the next one closes).
 */
export function FilterOptionsList({ def, onChange, className, searchClassName = POPOVER_SEARCH }: { def: FilterDef; onChange: (selected: string[]) => void; className?: string; searchClassName?: string }) {
  const toggle = (value: string, checked: boolean) =>
    onChange(checked ? [...def.selected, value] : def.selected.filter((s) => s !== value));
  const { query, setQuery, shown } = useOptionSearch(def.options);
  const searchable = def.searchable;
  const list = (
    <div data-semi="FilterOptions" role="group" aria-label={def.label} className={cn("flex flex-col gap-0.5 p-1.5 max-h-72 overflow-y-auto overscroll-contain", searchable && "flex-1 min-h-0 pt-0.5", className)}>
      {(searchable ? shown : def.options)?.map((o) => (
        <div key={o.value} className="flex items-center gap-2 min-h-9 px-2 rounded-control hover:bg-tint transition-hover">
          <Checkbox
            checked={def.selected.includes(o.value)}
            onChange={(c) => toggle(o.value, c)}
            label={
              <span className="inline-flex items-center gap-2">
                {o.icon && <Icon name={o.icon} size="md" className="text-muted shrink-0" />}
                {o.label}
              </span>
            }
            className="flex-1 min-w-0 py-1.5"
          />
          {o.count !== undefined && <span className="text-chrome text-muted tabular-nums">{o.count}</span>}
        </div>
      ))}
      {searchable && shown.length === 0 && <NoResults />}
    </div>
  );
  if (!searchable) return list;
  return (
    <div
      className="flex flex-col min-h-0"
      onKeyDown={(e) => {
        if (composing(e)) return;
        const items = [...e.currentTarget.querySelectorAll<HTMLElement>("input")];
        const at = items.indexOf(e.target as HTMLElement);
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && at >= 0) {
          e.preventDefault();
          items[Math.max(0, Math.min(items.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
        } else if (e.key === "Escape" && query) {
          e.preventDefault();
          e.stopPropagation();
          setQuery("");
          items[0]?.focus();
        }
      }}
    >
      <SearchField className={searchClassName} label={def.label} value={query} onChange={setQuery} data-autofocus="" />
      {list}
    </div>
  );
}
