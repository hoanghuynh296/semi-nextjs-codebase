"use client";

// Labels too long for one line in the rows that hold them, filter rows and Button badges (#249): what no docs page shows.
import { Button, FileDrop, FileTree, FilterChipRow, Icon, Item, KpiCard, MediaCard, PhoneFilterBar, TaskList, ToolCall, WorkspaceHeader } from "@semi/ui";
import "../text-size/text-size.css";

// two lines in its row under either text size, one cut line without
const LONG = "ẪỔ hợp đồng cung cấp vật liệu quý bốn 2026";
const SHORT = "ẪỔ hợp đồng cung cấp mới";
const VARIANTS = ["subtle", "surface", "inverse", "outline", "ghost", "primary", "secondary", "danger", "danger-subtle"] as const;
const none = () => {};
const Label = ({ text }: { text: string }) => <>{text}</>;

export default function TextFit() {
  return (
    <main className="p-4 space-y-4">
      <div data-fit="FileTree">
        <FileTree label="Files" files={[{ name: "a.txt" }, { name: "hop-dong-cung-cap-vat-lieu-q4.gcode", change: "modified" }, { name: "b.txt" }]} className="w-[270px]" />
      </div>
      <div data-fit="PhoneFilterBar">
        <PhoneFilterBar className="w-[340px]" typeLabel="ẪỔ Đơn hàng chờ duyệt" typeItems={[{ label: "x", onSelect: none }]} activeCount={3} onOpenFilters={none} />
      </div>
      <div data-fit="Selection">
        <PhoneFilterBar className="w-[292px]" activeCount={0} onOpenFilters={none} selection={{ active: true, selected: ["1", "2"], onEnter: none, onExit: none, primaryAction: { label: "Xuất CSV", icon: "download", onClick: none }, moreActions: [{ label: "x", onSelect: none }] }} />
      </div>
      <div data-fit="Item">
        <Item icon="box" title={LONG} description={LONG} className="max-w-[288px]" />
      </div>
      <div data-fit="MediaCard">
        <MediaCard onClick={none} className="w-[192px]" media={<div className="bg-tint" />} title={SHORT + " quý bốn"} meta="ẪỔ báo cáo quý bốn năm 2026" />
      </div>
      <div data-fit="FileDrop">
        <FileDrop className="max-w-[288px]" items={[{ id: "1", name: "ẪỔ hợp đồng cung cấp.pdf", size: 1200, status: "done" }]} onAdd={none} onRemove={none} />
      </div>
      <div data-fit="ToolCall">
        <ToolCall className="max-w-[320px]" name="search" title={SHORT + " q4"} status="done" />
      </div>
      <div data-fit="TaskList">
        <TaskList className="max-w-[300px]" title={LONG} steps={[]} />
      </div>
      <div data-fit="KpiCard" className="w-[176px]">
        <KpiCard label={SHORT} value="12" sub="ẪỔ +12% so với quý 3" />
      </div>
      <div data-fit="WorkspaceHeader" className="max-w-[250px]">
        <WorkspaceHeader title={SHORT + " quý bốn"} description={LONG} />
      </div>
      {[300, 900].map((width) => (
        <div key={width} data-row={width} style={{ width }}>
          <FilterChipRow filters={[{ key: "a", label: "Trạng thái", options: [{ value: "x", label: "X" }], selected: [] }]} onChange={none} trailing={<Button size="sm">Thao tác hàng loạt</Button>} />
        </div>
      ))}

      <div className="flex flex-wrap gap-4">
        {VARIANTS.map((v) => (
          <Button key={v} data-badge={v} variant={v} badge={120}>
            Duyệt
          </Button>
        ))}
      </div>
      <div className="w-[104px] space-y-2">
        <Button data-badge="fullWidth" fullWidth badge={120}>
          Duyệt tất cả
        </Button>
      </div>
      <Button data-badge="nested" badge={2}>
        <>
          <Icon name="check" className="w-4 h-4" /> <b>Duyệt</b>
        </>
      </Button>
      <Button data-badge="icon child" badge={120} className="w-8 !px-0" aria-label="Mail">
        <Icon name="mail" className="w-4 h-4" />
      </Button>
      <Button data-badge="hidden label" badge={2} aria-label="Mail">
        <Icon name="mail" className="w-4 h-4" />
        <span className="hidden sm:inline">Hộp thư</span>
      </Button>
      <Button data-badge="sr-only label" badge={2}>
        <svg width="16" height="16">
          <title>Mail</title>
        </svg>
        <span className="max-sm:sr-only">Hộp thư</span>
      </Button>
      <Button data-badge="component label" badge={2}>
        <Label text="Hộp thư" />
      </Button>
      <Button data-badge="icon only" iconOnly icon="bell" aria-label="Bell" badge={120} />
      <Button data-badge="none" badge={0}>
        Duyệt
      </Button>
    </main>
  );
}
