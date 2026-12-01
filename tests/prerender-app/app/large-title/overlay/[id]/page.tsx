import { MODES } from "./modes";
import { OverlayLab } from "./OverlayLab";

export function generateStaticParams() {
  return MODES.map((id) => ({ id }));
}

export default async function OverlayPage({ params }: { params: Promise<{ id: string }> }) {
  return <OverlayLab id={(await params).id} />;
}
