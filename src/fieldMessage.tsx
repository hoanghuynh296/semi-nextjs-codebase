// Internal (not exported from index): the line under a control, shared by Field and RadioGroup.
import React from "react";
import { Icon } from "./Icon";

/** The error, which is announced, else the hint. */
export function fieldMessage({ error, errorId, hint, hintId }: { error?: React.ReactNode; errorId?: string; hint?: React.ReactNode; hintId?: string }) {
  return error ? (
    <p id={errorId} role="alert" className="mt-1 text-ui text-danger-fg flex items-center gap-1">
      <Icon name="alert" filled size="sm" className="shrink-0" />
      {error}
    </p>
  ) : (
    hint && (
      <p id={hintId} className="mt-1 text-ui text-muted">
        {hint}
      </p>
    )
  );
}
