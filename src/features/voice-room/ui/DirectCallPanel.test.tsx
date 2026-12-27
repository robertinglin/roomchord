import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { defaultVoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { DirectCallPanel } from "./DirectCallPanel";

function call(overrides: Record<string, unknown> = {}, state: Record<string, unknown> = {}): any {
  return {
    memberIds: ["alice", "bob"], canInviteMembers: true, canCallMember: () => true, canInviteMember: (id: string) => id !== "dana",
    state: { status: "connected", directRoomId: "call-1", remoteName: "Bob", media: { audio: true, video: false }, ...state },
    quality: { status: "good", message: "Connection quality is good.", roundTripMs: 12, jitterMs: 2, packetLossPercent: 0 },
    endCall: vi.fn(), updateMedia: vi.fn(), retry: vi.fn(), inviteMember: vi.fn(), toggleCameraFacing: vi.fn(), ...overrides
  };
}
const base = { voicePreferences: defaultVoicePreferences(), invitees: [{ id: "bob", name: "Bob" }, { id: "carol", name: "Carol" }, { id: "dana", name: "Dana" }] };

it("shows a good call without numbers, a warning, or a list of members", () => {
  render(<DirectCallPanel {...base} directCalls={call()} onOpenChat={vi.fn()} onToggleView={vi.fn()} />);
  const panel = screen.getByLabelText("Direct call controls");
  expect(within(panel).getByRole("status")).toHaveTextContent("Voice connected");
  expect(panel).toHaveTextContent("Bob");
  expect(panel).not.toHaveTextContent(/jitter|packet loss|round trip/i);
  expect(within(panel).queryByRole("button", { name: "Reconnect call" })).not.toBeInTheDocument();
  expect(within(panel).queryByRole("combobox")).not.toBeInTheDocument();
  expect(panel).not.toHaveTextContent("Carol");
});

it("shows nothing without a call or while a call rings", () => {
  const { container, rerender } = render(<DirectCallPanel {...base} directCalls={call({}, { status: "idle", directRoomId: undefined })} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<DirectCallPanel {...base} directCalls={call({}, { status: "incoming" })} />);
  expect(container).toBeEmptyDOMElement();
});

it("hangs up, changes the camera and the screen, and opens the call view", () => {
  const directCalls = call();
  const onToggleView = vi.fn();
  render(<DirectCallPanel {...base} directCalls={directCalls} onToggleView={onToggleView} />);
  fireEvent.click(screen.getByRole("button", { name: "Turn camera on" }));
  expect(directCalls.updateMedia).toHaveBeenLastCalledWith({ audio: true, video: true });
  fireEvent.click(screen.getByRole("button", { name: "Share screen" }));
  expect(directCalls.updateMedia).toHaveBeenLastCalledWith({ audio: true, video: false, screen: true });
  fireEvent.click(screen.getByRole("button", { name: "Show call view" }));
  expect(onToggleView).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Leave voice room" }));
  expect(directCalls.endCall).toHaveBeenCalledOnce();
});

it("adds only a person who can join the call", () => {
  const directCalls = call();
  render(<DirectCallPanel {...base} directCalls={directCalls} />);
  fireEvent.click(screen.getByRole("button", { name: "Add person to call" }));
  const people = screen.getByRole("group", { name: "People to add" });
  expect(within(people).getAllByRole("button").map((button) => button.textContent)).toEqual([expect.stringContaining("Carol")]);
  fireEvent.click(within(people).getByRole("button", { name: /Carol/ }));
  expect(directCalls.inviteMember).toHaveBeenCalledWith("carol");
  expect(screen.queryByRole("group", { name: "People to add" })).not.toBeInTheDocument();
});

it("shows a problem once, with the actions that can help", () => {
  const directCalls = call({ quality: { status: "poor", message: "Connection quality is poor. Turn off video or reconnect." } }, { media: { audio: true, video: true } });
  render(<DirectCallPanel {...base} directCalls={directCalls} />);
  expect(screen.getAllByText(/poor/i)).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Turn off video" }));
  expect(directCalls.updateMedia).toHaveBeenLastCalledWith({ audio: true, video: false });
  fireEvent.click(screen.getByRole("button", { name: "Reconnect call" }));
  expect(directCalls.retry).toHaveBeenCalledOnce();
});

it("resumes a held call before it changes the media", () => {
  const directCalls = call();
  const onResume = vi.fn();
  render(<DirectCallPanel {...base} directCalls={directCalls} held onResume={onResume} />);
  expect(screen.getByRole("status")).toHaveTextContent("On hold");
  fireEvent.click(screen.getByRole("button", { name: "Resume call" }));
  expect(onResume).toHaveBeenCalledOnce();
});

it("offers a new call and a way out after no answer", () => {
  const directCalls = call({}, { status: "no-answer" });
  render(<DirectCallPanel {...base} directCalls={directCalls} />);
  expect(screen.getByRole("status")).toHaveTextContent("No answer");
  expect(screen.queryByRole("button", { name: "Turn camera on" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Call again" }));
  expect(directCalls.retry).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Dismiss call" }));
  expect(directCalls.endCall).toHaveBeenCalledOnce();
});
