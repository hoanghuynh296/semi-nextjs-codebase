import Link from "next/link";
import { Page } from "../../../../../../src/Page";

export default function NavPage() {
  return (
    <Page title="Trang A" largeTitle>
      {Array.from({ length: 60 }, (_, i) => <p key={i}>Dòng {i + 1}</p>)}
      <nav aria-label="Trang">
        <Link href="/large-title/nav/a">Sang A</Link> <Link href="/large-title/nav/b">Sang B</Link> <Link href="/large-title/nav/plain">Sang thường</Link>
      </nav>
    </Page>
  );
}
