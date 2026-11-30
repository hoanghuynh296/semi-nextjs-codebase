import { Page, SubNav } from "@semi/ui";

// A server page: Page and the SubNav element come from a server component; the sub-nav starts hidden, and there is no
// title (the toggle gets a row of its own).
export default function PanesServerPage() {
  return (
    <main className="min-h-dvh flex flex-col bg-canvas">
      <Page
        layout="two-column"
        hideSubNav={{ defaultHidden: true, shortcut: false }}
        subNav={<SubNav label="Mục" activeId="a" sections={[{ items: [{ id: "a", label: "Tài khoản", href: "/panes/server" }, { id: "b", label: "Thông báo", href: "/panes" }] }]} />}
      >
        <h1 className="sr-only">Cài đặt</h1>
        <p className="text-ui text-body">Nội dung</p>
      </Page>
    </main>
  );
}
