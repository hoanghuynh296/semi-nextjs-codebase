import { Button } from "../../../../src/Button";
import { WorkspaceLayout, WorkspaceSection } from "../../../../src/WorkspaceLayout";
import "../text-size/text-size.css";

// WorkspaceLayout in boxes of a given width (#250): the server HTML alone must arrange them (a container query). `gap`
// and `row` hold the two cases of `className` and of a parent that shrinks to fit.
function Box({ id, className }: { id: string; className?: string }) {
  return (
    <WorkspaceLayout
      className={className}
      panelLabel={`Panel ${id}`}
      resultLabel={`Result ${id}`}
      panel={<WorkspaceSection label="Lines">One</WorkspaceSection>}
      action={<Button fullWidth>Send {id}</Button>}
      result={
        <div className="rounded-card bg-card p-card text-ui text-body">
          Result
          <span data-fixed={id} className="fixed left-0 bottom-0 w-px h-px" />
        </div>
      }
    />
  );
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
      <div data-box="row" className="flex" style={{ width: 900, maxWidth: "100%" }}>
        <Box id="row" />
      </div>
      <div data-box="row-grow" className="flex" style={{ width: 900, maxWidth: "100%" }}>
        <Box id="row-grow" className="flex-1 min-w-0" />
      </div>
    </main>
  );
}
