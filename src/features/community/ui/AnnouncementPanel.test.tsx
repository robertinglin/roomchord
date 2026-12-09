import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AnnouncementChannelState, AnnouncementsClient } from "@mtngg/sdk/browser/announcements";
import { AnnouncementPanel } from "./AnnouncementPanel";

const source = { roomId: "source", genesisHash: "genesis", roomName: "Updates", channelId: "news", channelName: "news" };
function setup(manager = true) {
  const state = { channelId: "general", canManage: manager, isAnnouncement: true, follows: [], publications: [], deliveries: [], issues: [] } as AnnouncementChannelState;
  const client = { state: vi.fn(async () => state), sources: vi.fn(async () => [source]), follow: vi.fn(async () => {}),
    unfollow: vi.fn(async () => {}), publish: vi.fn(async () => {}), sync: vi.fn(async () => state) } satisfies AnnouncementsClient;
  return { state, client };
}

describe("AnnouncementPanel", () => {
  it("finds joined sources and sends scoped follow and explicit publish requests", async () => {
    const { client } = setup();
    render(<AnnouncementPanel client={client} channelId="general" messages={[{ id: "message", body: "Release available" }]} />);
    fireEvent.click(screen.getByText("Announcements"));
    fireEvent.click(await screen.findByRole("button", { name: "Find joined announcement channels" }));
    await screen.findByRole("option", { name: "Updates / #news" });
    fireEvent.change(screen.getByLabelText("Source channel"), { target: { value: JSON.stringify(["source", "news"]) } });
    fireEvent.click(screen.getByRole("button", { name: "Follow channel" }));
    await waitFor(() => expect(client.follow).toHaveBeenCalledWith({ channelId: "general", sourceRoomId: "source", sourceChannelId: "news" }));
    await waitFor(() => expect(screen.getByLabelText("Message to publish")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("Message to publish"), { target: { value: "message" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish selected message" }));
    await waitFor(() => expect(client.publish).toHaveBeenCalledWith({ channelId: "general", messageId: "message" }));
  });

  it("shows permitted receipts to members without moderator actions and opens the source room", async () => {
    const { client, state } = setup(false);
    state.deliveries = [{ id: "delivery", channelId: "general", followId: "follow", publicationId: "publication", source,
      messageId: "message", body: "Release available", authorId: "author", authorName: "Publisher", messageCreatedAt: 1,
      publishedAt: 1000, withdrawn: false, attachmentCount: 1, deliveredBy: "moderator", deliveredAt: 1001 }];
    const open = vi.fn();
    render(<AnnouncementPanel client={client} channelId="general" messages={[]} onOpenSource={open} />);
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
    render(<AnnouncementPanel client={client} channelId="general" messages={[]} />);
    fireEvent.click(screen.getByText("Announcements"));
    fireEvent.click(await screen.findByRole("button", { name: "Retry announcement delivery" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Source access ended.");
  });
});
