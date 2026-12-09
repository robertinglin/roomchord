import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AnnouncementScopeState, AnnouncementsClient } from "@mtngg/sdk/browser/announcements";
import { AnnouncementPanel } from "./AnnouncementPanel";

const source = { roomId: "source", genesisHash: "genesis", scopeType: "channel", scopeId: "news", roomName: "Updates", scopeName: "news" };
const general = { scopeType: "channel", scopeId: "general" };
function setup(overrides: Partial<AnnouncementScopeState> = {}) {
  const state: AnnouncementScopeState = { ...general, isSource: true, canManage: true, canEnable: false,
    follows: [], publications: [], deliveries: [], issues: [], ...overrides };
  const client = { state: vi.fn(async () => state), sources: vi.fn(async () => [source]), enable: vi.fn(async () => {}),
    follow: vi.fn(async () => {}), unfollow: vi.fn(async () => {}), publish: vi.fn(async () => ({ announcementId: "a" })),
    sync: vi.fn(async () => state) } satisfies AnnouncementsClient;
  return { state, client };
}

describe("AnnouncementPanel", () => {
  it("finds joined sources and sends scoped follow and publish requests", async () => {
    const { client } = setup();
    render(<AnnouncementPanel client={client} channelId="general" channelName="general" />);
    fireEvent.click(screen.getByText("Announcements"));
    fireEvent.click(await screen.findByRole("button", { name: "Find joined announcement channels" }));
    await screen.findByRole("option", { name: "Updates / #news" });
    fireEvent.change(screen.getByLabelText("Source channel"), { target: { value: JSON.stringify(["source", "channel", "news"]) } });
    fireEvent.click(screen.getByRole("button", { name: "Follow channel" }));
    await waitFor(() => expect(client.follow).toHaveBeenCalledWith({ ...general, source }));
    await waitFor(() => expect(screen.getByLabelText("Announcement")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("Announcement"), { target: { value: "Release available" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish announcement" }));
    await waitFor(() => expect(client.publish).toHaveBeenCalledWith({ ...general, body: "Release available" }));
  });

  it("lets an admin make the channel a source with its name", async () => {
    const { client } = setup({ isSource: false, canEnable: true });
    render(<AnnouncementPanel client={client} channelId="general" channelName="General news" />);
    fireEvent.click(screen.getByText("Announcements"));
    fireEvent.click(await screen.findByRole("button", { name: "Make this channel an announcement source" }));
    await waitFor(() => expect(client.enable).toHaveBeenCalledWith({ ...general, scopeName: "General news" }));
    expect(screen.queryByLabelText("Announcement")).not.toBeInTheDocument();
  });

  it("shows permitted receipts to members without moderator actions and opens the source room", async () => {
    const { client, state } = setup({ canManage: false, isSource: false });
    state.deliveries = [{ ...general, id: "delivery", followId: "follow", publicationId: "publication", source, announcementId: "a",
      body: "Release available", authorId: "author", authorName: "Publisher", publishedAt: 1000, withdrawn: false,
      deliveredBy: "moderator", deliveredAt: 1001 }];
    const open = vi.fn();
    render(<AnnouncementPanel client={client} channelId="general" channelName="general" onOpenSource={open} />);
    await waitFor(() => expect(screen.getByText("Announcements (1)")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Announcements (1)"));
    expect(screen.queryByRole("button", { name: "Follow channel" })).not.toBeInTheDocument();
    expect(screen.getByText("Release available")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open source room" }));
    await waitFor(() => expect(open).toHaveBeenCalledWith("source"));
  });

  it("does not report a rejected host write as successful", async () => {
    const { client } = setup();
    client.sync.mockRejectedValueOnce(new Error("Source access ended."));
    render(<AnnouncementPanel client={client} channelId="general" channelName="general" />);
    fireEvent.click(screen.getByText("Announcements"));
    fireEvent.click(await screen.findByRole("button", { name: "Retry announcement delivery" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Source access ended.");
  });
});
