import { InsetLab } from "./InsetLab";
import { MODES } from "./modes";

export function generateStaticParams() {
  return MODES.map((id) => ({ id }));
}

export default async function SheetInsetPage({ params }: { params: Promise<{ id: string }> }) {
  return <InsetLab mode={(await params).id} />;
}
