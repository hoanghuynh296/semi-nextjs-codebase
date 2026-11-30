import type { CSSProperties } from "react";
import { Button } from "../../../../src/Button";
import { PageSkeleton } from "../../../../src/Skeleton";
import { WorkspaceLayout, WorkspaceSection } from "../../../../src/WorkspaceLayout";
import "../text-size/text-size.css";

// WorkspaceLayout in boxes of a given width and in every kind of parent (#250): the server HTML alone must arrange them
// (a container query), and a parent that shrinks to fit must not make the container 0 wide.
const LONG = "Giá của nhà cung cấp hiện ở đây khi thư trả lời về đúng hồ sơ của yêu cầu. ".repeat(12);

function Box({ id, className, short }: { id: string; className?: string; short?: boolean }) {
  return (
    <WorkspaceLayout
      className={className}
      panelLabel={`Panel ${id}`}
      resultLabel={`Result ${id}`}
      panel={<WorkspaceSection label="Lines">One</WorkspaceSection>}
      action={<Button fullWidth>Send {id}</Button>}
      result={
        <div className="rounded-card bg-card p-card text-ui text-body">
          {short ? "Chưa có giá." : LONG}
          <span data-fixed={id} className="fixed left-0 bottom-0 w-px h-px" />
        </div>
      }
    />
  );
}

/** Parents and classNames. `side` adds a 200px neighbour. */
const CASES: { id: string; parent?: CSSProperties; className?: string; side?: boolean }[] = [
  { id: "block" },
  { id: "block-mx", className: "mx-4" },
  { id: "block-max", className: "mx-auto max-w-[1000px]" },
  { id: "col-mx-auto", parent: { display: "flex", flexDirection: "column" }, className: "mx-auto" },
  { id: "col-mx-auto-max", parent: { display: "flex", flexDirection: "column" }, className: "mx-auto max-w-[1000px]" },
  { id: "col-self-start", parent: { display: "flex", flexDirection: "column" }, className: "self-start" },
  { id: "col-center", parent: { display: "flex", flexDirection: "column", alignItems: "center" } },
  { id: "w-fit", className: "w-fit" },
  { id: "parent-fit", parent: { width: "fit-content" } },
  { id: "row", parent: { display: "flex" } },
  { id: "row-side", parent: { display: "flex" }, side: true },
  { id: "row-grow", parent: { display: "flex" }, className: "flex-1" },
  { id: "grid-auto", parent: { display: "grid", gridTemplateColumns: "auto" } },
  { id: "grid-auto-auto", parent: { display: "grid", gridTemplateColumns: "auto auto" }, side: true },
  { id: "grid-center", parent: { display: "grid", justifyItems: "center" } },
  { id: "inline", className: "inline-grid" },
  { id: "float", className: "float-left" },
];

const row: CSSProperties = { display: "flex" };
/** Alignment classes on the outer box: they reach the regions, never the box they sit in. */
const ALIGN = ["h-full", "h-full items-center", "h-full justify-items-center", "h-full place-items-center", "h-full content-center", "h-full place-content-center"];

function Cases({ prefix }: { prefix: string }) {
  return CASES.map(({ id, parent, className, side }) => (
    <div key={id} data-box={`${prefix}-${id}`} style={{ display: "flow-root" }}>
      <div style={parent}>
        <Box id={`${prefix}-${id}`} className={className} />
        {side && <div style={{ width: 200, flexShrink: 0 }}>Side</div>}
      </div>
    </div>
  ));
}

export default function WorkspaceBoxPage() {
  return (
    <main className="flex flex-col gap-8">
      <h1 className="sr-only">Workspace in boxes</h1>
      {[600, 831, 832].map((w) => (
        <div key={w} data-box={w} style={{ width: w, maxWidth: "100%" }}>
          <Box id={String(w)} />
        </div>
      ))}
      <div data-box="gap" style={{ width: 900, maxWidth: "100%" }}>
        <Box id="gap" className="!gap-8 mx-4" />
      </div>
      <div data-box="items" style={{ width: 600, maxWidth: "100%" }}>
        <Box id="items" className="items-center" />
      </div>
      {/* a short result in a parent that shrinks to fit: the room there is, not the content's width */}
      <div data-box="short" style={{ display: "flex", flexDirection: "column" }}>
        <Box id="short" short className="mx-auto" />
      </div>
      <div data-box="short-max" style={{ display: "flex", flexDirection: "column" }}>
        <Box id="short-max" short className="mx-auto max-w-[600px]" />
      </div>
      <div data-box="fit-600" style={{ width: 600, maxWidth: "100%" }}>
        <div style={{ width: "fit-content" }}>
          <Box id="fit-600" />
        </div>
      </div>
      {/* a parent 700px high, wide and narrow: the regions stay at the top and as wide as the room */}
      {ALIGN.flatMap((c) =>
        [900, 600].map((w) => (
          <div key={`${c} ${w}`} data-box={`${c} ${w}`} style={{ width: w, maxWidth: "100%", height: 700 }}>
            <Box id={`${c} ${w}`} short className={c} />
          </div>
        )),
      )}
      {/* the same classes in a parent as wide as the page: 24px on each side */}
      {["justify-items-center", "place-items-center"].map((c) => (
        <div key={c} data-box={c} style={{ padding: "0 24px" }}>
          <Box id={c} className={c} />
        </div>
      ))}
      {/* the width inside the padding decides: 850 - 2 * 16 */}
      <div data-box="pad" style={{ width: 850, maxWidth: "100%" }}>
        <Box id="pad" className="p-4" />
      </div>
      {/* neighbours in a row: one that may shrink gives way to its longest word, `shrink-0` and a width keep it */}
      {[
        { id: "row-text", style: {}, text: LONG },
        { id: "row-text-kept", style: { flexShrink: 0, width: 300 }, text: LONG },
        { id: "row-short", style: { flexShrink: 0, width: 200 }, text: "Side", short: true },
        { id: "row-wrap", style: { flexShrink: 0, width: 200 }, text: "Side", short: true, wrap: true },
      ].map(({ id, style, text, short, wrap }) => (
        <div key={id} className="@container" style={{ padding: "0 24px" }}>
          <div data-box={id} style={{ ...row, flexWrap: wrap ? "wrap" : undefined }}>
            <Box id={id} short={short} />
            <div data-side="" style={style}>
              {text}
            </div>
          </div>
        </div>
      ))}
      {/* a parent wider than its container: the layout is as wide as the container, a block as wide as the parent */}
      <div className="@container overflow-x-auto" style={{ width: 600, maxWidth: "100%" }}>
        <div data-box="wider-row" style={{ ...row, width: 1000 }}>
          <Box id="wider-row" />
        </div>
        <div data-box="wider-block" style={{ width: 1000 }}>
          <Box id="wider-block" />
        </div>
      </div>
      {/* a panel that is sticky beside a long result */}
      <div data-box="sticky" style={{ width: 900, maxWidth: "100%", position: "relative" }}>
        <WorkspaceLayout panelLabel="Panel sticky" resultLabel="Result sticky" panel="One" result={<div style={{ height: 2000 }}>Long</div>} />
      </div>
      {/* as in a Page (a container around it), and without any container */}
      <div className="@container" style={{ padding: "0 24px" }}>
        <Cases prefix="page" />
      </div>
      <div style={{ padding: "0 24px" }}>
        <Cases prefix="bare" />
      </div>
      <div data-skeleton="" style={{ width: "fit-content" }}>
        <PageSkeleton shape="workspace" inShell />
      </div>
    </main>
  );
}
