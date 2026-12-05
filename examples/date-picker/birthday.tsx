"use client";

import { useState } from "react";
import { DatePicker } from "@semi/ui";

export default function DatePickerBirthday() {
  const [birthday, setBirthday] = useState("");
  return <DatePicker value={birthday} onChange={setBirthday} defaultMonth="2006-01" min="1920-01-01" max="2026-12-31" ariaLabel="Ngày sinh" />;
}
