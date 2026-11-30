"use client";

// #247: a non-modal sheet over AppShell, one page per scroll mode and per thing that sits at the bottom of the screen.
import { useState } from "react";
import "./inset.css";
import { AppShell } from "../../../../../src/AppShell";
import { Button } from "../../../../../src/Button";
import { ChatView, ChatComposer } from "../../../../../src/Chat";
import { Drawer, type DrawerDetent } from "../../../../../src/Drawer";
import { Field, Input } from "../../../../../src/Field";
import { FormActions } from "../../../../../src/FormActions";
import { Item, ItemGroup } from "../../../../../src/Item";
import { ListReaderLayout } from "../../../../../src/ListReader";
import { Modal } from "../../../../../src/Modal";
import { Page } from "../../../../../src/Page";
import { WorkspaceLayout } from "../../../../../src/WorkspaceLayout";

const BOTH: readonly DrawerDetent[] = ["medium", "large"];

function Rows({ n = 30 }: { n?: number }) {
  return (
    <ItemGroup label="Đơn hàng">
      {Array.from({ length: n }, (_, i) => <Item key={i} title={`Đơn ${2041 + i}`} onClick={() => {}} />)}
    </ItemGroup>
  );
}

function ChatPage() {
  const [text, setText] = useState("");
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <ChatView label="Trò chuyện" composer={<ChatComposer value={text} onChange={setText} onSend={() => {}} onStop={() => {}} busy={false} />}>
        {Array.from({ length: 30 }, (_, i) => <p key={i}>Tin {i + 1}</p>)}
      </ChatView>
    </div>
  );
}

export function InsetLab({ mode }: { mode: string }) {
  const [open, setOpen] = useState(false);
  const [two, setTwo] = useState(false);
  const [modal, setModal] = useState(false);
  const [nav, setNav] = useState("orders");
  const is = (m: string) => mode === m || mode === `tabs-${m}`;
  const openers = (
    <div className="flex gap-2">
      <Button data-open="" onClick={() => setOpen(true)}>Mở bảng</Button>
      <Button data-open-modal="" onClick={() => setModal(true)}>Mở hộp thoại</Button>
    </div>
  );
  const page = is("fixed") ? (
    <Page fixed title="Đơn hàng" actions={openers}>
      <ListReaderLayout list={<Rows />} reader={null} open={false} onClose={() => {}} />
    </Page>
  ) : is("flush") ? (
    <Page title="Đơn hàng" actions={openers}>
      <Rows />
    </Page>
  ) : is("form") ? (
    <Page title="Sửa đơn" actions={openers}>
      {Array.from({ length: 12 }, (_, i) => <Field key={i} label={`Ô ${i + 1}`}><Input /></Field>)}
      <FormActions onCancel={() => {}} onSubmit={() => {}} />
    </Page>
  ) : is("work") ? (
    <>
      {openers}
      <WorkspaceLayout panel={<Rows n={10} />} action={<Button variant="primary" fullWidth>Gửi</Button>} result={<Rows n={10} />} />
    </>
  ) : is("chat") ? (
    <>
      {openers}
      <ChatPage />
    </>
  ) : is("short") ? (
    <>
      {openers}
      <p data-last="">Chỉ một dòng</p>
    </>
  ) : (
    <>
      {openers}
      <Rows />
    </>
  );
  return (
    <>
        <AppShell
          flush={is("flush") || is("fixed") || is("chat") || is("form")}
          page={is("fixed") || is("chat") ? "fixed" : "scroll"}
          mobileNav={mode.startsWith("tabs") ? "tabs" : "drawer"}
          productName="Semi"
          sections={[
            {
              items: [
                { id: "orders", label: "Đơn hàng", icon: "bag", onClick: () => setNav("orders") },
                { id: "stock", label: "Kho", icon: "box", onClick: () => setNav("stock"), children: [{ id: "in", label: "Nhập kho", href: "#in" }, { id: "out", label: "Xuất kho", href: "#out" }] },
                { id: "dialog", label: "Mở từ menu", icon: "info", onClick: () => setModal(true) },
                ...Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, label: `Mục ${i + 1}`, icon: "folder" as const })),
              ],
            },
          ]}
          activeId={nav}
          onSelect={setNav}
          header={{}}
        >
          {page}
        </AppShell>
      <Drawer open={open} onClose={() => setOpen(false)} side="bottom" detents={BOTH} nonModalAtMedium title="Đơn 2041" footer={<Button data-two="" onClick={() => setTwo(true)}>Mở bảng trên</Button>}>
        <Field label="Ghi chú"><Input /></Field>
        {Array.from({ length: 12 }, (_, i) => <p key={i}>Mốc {i + 1}</p>)}
      </Drawer>
      <Drawer open={two} onClose={() => setTwo(false)} side="bottom" detents={BOTH} nonModalAtMedium title="Bảng trên">
        <p>Chi tiết</p>
      </Drawer>
      <Modal open={modal} onClose={() => setModal(false)} title="Hộp thoại">
        <Button>Xong</Button>
      </Modal>
    </>
  );
}
