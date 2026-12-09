"use client";

// CommandDialog and CommandPalette focus (#342): the opener gets focus back, an item that moves focus keeps it, the
// ring of the search row is not clipped, and an inline Command with autoFocus still takes focus.
import { useState } from "react";
import "../text-size/text-size.css";
import { Button, Command, CommandDialog, CommandPalette, Drawer, Modal, type CommandItem } from "@semi/ui";

export default function Page() {
  const [dialog, setDialog] = useState(false);
  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState(false);
  const items: CommandItem[] = [
    { id: "field", label: "Focus the field", onSelect: () => document.getElementById("target-field")?.focus() },
    { id: "drawer", label: "Open the drawer", onSelect: () => setDrawer(true) },
    { id: "plain", label: "Do nothing", onSelect: () => undefined },
  ];
  return (
    <main className="p-6 space-y-4">
      <Button onClick={() => setDialog(true)}>Open dialog</Button>
      <Button onClick={() => setPalette(true)}>Open palette</Button>
      <Button onClick={() => setModal(true)}>Open modal</Button>
      <input id="target-field" aria-label="Target field" className="border" />
      <CommandDialog open={dialog} onOpenChange={setDialog} items={items} />
      <CommandPalette hotkey={false} open={palette} onOpenChange={setPalette} items={items} />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Drawer of the item">
        <p>Body</p>
      </Drawer>
      <Modal open={modal} onClose={() => setModal(false)} title="Modal of the page">
        <p>Body</p>
      </Modal>
      <div className="h-72 max-w-md border">
        <Command autoFocus placeholder="Inline search" items={items} />
      </div>
    </main>
  );
}
