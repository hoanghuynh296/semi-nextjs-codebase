"use client";

// Modal, RadioGroup and Item states no doc example shows (#224, #233, #241), in server HTML too.
import { useState } from "react";
import { Button, Field, Input, Item, Modal, RadioGroup } from "@semi/ui";

const YES_NO = [
  { value: "yes", label: "Có" },
  { value: "no", label: "Không" },
];

/** A dialog whose action never settles: only the 10 second limit of `busy` frees the user. */
function Hung({ id, role, closeButton }: { id: string; role?: "dialog" | "alertdialog"; closeButton?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState(0);
  return (
    <section data-testid={id}>
      <Button
        onClick={() => {
          setBusy(false);
          setOpen(true);
        }}
      >
        Mở {id}
      </Button>
      <Button
        onClick={() => {
          setBusy(true);
          setOpen(true);
        }}
      >
        Mở bận {id}
      </Button>
      <output>{runs}</output>
      <button type="button" data-end={id} onClick={() => setBusy(false)}>
        Kết thúc {id}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Hộp ${id}`}
        role={role}
        closeButton={closeButton}
        busy={busy}
        footer={
          <>
            <Button size="modal" disabled={busy} onClick={() => setOpen(false)}>
              Để sau
            </Button>
            <Button
              size="modal"
              variant="primary"
              loading={busy}
              onClick={() => {
                setRuns(runs + 1);
                setBusy(true);
              }}
            >
              Chạy
            </Button>
          </>
        }
      >
        <p>Nội dung {id}</p>
      </Modal>
    </section>
  );
}

function Plain({ id, ...props }: { id: string } & Partial<React.ComponentProps<typeof Modal>>) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Button onClick={() => setOpen(true)}>Mở {id}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Hộp ${id}`} {...props}>
        {"children" in props ? props.children : <p>Nội dung {id}</p>}
      </Modal>
    </section>
  );
}

export default function ModalRadioItemFixture() {
  const [v, setV] = useState("yes");
  const [acted, setActed] = useState(0);
  const radio = { value: v, onChange: setV, options: YES_NO };
  return (
    <main>
      {/* This app has no Tailwind build: the few utilities the tests need (a backdrop around the panel, block lines). */}
      <style>{`
        .fixed { position: fixed; }
        .inset-0 { inset: 0; }
        [data-semi="Modal"] > div { width: 32rem; margin: auto; background: white; }
        .block { display: block; }
      `}</style>
      <Hung id="alert" role="alertdialog" />
      <Hung id="form" />
      <Plain id="plain" description="Mô tả" />
      <Plain id="both" role="alertdialog" description="Mô tả" footer={<Button>Xong</Button>} />
      <Plain id="empty" role="alertdialog" description="Mô tả" footer={<Button>Xong</Button>}>
        {null}
      </Plain>
      <Plain id="nofoot" role="alertdialog" />
      <Plain id="noclose" closeButton={false} footer={<Button>Xong</Button>} />
      <Plain id="withclose" role="alertdialog" closeButton footer={<Button>Xong</Button>} />
      <Plain
        id="safe"
        role="alertdialog"
        footer={
          <>
            <Button>Xoá</Button>
            <Button data-autofocus="">Giữ lại</Button>
          </>
        }
      />

      <div data-testid="bare">
        <RadioGroup {...radio} aria-label="Trần" />
      </div>
      <div data-testid="own-hint">
        <RadioGroup {...radio} label="Riêng" hint="Gợi ý riêng" aria-describedby="app-note" />
        <p id="app-note">Ghi chú</p>
      </div>
      <div data-testid="own-error">
        <RadioGroup {...radio} label="Riêng" hint="Gợi ý riêng" error="Lỗi riêng" />
      </div>
      <div data-testid="field">
        <Field id="choice" label="Nhóm" hint="Gợi ý của Field" required>
          <RadioGroup {...radio} hint="Gợi ý riêng" aria-describedby="choice-hint" />
          <Input />
        </Field>
      </div>
      <div data-testid="field-error">
        <Field label="Nhóm" error="Lỗi của Field">
          <RadioGroup {...radio} error="Lỗi riêng" />
        </Field>
      </div>
      <div data-testid="field-mixed">
        <Field label="Nhóm" hint="Gợi ý của Field">
          <RadioGroup {...radio} label="Riêng" error="Lỗi riêng" />
        </Field>
      </div>

      <form data-testid="items" onSubmit={() => setActed((n) => n + 100)}>
        <Item title="Nút khoá" onClick={() => setActed((n) => n + 1)} aria-disabled disabledReason="Chưa mở" selectable onCheckedChange={() => setActed((n) => n + 10)} />
        <Item title="Link khoá" href="/pager-search" aria-disabled aria-label="Link khoá riêng" disabledReason="Cần gói Pro" />
        <Item title="Nút thường" onClick={() => setActed((n) => n + 1)} />
        <Item title="Link thường" href="/pager-search" aria-label="Link tên riêng" />
        <Item title="Tĩnh" aria-disabled disabledReason="Không hiện" />
        <output data-testid="acted">{acted}</output>
      </form>
    </main>
  );
}
