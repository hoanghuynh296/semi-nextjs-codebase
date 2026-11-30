"use client";

// What an app sets itself on a row or on one of Semi's icon-only controls stays with touch spacing (#250), one case per data-row.
import { BarActions, BTN_GHOST, BTN_ICON, Button, HEADER_ICON_BTN, ICON_BTN, Icon, PageActions, PageActionsProvider, PageActionsSlot, PageTitle, TOUCH_ROW, cn } from "@semi/ui";
import "../touch-spacing.css";
import "./app.css";

const Row = ({ id, className = "", children }: { id: string; className?: string; children: React.ReactNode }) => <div data-row={id} className={cn("p-4", className)}>{children}</div>;
const Two = ({ className = "" }: { className?: string }) => (
  <>
    <Button variant="ghost" iconOnly icon="edit" aria-label="Edit" />
    <button type="button" className={cn(BTN_GHOST, BTN_ICON, className)} aria-label="Copy"><Icon name="copy" /></button>
  </>
);
const gaps: Record<string, string> = { "gap-1": "gap-1", "gap-6": "gap-6", "md:gap-6": "gap-2 md:gap-6", "gap-[24px]": "gap-[24px]", "gap-x-6": "gap-2 gap-x-6", "gap-x-1": "gap-x-1", "both": "gap-2 gap-6", "css": "tsp-css", "layer": "tsp-layer", "none": "" };

export default function TouchSpacingApp() {
  return (
    <PageActionsProvider>
      <Row id="slot"><PageActionsSlot className="gap-6" /></Row>
      <PageActions><Two /></PageActions>
      {Object.entries(gaps).map(([id, cls]) => <Row key={id} id={`row ${id}`}><div className={cn("flex", TOUCH_ROW, cls)}><Two /></div></Row>)}
      <Row id="xs gap-3"><div className={cn("flex gap-3", TOUCH_ROW)}><Button size="xs" iconOnly icon="edit" aria-label="One" /><Button size="xs" iconOnly icon="trash" aria-label="Two" /></div></Row>
      <Row id="hand-sized"><div className={cn("flex gap-1", TOUCH_ROW)}>{["One", "Two"].map((l) => <button key={l} type="button" className={cn(BTN_GHOST, BTN_ICON, "!w-7 !h-7")} aria-label={l}><Icon name="edit" /></button>)}</div></Row>
      <Row id="positioned" className="relative h-24"><div className={cn("flex gap-2", TOUCH_ROW)}><Two /><Two className="sm:absolute bottom-0 right-0" /><Two className="sticky top-0" /><Two className="absolute! top-0 right-0" /></div></Row>
      <Row id="badge">
        <div className={cn("relative flex gap-2 w-40", TOUCH_ROW)}>
          {[cn(BTN_GHOST, BTN_ICON), ICON_BTN, HEADER_ICON_BTN].map((c, i) => <button key={i} type="button" className={c} aria-label={`Badge ${i}`}><Icon name="edit" /><span data-badge="" className="absolute right-0 bottom-0 size-2 bg-primary" /></button>)}
        </div>
      </Row>
      <Row id="dot"><div className={cn("flex gap-2", TOUCH_ROW)}><Two className="before:content-[''] before:size-2 before:bg-primary" /><Button iconOnly icon="copy" aria-label="Dot" className="before:content-[''] before:absolute before:top-0 before:right-0 before:size-2 before:bg-primary" /></div></Row>
      <Row id="css-dot"><div className={cn("flex gap-2", TOUCH_ROW)}><Two className="tsp-dot" /></div></Row>
      <div data-row="scroll-title" className="overflow-auto w-[600px]"><PageTitle title="Orders" className="mb-0" actions={<Two />} /></div>
      <div data-row="scroll-row" className={cn("flex gap-2 overflow-x-auto w-fit", TOUCH_ROW)}><Two /></div>
      <div data-row="scroll-sm" className="overflow-auto w-fit"><div className={cn("flex gap-1", TOUCH_ROW)}><button type="button" className={ICON_BTN} aria-label="One"><Icon name="edit" /></button><button type="button" className={ICON_BTN} aria-label="Two"><Icon name="trash" /></button></div></div>
      <Row id="hidden"><div className={cn("flex gap-2", TOUCH_ROW)}><Button iconOnly icon="edit" aria-label="Edit" /><Button>Share</Button><Button>Add</Button><Button iconOnly icon="filter" aria-label="Filter" className="sm:hidden" /><button type="button" className={cn(ICON_BTN, "hidden")} aria-label="Copy"><Icon name="copy" /></button><Button iconOnly icon="info" aria-label="Info" hidden /></div></Row>
      <Row id="shown"><div className={cn("flex gap-2", TOUCH_ROW)}><Button iconOnly icon="edit" aria-label="Edit" /><Button iconOnly icon="copy" aria-label="Copy" className="hidden sm:inline-flex" /></div></Row>
      <Row id="nested"><div className={cn("flex gap-2", TOUCH_ROW)}><Two /><div className={cn("flex gap-2", TOUCH_ROW)} data-inner=""><Button>Share</Button><Button>Add</Button></div></div></Row>
      <Row id="split"><div className={cn("flex gap-2", TOUCH_ROW)}><Button iconOnly icon="edit" aria-label="Outer" /><div className={cn("flex gap-2", TOUCH_ROW)}><Button iconOnly icon="copy" aria-label="Inner" /></div></div></Row>
      <Row id="bar"><div data-sticky-bar="" data-stuck="" className="flex"><BarActions actions={[{ key: "a", label: "One", icon: "edit" }, { key: "b", label: "Two", icon: "plus", primary: true }]} /></div></Row>
      <Row id="baseline"><div className={cn("flex items-baseline gap-2", TOUCH_ROW)}><span className="text-title">Text</span><Two /></div></Row>
    </PageActionsProvider>
  );
}
