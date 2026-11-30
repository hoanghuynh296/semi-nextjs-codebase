import { PageTitle } from "@semi/ui";

export default function PageTitleLong() {
  // built from user data: two lines at most, then the toggle shows the rest (no prop)
  return (
    <div className="max-w-[358px]">
      <PageTitle title="Hợp đồng cung cấp vật liệu và bảo trì máy in quý bốn năm 2026 cho chuỗi cửa hàng Phú Lợi" />
    </div>
  );
}
