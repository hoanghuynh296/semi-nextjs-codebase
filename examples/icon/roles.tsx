import { Badge, Button, Icon, type IconName, type IconSize } from "@semi/ui";

const ROLES: { size: IconSize; icon: IconName; use: string }[] = [
  { size: "xs", icon: "check", use: "Trong tag, badge, dấu chọn" },
  { size: "sm", icon: "chevron", use: "Mũi tên, nút đóng, trong ô nhập, meta, nút 24px" },
  { size: "md", icon: "printer", use: "Cạnh chữ text-ui: nav, nút, menu" },
  { size: "md-control", icon: "filter", use: "Cạnh chữ text-control: nút toolbar, tab" },
  { size: "lg", icon: "bell", use: "Nút chỉ có icon trên thanh, thanh tab" },
  { size: "xl", icon: "box", use: "Trạng thái rỗng" },
];

export default function IconRoles() {
  return (
    <div className="space-y-4 min-w-0">
      <ul className="space-y-2">
        {ROLES.map((r) => (
          <li key={r.size} className="flex items-center gap-3 text-ui text-body">
            <span className="w-8 flex justify-center shrink-0">
              <Icon name={r.icon} size={r.size} className="text-strong" />
            </span>
            <code className="w-24 shrink-0">{r.size}</code>
            <span className="min-w-0">{r.use}</span>
          </li>
        ))}
      </ul>
      {/* Semi's components carry the role already: Badge icon is xs, Button icon md, Button iconOnly (a bar) lg, CardActions md. */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="emerald" icon="check">
          Đã duyệt
        </Badge>
        <Button icon="plus">Thêm máy in</Button>
        <Button variant="ghost">
          Xem tất cả <Icon name="chevron" size="sm" />
        </Button>
        <Button variant="ghost" iconOnly icon="bell" aria-label="Thông báo" title="Thông báo" />
      </div>
    </div>
  );
}
