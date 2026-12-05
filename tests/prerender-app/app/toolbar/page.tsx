"use client";

// Toolbar (#238) edge cases for tests/toolbar.spec.ts: tools added, removed, aria-disabled and hidden at runtime (by a
// style change or by a media query alone), a bar mounted in a hidden container, loop={false} with a text field.
import { Toolbar, ToolbarButton, ToolbarItem } from "@semi/ui";
import { useState } from "react";

const nop = () => {};

export default function ToolbarFixture() {
  const [extra, setExtra] = useState(false);
  const [gone, setGone] = useState(false);
  const [locked, setLocked] = useState(false);
  const [hideOne, setHideOne] = useState(false);
  const [shown, setShown] = useState(false);
  const [last, setLast] = useState("");
  return (
    <main>
      <style>{"@media (max-width: 600px) { .tb-wide { display: none !important } }"}</style>
      <div>
        <button type="button" data-c="add" onClick={() => setExtra((v) => !v)}>add</button>
        <button type="button" data-c="remove" onClick={() => setGone((v) => !v)}>remove</button>
        <button type="button" data-c="lock" onClick={() => setLocked((v) => !v)}>lock</button>
        <button type="button" data-c="hide" onClick={() => setHideOne((v) => !v)}>hide</button>
        <button type="button" data-c="show" onClick={() => setShown((v) => !v)}>show</button>
      </div>
      <button type="button">Trước</button>
      <Toolbar label="Động">
        <ToolbarButton label="Một" className="tb-wide" style={hideOne ? { display: "none" } : undefined} onClick={() => setLast("Một")} />
        {!gone && <ToolbarButton label="Hai" disabled={locked} onClick={() => setLast("Hai")} />}
        <ToolbarButton label="Ba" onClick={() => setLast("Ba")} />
        {extra && <ToolbarButton label="Bốn" onClick={() => setLast("Bốn")} />}
      </Toolbar>
      <button type="button">Sau</button>
      <p data-last>{last}</p>
      <div data-hidden-host style={{ display: shown ? "block" : "none" }}>
        <Toolbar label="Ẩn">
          <ToolbarButton label="X1" onClick={nop} />
          <ToolbarButton label="X2" onClick={nop} />
        </Toolbar>
      </div>
      <Toolbar label="Không vòng" loop={false}>
        <ToolbarButton label="Đầu" onClick={nop} />
        <ToolbarItem>
          <input aria-label="Tìm" defaultValue="abc" />
        </ToolbarItem>
        <ToolbarButton label="Cuối" onClick={nop} />
      </Toolbar>
    </main>
  );
}
