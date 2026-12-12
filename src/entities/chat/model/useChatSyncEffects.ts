import { useEffect, useRef } from "react";
import { MESSAGE_NAVIGATION_EVENT, messageIdFromHash } from "@entities/chat/model/messageLinks";
import { friendlyError } from "@shared/lib/friendlyError";
import { VOICE_RECONNECT_WINDOW_MS, type RecentVoiceJoin } from "@entities/chat/model/localVoiceReconnect";
import type { ChatUiActions } from "@entities/chat/model/chatUiStore";
import type { ChatState, DirectThread, Message } from "@entities/chat/model/types";
import { currentHash, directThreadForUsers, hasDirectMessages, linkedMessageLocation } from "@entities/chat/model/chatViewModel";
import type { Room } from "@mtngg/sdk/client";
import { messageTargetFromHash, resolveConversationMessage } from "@entities/chat/model/conversationNavigation";
import type { Mosh} from "../../../../types";

export type ChatSyncEffectsInput = {
  live?: Room<Mosh>;
  channels: Array<{ id: string }>;
  currentChannelId?: string;
  currentThreadId?: string;
  draftDirectThread?: DirectThread;
  feedMessages: Message[];
  joinedMediaRoomId?: string;
  pendingScrollMessageId?: string;
  recentVoiceJoin?: RecentVoiceJoin;
  showingDm: boolean;
  state: ChatState;
  threads: DirectThread[];
  ui: ChatUiActions;
};

export function useChatSyncEffects(input: ChatSyncEffectsInput) {
  const {
    channels,
    currentChannelId,
    currentThreadId,
    draftDirectThread,
    feedMessages,
    joinedMediaRoomId,
    pendingScrollMessageId,
    recentVoiceJoin,
    showingDm,
    state,
    threads,
    ui
  } = input;

  useEffect(() => {
    ui.ensureActiveChannel(channels[0]?.id);
  }, [channels, ui]);

  useEffect(() => {
    ui.ensureActiveThread(threads[0]?.id);
  }, [threads, ui]);

  useEffect(() => {
    ui.leaveEmptyDmView(threads.length > 0);
  }, [threads.length, ui]);

  useEffect(() => {
    if (!draftDirectThread) return;
    const realThread = directThreadForUsers(state, draftDirectThread.userIds);
    if (realThread) {
      ui.clearDraftDirectThread(draftDirectThread.id);
      if (currentThreadId === draftDirectThread.id) {
        ui.setActiveThreadId(realThread.id);
      }
      return;
    }
    if (hasDirectMessages(state, draftDirectThread.id)) ui.clearDraftDirectThread(draftDirectThread.id);
  }, [draftDirectThread, state, ui, currentThreadId]);

  const routed = useRef("");
  const linkRequest = useRef<AbortController | undefined>(undefined);
  const currentInput = useRef(input);
  currentInput.current = input;
  const routeLink = useRef<(hash?: string, repeat?: boolean) => void>(() => {});
  routeLink.current = (hash = currentHash(), repeat = false) => {
    const current = currentInput.current;
    let target = messageTargetFromHash(hash);
    const context = current.live?.appContext;
    if (!target && typeof context?.messageId === "string") {
      const scope = context.view === "thread" && context.threadId ? { scopeType: "thread" as const, scopeId: context.threadId }
        : context.view === "dm" && context.threadId ? { scopeType: "direct.thread" as const, scopeId: context.threadId }
        : context.channelId ? { scopeType: "channel" as const, scopeId: context.channelId } : undefined;
      target = { messageId: context.messageId, scope };
      hash = `account:${JSON.stringify(context)}`;
    }
    if (!target) { routed.current = ""; current.ui.clearRoutedHash(); return; }
    if (!repeat && routed.current === hash) return;
    linkRequest.current?.abort();
    const controller = new AbortController(); linkRequest.current = controller;
    routed.current = hash;
    current.ui.setNavigationError?.(undefined);
    const cached = linkedMessageLocation(current.state, `#message-${encodeURIComponent(target.messageId!)}`, messageIdFromHash);
    const resolution = current.live ? resolveConversationMessage(current.live, target, controller.signal) : cached ? Promise.resolve(cached) : Promise.reject(new Error("This message is unavailable."));
    void resolution.then(location => {
      if (controller.signal.aborted) return;
      current.ui.openLinkedMessage(location, hash);
    }).catch(error => {
      if (controller.signal.aborted) return;
      current.ui.setNavigationError?.(friendlyError(error, "The message link could not be opened."));
      current.ui.setPendingScrollMessageId(undefined);
    });
  };
  useEffect(() => {
    const onHashChange = () => routeLink.current();
    const onRequest = (event: Event) => routeLink.current((event as CustomEvent<{ hash?: string }>).detail?.hash, true);
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener(MESSAGE_NAVIGATION_EVENT, onRequest);
    return () => { linkRequest.current?.abort(); window.removeEventListener("hashchange", onHashChange); window.removeEventListener(MESSAGE_NAVIGATION_EVENT, onRequest); };
  }, [input.live, ui]);
  useEffect(() => { routeLink.current(); }, [state.directMessages, state.messages, state.comments, state.commentThreads, input.live?.appContext, ui]);

  useEffect(() => {
    if (!recentVoiceJoin) return undefined;
    const remaining = Math.max(0, VOICE_RECONNECT_WINDOW_MS - (Date.now() - recentVoiceJoin.joinedAt));
    const timer = window.setTimeout(() => {
      ui.refreshRecentVoiceJoin();
    }, remaining + 10);
    return () => window.clearTimeout(timer);
  }, [recentVoiceJoin, ui]);

  useEffect(() => {
    if (joinedMediaRoomId && state.rooms.some((room) => room.id === joinedMediaRoomId && room.archivedAt)) ui.archiveJoinedMediaRoom(joinedMediaRoomId);
  }, [joinedMediaRoomId, state.rooms, ui]);

}
