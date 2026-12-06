"use client";

import { useState } from "react";
import { Field, MultiCombobox, type MultiComboboxOption } from "@semi/ui";

const COUNTRIES: MultiComboboxOption[] = [
  { value: "DE", label: "Đức (DE)", hint: "Germany", group: "Châu Âu" },
  { value: "FR", label: "Pháp (FR)", hint: "France", group: "Châu Âu" },
  { value: "JP", label: "Nhật Bản (JP)", hint: "Japan", group: "Châu Á" },
  { value: "VN", label: "Việt Nam (VN)", hint: "Vietnam", group: "Châu Á" },
  { value: "US", label: "Hoa Kỳ (US)", hint: "United States", group: "Châu Mỹ" },
];

export default function MultiComboboxSingle() {
  const [country, setCountry] = useState("VN");
  return (
    <div className="max-w-lg">
      <Field label="Quốc gia mặc định">
        <MultiCombobox
          single
          clearable
          label="Quốc gia mặc định"
          placeholder="Chọn quốc gia"
          value={country ? [country] : []}
          onChange={(next) => setCountry(next[0] ?? "")}
          options={COUNTRIES}
        />
      </Field>
    </div>
  );
}
