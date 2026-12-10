"use client";

import React from "react";
import { type SemanticTone, BADGE_ICON, BADGE_BASE, BADGE_OVERLAY } from "../styles/surfaces";
import { Icon, type IconName } from "./Icon";
import { cn } from "../styles/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * Status tone: a coloured icon + neutral text, no fill or border. `"gray"` (default) is a neutral category label:
   * muted text, no icon unless given. `"overlay"`: only for text on an image or video (grey at 55% + 12px backdrop
   * blur, strong text); never on a page or card surface.
   */
  tone?: SemanticTone | "overlay";
  /** Icon from the Semi registry; replaces the tone's default icon. */
  icon?: IconName;
  /** @deprecated No dot is drawn. */
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
  size?: "sm" | "md";
}

/** A distinct shape per status tone, so a status never rests on colour alone. */
const TONE_ICON: Partial<Record<SemanticTone, IconName>> = {
  emerald: "check",
  green: "check",
  rose: "circleX",
  red: "circleX",
  amber: "clock",
  yellow: "hourglass",
  orange: "alert",
  blue: "info",
  sky: "zap",
  cyan: "zap",
  teal: "shield",
  indigo: "calendar",
  violet: "star",
  purple: "sparkles",
  pink: "heart",
};

/**
 * Status or category label: no fill, no border (#190). A status tone colours its icon; the text stays readable in both
 * themes. `tone="overlay"` is the only filled one, on media.
 */
export function Badge({
  tone = "gray",
  icon,
  dot: _dot,
  children,
  className = "",
  size = "md",
  ...props
}: BadgeProps) {
  const overlay = tone === "overlay";
  const sizeCls = size === "sm" ? "h-5 text-chrome" : "h-6 text-chrome";
  const toneCls = overlay
    ? cn(BADGE_BASE, "px-2", BADGE_OVERLAY)
    : cn("inline-flex items-center gap-1 font-medium whitespace-nowrap", tone === "gray" ? "text-muted" : "text-body");
  const iconName = icon ?? (overlay ? undefined : TONE_ICON[tone]);
  return (
    <span data-semi="Badge"
      className={cn(toneCls, sizeCls, className)}
      {...props}
    >
      {iconName && <Icon name={iconName} filled={!overlay && tone !== "gray"} size="xs" className={cn("shrink-0", !overlay && BADGE_ICON[tone])} />}
      <span>{children}</span>
    </span>
  );
}
