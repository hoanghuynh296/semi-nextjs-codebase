import { useState } from "react";
import { StepIndicator } from "@semi/ui";

const STEPS = [
  { id: "file", label: "Chọn tệp" },
  { id: "columns", label: "Ghép cột" },
  { id: "check", label: "Kiểm tra dữ liệu" },
  { id: "import", label: "Nhập" },
];

export default function StepIndicatorBasic() {
  const [step, setStep] = useState("columns");
  return <StepIndicator label="Các bước nhập dữ liệu" value={step} onChange={setStep} items={STEPS} />;
}
