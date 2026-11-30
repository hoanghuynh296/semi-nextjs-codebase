"use client";

// Work titles of every length (#242): PageTitle, Page and SubpageToolbar, in server HTML. /page-title?long is what the
// keyboard and hydration tests open.
import { useState } from "react";
import { Badge, Button, Page, PageTitle, RefreshButton, SubpageToolbar } from "@semi/ui";
import "../text-size/text-size.css";

const SHORT = "Đơn hàng";
const TWO = "ẪỔ Xin chào, Nguyễn Thị Hồng Phúc An Khánh"; // two lines on a 390px phone
const LONG =
  "ẪỔ hợp đồng cung cấp vật liệu in ba chiều và dịch vụ bảo trì máy quý bốn năm 2026 cho chuỗi cửa hàng tại Thành phố Hồ Chí Minh, Đà Nẵng và Hà Nội, kèm phụ lục điều chỉnh đơn giá, lịch giao hàng từng tuần và điều khoản phạt chậm trễ";
const UNBROKEN = "hop-dong-cung-cap-vat-lieu-quy-bon-nam-2026-ban-cuoi-cung-da-ky.pdf";
const none = () => {};
const actions = (
  <>
    <RefreshButton onRefresh={none} />
    <Button variant="inverse" icon="plus">
      Tạo đơn
    </Button>
  </>
);

function Toolbar({ title }: { title: React.ReactNode }) {
  const [q, setQ] = useState("");
  return (
    <SubpageToolbar
      title={title}
      left={<Button>Mọi trạng thái</Button>}
      right={<Button icon="upload">Nhập file</Button>}
      searchValue={q}
      onSearchChange={setQ}
      searchPlaceholder="Tìm đơn"
      onPrimaryAction={none}
      primaryActionLabel="Thêm đơn"
    />
  );
}

/** A node title that changes: to another long one of the same two lines. */
function Changing() {
  const [long, setLong] = useState(false);
  const [n, setN] = useState(0);
  return (
    <section data-t="changing">
      <PageTitle title={<span>{long ? LONG : TWO}</span>} />
      <Button onClick={() => setLong((v) => !v)}>Đổi tiêu đề</Button>
      <Button onClick={() => setN(n + 1)}>{`Vẽ lại ${n}`}</Button>
    </section>
  );
}

/** A string title that changes to another long one. */
function Renamed() {
  const [n, setN] = useState(0);
  return (
    <section data-t="renamed">
      <PageTitle title={`${n} ${LONG}`} />
      <Button onClick={() => setN(n + 1)}>Đổi tên</Button>
    </section>
  );
}

export default function PageTitleFixture() {
  return (
    <main className="px-4 sm:px-6 pt-8">
      {(
        [
          ["short", SHORT],
          ["two", TWO],
          ["long", LONG],
          ["unbroken", UNBROKEN],
        ] as const
      ).map(([id, title]) => (
        <div key={id}>
          <section data-t={`title-${id}`}>
            <PageTitle title={title} />
            <p>Nội dung</p>
          </section>
          <section data-t={`actions-${id}`}>
            <PageTitle title={title} actions={actions} />
            <p>Nội dung</p>
          </section>
          <section data-t={`toolbar-${id}`} className="relative">
            <Toolbar title={title} />
            <p>Nội dung</p>
          </section>
          <section data-t={`page-${id}`}>
            <Page title={title} actions={actions}>
              <p>Nội dung</p>
            </Page>
          </section>
        </div>
      ))}
      <section data-t="node-short">
        <PageTitle
          title={
            <>
              Đơn SO-1042 <Badge size="sm">Mới</Badge>
            </>
          }
          actions={actions}
        />
      </section>
      <section data-t="node-long">
        <PageTitle
          title={
            <span className="inline-flex max-w-full items-center gap-2">
              <span className="min-w-0">{LONG}</span> <Badge size="sm">Mới</Badge>
            </span>
          }
          actions={actions}
        />
      </section>
      <section data-t="reading-long">
        <PageTitle title={LONG} variant="reading" />
      </section>
      <section data-t="toolbar-node">
        <SubpageToolbar title={<h1>Tự viết</h1>} onPrimaryAction={none} primaryActionLabel="Thêm" />
      </section>
      <Changing />
      <Renamed />
      <div style={{ height: "150vh" }} />
    </main>
  );
}
