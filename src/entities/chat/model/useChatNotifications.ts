import { useEffect, useRef } from "react";
import type { ChatActionHandlers } from "@entities/chat/model/chatActions";
import type { ChatUiActions } from "@entities/chat/model/chatUiStore";
import { currentHash, linkedMessageLocation } from "@entities/chat/model/chatViewModel";
import { consumeNotificationTarget, messageIdFromHash, notificationHref, notificationTargetFromHash } from "@entities/chat/model/messageLinks";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh} from "../../../../types";

export type ChatNotificationsInput = {
  actions: ChatActionHandlers;
  live: Room<Mosh>;
  ui: ChatUiActions;
};

type NotificationIntent = { link?: { params?: Record<string, string | undefined> } };
type WrappedNotificationIntent = {
  kind?: string;
  value?: unknown;
  payload?: unknown;
  intent?: unknown;
};

function intentRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function notificationIntent(value: unknown): NotificationIntent {
  const record = intentRecord(value);
  if (!record || record.link) return (value || {}) as NotificationIntent;

  const wrapped = record as WrappedNotificationIntent;
  if (typeof wrapped.kind !== "string") return {};
  const inner = wrapped.value ?? wrapped.payload ?? wrapped.intent;
  return notificationIntent(inner);
}

export function notificationLinkParam(intent: unknown, key: string) {
  return notificationIntent(intent).link?.params?.[key];
}

function linkResult(url: string | undefined) {
  return url ? { kind: "url", url } : undefined;
}

// Wires Mosh into the Matterhorn notification Player API. The declarative
// `notifications` block in the app schema drives *who* gets pushed; here we
// customize the deep link a recipient lands on when they click, and route the
// app to the right channel / DM when that link is opened.
export function useChatNotifications(input: ChatNotificationsInput) {
  const { actions, live, ui } = input;
  const notifications = live.notifications;
  const routing = useRef<string | undefined>(undefined);

  // resolveLink runs on the sender when the push payload is built. We translate
  // the intent's scope into a room deep link the recipient's app understands.
  useEffect(() => {
    if (!notifications) return;
    const channelLink = {
      resolveLink: (intent: unknown) => {
        const channelId = notificationLinkParam(intent, "channelId");
        return linkResult(channelId ? notificationHref({ channelId, threadId: notificationLinkParam(intent, "threadId"), messageId: notificationLinkParam(intent, "messageId") }) : undefined);
      }
    };
    const directLink = {
      resolveLink: (intent: unknown) => {
        const memberId = notificationLinkParam(intent, "memberId");
        const directThreadId = notificationLinkParam(intent, "directThreadId");
        const messageId = notificationLinkParam(intent, "messageId");
        return linkResult(directThreadId ? notificationHref({ directThreadId, messageId }) : memberId ? notificationHref({ dmMemberId: memberId, messageId }) : undefined);
      }
    };
    // Platform mention and reply notifications link to the operation's scope.
    const scopeLink = {
      resolveLink: (intent: unknown) => {
        const scopeType = notificationLinkParam(intent, "scopeType");
        const scopeId = notificationLinkParam(intent, "scopeId");
        const messageId = notificationLinkParam(intent, "operationId");
        if (scopeType === "channel" && scopeId) return linkResult(notificationHref({ channelId: scopeId, messageId }));
        if (scopeType === "direct.thread" && scopeId) return linkResult(notificationHref({ directThreadId: scopeId, messageId }));
        return undefined;
      }
    };
    const unsubscribes = [
      notifications.subscribe("mtn.mention", scopeLink),
      notifications.subscribe("mtn.reply", scopeLink),
      notifications.subscribe("channelMessage", channelLink),
      notifications.subscribe("channelReply", channelLink),
      notifications.subscribe("threadMessage", channelLink),
      notifications.subscribe("directMessage", directLink),
      notifications.subscribe("directMessageReply", directLink),
      notifications.subscribe("directMessageForward", directLink)
    ];
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [notifications]);
  

  // When a notification deep link is opened (service worker navigates the client
  // to the URL above), route to the referenced channel or DM thread.
  useEffect(() => {
    async function routeToTarget(hash = currentHash()) {
      const target = notificationTargetFromHash(hash);
      if (!target || target.messageId) return; // Scoped message links recover through useChatSyncEffects.
      if (routing.current === hash) return;
      routing.current = hash;
      try {
        if ("channelId" in target) {
          if (!live.state.channels.some((channel) => channel.id === target.channelId && !channel.archivedAt)) return;
          ui.selectChannel(target.channelId);
          if (target.threadId && Object.values(live.state.commentThreads || {}).some((thread) => thread.id === target.threadId && thread.scopeId === target.channelId)) ui.setPendingCommentThreadId(target.threadId);
        } else if ("directThreadId" in target) {
          if (!Object.values(live.state.directThreads || {}).some((thread) => thread.id === target.directThreadId && thread.userIds.includes(live.actor.memberId))) return;
          ui.showDirectThread(target.directThreadId); ui.selectDirectThread(target.directThreadId);
        } else await actions.openDirectThreadForMember(target.dmMemberId);
        const location = linkedMessageLocation(live.state, hash, messageIdFromHash);
        if (location) ui.openLinkedMessage(location, hash);
        else if (target.messageId) ui.setPendingScrollMessageId(target.messageId);
        consumeNotificationTarget();
      } finally { routing.current = undefined; }
    }

    void routeToTarget().catch(() => undefined);
    const onHashChange = () => { void routeToTarget().catch(() => undefined); };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [actions, live, ui]);
}
