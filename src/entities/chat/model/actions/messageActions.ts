import { latestDirectMessageTime } from "@entities/chat/model/state";
import { playSound } from "@shared/lib/sound";
import { dispatchRecoverableMessage, sendRejected } from "@entities/chat/model/recoverableSend";
import type { MessageSendOptions } from "@shared/lib/draftStorage";
import type { ChannelId, MemberId, Message, MessageId } from "@entities/chat/model/types";
import type { MessageForwardTarget } from "@entities/chat/model/messageForwardingTypes";
import {
  directThreadForUsers,
  draftDirectThreadForUsers,
  hasDirectMessages,
  messageEmbeds
} from "@entities/chat/model/chatViewModel";
import type { ChatActionHandlersInput } from "@entities/chat/model/actions/types";
import type { ReshareForForwardResult } from "@mtngg/sdk/browser";

type ForwardMessageResult = false | true | string | ReshareForForwardResult;
type MessageDeleteResult = true | string;

const DELETE_OPERATION_TIMEOUT_MS = 15_000;

async function withDeleteTimeout<T>(operation: Promise<T>, message: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error(message)), DELETE_OPERATION_TIMEOUT_MS); })
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function hasMessageContent(body: string, attachmentIds: string[], options: MessageSendOptions = {}) {
  return body.trim().length > 0 || attachmentIds.length > 0 || Boolean(options.customMediaRefs?.length);
}

function rejectedForwardReason(result: unknown): string | false | undefined {
  if (!result || typeof result !== "object" || !("ok" in result)) return undefined;
  const forward = result as { ok: unknown; reason?: unknown };
  if (forward.ok === true) return undefined;
  return typeof forward.reason === "string" && forward.reason.trim() ? forward.reason : false;
}

