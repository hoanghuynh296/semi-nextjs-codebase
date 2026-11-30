"use client";

// The row on top of AppShell's content column (#144, docs/DESIGN_SYSTEM.md §4): the breadcrumb on the left, an optional
// middle, the page's action icons and the account avatar menu on the right. AppShell renders it from its `header` prop;
// it is exported for a frame that composes its own column.
import React, { createContext, Suspense, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { LetterAvatar } from "./Feedback";
import { Menu, Tooltip, type MenuItem } from "./Overlay";
import { BarTitle, useLargeTitleBar, type LargeTitleState } from "./largeTitle";
import { useSemiLocale } from "./locale";
import { themeChoices, useOptionalTheme } from "./ThemeProvider";
import { cn, FOCUS_RING } from "../styles/utils";

/** One crumb of the route header. Every crumb is muted; the last is the current page and needs no `href`. */
export interface RouteCrumb {
  label: string;
  href?: string;
  icon?: IconName;
}

/** Who is signed in, for the account avatar menu. */
export interface ShellAccount {
  /** The person's name: the avatar shows its first letter, the menu header shows it whole. */
  name: string;
  /** One line under the name in the menu header: a role or an email. */
  detail?: string;
  /** A photo in place of the letter. */
  avatarSrc?: string;
  /** The app's own items (Tài khoản, Cài đặt…), between the theme choices and sign-out. */
  items?: MenuItem[];
  /** Adds the last item, "Đăng xuất" (locale `signOut`), after a divider. */
  onSignOut?: () => void;
  /**
   * Light / Dark / System as radio items at the top (default true), from Semi's `ThemeProvider`. `false`: no theme
   * choices and no theme read, so the menu also works without a ThemeProvider: an app that pins one theme, or owns its
   * theme (a cookie the server reads, next-themes) and puts its own radio items (`radio`, `checked`) in `items`.
   * `true` without a ThemeProvider shows no choices and warns in development.
   */
  theme?: boolean;
}

// ─── Record crumb ───────────────────────────────────────────────────────────────────────────────────────────────

type RecordCrumbState = { label: string | null; set: (label: string | null) => void };
/** The record a detail page shows (internal: AppShell provides it). */
export const RecordCrumbContext = createContext<RecordCrumbState>({ label: null, set: () => undefined });

/**
 * A detail page names its record ("DH-1042") for the route header's trail while it is on screen; the crumb goes away
 * when the page unmounts or the label becomes empty. Call it in the page, inside AppShell.
 */
export function useRecordCrumb(label: string | null | undefined) {
  const { set } = useContext(RecordCrumbContext);
  useEffect(() => {
    set(label || null);
    return () => set(null);
  }, [label, set]);
}

// ─── Account menu ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The account avatar menu of the route header: a one-letter avatar (32px) whose Menu has a header (name, role or email),
 * then the theme (Light / Dark / System), the app's items and sign-out.
 */
export function AccountMenu({ name, detail, avatarSrc, items = [], onSignOut, theme = true }: ShellAccount) {
  const t = useSemiLocale();
  // no hook depends on `theme`: the context is read either way (null without a provider), the choices only when asked
  const ctx = useOptionalTheme();
  const choices = theme && ctx ? themeChoices(ctx, t) : null;
  const missing = theme && !ctx;
  useEffect(() => {
    if (missing && typeof process !== "undefined" && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui AccountMenu: theme is on but there is no <ThemeProvider>, so the menu shows no theme choices. Wrap the app in ThemeProvider, or pass theme: false (and your own radio items in items).");
  }, [missing]);
  const label = `${t.account}: ${name}`;
  const all: MenuItem[] = [
    ...(choices ? choices.items.map((it) => ({ ...it, group: choices.label })) : []),
    ...items.map((it, i) => (i === 0 && choices ? { ...it, separator: true } : it)),
    ...(onSignOut ? [{ label: t.signOut, icon: "logout" as IconName, onSelect: onSignOut, separator: !!choices || items.length > 0 }] : []),
  ];
  return (
    <Menu data-semi="AccountMenu"
      label={label}
      items={all}
      header={
        <>
          <span className="block truncate semi-marks text-ui font-medium text-strong">{name}</span>
          {detail && <span className="block truncate semi-marks text-chrome text-muted">{detail}</span>}
        </>
      }
      trigger={
        <Tooltip content={name}>
          <button type="button" aria-label={label} className={cn("w-8 h-8 max-md:w-11 max-md:h-11 semi-touch:size-(--semi-touch-target) shrink-0 rounded-full flex items-center justify-center cursor-pointer", FOCUS_RING)}>
            <span aria-hidden className="inline-flex">
              <LetterAvatar name={name} src={avatarSrc} size="md" />
            </span>
          </button>
        </Tooltip>
      }
    />
  );
}

// ─── Route header ───────────────────────────────────────────────────────────────────────────────────────────────

export interface RouteHeaderProps {
  /** The trail: group (a link), page, record. Every crumb is muted; the trail never wraps and long crumbs truncate. Below `sm` only the last crumb (the current page) shows. */
  crumbs?: RouteCrumb[];
  /** The left slot's content in place of the trail (`crumbs` is then unused). */
  left?: React.ReactNode;
  /**
   * The centre slot (default empty): a `RouteHeaderBanner`, a search field on a search page. Hidden below `md`; at most
   * 40% of the row, and it gives way first (a banner's text truncates before the trail or the right group shrink). In
   * its own Suspense.
   */
  middle?: React.ReactNode;
  /** The right slot's content in place of `actions` + `account`. */
  right?: React.ReactNode;
  /** The page's action icon buttons (32×32, ghost or outline); keep room for a future AI chat button. In its own Suspense. */
  actions?: React.ReactNode;
  /** The account avatar menu: the who-is-signed-in data, or your own element. */
  account?: ShellAccount | React.ReactNode;
  /** Phones: the menu button that opens the nav drawer (shown below `md` when set). */
  onMenu?: () => void;
  menuExpanded?: boolean;
  className?: string;
}

const isAccount = (a: unknown): a is ShellAccount => !!a && typeof a === "object" && !React.isValidElement(a) && typeof (a as ShellAccount).name === "string";

/** The fallback of a slot that suspends (reads search params): keeps the row's height. */
function SlotSkeleton() {
  return <span aria-hidden className="block w-24 h-6 rounded-control shimmer" />;
}

/**
 * `large` (#246): the title's copy takes the current page crumb's place. Its row reaches the slot's end, so the copy has
 * the room there; in a slot under 28rem the copy covers the whole trail (nothing moves: opacity only). The trail stays
 * in the accessibility tree, and a keyboard focus in it brings it back over the copy.
 */
function Trail({ crumbs, className, label, hidden, large }: { crumbs: RouteCrumb[]; className?: string; label: string; hidden?: boolean; large?: LargeTitleState }) {
  const on = !!large && large.text !== null;
  const collapsed = on && large.collapsed;
  const fade = on && "motion-safe:transition-opacity duration-150";
  const body = (
    <ol className={cn("flex flex-nowrap items-center gap-1 min-w-0 text-control font-normal text-muted", on && "group/trail w-full")}>
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        const inner = (
          <>
            {c.icon && <Icon name={c.icon} size="md-control" className="icon-unset-3.5 shrink-0" />}
            <span className="truncate semi-marks">{c.label}</span>
          </>
        );
        // phones (below sm): only the current page; the trail above it is a tap on the menu (or the browser's Back) away (#188)
        return (
          <li
            key={i}
            className={cn(
              "flex items-center gap-1 min-w-0",
              last ? "shrink" : "shrink-[4] max-sm:hidden",
              on && last && "flex-1 min-h-full @min-[28rem]/route-left:relative",
              !last && fade,
              !last && collapsed && "@max-[28rem]/route-left:opacity-0 group-focus-within/trail:opacity-100! @max-[28rem]/route-left:pointer-events-none",
            )}
          >
            {c.href && !last ? (
              <Link href={c.href} tabIndex={hidden ? -1 : undefined} className={cn("inline-flex items-center gap-1 min-w-0 semi-touch:min-h-(--semi-touch-target) rounded-chip hover:text-strong transition-hover", FOCUS_RING)}>
                {inner}
              </Link>
            ) : (
              // the current page: at rest it gives way to the large title below when it says the same
              <span
                aria-current={last ? "page" : undefined}
                className={cn("inline-flex items-center gap-1 min-w-0", last && fade, last && on && (collapsed || c.label === large.text) && "opacity-0")}
              >
                {inner}
              </span>
            )}
            {!last && <Icon name="chevron" size="sm" className="semi-touch:-mx-px shrink-0" />}
            {on && last && <BarTitle text={large.text!} shown={collapsed} className="absolute -inset-y-2 left-0 right-0 group-focus-within/trail:@max-[28rem]/route-left:opacity-0!" />}
          </li>
        );
      })}
    </ol>
  );
  // the leaving copy is decoration: out of the a11y tree, not clickable
  if (hidden) {
    return (
      <div aria-hidden className={className}>
        {body}
      </div>
    );
  }
  return (
    <nav aria-label={label} className={className}>
      {body}
    </nav>
  );
}

