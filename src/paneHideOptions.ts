/** Options of a pane people can hide (`ListReaderLayout hideList`, `Page hideSubNav`; 1.5.0+). */
export interface PaneHideOptions {
  /** Start hidden. One that arrives late (the options, a `subNav` that loads) applies until the person or a remembered choice decides. @default false */
  defaultHidden?: boolean;
  /**
   * Remember the choice on this device under this name (localStorage, read after mount: on a hard load the page shifts
   * once when it differs from `defaultHidden`). Without it every visit starts with `defaultHidden`.
   */
  storageKey?: string;
  /** Alt / ⌥ + `\` (list) or `[` (sub-nav), by key position. `false` turns the shortcut off. @default true */
  shortcut?: boolean;
  /** Told after every change by the person (the toggle or the shortcut), not when a remembered choice is read. */
  onHiddenChange?: (hidden: boolean) => void;
}
