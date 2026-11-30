import { SheetLab } from "./SheetLab";

export function generateStaticParams() {
  return [{ id: "closed" }, { id: "open" }];
}

export default async function SheetDetentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SheetLab initial={id === "open" ? "filters" : null} />;
}
