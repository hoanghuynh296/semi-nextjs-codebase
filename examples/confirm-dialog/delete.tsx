"use client";

import { Button, confirmDelete, toast } from "@semi/ui";

// A dangerous delete: the dialog names the object, the button is red ("Xoá"), Huỷ is the safe default. Afterwards one
// toast with "Hoàn tác" (hold the real delete until `onCommit`), never a second dialog.
export default function ConfirmDeleteExample() {
  const remove = async () => {
    if (await confirmDelete({ name: "Máy in xưởng 3", message: "Lịch sử in của máy cũng bị xoá." })) toast.undo("Đã xoá máy in", () => toast.success("Đã khôi phục máy in"));
  };
  return (
    <Button variant="danger" icon="trash" onClick={remove}>
      Xoá máy in
    </Button>
  );
}
