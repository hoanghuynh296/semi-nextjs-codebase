import { MODES } from "./modes";
import { TitleLab } from "./TitleLab";

export function generateStaticParams() {
  return MODES.map((id) => ({ id }));
}

export default async function LargeTitlePage({ params }: { params: Promise<{ id: string }> }) {
  return <TitleLab id={(await params).id} />;
}
