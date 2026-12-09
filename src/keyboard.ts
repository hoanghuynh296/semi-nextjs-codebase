// Internal (not exported by @semi/ui): whether the device has a physical keyboard, so a field may take focus without
// opening an on-screen keyboard. Touch phones and iPads say no (#332, the focus trap of a11y.ts).
export const KEYBOARD_MEDIA = "(hover: hover) and (pointer: fine)";

export const hasPhysicalKeyboard = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(KEYBOARD_MEDIA).matches;
