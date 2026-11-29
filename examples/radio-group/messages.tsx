"use client";

import { useState } from "react";
import { Field, RadioGroup } from "@semi/ui";

type Speed = "standard" | "fast";
type Pay = "" | "card" | "transfer";

export default function RadioGroupMessages() {
  const [speed, setSpeed] = useState<Speed>("standard");
  const [pay, setPay] = useState<Pay>("");
  const [invoice, setInvoice] = useState<"" | "yes" | "no">("");
  return (
    <div className="space-y-5">
      <Field label="Giao hàng" hint="Giao nhanh tính thêm phí.">
        <RadioGroup
          value={speed}
          onChange={setSpeed}
          options={[
            { value: "standard", label: "Tiêu chuẩn" },
            { value: "fast", label: "Nhanh" },
          ]}
        />
      </Field>
      <Field label="Thanh toán" required error={pay ? undefined : "Chọn một cách thanh toán."}>
        <RadioGroup
          value={pay}
          onChange={setPay}
          options={[
            { value: "card", label: "Thẻ" },
            { value: "transfer", label: "Chuyển khoản" },
          ]}
        />
      </Field>
      <RadioGroup
        label="Xuất hoá đơn"
        direction="horizontal"
        value={invoice}
        onChange={setInvoice}
        hint="Hoá đơn gửi qua email."
        error={invoice ? undefined : "Chọn có hoặc không."}
        options={[
          { value: "yes", label: "Có" },
          { value: "no", label: "Không" },
        ]}
      />
    </div>
  );
}
