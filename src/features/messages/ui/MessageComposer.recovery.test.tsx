import React from "react";
import { webcrypto } from "node:crypto";
import { IDBFactory } from "fake-indexeddb";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, expect, it, vi } from "vitest";
import { draftScopeKey, readPrivateDraft, writePrivateDraft } from "@shared/lib/draftStorage";
import { MessageComposer } from "./MessageComposer";

vi.stubGlobal("indexedDB", new IDBFactory());
vi.stubGlobal("crypto", webcrypto);
afterAll(() => vi.unstubAllGlobals());

it("restores an uncertain reply after restart and clears it only after acknowledgement", async () => {
  const key = draftScopeKey("recovery-owner", "room", "channel:private");
  const pending = { clientOperationId: "saved-operation", body: "Saved private reply", tagIds: ["tag-1"], replyToId: "older-message", notifyReply: false };
  await writePrivateDraft("recovery-owner", key, { ...pending, pending });
  let acknowledge!: () => void;
  const onSend = vi.fn(() => new Promise<void>(resolve => { acknowledge = resolve; }));
  render(<MessageComposer title="Private" mode="channel" memberNamesById={{}} draftOwner="recovery-owner" draftKey={key} onCancelReply={vi.fn()} onSend={onSend} />);
  const editor = screen.getByRole("textbox", { name: "Message Private" });
  await waitFor(() => expect(editor).toHaveTextContent("Saved private reply"));
  expect(screen.getByText("Replying to an earlier message")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry send" }));
  await waitFor(() => expect(onSend).toHaveBeenCalledWith(pending.body, pending.tagIds, pending));
  expect((await readPrivateDraft<any>("recovery-owner", key)).pending.clientOperationId).toBe("saved-operation");
  acknowledge();
  await waitFor(() => expect(editor).toHaveTextContent(""));
  expect(await readPrivateDraft("recovery-owner", key)).toBeUndefined();
});

it("keeps an unsent reply reference when the original message has not loaded", async () => {
  const key = draftScopeKey("reply-owner", "room", "thread:private");
  await writePrivateDraft("reply-owner", key, { body: "Reply without cached original", tagIds: [], replyToId: "old-comment", notifyReply: true });
  const onSend = vi.fn().mockResolvedValue(undefined);
  render(<MessageComposer title="Thread" mode="channel" memberNamesById={{}} draftOwner="reply-owner" draftKey={key} onCancelReply={vi.fn()} onSend={onSend} />);
  await screen.findByText("Replying to an earlier message");
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await waitFor(() => expect(onSend).toHaveBeenCalledWith("Reply without cached original", undefined, expect.objectContaining({ replyToId: "old-comment" })));
});

it("drops the pending send and its outbox record after a terminal rejection", async () => {
  const key = draftScopeKey("reject-owner", "room", "channel:rejected");
  const outbox = draftScopeKey("reject-owner", "room-id", "outbox:rejected-operation");
  const pending = { clientOperationId: "rejected-operation", body: "Rejected body", tagIds: [], notifyReply: true };
  await writePrivateDraft("reject-owner", key, { ...pending, pending });
  await writePrivateDraft("reject-owner", outbox, { action: "messageSend", payload: { body: "Rejected body" } });
  const onSend = vi.fn().mockRejectedValue(Object.assign(new Error("You cannot send messages in this room."), { code: "unauthorized" }));
  render(<MessageComposer title="Rejected" mode="channel" memberNamesById={{}} draftOwner="reject-owner" draftKey={key} onCancelReply={vi.fn()} onSend={onSend} />);
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Message Rejected" })).toHaveTextContent("Rejected body"));
  fireEvent.click(screen.getByRole("button", { name: "Retry send" }));
  await screen.findByText("You cannot send messages in this room.");
  await waitFor(async () => expect(await readPrivateDraft("reject-owner", outbox)).toBeUndefined());
  expect((await readPrivateDraft<any>("reject-owner", key)).pending).toBeUndefined();
});
