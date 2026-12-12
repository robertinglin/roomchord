import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ContactsPanel } from "./ContactsPanel";

function socialFixture() {
  const contacts = [
    { id: "bob-root", displayName: "Bob", relationship: "friend", memberIds: { room: "bob" } },
    { id: "chris-root", displayName: "Chris", relationship: "friend", memberIds: { room: "chris" } },
    { id: "former-root", displayName: "Former", relationship: "friend", memberIds: { removed: "former" } },
    { id: "pending-root", displayName: "Pending", relationship: "outgoing", memberIds: { removed: "pending" } }
  ];
  return { roomId: "room", state: { contacts, policy: "everyone", requests: [], conversations: [{ id: "group", roomId: "independent", title: "Existing", independent: true, contactIds: ["bob-root"] }] },
    pending: false, createGroupConversation: vi.fn().mockResolvedValue({ id: "new", roomId: "private" }), inviteConversationMember: vi.fn().mockResolvedValue({}), removeFriend: vi.fn().mockResolvedValue({}) } as any;
}

describe("account contacts and independent groups", () => {
  it("allows global removal and cancellation after the old community is gone", async () => {
    const social = socialFixture(); render(<ContactsPanel social={social} onMessage={vi.fn()} onOpenConversation={vi.fn()} />);
    const buttons = screen.getAllByRole("button", { name: "Remove friend" });
    expect(buttons[2]).not.toBeDisabled(); fireEvent.click(buttons[2]);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Remove friend" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    await waitFor(() => expect(social.removeFriend).toHaveBeenCalledWith("former-root")); expect(social.removeFriend).toHaveBeenCalledWith("pending-root");
  });
  it("creates a named multi-contact room and adds a participant through the host invitation flow", async () => {
    const social = socialFixture(), open = vi.fn(); render(<ContactsPanel social={social} onMessage={vi.fn()} onOpenConversation={open} />);
    fireEvent.change(screen.getByLabelText("Private group name"), { target: { value: "Weekend" } });
    fireEvent.click(screen.getByLabelText("Add Bob to private group")); fireEvent.click(screen.getByLabelText("Add Chris to private group"));
    fireEvent.click(screen.getByRole("button", { name: "Create private group" }));
    await waitFor(() => expect(social.createGroupConversation).toHaveBeenCalledWith(["bob", "chris"], "Weekend")); expect(open).toHaveBeenCalledWith({ id: "new", roomId: "private" });
    fireEvent.change(screen.getByLabelText("Add participant to Existing"), { target: { value: "chris" } });
    fireEvent.click(screen.getByRole("button", { name: "Invite to conversation" }));
    await waitFor(() => expect(social.inviteConversationMember).toHaveBeenCalledWith("group", "chris"));
  });
});
