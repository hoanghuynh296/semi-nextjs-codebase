"use client";

import { useState } from "react";
import { Alert, Button, Modal } from "@semi/ui";

const save = (fail: boolean) => new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error()) : resolve()), 1200));

export default function ModalConfirm() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [tries, setTries] = useState(0);
  const [published, setPublished] = useState(false);

  const publish = async () => {
    setBusy(true);
    setError(false);
    setTries(tries + 1);
    try {
      await save(tries === 0); // the first try fails, so the dialog stays open with the error
      setOpen(false);
      setPublished(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        icon="upload"
        onClick={() => {
          setTries(0);
          setError(false);
          setPublished(false);
          setOpen(true);
        }}
      >
        Xuất bản
      </Button>
      <span role="status" className="text-ui text-muted">
        {published ? "Đã xuất bản" : "Bản nháp"}
      </span>
      <Modal
        role="alertdialog"
        open={open}
        onClose={() => setOpen(false)}
        busy={busy}
        title="Xuất bản bài viết?"
        maxWidth="max-w-md"
        footer={
          <>
            <Button size="modal" disabled={busy} onClick={() => setOpen(false)}>
              Để sau
            </Button>
            <Button size="modal" variant="primary" loading={busy} onClick={publish}>
              Xuất bản
            </Button>
          </>
        }
      >
        <p className="text-ui text-body">Mọi người có đường dẫn sẽ đọc được bài viết này.</p>
        {error && <Alert tone="danger" title="Chưa xuất bản được, thử lại." />}
      </Modal>
    </div>
  );
}
