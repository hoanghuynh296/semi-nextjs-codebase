"use client";

import { useState } from "react";
import { ColorInput } from "@semi/ui";

export default function ColorInputBasic() {
  const [colour, setColour] = useState("#1d4ed8");
  return <ColorInput value={colour} onChange={setColour} aria-label="Màu nhãn" className="max-w-56" />;
}
