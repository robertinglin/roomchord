import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MarkdownMessage } from "./MarkdownMessage";

it("opens stable channel references only when the current projection contains the channel", () => {
  const onOpenChannel = vi.fn();
  const { rerender } = render(<MarkdownMessage body="Discuss in #[general] or #[private-secret]." channelNamesById={{ general: "General" }} onOpenChannel={onOpenChannel} />);
  fireEvent.click(screen.getByRole("button", { name: "Open channel General" }));
  expect(onOpenChannel).toHaveBeenCalledWith("general");
  expect(screen.getByText("#unavailable-channel")).toBeInTheDocument();
  expect(screen.queryByText(/private-secret/)).not.toBeInTheDocument();
  rerender(<MarkdownMessage body="Discuss in #[general]." channelNamesById={{}} onOpenChannel={onOpenChannel} />);
  expect(screen.queryByRole("button", { name: /Open channel/ })).not.toBeInTheDocument();
});
