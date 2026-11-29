// ds#214: focusFirstField keeps accepting a plain ParentNode (the pre-1.4 signature) next to Element / Document /
// DocumentFragment, also under the Workers Element merge. Compile-time only (checked by tsconfig.workers.json).
import { focusFirstField } from "../../src/a11y";

declare const parent: ParentNode;
declare const element: Element;
declare const doc: Document;
declare const fragment: DocumentFragment;

export const callers = [focusFirstField(parent), focusFirstField(element), focusFirstField(doc), focusFirstField(fragment), focusFirstField(null)];
