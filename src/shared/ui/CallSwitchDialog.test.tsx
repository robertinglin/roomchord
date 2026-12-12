import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CallSwitchDialog } from "./CallSwitchDialog";

it("traps keyboard focus, cancels on Escape, and restores the opener", () => {
  const opener = document.createElement("button");
  document.body.append(opener);
  opener.focus();
  const cancel = vi.fn();
  const { unmount } = render(<CallSwitchDialog currentLabel="Call" targetLabel="Lounge" onCancel={cancel} onHold={vi.fn()} onEnd={vi.fn()} />);
  const dialog = screen.getByRole("dialog", { name: "Switch calls?" });
  const first = screen.getByRole("button", { name: "Close dialog" });
  const last = screen.getByRole("button", { name: "Hold" });
  expect(dialog).toHaveFocus();
  fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
  expect(last).toHaveFocus();
  fireEvent.keyDown(last, { key: "Tab" });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: "Escape" });
  expect(cancel).toHaveBeenCalledOnce();
  unmount();
  expect(opener).toHaveFocus();
  opener.remove();
});
