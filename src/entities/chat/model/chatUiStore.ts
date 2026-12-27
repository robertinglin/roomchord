import React, { createContext, useContext, useRef, type ReactNode } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { CallMediaSettings } from "@mtngg/sdk/browser/types";
import { clearRecentVoiceJoin, loadRecentVoiceJoin, saveRecentVoiceJoin, type RecentVoiceJoin } from "@entities/chat/model/localVoiceReconnect";
import { loadClosedDirectThreads, saveClosedDirectThreads } from "@entities/chat/model/localClosedDirectThreads";
import { loadMemberPreferences, saveMemberPreferences, type MemberPreference } from "@entities/chat/model/localMemberPreferences";
import { loadDirectReadState, saveDirectReadState } from "@entities/chat/model/localReadState";
import { loadVoicePreferences, saveVoicePreferences, type VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import type { DirectThread } from "@entities/chat/model/types";
import type { LinkedMessageLocation } from "@entities/chat/model/chatViewModel";
import type { ManagementTab } from "@entities/chat/model/managementTypes";

export type ActiveView = "channel" | "dm" | "media";
export type ManageDialogState = { profileOnly?: boolean; tab?: ManagementTab; memberId?: string; channelId?: string; roomId?: string };
export type PendingComposerText = { id: number; text: string };

export type ChatStorageKeys = {
  closedDirectThreads: string;
  memberPreferences: string;
  readAtByThread: string;
  voicePreferences: string;
  voiceReconnect: string;
};

type ChatUiValues = {
  activeChannelId?: string;
  activeThreadId?: string;
  activeView: ActiveView;
  closedDirectThreads: Record<string, number>;
  composerFocusKey: number;
  draftDirectThread?: DirectThread;
  /** The direct call whose large view is open. A new call starts with a closed view. */
  directCallViewRoomId?: string;
  heldDirectCallRoomId?: string;
  heldMediaRoomIds: Record<string, boolean>;
  joinedMediaRoomId?: string;
  localMediaSettings: CallMediaSettings;
  manageDialog?: ManageDialogState;
  memberPreferences: Record<string, MemberPreference>;
  mutedVoiceParticipantIds: Record<string, boolean>;
  pendingComposerText?: PendingComposerText;
  pendingScrollMessageId?: string;
  navigationError?: string;
  pendingCommentThreadId?: string;
  readAtByThread: Record<string, number>;
  recentVoiceJoin?: RecentVoiceJoin;
  routedHash: string;
  selectedMediaRoomId?: string;
  storageKeys: ChatStorageKeys;
  sidebarOpen: boolean;
  voicePreferences: VoicePreferences;
  voiceSettingsOpen: boolean;
};

export type ChatUiActions = {
  archiveJoinedMediaRoom(roomId: string): void;
  closeSidebar(): void;
  bumpComposerFocus(): void;
  clearDraftDirectThread(threadId: string): void;
  clearRoutedHash(): void;
  closeDirectThread(input: { threadId: string; latestMessageAt: number; nextThreadId?: string }): void;
  closeManageDialog(): void;
  clearVoiceJoin(): void;
  clearDirectCallHold(roomId?: string): void;
  clearMediaRoomHold(roomId: string): void;
  dismissReconnect(): void;
  ensureActiveChannel(channelId?: string): void;
  ensureActiveThread(threadId?: string): void;
  leaveEmptyDmView(hasThreads: boolean): void;
  markDirectThreadRead(threadId: string, readAt: number): void;
  openDraftDirectThread(thread: DirectThread): void;
  openLinkedMessage(location: LinkedMessageLocation, hash: string): void;
  openManageDialog(tab?: ManagementTab, targetId?: string): void;
  openMemberProfileDialog(memberId: string): void;
  queueComposerText(text: string): void;
  rememberVoiceJoin(roomId: string, media: CallMediaSettings, joinedAt?: number): void;
  refreshRecentVoiceJoin(): void;
  selectChannel(channelId: string): void;
  selectDirectThread(threadId: string): void;
  selectMediaRoom(roomId: string): void;
  setActiveThreadId(threadId?: string): void;
  setActiveView(view: ActiveView): void;
  holdDirectCall(roomId: string): void;
  showDirectCallView(roomId?: string): void;
  holdMediaRoom(roomId: string): void;
  setJoinedMediaRoomId(roomId?: string): void;
  setLocalMediaSettings(media: CallMediaSettings): void;
  setMemberBlock(memberId: string, blocked: boolean): void;
  setMemberIgnore(memberId: string, ignored: boolean): void;
  setMemberNickname(memberId: string, nickname: string | null): void;
  setMemberNote(memberId: string, note: string | null): void;
  setPendingScrollMessageId(messageId?: string): void;
  setNavigationError(error?: string): void;
  setPendingCommentThreadId(threadId?: string): void;
  setSelectedMediaRoomId(roomId?: string): void;
  setVoiceSettingsOpen(open: boolean): void;
  showDirectThread(threadId: string): void;
  setSidebarOpen(open: boolean): void;
  toggleVoiceParticipantMute(participantId: string): void;
  updateVoicePreferences(preferences: VoicePreferences): void;
};

export type ChatUiState = ChatUiValues & {
  actions: ChatUiActions;
};

export type ChatUiStore = StoreApi<ChatUiState>;

type ChatUiStoreInput = {
  initialLinkedLocation?: LinkedMessageLocation;
  storageKeys: ChatStorageKeys;
};

function defaultActiveView(location?: LinkedMessageLocation): ActiveView {
  return location?.view || "channel";
}

function createChatUiState(input: ChatUiStoreInput, actions: ChatUiActions): ChatUiState {
  return {
    activeChannelId: input.initialLinkedLocation?.view === "channel" ? input.initialLinkedLocation.channelId : undefined,
    activeThreadId: input.initialLinkedLocation?.view === "dm" ? input.initialLinkedLocation.threadId : undefined,
    activeView: defaultActiveView(input.initialLinkedLocation),
    actions,
    closedDirectThreads: loadClosedDirectThreads(input.storageKeys.closedDirectThreads),
    composerFocusKey: 0,
    heldMediaRoomIds: {},
    joinedMediaRoomId: undefined,
    localMediaSettings: { audio: true, video: false },
    mutedVoiceParticipantIds: {},
    memberPreferences: loadMemberPreferences(input.storageKeys.memberPreferences),
    pendingScrollMessageId: input.initialLinkedLocation?.messageId,
    readAtByThread: loadDirectReadState(input.storageKeys.readAtByThread),
    recentVoiceJoin: loadRecentVoiceJoin(input.storageKeys.voiceReconnect),
    routedHash: input.initialLinkedLocation ? currentHash() : "",
    selectedMediaRoomId: undefined,
    storageKeys: input.storageKeys,
    sidebarOpen: false,
    voicePreferences: loadVoicePreferences(input.storageKeys.voicePreferences),
    voiceSettingsOpen: false
  };
}

function currentHash() {
  return typeof window === "undefined" ? "" : window.location.hash;
}

function setMemberPreference(
  set: StoreApi<ChatUiState>["setState"],
  memberId: string,
  update: (preference: MemberPreference) => MemberPreference
) {
  set((state) => {
    const nextPreference = update({ ...(state.memberPreferences[memberId] || {}) });
    const memberPreferences = { ...state.memberPreferences, [memberId]: nextPreference };
    if (Object.keys(nextPreference).length === 0) delete memberPreferences[memberId];
    saveMemberPreferences(state.storageKeys.memberPreferences, memberPreferences);
    return { memberPreferences };
  });
}

export function createChatUiStore(input: ChatUiStoreInput): ChatUiStore {
  return createStore<ChatUiState>((set, get) => {
    const actions: ChatUiActions = {
      archiveJoinedMediaRoom(roomId) {
        set((state) => state.joinedMediaRoomId === roomId ? { joinedMediaRoomId: undefined } : {});
      },
      bumpComposerFocus() {
        set((state) => ({ composerFocusKey: state.composerFocusKey + 1 }));
      },
      clearDraftDirectThread(threadId) {
        set((state) => state.draftDirectThread?.id === threadId ? { draftDirectThread: undefined } : {});
      },
      clearRoutedHash() {
        set({ routedHash: "" });
      },
      closeDirectThread({ threadId, latestMessageAt, nextThreadId }) {
        set((state) => {
          const closedDirectThreads = { ...state.closedDirectThreads, [threadId]: latestMessageAt };
          saveClosedDirectThreads(state.storageKeys.closedDirectThreads, closedDirectThreads);
          return {
            activeThreadId: state.activeThreadId === threadId ? nextThreadId : state.activeThreadId,
            activeView: state.activeView === "dm" && state.activeThreadId === threadId && !nextThreadId ? "channel" : state.activeView,
            closedDirectThreads,
            draftDirectThread: state.draftDirectThread?.id === threadId ? undefined : state.draftDirectThread
          };
        });
      },
      closeManageDialog() {
        set({ manageDialog: undefined });
      },
      closeSidebar() {
        set({ sidebarOpen: false });
      },
      clearVoiceJoin() {
        set((state) => {
          clearRecentVoiceJoin(state.storageKeys.voiceReconnect);
          return { recentVoiceJoin: undefined };
        });
      },
      clearDirectCallHold(roomId) {
        set((state) => !roomId || state.heldDirectCallRoomId === roomId ? { heldDirectCallRoomId: undefined } : {});
      },
      clearMediaRoomHold(roomId) {
        set((state) => {
          if (!state.heldMediaRoomIds[roomId]) return {};
          const heldMediaRoomIds = { ...state.heldMediaRoomIds };
          delete heldMediaRoomIds[roomId];
          return { heldMediaRoomIds };
        });
      },
      dismissReconnect() {
        actions.clearVoiceJoin();
      },
      ensureActiveChannel(channelId) {
        if (!channelId) return;
        set((state) => state.activeChannelId ? {} : { activeChannelId: channelId });
      },
      ensureActiveThread(threadId) {
        if (!threadId) return;
        set((state) => state.activeThreadId ? {} : { activeThreadId: threadId });
      },
      leaveEmptyDmView(hasThreads) {
        set((state) => state.activeView === "dm" && !hasThreads ? { activeView: "channel" } : {});
      },
      markDirectThreadRead(threadId, readAt) {
        set((state) => {
          if (readAt <= Number(state.readAtByThread[threadId] || 0)) return {};
          const readAtByThread = { ...state.readAtByThread, [threadId]: readAt };
          saveDirectReadState(state.storageKeys.readAtByThread, readAtByThread);
          return { readAtByThread };
        });
      },
      openDraftDirectThread(thread) {
        actions.showDirectThread(thread.id);
        set((state) => ({
          activeThreadId: thread.id,
          activeView: "dm",
          composerFocusKey: state.composerFocusKey + 1,
          draftDirectThread: thread
        }));
      },
      openLinkedMessage(location, hash) {
        set((state) => {
          const next: Partial<ChatUiValues> = {
            pendingScrollMessageId: location.messageId,
            routedHash: hash
          };
          if (location.view === "channel") {
            next.activeChannelId = location.channelId;
            next.pendingCommentThreadId = location.commentThreadId;
            next.activeView = "channel";
            return next;
          }
          const closedDirectThreads = { ...state.closedDirectThreads };
          delete closedDirectThreads[location.threadId];
          saveClosedDirectThreads(state.storageKeys.closedDirectThreads, closedDirectThreads);
          next.activeThreadId = location.threadId;
          next.pendingCommentThreadId = location.commentThreadId;
          next.activeView = "dm";
          next.closedDirectThreads = closedDirectThreads;
          return next;
        });
      },
      setNavigationError(error) { set({ navigationError: error }); },
      setPendingCommentThreadId(threadId) { set({ pendingCommentThreadId: threadId }); },
      openManageDialog(tab = "overview", targetId) {
        set({ manageDialog: {
          tab,
          memberId: tab === "members" ? targetId : undefined,
          channelId: tab === "channels" ? targetId : undefined,
          roomId: tab === "voice" ? targetId : undefined
        } });
      },
      openMemberProfileDialog(memberId) {
        set({ manageDialog: { profileOnly: true, tab: "members", memberId } });
      },
      queueComposerText(text) {
        set((state) => ({ composerFocusKey: state.composerFocusKey + 1, pendingComposerText: { id: state.composerFocusKey + 1, text } }));
      },
      rememberVoiceJoin(roomId, media, joinedAt = Date.now()) {
        set((state) => {
          const recentVoiceJoin = { roomId, media, joinedAt };
          saveRecentVoiceJoin(state.storageKeys.voiceReconnect, roomId, media, joinedAt);
          return { recentVoiceJoin };
        });
      },
      refreshRecentVoiceJoin() {
        set((state) => ({ recentVoiceJoin: loadRecentVoiceJoin(state.storageKeys.voiceReconnect) }));
      },
      selectChannel(channelId) {
        set({ activeChannelId: channelId, activeView: "channel" });
      },
      selectDirectThread(threadId) {
        actions.showDirectThread(threadId);
        set({ activeThreadId: threadId, activeView: "dm" });
      },
      selectMediaRoom(roomId) {
        set({ activeView: "media", selectedMediaRoomId: roomId });
      },
      holdDirectCall(roomId) {
        set({ heldDirectCallRoomId: roomId });
      },
      showDirectCallView(roomId) {
        set({ directCallViewRoomId: roomId });
      },
      holdMediaRoom(roomId) {
        set((state) => ({ heldMediaRoomIds: { ...state.heldMediaRoomIds, [roomId]: true } }));
      },
      setActiveThreadId(threadId) {
        set({ activeThreadId: threadId });
      },
      setSidebarOpen(open) {
        set({ sidebarOpen: open });
      },
      setActiveView(view) {
        set({ activeView: view });
      },
      setJoinedMediaRoomId(roomId) {
        set({ joinedMediaRoomId: roomId });
      },
      setLocalMediaSettings(media) {
        set({ localMediaSettings: media });
      },
      setMemberBlock(memberId, blocked) {
        setMemberPreference(set, memberId, (preference) => {
          if (blocked) return { ...preference, blocked };
          delete preference.blocked;
          return preference;
        });
      },
      setMemberIgnore(memberId, ignored) {
        setMemberPreference(set, memberId, (preference) => {
          if (ignored) return { ...preference, ignored };
          delete preference.ignored;
          return preference;
        });
      },
      setMemberNickname(memberId, nickname) {
        setMemberPreference(set, memberId, (preference) => {
          const value = nickname?.trim();
          if (value) return { ...preference, nickname: value };
          delete preference.nickname;
          return preference;
        });
      },
      setMemberNote(memberId, note) {
        setMemberPreference(set, memberId, (preference) => {
          const value = note?.trim();
          if (value) return { ...preference, note: value };
          delete preference.note;
          return preference;
        });
      },
      setPendingScrollMessageId(messageId) {
        set({ pendingScrollMessageId: messageId });
      },
      setSelectedMediaRoomId(roomId) {
        set({ selectedMediaRoomId: roomId });
      },
      setVoiceSettingsOpen(open) {
        set({ voiceSettingsOpen: open });
      },
      showDirectThread(threadId) {
        set((state) => {
          if (!(threadId in state.closedDirectThreads)) return {};
          const closedDirectThreads = { ...state.closedDirectThreads };
          delete closedDirectThreads[threadId];
          saveClosedDirectThreads(state.storageKeys.closedDirectThreads, closedDirectThreads);
          return { closedDirectThreads };
        });
      },
      toggleVoiceParticipantMute(participantId) {
        set((state) => ({
          mutedVoiceParticipantIds: {
            ...state.mutedVoiceParticipantIds,
            [participantId]: !state.mutedVoiceParticipantIds[participantId]
          }
        }));
      },
      updateVoicePreferences(preferences) {
        set((state) => {
          saveVoicePreferences(state.storageKeys.voicePreferences, preferences);
          return { voicePreferences: preferences };
        });
      }
    };
    return createChatUiState(input, actions);
  });
}

const ChatUiStoreContext = createContext<ChatUiStore | undefined>(undefined);

export function ChatUiStoreProvider({
  children,
  initialLinkedLocation,
  storageKeys
}: {
  children: ReactNode;
  initialLinkedLocation?: LinkedMessageLocation;
  storageKeys: ChatStorageKeys;
}) {
  const store = useRef<ChatUiStore | undefined>(undefined);
  if (!store.current) store.current = createChatUiStore({ initialLinkedLocation, storageKeys });
  return React.createElement(ChatUiStoreContext.Provider, { value: store.current }, children);
}

export function useChatUiStore<T>(selector: (state: ChatUiState) => T): T {
  const store = useContext(ChatUiStoreContext);
  if (!store) throw new Error("useChatUiStore must be used inside ChatUiStoreProvider");
  return useStore(store, selector);
}

export function useChatUiActions() {
  return useChatUiStore((state) => state.actions);
}
