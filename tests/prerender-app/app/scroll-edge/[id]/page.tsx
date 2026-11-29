import { EdgeLab } from "./EdgeLab";

export function generateStaticParams() {
  return [{ id: "long" }, { id: "short" }, { id: "huge" }];
}

export default async function ScrollEdgePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EdgeLab mode={id === "short" ? "short" : id === "huge" ? "huge" : "long"} />;
}
