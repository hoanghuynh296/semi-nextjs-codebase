"use client";

// StepIndicator (#339): server-rendered, then hydrated; the spec checks buttons, focus and the phone view.
import { useState } from "react";
import "../text-size/text-size.css";
import { StepIndicator } from "@semi/ui";

const ITEMS = [
  { id: "a", label: "Tài khoản", skipped: "Đã đăng nhập" },
  { id: "b", label: "Giỏ hàng", disabled: true },
  { id: "c", label: "Giao hàng" },
  { id: "d", label: "Thanh toán" },
  { id: "e", label: "Xác nhận", disabled: true },
];

export default function Page() {
  const [step, setStep] = useState("d");
  const [calls, setCalls] = useState<string[]>([]);
  return (
    <main className="p-6 space-y-6">
      <div data-testid="interactive">
        <StepIndicator
          label="Interactive steps"
          value={step}
          items={[{ id: "a", label: "One" }, { id: "b", label: "Two" }, { id: "c", label: "Three", disabled: true }, { id: "d", label: "Four" }, { id: "e", label: "Five" }]}
          onChange={(id) => {
            setCalls((c) => [...c, id]);
            setStep(id);
          }}
        />
      </div>
      <p data-testid="calls">{calls.join(",")}</p>
      <div data-testid="skipped">
        <StepIndicator label="Skipped steps" value="c" onChange={(id) => setCalls((c) => [...c, "s:" + id])} items={ITEMS} />
      </div>
      <div data-testid="skippedcurrent">
        <StepIndicator label="Skipped current" value="a" onChange={(id) => setCalls((c) => [...c, "k:" + id])} items={ITEMS} />
      </div>
      <div data-testid="readonly">
        <StepIndicator label="Read-only steps" value="b" items={[{ id: "a", label: "Find" }, { id: "b", label: "Pair" }, { id: "c", label: "Name" }]} />
      </div>
      <div data-testid="nomatch">
        <StepIndicator label="No current" value="zzz" onChange={() => undefined} items={[{ id: "a", label: "Alpha" }, { id: "b", label: "Beta" }]} />
      </div>
      <div data-testid="empty">
        <StepIndicator label="Empty" value="a" items={[]} />
      </div>
      <div data-testid="long">
        <StepIndicator
          label="Long labels"
          value="c"
          items={["Chọn tệp dữ liệu cần nhập", "Ghép các cột với trường", "Kiểm tra dữ liệu trước khi nhập", "Xem lại và xác nhận", "Nhập dữ liệu vào hệ thống", "Hoàn tất và gửi báo cáo", "Dọn dẹp tệp tạm", "Kết thúc quy trình"].map((label, i) => ({ id: String.fromCharCode(97 + i), label }))}
        />
      </div>
    </main>
  );
}
