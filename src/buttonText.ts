// What React children are text, decided in render (internal, not exported from @semi/ui): Button and work titles.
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

/** Elements that only mark a part of a line of text. */
const INLINE = /^(?:abbr|b|bdi|cite|data|del|dfn|em|i|ins|mark|q|s|span|strong|time|u|var)$/;

/**
 * True when the children are plain text and nothing else: strings and numbers, alone or inside arrays, fragments and
 * inline text elements without a class or style. A component (what it draws is unknown), any other element (a block, a
 * picture, `br`) and an element with a class or style make it false, at any depth. Nothing to show is not text.
 */
export function isPlainText(node: React.ReactNode): boolean {
  return onlyText(node) && showsText(node);
}

function onlyText(node: React.ReactNode): boolean {
  if (node == null || ["string", "number", "bigint", "boolean"].includes(typeof node)) return true;
  if (Array.isArray(node)) return node.every(onlyText);
  if (!React.isValidElement<React.HTMLAttributes<HTMLElement>>(node)) return false;
  const { children, className, style, hidden, dangerouslySetInnerHTML } = node.props;
  if (node.type === React.Fragment) return onlyText(children);
  return typeof node.type === "string" && INLINE.test(node.type) && !className && !style && !hidden && !dangerouslySetInnerHTML && onlyText(children);
}
