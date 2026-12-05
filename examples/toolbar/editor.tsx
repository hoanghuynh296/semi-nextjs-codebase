"use client";

import { useState } from "react";
import { Button, CustomSelect, Menu, Toolbar, ToolbarButton, ToolbarGroup, ToolbarItem, ToolbarSeparator } from "@semi/ui";

type Mark = "bold" | "italic" | "underline" | "strike";

export default function ToolbarEditor() {
  const [marks, setMarks] = useState<Mark[]>(["bold"]);
  const [block, setBlock] = useState("p");
  const [history, setHistory] = useState(0);
  const [last, setLast] = useState("Chưa có thao tác");
  const toggle = (m: Mark, label: string) => {
    setMarks((v) => (v.includes(m) ? v.filter((x) => x !== m) : [...v, m]));
    setHistory((h) => h + 1);
    setLast(label);
  };
  const run = (label: string) => setLast(label);
  return (
    <div className="flex flex-col gap-2 rounded-card border border-line bg-panel">
      <div className="border-b border-line p-1">
        {/* preserveFocus: a press keeps the editor's text selection */}
        <Toolbar label="Định dạng" wrap>
          <ToolbarItem>
            <CustomSelect
              aria-label="Kiểu đoạn"
              value={block}
              onChange={(v) => (setBlock(v), run("Đổi kiểu đoạn"))}
              options={[
                { value: "p", label: "Đoạn văn" },
                { value: "h2", label: "Tiêu đề 2" },
                { value: "h3", label: "Tiêu đề 3" },
              ]}
            />
          </ToolbarItem>
          <ToolbarSeparator />
          <ToolbarGroup label="Chữ">
            <ToolbarButton icon="bold" label="Đậm" preserveFocus pressed={marks.includes("bold")} onClick={() => toggle("bold", "Đậm")} />
            <ToolbarButton icon="italic" label="Nghiêng" preserveFocus pressed={marks.includes("italic")} onClick={() => toggle("italic", "Nghiêng")} />
            <ToolbarButton icon="underline" label="Gạch chân" preserveFocus pressed={marks.includes("underline")} onClick={() => toggle("underline", "Gạch chân")} />
            <ToolbarButton icon="strikethrough" label="Gạch ngang" preserveFocus pressed={marks.includes("strike")} onClick={() => toggle("strike", "Gạch ngang")} />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup label="Chèn">
            <ToolbarButton icon="hyperlink" label="Chèn liên kết" preserveFocus onClick={() => run("Chèn liên kết")} />
            <ToolbarButton icon="image" label="Chèn ảnh" preserveFocus onClick={() => run("Chèn ảnh")} />
            <ToolbarButton icon="quote" label="Trích dẫn" preserveFocus onClick={() => run("Trích dẫn")} />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup label="Lịch sử">
            <ToolbarButton icon="undo" label="Hoàn tác" disabled={history === 0} onClick={() => (setHistory((h) => h - 1), run("Hoàn tác"))} />
            <ToolbarButton icon="redo" label="Làm lại" disabled onClick={() => run("Làm lại")} />
          </ToolbarGroup>
          <ToolbarItem>
            <Menu
              label="Thêm định dạng"
              trigger={<Button variant="ghost" size="sm" iconOnly icon="more" aria-label="Thêm định dạng" />}
              items={[
                { label: "Code", icon: "code", onSelect: () => run("Code") },
                { label: "Xoá định dạng", onSelect: () => (setMarks([]), run("Xoá định dạng")) },
              ]}
            />
          </ToolbarItem>
        </Toolbar>
      </div>
      <p role="status" className="px-3 pb-3 text-ui text-muted">
        {last}
      </p>
    </div>
  );
}
