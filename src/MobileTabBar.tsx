"use client";

// Phones (< md): native-style bottom tab bar with up to 6 primary navigation items.
import React, { useSyncExternalStore } from "react";
import { useSemiLocale } from "./locale";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { sheetCovers, subscribeSheetInset } from "./sheetInset";

export interface MobileTabItem {
  id: string;
  icon: IconName;
  title: string;
  shortTitle?: string;
  href?: string;
}

/** Height of the bar above the safe area, or of a non-modal sheet over it; AppShell pads its main scroll area by this much. */
export const TAB_BAR_PAD = "max-md:pb-[max(calc(4rem+env(safe-area-inset-bottom)),var(--semi-sheet-inset,0px))]";

export function MobileTabBar({
  tabs,
  active,
  onSelect,
  moreOpen = false,
  onToggleMore,
  moreLabel = "Menu",
}: {
  tabs: MobileTabItem[];
  active: string;
  onSelect?: (id: string) => void;
  /** When the app has more routes than fit on the bottom bar, show a final "Menu" tab that opens a sheet. */
  moreOpen?: boolean;
  onToggleMore?: () => void;
  moreLabel?: string;
}) {
  const t = useSemiLocale();
  // a non-modal sheet (Drawer nonModalAtMedium) lies over the bar: focus must not go under it
  const covered = useSyncExternalStore(subscribeSheetInset, sheetCovers, () => false);
  const itemClass = (on: boolean) =>
    `flex-1 min-w-0 h-16 flex flex-col items-center justify-center gap-1 transition-hover motion-safe:active:scale-[0.98] cursor-pointer ${
      on ? "text-strong" : "text-muted"
    }`;

  // 11px under a text size (the table's tab bar label), as before (text-chrome) without one; leading-normal keeps stacked Vietnamese marks whole
  const renderInner = (icon: IconName, label: string, on: boolean) => (
    <>
      <span className={`w-12 h-7 semi-touch:h-[2rem] rounded-full flex items-center justify-center transition ${on ? "bg-item-selected" : ""}`}>
        <Icon name={icon} size="lg" />
      </span>
      <span className={`text-chrome semi-touch:text-badge semi-touch:leading-normal font-medium truncate semi-marks max-w-full px-1 ${on ? "text-strong" : "text-muted"}`}>
        {label}
      </span>
    </>
  );

  return (
    <nav data-semi="MobileTabBar"
      aria-label={t.navigation}
      inert={covered}
      className="md:hidden fixed bottom-0 inset-x-0 z-drawer bg-app/95 backdrop-blur-xl border-t border-divider pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] select-none"
    >
      <div className="flex items-stretch">
        {tabs.map((t) => {
          const on = !moreOpen && active === t.id;
          const label = t.shortTitle ?? t.title;
          if (t.href) {
            return (
              <Link
                key={t.id}
                href={t.href}
                onClick={() => onSelect?.(t.id)}
                aria-current={on ? "page" : undefined}
                className={itemClass(on)}
              >
                {renderInner(t.icon, label, on)}
              </Link>
            );
          }
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect?.(t.id)}
              aria-current={on ? "page" : undefined}
              className={itemClass(on)}
            >
              {renderInner(t.icon, label, on)}
            </button>
          );
        })}
        {onToggleMore && (
          <button
            type="button"
            onClick={onToggleMore}
            aria-expanded={moreOpen}
            className={itemClass(moreOpen)}
          >
            {renderInner(moreOpen ? "close" : "menu", moreLabel, moreOpen)}
          </button>
        )}
      </div>
    </nav>
  );
}
