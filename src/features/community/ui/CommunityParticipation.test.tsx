import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const runtime = vi.hoisted(() => ({ value: {} as any }));
vi.mock("@entities/chat/model/chatRuntime", () => ({ useChatRuntime: () => runtime.value }));
vi.mock("@entities/community/ui/CommunityCapabilityPanel", () => ({ CommunityCapabilityPanel: () => null }));
import { CommunityParticipation } from "./CommunityParticipation";

it("shows event Edit/Cancel from the permission API, not from a fixed role list", async () => {
  const events = [{ id: "lead-event", title: "Lead event", startsAt: 1 }, { id: "other-event", title: "Other event", startsAt: 2 }];
  // A custom role with no built-in moderator rank may manage one event; nothing else.
  const can = vi.fn((name: string, input?: { eventId?: string }) =>
    (name === "calendarEventUpdate" || name === "calendarEventCancel") && input?.eventId === "lead-event");
  runtime.value = {
    actions: {}, view: { currentChannelId: "general", showingDm: false },
    live: { can, actor: { memberId: "lead", role: "events-lead" }, state: {}, queries: {
      eventsForScope: vi.fn(async () => events), pollsForScope: vi.fn(async () => []), calendarNotificationsForMember: vi.fn(async () => []) } }
  };
  render(<CommunityParticipation />);
  fireEvent.click(screen.getByRole("button", { name: /^Polls and events/ }));
  expect(await screen.findByRole("button", { name: "Edit event" })).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Edit event" })).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: "Cancel event" })).toHaveLength(1);
  expect(screen.queryByText("Other event")).toBeNull();
  expect(can).toHaveBeenCalledWith("calendarEventUpdate", { eventId: "other-event" });
  expect(can).toHaveBeenCalledWith("calendarEventCancel", { eventId: "lead-event" });
});
