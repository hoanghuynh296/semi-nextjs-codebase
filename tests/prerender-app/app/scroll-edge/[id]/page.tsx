import { EdgeLab } from "./EdgeLab";

export function generateStaticParams() {
  return [{ id: "long" }, { id: "short" }];
}

export default async function ScrollEdgePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EdgeLab long={id === "long"} />;
}
