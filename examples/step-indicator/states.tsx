import { useState } from "react";
import { StepIndicator } from "@semi/ui";

export default function StepIndicatorStates() {
  const [step, setStep] = useState("delivery");
  return (
    <div className="space-y-6">
      <StepIndicator
        label="Các bước thanh toán"
        value={step}
        onChange={setStep}
        items={[
          { id: "account", label: "Tài khoản", skipped: "Đã đăng nhập" },
          { id: "cart", label: "Giỏ hàng", disabled: true },
          { id: "delivery", label: "Giao hàng" },
          { id: "payment", label: "Thanh toán" },
          { id: "confirm", label: "Xác nhận", disabled: true },
        ]}
      />
      {/* no onChange: read-only, no buttons and no tab stops */}
      <StepIndicator label="Tiến trình ghép nối" value="pair" items={[{ id: "find", label: "Tìm thiết bị" }, { id: "pair", label: "Ghép nối" }, { id: "name", label: "Đặt tên" }]} />
    </div>
  );
}
