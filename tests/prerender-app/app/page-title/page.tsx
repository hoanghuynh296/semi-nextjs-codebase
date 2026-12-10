"use client";

// Work titles of every length (#242): PageTitle, Page and SubpageToolbar, in server HTML. /page-title?long is what the
// keyboard and hydration tests open.
import React, { useState } from "react";
import { Badge, Button, Page, PageTitle, RefreshButton, SubpageToolbar } from "@semi/ui";
import "../text-size/text-size.css";

const SHORT = "Đơn hàng";
const TWO = "ẪỔ Xin chào, Nguyễn Thị Hồng Phúc An Khánh"; // two lines on a 390px phone
const LONG =
  "ẪỔ hợp đồng cung cấp vật liệu in ba chiều và dịch vụ bảo trì máy quý bốn năm 2026 cho chuỗi cửa hàng tại Thành phố Hồ Chí Minh, Đà Nẵng và Hà Nội, kèm phụ lục điều chỉnh đơn giá, lịch giao hàng từng tuần và điều khoản phạt chậm trễ";
const UNBROKEN = "hop-dong-cung-cap-vat-lieu-quy-bon-nam-2026-kem-phu-luc-dieu-chinh-don-gia-va-bien-ban-nghiem-thu-ban-cuoi-cung-da-ky.pdf";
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

/** A component: what it draws is not in the title's own elements. */
function Stack() {
  return (
    <span className="flex flex-col">
      <span>Đơn SO-1042</span>
      <span>Khách lẻ</span>
      <span>Giao trong ngày</span>
    </span>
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

/** The h1 of 73475fb: v1.4.0's classes and, under a text size, #262's. */
const WAS = "font-sans text-figure font-normal text-strong truncate semi-marks semi-touch:whitespace-normal semi-touch:break-words semi-touch:line-clamp-2";
/** Titles that are not plain text. */
const OTHERS: [string, React.ReactNode][] = [
  ["short", <>Đơn SO-1042 <Badge size="sm">Mới</Badge></>],
  ["long", <span key="n" className="inline-flex max-w-full items-center gap-2"><span className="min-w-0">{LONG}</span> <Badge size="sm">Mới</Badge></span>],
  ["stack", <><div>Đơn SO-1042</div><div>Khách lẻ</div><div>Giao trong ngày</div></>],
  ["stack-span", <><span className="block">Đơn SO-1042</span><span className="block">Khách lẻ</span><span className="block">Giao trong ngày</span></>],
  ["stack-deep", <Stack key="s" />],
  ["row", <span key="r" className="flex items-center gap-2"><span className="min-w-0 truncate">{LONG}</span><Badge size="sm">Mới</Badge></span>],
  ["rowtext", <div key="t" style={{ display: "flex", gap: 8 }}>{LONG} <Badge size="sm">Mới</Badge></div>],
  ["inlinestyle", <span key="y" style={{ display: "flex", gap: 8 }}>{LONG} <Badge size="sm">Mới</Badge></span>],
  ["block", <div key="b">{LONG}</div>],
  ["logo", <span key="l" className="inline-flex items-center gap-2"><span className="w-14 h-14 rounded-card bg-primary" /> Semi</span>],
  ["img", <img key="i" alt="Semi" width={56} height={56} src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E" />],
  ["breaks", <>Đơn SO-1042<br />Khách lẻ<br />Giao trong ngày</>],
  ["button", <>Đơn SO-1042 <Button size="sm" iconOnly icon="edit" aria-label="Đổi tên" /></>],
  ["inline", <><strong>{LONG}</strong> <Badge size="sm">Mới</Badge></>],
  ["nowrap", <span key="n" className="truncate">{LONG}</span>],
  ["wraps", <span key="w" className="whitespace-normal">{LONG}</span>],
  ["styled", <span key="o" className="own-row">{LONG} <Badge size="sm">Mới</Badge></span>],
];

/** Plain text that is not one string, and the string of the same text. */
const PLAIN: [string, React.ReactNode, string][] = [
  ["fragment", <>Xin chào, {LONG}</>, `Xin chào, ${LONG}`],
  ["short", <>Xin chào, {"An"}</>, "Xin chào, An"],
  ["span", <span key="s">{LONG}</span>, LONG],
  ["nested", <>{["Đơn ", 1042, null, false]}<><i>{LONG}</i></></>, `Đơn 1042${LONG}`],
  ["time", <>Đơn <time dateTime="2026-11-30">30/11</time></>, "Đơn 30/11"],
  ["number", 1042, "1042"],
];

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
      {/* not plain text: beside each, what 73475fb drew (its markup and classes: v1.4.0's, and #262's under a text size) */}
      <style>{".own-row { display: flex; gap: 8px }"}</style>
      {OTHERS.map(([id, title]) => (
        <div key={id}>
          <section data-t={`node-${id}`}>
            <PageTitle title={title} />
            <p>Nội dung</p>
          </section>
          <section data-was={`node-${id}`}>
            <div className="mb-7 min-w-0">
              <h1 className={WAS}>{title}</h1>
            </div>
            <p>Nội dung</p>
          </section>
          <section data-t={`node-${id}-actions`}>
            <PageTitle title={title} actions={actions} />
            <p>Nội dung</p>
          </section>
          <section data-was={`node-${id}-actions`}>
            <div className="mb-7 min-w-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <h1 className={`min-w-0 semi-touch:min-w-40 flex-1 ${WAS}`}>{title}</h1>
              <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">{actions}</div>
            </div>
            <p>Nội dung</p>
          </section>
        </div>
      ))}
      {/* plain text in React: like the same string */}
      {PLAIN.map(([id, title, same]) => (
        <div key={id}>
          <section data-t={`plain-${id}`}>
            <PageTitle title={title} actions={actions} />
            <p>Nội dung</p>
          </section>
          <section data-t={`same-${id}`}>
            <PageTitle title={same} actions={actions} />
            <p>Nội dung</p>
          </section>
        </div>
      ))}
      <section data-t="toolbar-plain" className="relative">
        <Toolbar title={<>Xin chào, {LONG}</>} />
      </section>
      <section data-t="toolbar-title" className="relative">
        <Toolbar title={<span className="text-strong">{LONG}</span>} />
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
