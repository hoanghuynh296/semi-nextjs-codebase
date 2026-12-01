/** Each id is a list of words joined with "-" (OverlayLab.tsx). */
const modes = ["short", "long", "word", "huge", "node", "node-bar", "label-node", "mix", "mix-bar", "alone", "nosub", "big", "side", "tabs", "own", "footer", "nested", "strict", "few", "hide", "short-plain", "long-side", "flex", "grid"];
export const MODES = [...modes, ...["short", "long", "node", "side", "alone", "nested"].flatMap((m) => [`off-${m}`, `off-${m}-css`])];
