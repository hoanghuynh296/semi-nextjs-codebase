import { Reader } from "../Mail";

// ListReaderLayout in boxes of a given width, with an app's own columns, without ReaderHeader, and two on one page.
export default function PanesBoxPage() {
  return (
    <main className="flex flex-col gap-8 p-4 bg-canvas">
      <h1 className="sr-only">Khung</h1>
      {(
        [
          ["727", 727, {}],
          ["728", 728, {}],
          ["bare", 900, { header: false }],
          ["columns", 900, { gridClassName: "xl:!grid-cols-[1fr_2fr]" }],
        ] as const
      ).map(([id, width, props]) => (
        <div key={id} data-box={id} className="h-96 flex flex-col" style={{ width, maxWidth: "100%" }}>
          <Reader hideList start="m-1" {...props} />
        </div>
      ))}
    </main>
  );
}
