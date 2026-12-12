import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ActivityInbox } from "./ActivityInbox";
const fixture = vi.hoisted(() => ({ snapshot: { entries: [] as any[], unread: 0, status: "ready", truncated: false }, read: {} as Record<string, any>, hidden: [] as string[], markRead: vi.fn(), openRoom: vi.fn(), live: undefined as any, rooms: [] as any[], contacts: [] as any[] }));
vi.mock("@mtngg/sdk/client", () => ({ getRooms: () => fixture.rooms }));
vi.mock("@entities/chat/model/chatRuntime", () => ({ useChatRuntime: () => ({ live: fixture.live, social: { state: { contacts: fixture.contacts }, blockedMemberIds: fixture.hidden, ignoredMemberIds: [] } }) }));
const entry = (id: string, mentionedUserIds: string[]) => ({ id, operationId: id, scopeKey: "direct.thread:group", cursor: { createdAt: Number(id), operationId: id }, createdAt: Number(id), intent: { operation: { id }, actor: { memberId: "bob" }, mentionedUserIds, scope: { type: "direct.thread", id: "group" }, link: { params: { directThreadId: "group", messageId: id } }, presentation: { title: `Activity ${id}`, body: "Group message" } } });
beforeEach(() => {
  fixture.snapshot = { entries: [entry("1", []), entry("2", ["alice"])], unread: 2, status: "ready", truncated: false };
  fixture.read = {}; fixture.hidden = []; fixture.contacts = []; fixture.markRead.mockReset().mockResolvedValue(undefined); fixture.openRoom.mockReset().mockResolvedValue(undefined);
  fixture.live = { envelope: { room: { id: "room-one", name: "First room" } }, actor: { memberId: "alice" }, status: "connected",
    state: { directThreads: { group: { id: "group", userIds: ["alice", "bob"] } }, channels: [], commentThreads: {} }, social: { openRoom: fixture.openRoom },
    notifications: { inbox: () => fixture.snapshot, subscribeInbox: () => () => undefined, getReadCursor: (key: string) => fixture.read[key], markRead: fixture.markRead } };
  fixture.rooms = [fixture.live];
});

it("routes exact group messages, keeps opening separate from reading, and filters mentions", async () => {
  const onOpen = vi.fn(); render(<ActivityInbox onOpen={onOpen} />);
  fireEvent.click(screen.getByRole("button", { name: "Inbox (2)" }));
  fireEvent.click(screen.getByRole("button", { name: /Activity 2/ }));
  expect(onOpen).toHaveBeenCalledWith({ scope: { scopeType: "direct.thread", scopeId: "group" }, messageId: "2" });
  expect(fixture.markRead).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Inbox (2)" }));
  fireEvent.click(within(screen.getByRole("group", { name: "Inbox filter" })).getByRole("button", { name: "Mentions" }));
  expect(screen.queryByText("Activity 1")).not.toBeInTheDocument();
  expect(screen.getByText("Activity 2")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mark read" }));
  await waitFor(() => expect(fixture.markRead).toHaveBeenCalledWith("direct.thread:group", { createdAt: 2, operationId: "2" }, { source: "manual" }));
});

it("does not expose activity from blocked members", () => {
  fixture.hidden = ["bob"]; render(<ActivityInbox onOpen={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Inbox/ }));
  expect(screen.queryByText("Group message")).not.toBeInTheDocument();
});

it("keeps room identity, mentions and mark-read ownership separate across a stack", async () => {
  const otherEntry = entry("2", ["alice-two"]);
  otherEntry.intent.presentation.title = "Second-room message";
  const markOtherRead = vi.fn().mockResolvedValue(undefined);
  fixture.rooms.push({ envelope: { room: { id: "room-two", name: "Second room" } }, actor: { memberId: "alice-two" }, status: "connected",
    state: { directThreads: { group: { id: "group", userIds: ["alice-two", "bob"] } }, channels: [], commentThreads: {} },
    notifications: { inbox: () => ({ entries: [otherEntry], unread: 1, status: "ready", truncated: false }), getReadCursor: () => undefined, markRead: markOtherRead } });
  const onOpen = vi.fn(); render(<ActivityInbox onOpen={onOpen} />);
  fireEvent.click(screen.getByRole("button", { name: "Inbox (3)" }));
  fireEvent.click(within(screen.getByRole("group", { name: "Inbox filter" })).getByRole("button", { name: "Mentions" }));
  expect(screen.getByText("Second-room message")).toBeInTheDocument();
  expect(screen.queryByText("Activity 1")).not.toBeInTheDocument();
  const row = screen.getByText("Second-room message").closest("li")!;
  fireEvent.click(within(row).getByRole("button", { name: /Second-room message/ }));
  await waitFor(() => expect(fixture.openRoom).toHaveBeenCalledWith("room-two", { view: "dm", threadId: "group", messageId: "2" }));
  expect(onOpen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Inbox (3)" }));
  fireEvent.click(within(screen.getByRole("group", { name: "Inbox filter" })).getByRole("button", { name: "Mentions" }));
  fireEvent.click(within(screen.getByText("Second-room message").closest("li")!).getByRole("button", { name: "Mark read" }));
  await waitFor(() => expect(markOtherRead).toHaveBeenCalledWith("direct.thread:group", { createdAt: 2, operationId: "2" }, { source: "manual" }));
  expect(fixture.markRead).not.toHaveBeenCalled();
});

it("removes another-room preview when that room loses conversation access", () => {
  let update: (() => void) | undefined;
  const otherEntry = entry("3", []); otherEntry.intent.presentation.title = "Private other-room message";
  const other = { envelope: { room: { id: "room-two" } }, actor: { memberId: "alice-two" }, status: "connected",
    state: { directThreads: { group: { id: "group", userIds: ["alice-two", "bob"] } } as Record<string, unknown>, channels: [], commentThreads: {} },
    subscribe: (callback: () => void) => { update = callback; return () => undefined; },
    notifications: { inbox: () => ({ entries: [otherEntry], unread: 1, status: "ready", truncated: false }), getReadCursor: () => undefined } };
  fixture.rooms.push(other); render(<ActivityInbox onOpen={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Inbox (3)" }));
  expect(screen.getByText("Private other-room message")).toBeInTheDocument();
  act(() => { other.state.directThreads = {}; update?.(); });
  expect(screen.queryByText("Private other-room message")).not.toBeInTheDocument();
});
