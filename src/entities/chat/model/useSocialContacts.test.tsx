import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSocialContacts } from "./useSocialContacts";
import type { SocialContactsClient, SocialState } from "@mtngg/sdk/browser/socialContacts";

const initial: SocialState = { ownerId: "account", policy: "everyone", contacts: [], requests: [], conversations: [], syncPending: false };
const blocked: SocialState = { ...initial, contacts: [{ id: "b".repeat(64), rootPublicKey: "b".repeat(64), displayName: "Bob", memberIds: { room: "bob", elsewhere: "bob-alias" }, blocked: true, ignored: false,
  relationship: "none", privacyAt: 1, privacyRevision: "block", relationshipAt: 0, relationshipRevision: "", updatedAt: 1 }] };
function deferred<T>() { let resolve!: (value: T) => void, reject!: (reason: unknown) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
function clientFixture(state: SocialState = initial) {
  let listener: ((state: SocialState) => void) | undefined;
  const client = { load: vi.fn(async () => state), subscribe: vi.fn((next: (state: SocialState) => void) => { listener = next; return () => { listener = undefined; }; }),
    setContact: vi.fn(async () => blocked), setPolicy: vi.fn(async () => state), requestFriend: vi.fn(async () => state), respondFriend: vi.fn(async () => state), removeFriend: vi.fn(async () => state),
    acceptRequest: vi.fn(async () => state), declineRequest: vi.fn(async () => state), respondConversation: vi.fn(async () => state), openConversation: vi.fn(async () => undefined), openRoom: vi.fn(async () => undefined), createConversation: vi.fn()
  } as unknown as SocialContactsClient;
  return { client, emit: (next: SocialState) => listener?.(next), live: { social: client, envelope: { room: { id: "room" } } } as Parameters<typeof useSocialContacts>[0] };
}

describe("encrypted account contacts", () => {
  it("uses verified account member aliases for the current room", async () => {
    const f = clientFixture(blocked);
    const { result } = renderHook(() => useSocialContacts(f.live, "elsewhere"));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.blockedMemberIds).toEqual(["bob-alias"]);
    expect(result.current.memberPreferences.bob).toBeUndefined();
  });
  it("does not apply a local block when the encrypted host rejects the change", async () => {
    const f = clientFixture(); const pending = deferred<SocialState>();
    vi.mocked(f.client.setContact).mockReturnValue(pending.promise);
    const { result } = renderHook(() => useSocialContacts(f.live));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let action!: Promise<SocialState>;
    act(() => { action = result.current.setContact("bob", { blocked: true }); });
    expect(result.current.pending).toBe(true); expect(result.current.blockedMemberIds).toEqual([]);
    await act(async () => { pending.reject(Error("vault unavailable")); await expect(action).rejects.toThrow("vault unavailable"); });
    expect(result.current.error).toBe("vault unavailable"); expect(result.current.blockedMemberIds).toEqual([]);
  });
  it("does not replace a newer privacy subscription with a delayed initial load", async () => {
    const f = clientFixture(); const pending = deferred<SocialState>(); vi.mocked(f.client.load).mockReturnValue(pending.promise);
    const { result } = renderHook(() => useSocialContacts(f.live));
    act(() => f.emit(blocked));
    await act(async () => pending.resolve(initial));
    expect(result.current.blockedMemberIds).toEqual(["bob"]);
  });
  it("discards responses from the previous account room client", async () => {
    const first = clientFixture(), second = clientFixture(blocked); const pending = deferred<SocialState>(); vi.mocked(first.client.load).mockReturnValue(pending.promise);
    const { result, rerender } = renderHook(({ live }) => useSocialContacts(live), { initialProps: { live: first.live } });
    rerender({ live: second.live }); await waitFor(() => expect(result.current.blockedMemberIds).toEqual(["bob"]));
    await act(async () => pending.resolve(initial));
    expect(result.current.blockedMemberIds).toEqual(["bob"]);
  });
});
