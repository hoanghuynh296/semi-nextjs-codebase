"use client";

import { useState } from "react";
import { Button, ColorInput, Field, Input, normalizeHex } from "@semi/ui";

const TEXT_COLOURS = ["#111827", "#374151", "#b91c1c", "#1d4ed8"];

export default function ColorInputForm() {
  const [name, setName] = useState("Họ và tên");
  const [colour, setColour] = useState("#111827");
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="grid gap-4 max-w-sm">
      <Field label="Trường chữ">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Màu chữ" hint="Gõ #rgb hoặc #rrggbb, hoặc bấm ô màu để chọn." error={error}>
        <ColorInput value={colour} onChange={setColour} swatches={TEXT_COLOURS} />
      </Field>
      <div>
        <Button onClick={() => setError(normalizeHex(colour) ? undefined : "Màu phải có dạng #rrggbb.")}>Lưu mẫu</Button>
      </div>
    </div>
  );
}
