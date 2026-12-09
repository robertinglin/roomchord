import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Room } from "@mtngg/sdk/client";
import type { ContactPatch, IncomingContactPolicy, SocialState, SocialConversation } from "@mtngg/sdk/browser/socialContacts";
import type { Mosh } from "../../../../types";
import type { MemberPreference } from "./localMemberPreferences";

export type SocialContactsController = ReturnType<typeof useSocialContacts>;

/** Account state comes from the launcher's encrypted store. A failed write stays failed. */
export function useSocialContacts(live: Pick<Room<Mosh>, "social" | "envelope">, explicitRoomId?: string) {
  const client = live.social;
  const roomId = explicitRoomId || String(live.envelope?.room?.id || "");
  const [state, setState] = useState<SocialState>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(0);
  const generation = useRef(0);
  const stateEpoch = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    setState(undefined); setError(undefined); setPending(0);
    if (!client) { setError("Encrypted contact management is unavailable in this host."); return; }
    const unsubscribe = client.subscribe((next) => { if (current === generation.current) { stateEpoch.current++; setState(next); } });
    const epoch = stateEpoch.current;
    void client.load().then((next) => { if (current === generation.current && epoch === stateEpoch.current) setState(next); }).catch((reason: unknown) => {
      if (current === generation.current) setError(reason instanceof Error ? reason.message : "Contacts could not be loaded.");
    });
    return () => { generation.current++; unsubscribe(); };
  }, [client]);
  const run = useCallback(async (work: () => Promise<SocialState>) => {
    const current = generation.current;
    const epoch = stateEpoch.current;
    setPending((value) => value + 1); setError(undefined);
    try {
      if (!client) throw new Error("Encrypted contact management is unavailable in this host.");
      const next = await work();
      if (current === generation.current && epoch === stateEpoch.current) setState(next);
      return next;
    } catch (reason) {
      if (current === generation.current) setError(reason instanceof Error ? reason.message : "The contact action failed.");
      throw reason;
    } finally { if (current === generation.current) setPending((value) => Math.max(0, value - 1)); }
  }, [client]);
  const memberPreferences = useMemo(() => {
    const result: Record<string, MemberPreference> = {};
    for (const contact of state?.contacts || []) {
      const memberId = contact.memberIds[roomId];
      if (memberId) result[memberId] = { blocked: contact.blocked, ignored: contact.ignored, nickname: contact.nickname, note: contact.note };
    }
    return result;
  }, [state, roomId]);
  const create = async (work: () => Promise<SocialConversation>) => {
    const current = generation.current;
    setPending(value => value + 1); setError(undefined);
    try {
      if (!client) throw new Error("Private conversation creation is unavailable in this host.");
      const conversation = await work();
      const epoch = stateEpoch.current; const next = await client.load();
      if (current === generation.current && epoch === stateEpoch.current) setState(next);
      return conversation;
    } catch (reason) {
      if (current === generation.current) {
        setError(reason instanceof Error ? reason.message : "The private conversation could not be created.");
        const epoch = stateEpoch.current;
        // A room can exist while a recipient is offline. Keep its pending delivery visible.
        try { const next = await client.load(); if (current === generation.current && epoch === stateEpoch.current) setState(next); } catch { /* Keep the original failure. */ }
      }
      throw reason;
    } finally { if (current === generation.current) setPending(value => Math.max(0, value - 1)); }
  };
  return {
    state, roomId, error, pending: pending > 0, ready: Boolean(state), memberPreferences,
    blockedMemberIds: useMemo(() => Object.keys(memberPreferences).filter((id) => memberPreferences[id].blocked), [memberPreferences]),
    ignoredMemberIds: useMemo(() => Object.keys(memberPreferences).filter((id) => memberPreferences[id].ignored), [memberPreferences]),
    refresh: () => run(() => client.load()),
    setContact: (memberId: string, patch: ContactPatch) => run(() => client.setContact(memberId, patch)),
    setPolicy: (policy: IncomingContactPolicy) => run(() => client.setPolicy(policy)),
    requestFriend: (memberId: string) => run(() => client.requestFriend(memberId)),
    respondFriend: (contactId: string, decision: "accept" | "decline") => run(() => client.respondFriend(contactId, decision)),
    removeFriend: (contactId: string) => run(() => client.removeFriend(contactId)),
    acceptRequest: (threadId: string) => run(() => client.acceptRequest(threadId)),
    declineRequest: (threadId: string) => run(() => client.declineRequest(threadId)),
    respondConversation: (conversationId: string, decision: "accept" | "decline") => run(() => client.respondConversation(conversationId, decision)),
    async openConversation(conversationId: string) {
      try { await client.openConversation(conversationId); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "The conversation could not be opened."); throw reason; }
    },
    async openRoom(targetRoomId: string) {
      try { await client.openRoom(targetRoomId); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "The room could not be opened."); throw reason; }
    },
    createConversation: (memberId: string) => create(() => client.createConversation(memberId)),
    createGroupConversation: (memberIds: string[], title?: string) => create(() => client.createGroupConversation(memberIds, title)),
    inviteConversationMember: (conversationId: string, memberId: string) => run(() => client.inviteConversationMember(conversationId, memberId))
  };
}
