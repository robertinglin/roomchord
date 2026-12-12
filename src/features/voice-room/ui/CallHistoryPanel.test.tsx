import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CallHistoryPanel } from "./CallHistoryPanel";

it("opens the recorded conversation and returns a call with its participant and media context", () => {
  const record = { id: "session", roomId: "room", threadId: "group", memberIds: ["alice", "bob", "carol"], direction: "incoming" as const,
    mode: "video" as const, outcome: "completed" as const, startedAt: 1000, answeredAt: 2000, endedAt: 14000, updatedAt: 14000 };
  const open = vi.fn(); const redial = vi.fn(); const remove = vi.fn();
  render(<CallHistoryPanel history={[record]} currentUserId="alice" memberName={id => id} onRedial={redial} onRemove={remove} onOpenConversation={open} />);
  fireEvent.click(screen.getByRole("button", { name: "Call history" }));
  expect(screen.getByText(/12 seconds/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Open conversation" }));
  expect(open).toHaveBeenCalledWith(record);
  fireEvent.click(screen.getByRole("button", { name: "Call history" }));
  fireEvent.click(screen.getByRole("button", { name: "Call again bob, carol" }));
  expect(redial).toHaveBeenCalledWith(record);
  fireEvent.click(screen.getByRole("button", { name: "Call history" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove call record" }));
  expect(remove).toHaveBeenCalledWith("session");
});
