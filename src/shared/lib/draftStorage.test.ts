import { webcrypto } from "node:crypto";
import { IDBFactory } from "fake-indexeddb";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { deletePrivateDraft, deletePrivateDrafts, draftScopeKey, readPrivateDraft, writePrivateDraft } from "./draftStorage";

beforeAll(() => { vi.stubGlobal("indexedDB", new IDBFactory()); vi.stubGlobal("crypto", webcrypto); });
const get = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });

describe("encrypted device drafts", () => {
  it("restores body, reply, tags and uncertain send ID without storing plaintext", async () => {
    const key = draftScopeKey("alice", "room-a", "channel:general");
    const value = { body: "private draft", replyToId: "m1", tagIds: ["help"], pending: { clientOperationId: "send-1" } };
    await writePrivateDraft("alice", key, value);
    expect(await readPrivateDraft("alice", key)).toEqual(value);
    const db = await get(indexedDB.open("mosh-private-drafts-v1", 1));
    const stored = await get(db.transaction("entries").objectStore("entries").get(key));
    expect(Object.keys(stored).sort()).toEqual(["ciphertext", "iv"]);
    expect(new TextDecoder().decode(stored.ciphertext)).not.toContain("private draft");
    const cryptoKey = await get(db.transaction("keys").objectStore("keys").get("alice"));
    expect(cryptoKey.extractable).toBe(false);
    db.close();
  });
  it("binds ciphertext to account and conversation and rejects transplanted data", async () => {
    const source = draftScopeKey("alice", "r1", "dm:one");
    const target = draftScopeKey("alice", "r2", "dm:one");
    await writePrivateDraft("alice", source, { body: "secret" });
    expect(await readPrivateDraft("alice", target)).toBeUndefined();
    await expect(readPrivateDraft("bob", source)).rejects.toBeDefined();
    const db = await get(indexedDB.open("mosh-private-drafts-v1", 1));
    const ciphertext = await get(db.transaction("entries").objectStore("entries").get(source));
    await get(db.transaction("entries", "readwrite").objectStore("entries").put(ciphertext, target));
    await expect(readPrivateDraft("alice", target)).rejects.toBeDefined();
    db.close();
  });
  it("serializes rapid edits and deletion so cleared drafts stay cleared", async () => {
    const key = draftScopeKey("alice", "room-a", "thread:replies");
    const first = { body: "first" };
    const saves = [writePrivateDraft("alice", key, first), writePrivateDraft("alice", key, { body: "last" })];
    first.body = "mutated after invocation";
    await Promise.all(saves);
    expect(await readPrivateDraft("alice", key)).toEqual({ body: "last" });
    await Promise.all([writePrivateDraft("alice", key, { body: "queued" }), writePrivateDraft("alice", key, undefined)]);
    expect(await readPrivateDraft("alice", key)).toBeUndefined();
  });
  it("deletes one draft, or every draft matching a scope predicate", async () => {
    const one = draftScopeKey("alice", "room-a", "outbox:one"), two = draftScopeKey("alice", "room-b", "outbox:two"), kept = draftScopeKey("alice", "room-a", "channel:kept");
    await Promise.all([writePrivateDraft("alice", one, { body: "1" }), writePrivateDraft("alice", two, { body: "2" }), writePrivateDraft("alice", kept, { body: "k" })]);
    await deletePrivateDraft(one);
    expect(await readPrivateDraft("alice", one)).toBeUndefined();
    expect(await deletePrivateDrafts((scope) => scope.includes("outbox:"))).toBe(1);
    expect(await readPrivateDraft("alice", two)).toBeUndefined();
    expect(await readPrivateDraft("alice", kept)).toEqual({ body: "k" });
  });
});
