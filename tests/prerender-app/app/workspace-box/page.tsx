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
