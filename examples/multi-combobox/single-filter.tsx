"use client";

import { useState } from "react";
import { Field, MultiCombobox } from "@semi/ui";

const COUNTRIES = [
  { value: "DE", label: "Đức (DE)" },
  { value: "JP", label: "Nhật Bản (JP)" },
  { value: "VN", label: "Việt Nam (VN)" },
];

export default function MultiComboboxSingleFilter() {
  const [country, setCountry] = useState<string[]>([]);
  return (
    <div className="max-w-lg">
      <Field label="Lọc theo quốc gia">
        <MultiCombobox single label="Lọc theo quốc gia" emptyOption="Mọi quốc gia" value={country} onChange={setCountry} options={COUNTRIES} />
      </Field>
    </div>
  );
}
