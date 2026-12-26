import { beforeEach, describe, expect, it, vi } from "vitest";
const storage = vi.hoisted(() => new Map<string, unknown>());
vi.mock("@shared/lib/draftStorage", () => ({
  draftScopeKey: (...values: string[]) => JSON.stringify(values), messageOperationId: () => crypto.randomUUID(),
  readPrivateDraft: vi.fn(async (_owner: string, key: string) => structuredClone(storage.get(key))),
  writePrivateDraft: vi.fn(async (_owner: string, key: string, value: unknown) => { storage.set(key, structuredClone(value)); }),
  deletePrivateDraft: vi.fn(async (key: string) => { storage.delete(key); }),
  deletePrivateDrafts: vi.fn(async (match: (key: string) => boolean) => { let count = 0; for (const key of [...storage.keys()]) if (match(key)) { storage.delete(key); count++; } return count; })
}));
import { applicationOperationIdFor } from "@mtngg/sdk/browser/applicationOperationId";
import { discardRecoverableMessage, dispatchRecoverableMessage, isMessageDelivered, sendRejected } from "./recoverableSend";
const outbox = (room: string, id: string, owner = "alice") => JSON.stringify([owner, room, `outbox:${id}`]);
const live = (room: string, dispatch = vi.fn(async () => ({ id: "accepted" }))) => ({ actor: { memberId: "alice" }, envelope: { room: { id: room } }, dispatch }) as any;
beforeEach(() => storage.clear());
describe("recoverable sends", () => {
  it("retries the exact payload and operation ID after uncertain acceptance", async () => {
    const dispatch = vi.fn().mockRejectedValueOnce(new Error("connection closed")).mockResolvedValue({ id: "accepted" });
    const room = live("r1", dispatch), options = { clientOperationId: "retry-test" };
    await expect(dispatchRecoverableMessage(room, "messageSend", { body: "original", attachmentIds: ["file-1"] }, options)).rejects.toThrow("connection closed");
    await dispatchRecoverableMessage(room, "messageSend", { body: "changed", attachmentIds: ["file-2"] }, options);
    expect(dispatch.mock.calls[1]).toEqual(dispatch.mock.calls[0]);
    expect(dispatch.mock.calls[1][2]).toEqual({ clientOperationId: "retry-test", optimistic: false, requireCurrentAuthority: true });
    await dispatchRecoverableMessage(room, "messageSend", { body: "duplicate" }, options);
    expect(dispatch).toHaveBeenCalledTimes(2);
  });
  it("collapses double-clicks while awaiting the same send", async () => {
    let resolve!: (value: any) => void;
    const dispatch = vi.fn(() => new Promise((done) => { resolve = done; }));
    const room = live("r2", dispatch), options = { clientOperationId: "double-click" };
    const first = dispatchRecoverableMessage(room, "messageSend", { body: "once" }, options);
    const second = dispatchRecoverableMessage(room, "messageSend", { body: "twice" }, options);
    expect(first).toBe(second);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    resolve({ id: "accepted" }); await first;
  });
  it("does not reuse another room's prepared payload with the same client ID", async () => {
    const first = live("source"), second = live("target");
    await dispatchRecoverableMessage(first, "messageSend", { body: "source secret" }, { clientOperationId: "same-id" });
    await dispatchRecoverableMessage(second, "messageSend", { body: "target text" }, { clientOperationId: "same-id" });
    expect(second.dispatch).toHaveBeenCalledWith("messageSend", { body: "target text" }, expect.any(Object));
  });
  it("deletes the outbox record once the send is accepted and still collapses duplicates", async () => {
    const room = live("accepted-room"), options = { clientOperationId: "accepted-id" };
    await dispatchRecoverableMessage(room, "messageSend", { body: "hello" }, options);
    expect(storage.size).toBe(0);
    await dispatchRecoverableMessage(room, "messageSend", { body: "hello" }, options);
    expect(room.dispatch).toHaveBeenCalledTimes(1);
    expect(storage.size).toBe(0);
  });
  it("keeps an unaccepted send on disk and retries its exact payload after a reload", async () => {
    const failing = live("reload-room", vi.fn().mockRejectedValue(new Error("connection closed")));
    await expect(dispatchRecoverableMessage(failing, "messageSend", { body: "frozen" }, { clientOperationId: "reload-id" })).rejects.toThrow("connection closed");
    expect(storage.get(outbox("reload-room", "reload-id"))).toEqual({ action: "messageSend", payload: { body: "frozen" } });
    vi.resetModules();
    const reloaded = await import("./recoverableSend");
    const room = live("reload-room");
    await reloaded.dispatchRecoverableMessage(room, "messageSend", { body: "edited after reload" }, { clientOperationId: "reload-id" });
    expect(room.dispatch).toHaveBeenCalledWith("messageSend", { body: "frozen" }, expect.objectContaining({ clientOperationId: "reload-id" }));
    expect(storage.size).toBe(0);
  });
  it.each(["validation", "unauthorized", "guard", "attachment"])("deletes the outbox record on a terminal %s rejection", async (code) => {
    const room = live(`terminal-${code}`, vi.fn().mockRejectedValue(sendRejected("Rejected.", code)));
    await expect(dispatchRecoverableMessage(room, "messageSend", { body: "rejected" }, { clientOperationId: `terminal-${code}` })).rejects.toThrow("Rejected.");
    expect(storage.size).toBe(0);
  });
  it("discards a stored send by operation ID for the owner only", async () => {
    storage.set(outbox("r-a", "discard-me"), { action: "messageSend", payload: { body: "a" } });
    storage.set(outbox("r-b", "keep-me"), { action: "messageSend", payload: { body: "b" } });
    storage.set(outbox("r-a", "discard-me", "bob"), { action: "messageSend", payload: { body: "c" } });
    await discardRecoverableMessage("alice", "discard-me");
    expect([...storage.keys()].sort()).toEqual([outbox("r-a", "discard-me", "bob"), outbox("r-b", "keep-me")].sort());
  });
});
describe("isMessageDelivered", () => {
  const actor = { memberId: "user_alice", deviceId: "device_laptop" };
  const id = applicationOperationIdFor(actor.memberId, actor.deviceId, "sent-before-reload");
  const delivered = (state: object, who: object = actor) => isMessageDelivered({ actor: who, state } as any, "sent-before-reload");
  it("finds a channel message, a direct message and a thread reply", () => {
    expect(delivered({ messages: { [`message_${id}`]: {} } })).toBe(true);
    expect(delivered({ directMessages: { [`direct_message_${id}`]: {} } })).toBe(true);
    expect(delivered({ comments: { reply: { operationId: id } } })).toBe(true);
  });
  it("does not accept another message, another device or a state without records", () => {
    const messages = { [`message_${id}`]: {} };
    expect(delivered({})).toBe(false);
    expect(delivered({ messages: { message_other: {} }, comments: { reply: { operationId: "other" } } })).toBe(false);
    expect(delivered({ messages }, { ...actor, deviceId: "device_phone" })).toBe(false);
    expect(delivered({ messages }, { memberId: actor.memberId })).toBe(false);
  });
});
