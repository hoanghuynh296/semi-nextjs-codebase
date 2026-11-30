// Which of a button's children is text it certainly shows (internal, not exported from @semi/ui).
import React from "react";

/** A class that takes the text off the screen, at any width (`hidden sm:inline`, `max-sm:hidden`, `sr-only`). */
const HIDES = /(^|\s)(?:\S+:)?(?:hidden|sr-only|invisible)(?=\s|$)/;

/**
 * True when the children hold text Button can see is drawn: a string or a number, alone or inside fragments and plain
 * elements. An `<svg>`, an element hidden at some width, and a component (what it draws is unknown: an `<Icon>`, a
 * responsive label) do not count, so a badge keeps the corner there.
 */
export function showsText(node: React.ReactNode): boolean {
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") return String(node).trim() !== "";
  if (Array.isArray(node)) return node.some(showsText);
  if (!React.isValidElement<{ children?: React.ReactNode; className?: unknown; hidden?: unknown }>(node)) return false;
  const { children, className, hidden } = node.props;
  if (node.type === React.Fragment) return showsText(children);
  if (typeof node.type !== "string" || node.type === "svg" || hidden) return false;
  return !(typeof className === "string" && HIDES.test(className)) && showsText(children);
}
