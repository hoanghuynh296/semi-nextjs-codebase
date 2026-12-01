// A sample app page for the text size lint (#287): what an app on v1.5.1 with nothing set wrote, plus a wrapper.
import { Icon } from "@semi/ui";

export default function Page({ on }: { on: boolean }) {
  return (
    <main className="p-4 space-y-2">
      <button className="h-8 text-chrome">Lọc</button>
      <a href="/a" className="text-chrome">Đơn hàng</a>
      <Icon name="plus" className="w-4 h-4" />
      <p className="text-control text-muted">Gợi ý</p>
      <p className="text-[13px]">Cũ</p>
      <div data-text-size="dense">
        <button className="text-chrome">Trong</button>
        <Icon name="check" className="size-5" />
      </div>
      <div data-text-size="standard" className={on ? "text-ui" : "text-chrome"} />
      <section data-text-size={on ? "standard" : undefined} />
    </main>
  );
}
