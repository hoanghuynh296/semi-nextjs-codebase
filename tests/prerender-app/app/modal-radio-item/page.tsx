"use client";

// Modal, RadioGroup and Item states no doc example shows (#224, #233, #241), in server HTML too.
import { useRef, useState } from "react";
import { Button, Field, Input, Item, Modal, RadioGroup, useDialog } from "@semi/ui";

const YES_NO = [
  { value: "yes", label: "Có" },
  { value: "no", label: "Không" },
];

/** A dialog on the bare hook (Modal has layout state of its own) that a timer closes. */
function Timed() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { titleId } = useDialog(ref, open);
  const start = () => {
    setOpen(true);
    setTimeout(() => setOpen(false), 300);
  };
  return (
    <>
      <Button onClick={start}>Mở timed</Button>
      {open && (
        <div ref={ref} data-timed="" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <h2 id={titleId}>Hộp timed</h2>
          <button type="button">Trong hộp</button>
        </div>
      )}
    </>
  );
}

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

/** Opened while busy, with the safe button marked data-autofocus but disabled. */
function SafeBusy() {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  return (
    <section data-testid="safebusy">
      <Button
        onClick={() => {
          setOpened(opened + 1);
          setOpen(true);
        }}
      >
        Mở safebusy
      </Button>
      <output>{opened}</output>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Hộp safebusy"
        role="alertdialog"
        busy
        footer={
          <Button data-autofocus="" disabled>
            Giữ lại
          </Button>
        }
      >
        <p>Nội dung safebusy</p>
      </Modal>
    </section>
  );
}

/** A footer button with its own state: it disables itself one commit before or after the Modal is busy. */
function OwnButton({ order, start }: { order: "before" | "after"; start: () => void }) {
  const [off, setOff] = useState(false);
  return (
    <button
      type="button"
      disabled={off}
      onClick={() => {
        if (order === "after") start();
        else setOff(true);
        setTimeout(order === "after" ? () => setOff(true) : start, 200);
        setTimeout(() => setOff(false), 2000);
      }}
    >
      Chạy {order}
    </button>
  );
}

function Late() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = () => {
    setBusy(true);
    setTimeout(() => setBusy(false), 3000);
  };
  return (
    <section>
      <Button onClick={() => setOpen(true)}>Mở late</Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Hộp late"
        role="alertdialog"
        busy={busy}
        footer={
          <>
            <Button>Để sau</Button>
            <OwnButton order="before" start={start} />
            <OwnButton order="after" start={start} />
          </>
        }
      >
        <p>Nội dung late</p>
      </Modal>
    </section>
  );
}

/** A busy Modal under a second busy one, whose only button is disabled too. */
function Nested() {
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [innerBusy, setInnerBusy] = useState(false);
  return (
    <section>
      <Button onClick={() => setOpen(true)}>Mở outer</Button>
      <button type="button" data-end="outer" onClick={() => setBusy(false)}>
        Kết thúc outer
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Hộp outer"
        busy={busy}
        footer={
          <Button
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setInner(true);
            }}
          >
            Chạy outer
          </Button>
        }
      >
        <p>Nội dung outer</p>
      </Modal>
      <Modal
        open={inner}
        onClose={() => {
          setInner(false);
          setInnerBusy(false);
        }}
        title="Hộp inner"
        role="alertdialog"
        busy={innerBusy}
        footer={
          <Button disabled={innerBusy} onClick={() => setInnerBusy(true)}>
            Chạy inner
          </Button>
        }
      >
        <p>Nội dung inner</p>
      </Modal>
    </section>
  );
}

function Unlock() {
  const [locked, setLocked] = useState(true);
  return (
    <div data-testid="unlock">
      <Item title="Mở dần" href="/pager-search" aria-disabled={locked ? "true" : "false"} />
      <button type="button" data-unlock="" onClick={() => setLocked(!locked)}>
        Đổi khoá
      </button>
    </div>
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
      <Timed />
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

      <SafeBusy />
      <Late />
      <Nested />
      <Unlock />

      <div data-testid="clash">
        <RadioGroup value="a" onChange={() => undefined} label="Trùng" error="Lỗi trùng" options={["a", "error", "hint", "message-error"].map((x) => ({ value: x, label: x }))} />
        <RadioGroup value="a" onChange={() => undefined} label="Trùng hai" hint="Gợi ý trùng" options={["a", "error", "hint"].map((x) => ({ value: x, label: x }))} />
      </div>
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