export function messageActions(input: ChatActionHandlersInput) {
  const { live, ui, view } = input;
  const { dispatch, state } = live;

  // Notifications are declarative: the platform notifies `@[memberId]` mentions in the
  // body and the author named by a reply's `replyTo`.
  async function sendChannelMessageToChannel(channelId: string, body: string, attachmentIds: string[] = [], tagIds: string[] = [], options: MessageSendOptions = {}) {
    if (view.actorChatDisabled) throw sendRejected("You cannot send messages in this room.", "unauthorized");
    if (!hasMessageContent(body, attachmentIds, options)) throw sendRejected("Write a message or attach a file.");
    const embeds = messageEmbeds(body);
    const normalizedTagIds = [...new Set(tagIds.map((tagId) => tagId.trim()).filter(Boolean))].slice(0, 32);
    const payload = { channelId: channelId as ChannelId, body, embeds, attachmentIds, ...(normalizedTagIds.length ? { tagIds: normalizedTagIds } : {}), ...(options.customMediaRefs?.length ? { customMediaRefs: options.customMediaRefs.slice(0, 64) } : {}) };
    await dispatchRecoverableMessage(live, "messageSend", payload, options);
    playSound("send");
    for (const embed of embeds) {
      if (embed.provider === "link") continue;
      void dispatch("embedAdd", { scopeType: "channel", scopeId: channelId, url: embed.url, title: embed.title, provider: embed.provider }).catch(() => undefined);
    }
  }

  async function sendChannelMessage(body: string, attachmentIds: string[] = [], tagIds: string[] = [], options: MessageSendOptions = {}) {
    if (!view.currentChannelId) throw sendRejected("Select a channel before sending.");
    await sendChannelMessageToChannel(view.currentChannelId, body, attachmentIds, tagIds, options);
  }

  async function sendDirectMessageToThread(threadId: string, userIds: string[], body: string, attachmentIds: string[] = [], options: MessageSendOptions = {}) {
    if (view.actorChatDisabled) throw sendRejected("You cannot send messages in this room.", "unauthorized");
    if (!hasMessageContent(body, attachmentIds, options)) throw sendRejected("Write a message or attach a file.");
    const selectedThread = live.state.directThreads?.[threadId as keyof typeof live.state.directThreads] || state.directThreads?.[threadId as keyof typeof state.directThreads];
    {
      const payload = {
        userIds: userIds as MemberId[],
        ...(selectedThread ? { threadId } : {}),
        ...((live.state.directThreads?.[threadId as keyof typeof live.state.directThreads] || view.activeThread)?.topicKey ? { topicKey: (live.state.directThreads?.[threadId as keyof typeof live.state.directThreads] || view.activeThread)!.topicKey } : {}),
        body,
        attachmentIds,
        ...(options.customMediaRefs?.length ? { customMediaRefs: options.customMediaRefs.slice(0, 64) } : {})
      };
      await dispatchRecoverableMessage(live, "directMessageSend", payload, options);
      playSound("send");
    }
    const committedThread = live.state.directThreads?.[threadId as keyof typeof live.state.directThreads] || selectedThread || directThreadForUsers(live.state, userIds) || directThreadForUsers(state, userIds);
    if (committedThread) {
      ui.clearDraftDirectThread(committedThread.id);
      ui.showDirectThread(committedThread.id);
      ui.setActiveThreadId(committedThread.id);
      return;
    }
    ui.showDirectThread(threadId);
    ui.setActiveThreadId(threadId);
  }

  async function sendDirectMessage(body: string, attachmentIds: string[] = [], options: MessageSendOptions = {}) {
    if (!view.currentThreadId) throw sendRejected("Select a direct conversation before sending.");
    const userIds = view.activeThread?.userIds;
    if (!userIds || userIds.length < 2) throw sendRejected("The direct conversation is unavailable.");
    await sendDirectMessageToThread(view.currentThreadId, userIds, body, attachmentIds, options);
  }

  async function forwardMessage(message: Message, target: MessageForwardTarget): Promise<ForwardMessageResult> {
    const channelId = "channelId" in message ? message.channelId : undefined;
    const source = message.threadId
      ? { kind: "direct.thread" as const, scopeId: message.threadId, messageId: message.id }
      : channelId
        ? { kind: "channel" as const, scopeId: channelId, messageId: message.id }
        : undefined;
    if (!source) return false;
    const destination = target.type === "channel"
      ? { kind: "channel" as const, channelId: target.channelId }
      : {
          kind: "direct.thread" as const,
          ...(target.threadId ? { threadId: target.threadId } : {}),
          userIds: target.userIds,
          ...(target.topicKey ? { topicKey: target.topicKey } : {})
        };
    const sourceScope = { kind: source.kind, scopeId: source.scopeId };
    const targetScope = target.type === "channel"
      ? { kind: "channel" as const, scopeId: target.channelId }
      : { kind: "direct.thread" as const, scopeId: target.threadId };
    const hasAttachments = Boolean(message.attachmentIds?.length);
    const needsAttachmentReshare = hasAttachments
      && (sourceScope.kind !== targetScope.kind || sourceScope.scopeId !== targetScope.scopeId);
    try {
      if (needsAttachmentReshare) {
        const result = await live.reshareForForward({ source, target: destination });
        const rejection = rejectedForwardReason(result.forward);
        return rejection === undefined ? result : rejection;
      }
      const result = await live.forwardMessage({ source, target: destination });
      return rejectedForwardReason(result) ?? true;
    } catch (error) {
      // The authoritative host reports provider, abort, fanout, and cleanup
      // failures. There is intentionally no copied-text or local compensation fallback.
      if (error instanceof Error) return error.message;
      if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message: unknown }).message);
      }
      return false;
    }
  }

  async function replyToMessage(replyToId: string, body: string, attachmentIds: string[] = [], tagIds: string[] = [], options: MessageSendOptions = {}) {
    if (!hasMessageContent(body, attachmentIds, options)) throw sendRejected("Write a reply or attach a file.");
    const directTarget = state.directMessages?.[replyToId as MessageId];
    if (view.showingDm || directTarget?.threadId) {
      const threadId = view.showingDm ? view.currentThreadId : directTarget?.threadId;
      const thread = threadId ? state.directThreads?.[threadId as keyof typeof state.directThreads] || (view.activeThread?.id === threadId ? view.activeThread : undefined) : undefined;
      const userIds = thread?.userIds || directTarget?.userIds;
      if (!threadId || !userIds?.includes(live.actor.memberId) || userIds.length < 2 || thread?.archivedAt) throw sendRejected("The direct conversation is unavailable.", "unauthorized");
      if (directTarget?.threadId && directTarget.threadId !== threadId) throw sendRejected("The original message belongs to another conversation.");
      if (view.actorChatDisabled) throw sendRejected("You cannot send messages in this room.", "unauthorized");
      await dispatchRecoverableMessage(live, "directMessageReply", {
        userIds: userIds as MemberId[],
        threadId,
        topicKey: thread?.topicKey || directTarget?.topicKey || undefined,
        replyToId: replyToId as MessageId,
        body,
        attachmentIds,
        ...(options.customMediaRefs?.length ? { customMediaRefs: options.customMediaRefs.slice(0, 64) } : {})
      }, options);
      return;
    }
    if (!view.currentChannelId) throw sendRejected("The channel is unavailable.");
    if (view.actorChatDisabled) throw sendRejected("You cannot send messages in this room.", "unauthorized");
    // Naming the replied operation and author notifies that author; leaving it out keeps the reply quiet for them.
    const replied = options.notifyReply === false ? undefined : state.messages?.[replyToId as MessageId];
    const replyTo = replied?.operationId && replied.authorId ? { operationId: replied.operationId, authorId: replied.authorId } : undefined;
    const normalizedTagIds = [...new Set(tagIds.map((tagId) => tagId.trim()).filter(Boolean))].slice(0, 32);
    await dispatchRecoverableMessage(live, "messageReply", { channelId: view.currentChannelId as ChannelId, replyToId: replyToId as MessageId, ...(replyTo ? { replyTo } : {}), body, attachmentIds, ...(normalizedTagIds.length ? { tagIds: normalizedTagIds } : {}), ...(options.customMediaRefs?.length ? { customMediaRefs: options.customMediaRefs.slice(0, 64) } : {}) }, options);
  }

  async function reactToMessage(messageId: string, emoji: string) {
    if (state.directMessages?.[messageId as MessageId]) {
      await dispatch("directMessageReact", { messageId: messageId as MessageId, emoji });
      return;
    }
    await dispatch("messageReact", { messageId: messageId as MessageId, emoji });
  }

  async function pinMessage(messageId: string) {
    if (state.directMessages?.[messageId as MessageId]) {
      await dispatch("directMessagePin", { messageId: messageId as MessageId });
      return;
    }
    await dispatch("messagePin", { messageId: messageId as MessageId });
  }

  async function unpinMessage(messageId: string) {
    if (state.directMessages?.[messageId as MessageId]) {
      await dispatch("directMessageUnpin", { messageId: messageId as MessageId });
      return;
    }
    await dispatch("messageUnpin", { messageId: messageId as MessageId });
  }

  async function deleteMessage(messageId: string): Promise<MessageDeleteResult> {
    const directMessage = state.directMessages?.[messageId as MessageId];
    const message = directMessage || state.messages?.[messageId as MessageId];
    const otherMessages = [
      ...Object.values(state.messages || {}),
      ...Object.values(state.directMessages || {})
    ].filter((candidate) => candidate.id !== messageId && !candidate.deletedAt);
    const exclusiveAttachmentIds = (message?.attachmentIds || []).filter((attachmentId) => (
      !otherMessages.some((candidate) => candidate.attachmentIds?.includes(attachmentId))
    ));

    try {
      const deletion = directMessage
        ? dispatch("directMessageDelete", { messageId: messageId as MessageId })
        : dispatch("messageDelete", { messageId: messageId as MessageId });
      await withDeleteTimeout(deletion, "Deletion was not confirmed because the connection stopped responding.");
    } catch {
      return "Deletion was not confirmed. The message and its attached files may still exist. Reconnect and retry.";
    }

    const files = Object.entries(state.files || {}) as Array<[string, { id?: string; fileId?: string; removedAt?: number | null }]>;
    const attachments = Object.entries(state.attachments || {}) as Array<[string, { id?: string; assetId?: string; removedAt?: number | null }]>;
    const cleanupResults = await Promise.all(exclusiveAttachmentIds.map(async (attachmentId) => {
      const file = files.find(([key, record]) => !record.removedAt && (key === attachmentId || record.id === attachmentId || record.fileId === attachmentId));
      const attachment = attachments.find(([key, record]) => !record.removedAt && (key === attachmentId || record.id === attachmentId || record.assetId === attachmentId));
      const cleanup = file
        ? dispatch("fileRemove", { fileId: file[1].fileId || attachmentId })
        : attachment
          ? dispatch("attachmentRemove", { attachmentId: attachment[1].id || attachment[0] })
          : undefined;
      if (!cleanup) return true;
      try {
        await withDeleteTimeout(cleanup, "Attachment cleanup stopped responding.");
        return true;
      } catch {
        return false;
      }
    }));
    const failedCleanupCount = cleanupResults.filter((result) => !result).length;
    if (failedCleanupCount > 0) {
      return `Message deletion was confirmed, but ${failedCleanupCount} attached ${failedCleanupCount === 1 ? "file was" : "files were"} not removed. Reconnect and retry file cleanup.`;
    }
    return true;
  }

  async function editMessage(messageId: string, body: string) {
    if (state.directMessages?.[messageId as MessageId]) {
      await dispatch("directMessageEdit", { messageId: messageId as MessageId, body, embeds: messageEmbeds(body) });
      return;
    }
    await dispatch("messageEdit", { messageId: messageId as MessageId, body, embeds: messageEmbeds(body) });
  }

  function closeDirectThread(threadId: string) {
    const nextThreads = view.threads.filter((thread) => thread.id !== threadId);
    ui.closeDirectThread({
      threadId,
      latestMessageAt: latestDirectMessageTime(state, threadId),
      nextThreadId: nextThreads[0]?.id
    });
  }

  async function openDirectThread(userIds: string[]) {
    console.error("[mosh] open direct thread", userIds, live.actor.memberId);
    const participants = Array.from(new Set([live.actor.memberId, ...userIds].filter(Boolean))).sort();
    if (participants.length < 2) return;
    const committedThread = directThreadForUsers(state, participants);
    if (committedThread) {
      ui.showDirectThread(committedThread.id);
      ui.setActiveThreadId(committedThread.id);
      ui.setActiveView("dm");
      ui.bumpComposerFocus();
      return;
    }
    let reservation: Awaited<ReturnType<typeof live.reserveDirectThread>>;
    try {
      reservation = await live.reserveDirectThread({ userIds: participants });
      console.error("[mosh] direct-thread reservation ready", reservation);
    } catch (error) {
      console.error("[mosh] direct-thread reservation failed", error);
      // Draft creation requires Matterhorn's canonical room-bound reservation;
      // never synthesize a local id when that primitive is unavailable.
      return;
    }
    const reservedDraft = draftDirectThreadForUsers(live.actor.memberId, reservation.userIds, reservation.threadId);
    if (!reservedDraft) return;
    ui.showDirectThread(reservedDraft.id);
    ui.openDraftDirectThread(reservedDraft);
  }

  function openDirectThreadForMember(memberId: string) {
    return openDirectThread([memberId]);
  }

  return {
    closeDirectThread,
    deleteMessage,
    editMessage,
    forwardMessage,
    openDirectThreadForMember,
    pinMessage,
    reactToMessage,
    replyToMessage,
    sendChannelMessage,
    sendDirectMessage,
    unpinMessage
  };
}
