"use client";

import { useState } from "react";
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from "@semi/ui";

const TOOLS = [
  { key: "move", icon: "move", label: "Di chuyển" },
  { key: "brush", icon: "brush", label: "Vẽ" },
  { key: "eraser", icon: "eraser", label: "Tẩy" },
] as const;

export default function ToolbarVertical() {
  const [tool, setTool] = useState<string>("move");
  return (
    <div className="flex items-start gap-4">
      <div className="rounded-control border border-line bg-panel p-1">
        <Toolbar label="Công cụ" orientation="vertical" size="md">
          <ToolbarGroup label="Công cụ vẽ">
            {TOOLS.map((t) => (
              <ToolbarButton key={t.key} icon={t.icon} label={t.label} pressed={tool === t.key} onClick={() => setTool(t.key)} />
            ))}
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarButton icon="copy" label="Nhân bản" onClick={() => undefined} />
          <ToolbarButton icon="trash" label="Xoá" onClick={() => undefined} />
        </Toolbar>
      </div>
      <p role="status" className="text-ui text-muted">
        Đang dùng: {TOOLS.find((t) => t.key === tool)?.label}
      </p>
    </div>
  );
}
