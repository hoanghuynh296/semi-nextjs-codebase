"use client";

// Read-only attributes of one record as label / value pairs (a real <dl>): order, customer, device or job details.
// One label width per page (`labelWidth`), so two lists on a page line up. Side by side only while the list's own
// width allows it (a container query, like ListReaderLayout), else the term sits above the value.
import React, { createContext, useContext } from "react";
import { Card } from "./Card";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";

export type DescriptionLabelWidth = "sm" | "md" | "lg";

// Literal class strings so Tailwind sees them. Side by side from label width + 16rem of the list's own width.
const LABEL_WIDTH: Record<DescriptionLabelWidth, string> = {
  sm: "@min-[25rem]:grid-cols-[9rem_minmax(0,1fr)]",
  md: "@min-[28rem]:grid-cols-[12rem_minmax(0,1fr)]",
  lg: "@min-[30rem]:grid-cols-[14rem_minmax(0,1fr)]",
};

const ListContext = createContext<{ labelWidth: DescriptionLabelWidth; card: boolean }>({ labelWidth: "md", card: true });

export interface DescriptionListProps {
  /** Accessible name of the list ("Chi tiết đơn hàng"). Required: it becomes `aria-label` of the `<dl>`. */
  label: string;
  /** Width of the term column once the list is wide enough for two columns: `sm` 9rem, `md` 12rem (default), `lg` 14rem. Use one value per page. */
  labelWidth?: DescriptionLabelWidth;
  /** `true` (default): inside a `Card` with dividers. `false`: bare rows with dividers, for a panel that is already a card (DetailOverlay's side column). */
  card?: boolean;
  /** `DescriptionItem` children only. */
  children: React.ReactNode;
  className?: string;
}

/**
 * Label / value pairs as a `<dl>`. It is a container query root (`@container` gives it inline-size containment), so
 * put it in a block with a width, never in a `w-fit` / content-sized flex child.
 */
export function DescriptionList({ label, labelWidth = "md", card = true, children, className }: DescriptionListProps) {
  const list = (
    <dl
      data-semi="DescriptionList"
      aria-label={label}
      className={cn("@container m-0 min-w-0 divide-y divide-divider", !card && className)}
    >
      <ListContext.Provider value={{ labelWidth, card }}>{children}</ListContext.Provider>
    </dl>
  );
  return card ? (
    <Card padding="none" className={cn("min-w-0", className)}>
      {list}
    </Card>
  ) : (
    list
  );
}

export interface DescriptionItemProps {
  /** The term (label) of the pair. */
  term: React.ReactNode;
  /** The value. `null`, `undefined`, `false` and `""` show "—" (read as "không có" / "none"); `0` shows `0`. */
  children?: React.ReactNode;
  /** Figures (amounts, counts, dates): the value uses `tabular-nums`. */
  numeric?: boolean;
  className?: string;
}

export function DescriptionItem({ term, children, numeric = false, className }: DescriptionItemProps) {
  const { labelWidth, card } = useContext(ListContext);
  const t = useSemiLocale();
  const empty = children === null || children === undefined || children === false || children === "";
  return (
    <div
      data-semi="DescriptionItem"
      className={cn("grid grid-cols-1 gap-1 py-stack @min-[25rem]:gap-x-card", card && "px-card", LABEL_WIDTH[labelWidth], className)}
    >
      <dt className="min-w-0 break-words text-ui text-muted">{term}</dt>
      <dd className={cn("m-0 min-w-0 break-words text-ui text-strong", numeric && "tabular-nums")}>
        {empty ? (
          <>
            <span aria-hidden="true" className="text-muted">
              —
            </span>
            <span className="sr-only">{t.emptyValue}</span>
          </>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}
