/** Each id is a list of words joined with "-" (TitleLab.tsx). */
const of = (frame: string) =>
  ["short", "long", "huge", "node", "node-bar", "record", "record-long", "record-banner", "long-banner", "left", "left-long", "actions", "actions-long", "sticky", "off", "off-long", "off-left", "off-record", "crowd", "off-crowd", "reading", "two", "bar", "strict", "fixed", "few"].map((w) => `${frame}-${w}`);
export const MODES = [...of("shell"), ...of("doc"), "shell-inner", "shell-wrapper", "doc-wrapx", "doc-notice", "doc-late", "doc-below", "shell-below", "doc-sticky-top", "doc-sticky-top-fixed", "doc-sticky-fixed"];
