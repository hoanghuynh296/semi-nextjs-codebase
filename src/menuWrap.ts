// Internal (not exported by @semi/ui): a Menu whose long labels wrap within the popover width instead of growing it
// past the screen (#332, the single-choice filter menu).
import { createContext } from "react";

export const MenuWrapContext = createContext(false);