/**
 * The route header: h60 from `lg` (56 below), padding 0 16px (the content's inset, also on phones, #188), the column's
 * full width; below `sm` the trail shows only the current page. Three slot containers, always rendered (#192): left
 * (the trail), centre (empty by default) and right (actions + account), so emptying one, e.g. closing a banner, never
 * moves another: the right group stays at the row's right edge. Crumbs enter with
 * `motion-crumb-in` and leave with `motion-crumb-out` (opacity only under reduced motion); the row itself never moves.
 */
export function RouteHeader({ crumbs = [], left, middle, right, actions, account, onMenu, menuExpanded, className }: RouteHeaderProps) {
  const t = useSemiLocale();
  const { ref: barRef, ...large } = useLargeTitleBar();
  const key = crumbs.map((c) => c.label).join("\u203a");
  // a new trail: the old one fades out on top while the new one slides in (not on the first render). State updated
  // during render (React's pattern for state derived from props), so the new trail paints in the same frame.
  const [prev, setPrev] = useState({ key, crumbs });
  const [animate, setAnimate] = useState(false);
  const [leaving, setLeaving] = useState<{ key: string; crumbs: RouteCrumb[] } | null>(null);
  if (prev.key !== key) {
    setLeaving(prev);
    setPrev({ key, crumbs });
    setAnimate(true);
  }
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setLeaving(null), 160);
    return () => clearTimeout(id);
  }, [leaving]);

  return (
    <header ref={barRef} data-semi="RouteHeader" data-large-title={large.text === null ? undefined : large.collapsed ? "bar" : "rest"} className={cn("group/route-header shrink-0 h-14 lg:h-15 px-4 flex items-center gap-3 min-w-0", className)}>
      {onMenu && (
        <button
          type="button"
          onClick={onMenu}
          aria-label={t.openMenu}
          aria-haspopup="dialog"
          aria-expanded={menuExpanded}
          className={cn("md:hidden -ml-3 w-11 h-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center text-strong hover:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}
        >
          <Icon name="menu" size="lg" />
        </button>
      )}
      {/* Three slots, always in the DOM (#192). Left and right share the space beside a centre that has content, so the
          centre stays in the middle; with an empty centre the right group takes only its own width. The right group is
          justified to the end either way, so its right edge never moves. */}
      <div data-route-slot="left" className={cn("relative flex-[1_1_0%] min-w-0 flex items-center overflow-hidden", large.text !== null && "@container/route-left self-stretch")}>
        {left !== undefined ? (
          <>
            {left}
            {/* the app's own left slot stays; the title takes what is left of the row */}
            {large.text !== null && <BarTitle text={large.text} shown={large.collapsed} className="flex-1 pl-2" />}
          </>
        ) : (

          <>
            <Trail key={key} crumbs={crumbs} label={t.breadcrumb} large={large} className={cn("min-w-0", large.text !== null && "flex-1 self-stretch flex items-center", animate && "animate-crumb-in")} />
            {leaving && <Trail key={`out-${leaving.key}`} crumbs={leaving.crumbs} label={t.breadcrumb} hidden className="semi-crumb-out absolute inset-y-0 left-0 flex items-center pointer-events-none" />}
          </>
        )}
      </div>
      <div data-route-slot="center" className="hidden md:flex md:empty:hidden min-w-0 max-w-[40%] items-center justify-center">
        {middle != null && middle !== false && <Suspense fallback={<SlotSkeleton />}>{middle}</Suspense>}
      </div>
      <div
        data-route-slot="right"
        className="flex shrink-0 min-w-fit items-center justify-end gap-1 md:group-has-[[data-route-slot=center]>*]/route-header:flex-[1_1_0%]"
      >
        {right !== undefined ? (
          right
        ) : (
          <>
            {actions && <Suspense fallback={<SlotSkeleton />}>{actions}</Suspense>}
            {account && (isAccount(account) ? <AccountMenu {...account} /> : account)}
          </>
        )}
      </div>
    </header>
  );
}
