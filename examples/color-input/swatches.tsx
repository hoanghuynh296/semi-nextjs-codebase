"use client";

import { useState } from "react";
import { ColorInput } from "@semi/ui";

// The app's own preset data colours: in an app, keep them in one file with a semi-lint.json skip for
// literal-colour-value, reason "data colours".
const LABEL_COLOURS = ["#1f2937", "#b91c1c", "#c2410c", "#15803d", "#1d4ed8", "#7e22ce", "#ffffff"];

export default function ColorInputSwatches() {
  const [colour, setColour] = useState("#15803d");
  return <ColorInput value={colour} onChange={setColour} swatches={LABEL_COLOURS} aria-label="Màu nhãn" className="max-w-56" />;
}
