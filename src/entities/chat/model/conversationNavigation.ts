import type { RoomDataScope } from "@mtngg/sdk/browser";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh } from "../../../../types";
import { linkedMessageLocation, type LinkedMessageLocation } from "@entities/chat/model/chatViewModel";
import { messageIdFromHash, notificationTargetFromHash } from "@entities/chat/model/messageLinks";

import type { ConversationNavigationTarget } from "@shared/model/conversationNavigation";

export function messageScopeForLocation(location: LinkedMessageLocation): RoomDataScope {
  if (location.commentThreadId) return { scopeType: "thread", scopeId: location.commentThreadId };
  return location.view === "dm" ? { scopeType: "direct.thread", scopeId: location.threadId } : { scopeType: "channel", scopeId: location.channelId };
}

export function messageTargetFromHash(hash: string): ConversationNavigationTarget | undefined {
  const messageId = messageIdFromHash(hash);
  if (!messageId) return;
  const target = notificationTargetFromHash(hash);
  const scope: RoomDataScope | undefined = target?.threadId ? { scopeType: "thread", scopeId: target.threadId }
    : target && "directThreadId" in target ? { scopeType: "direct.thread", scopeId: target.directThreadId }
    : target && "channelId" in target ? { scopeType: "channel", scopeId: target.channelId } : undefined;
  return { messageId, scope };
}

export async function resolveConversationMessage(live: Room<Mosh>, target: ConversationNavigationTarget, signal?: AbortSignal): Promise<LinkedMessageLocation> {
  if (!target.messageId) throw new Error("The message link has no message identity.");
  const find = () => linkedMessageLocation(live.state, `#message-${encodeURIComponent(target.messageId!)}`, messageIdFromHash);
  let location = find();
  const matches = (candidate: LinkedMessageLocation) => {
    const scope = messageScopeForLocation(candidate);
    return !target.scope || scope.scopeType === target.scope.scopeType && scope.scopeId === target.scope.scopeId;
  };
  if (location && matches(location)) return location;
  if (!target.scope) throw new Error("This message is not loaded. Open a link that includes its conversation.");
  if (typeof live.loadRoomHistory !== "function") throw new Error("Message history recovery is unavailable. Reconnect and retry the link.");
  const response = await live.loadRoomHistory({ scope: target.scope, messageId: target.messageId, timeoutMs: 20_000, signal });
  signal?.throwIfAborted();
  location = find();
  // The host returns authorized current records after canonical replay. It can
  // finish before the React connection publishes the same state snapshot.
  if (!location && response.records?.length) {
    const records = Object.fromEntries(response.records.map(record => [String(record.id), record]));
    const state = { ...live.state, ...(target.scope.scopeType === "thread" ? { comments: { ...live.state.comments, ...records } }
      : target.scope.scopeType === "direct.thread" ? { directMessages: { ...live.state.directMessages, ...records } }
      : { messages: { ...live.state.messages, ...records } }) };
    location = linkedMessageLocation(state as Mosh.State, `#message-${encodeURIComponent(target.messageId)}`, messageIdFromHash);
  }
  if (!location || !matches(location)) throw new Error("This message is deleted or is no longer available in this conversation.");
  return location;
}
