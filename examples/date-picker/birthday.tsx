"use client";

import { useState } from "react";
import { DatePicker, isoDay } from "@semi/ui";

/** Today minus some years. Only read by the calendar, which opens on the client, so server and client markup agree. */
const yearsAgo = (n: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d;
};

export default function DatePickerBirthday() {
  const [birthday, setBirthday] = useState("");
  // opens on January 20 years back; at least 16 years old
  const [range] = useState(() => ({ defaultMonth: `${yearsAgo(20).getFullYear()}-01`, max: isoDay(yearsAgo(16)) }));
  return <DatePicker value={birthday} onChange={setBirthday} defaultMonth={range.defaultMonth} min="1920-01-01" max={range.max} ariaLabel="Ngày sinh" />;
}
