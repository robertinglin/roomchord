import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DirectCallDockOptions } from "@mtngg/sdk/browser/directCallDock";
import { createMediaDeviceController, type MediaDeviceController, type MediaDeviceState } from "@mtngg/sdk/browser/mediaDevices";
import { chatActionHandlers, type ChatActionHandlers } from "@entities/chat/model/chatActions";
import type { CallSwitchDecision, CallSwitchPromptInput } from "@entities/chat/model/actions/types";
import { useChatDirectCalls, type ChatDirectCalls } from "@entities/chat/model/useChatDirectCalls";
import { useChatMediaRooms, type ChatMediaRooms } from "@entities/chat/model/useChatMediaRooms";
import { useChatSounds } from "@entities/chat/model/useChatSounds";
import { useChatNotifications } from "@entities/chat/model/useChatNotifications";
import { useChatSyncEffects } from "@entities/chat/model/useChatSyncEffects";
import { useChatViewData, type ChatViewData } from "@entities/chat/model/useChatViewData";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { useVoiceModerationState } from "@entities/chat/model/voiceModeration";
import { usePersonalProductivity, type PersonalProductivityController } from "@entities/chat/model/personalProductivity";
import { useNotificationPreferences, type NotificationPreferencesController } from "@entities/chat/model/useNotificationPreferences";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh} from "../../../../types";
import { CallSwitchDialog } from "@shared/ui/CallSwitchDialog";
import { useSocialContacts, type SocialContactsController } from "@entities/chat/model/useSocialContacts";
import { useVoiceListenerPreferences } from "@entities/chat/model/localVoiceListeners";

type ChatRuntime = {
  actions: ChatActionHandlers;
  directCalls: ChatDirectCalls;
  live: Room<Mosh>;
  media: ChatMediaRooms;
  mediaDevices: MediaDeviceController;
  mediaDeviceState: MediaDeviceState;
  notificationPreferences: NotificationPreferencesController;
  productivity: PersonalProductivityController;
  social: SocialContactsController;
  voiceListeners: ReturnType<typeof useVoiceListenerPreferences>;
  roomName: string;
  view: ChatViewData;
};

const ChatRuntimeContext = createContext<ChatRuntime | undefined>(undefined);

export function ChatRuntimeProvider({ children, live, roomName }: { children: ReactNode; live: Room<Mosh>; roomName: string }) {
  const state = live.state;
  const ui = useChatUiActions();
  const activeChannelId = useChatUiStore((value) => value.activeChannelId);
  const activeThreadId = useChatUiStore((value) => value.activeThreadId);
  const activeView = useChatUiStore((value) => value.activeView);
  const closedDirectThreads = useChatUiStore((value) => value.closedDirectThreads);
  const draftDirectThread = useChatUiStore((value) => value.draftDirectThread);
  const heldDirectCallRoomId = useChatUiStore((value) => value.heldDirectCallRoomId);
  const heldMediaRoomIds = useChatUiStore((value) => value.heldMediaRoomIds);
  const joinedMediaRoomId = useChatUiStore((value) => value.joinedMediaRoomId);
  const localMediaSettings = useChatUiStore((value) => value.localMediaSettings);
  const localMemberPreferences = useChatUiStore((value) => value.memberPreferences);
  const social = useSocialContacts(live, roomName);
  const memberPreferences = React.useMemo(() => ({ ...localMemberPreferences, ...social.memberPreferences }), [localMemberPreferences, social.memberPreferences]);
  const voiceListeners = useVoiceListenerPreferences(roomName, live.actor.memberId);
  const pendingScrollMessageId = useChatUiStore((value) => value.pendingScrollMessageId);
  const readAtByThread = useChatUiStore((value) => value.readAtByThread);
  const recentVoiceJoin = useChatUiStore((value) => value.recentVoiceJoin);
  const selectedMediaRoomId = useChatUiStore((value) => value.selectedMediaRoomId);
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const voiceSettingsOpen = useChatUiStore((value) => value.voiceSettingsOpen);
  const mediaDevices = React.useMemo(() => createMediaDeviceController(), []);
  const [mediaDeviceState, setMediaDeviceState] = useState<MediaDeviceState>(() => mediaDevices.state());
  useEffect(() => {
    const unsubscribe = mediaDevices.subscribe(setMediaDeviceState);
    return () => {
      unsubscribe();
      mediaDevices.close();
    };
  }, [mediaDevices]);
  const [callSwitchPrompt, setCallSwitchPrompt] = useState<(CallSwitchPromptInput & { resolve: (decision: CallSwitchDecision) => void }) | undefined>();
  const skipNextDirectAcceptPrompt = useRef(false);
  const requestCallSwitch = useCallback((input: CallSwitchPromptInput) => new Promise<CallSwitchDecision>((resolve) => {
    setCallSwitchPrompt({ ...input, resolve });
  }), []);
  const media = useChatMediaRooms({
    heldMediaRoomIds,
    audioSuspended: voiceSettingsOpen,
    live,
    mediaDeviceController: mediaDevices,
    onVoiceConnected: (roomId, mediaSettings) => ui.rememberVoiceJoin(roomId, mediaSettings),
    roomName,
    voicePreferences
  });
  const voiceModerationState = useVoiceModerationState(live.media);
  const productivity = usePersonalProductivity(live);
  const notificationPreferences = useNotificationPreferences(live);
  const activeListedRoom = useCallback(() => {
    const roomId = media.sfu.mediaRoomId || joinedMediaRoomId;
    const room = state.rooms.find((item) => item.id === roomId);
    if (!room || media.sfu.status === "idle" || media.sfu.status === "unavailable") return undefined;
    return room;
  }, [joinedMediaRoomId, media.sfu.mediaRoomId, media.sfu.status, state.rooms]);
  const holdListedRoom = useCallback((room: typeof state.rooms[number]) => {
    media.updateRoomMedia(room, { audio: false, video: false, screen: false });
    ui.holdMediaRoom(room.id);
  }, [media, ui]);
  const leaveListedRoom = useCallback((room: typeof state.rooms[number]) => {
    media.leaveRoom();
    if (joinedMediaRoomId === room.id) ui.setJoinedMediaRoomId(undefined);
    ui.clearVoiceJoin();
  }, [joinedMediaRoomId, media, ui]);
  const handleBeforeAcceptDirectCall = useCallback(async () => {
    if (skipNextDirectAcceptPrompt.current) {
      skipNextDirectAcceptPrompt.current = false;
      return true;
    }
    const room = activeListedRoom();
    if (!room) return true;
    const decision = await requestCallSwitch({
      currentLabel: room.name,
      targetLabel: "Direct call"
    });
    if (decision === "cancel") return false;
    if (decision === "hold") {
      holdListedRoom(room);
      return true;
    }
    leaveListedRoom(room);
    return true;
  }, [activeListedRoom, holdListedRoom, leaveListedRoom, requestCallSwitch]);
  const incomingDirectCallActions = useCallback<NonNullable<DirectCallDockOptions["incomingActions"]>>(() => {
    const room = activeListedRoom();
    if (!room) return undefined;
    return [
      {
        ariaLabel: `Accept call and hold ${room.name}`,
        label: "Accept + Hold",
        tone: "accept" as const,
        onSelect: (_call, actions) => {
          holdListedRoom(room);
          skipNextDirectAcceptPrompt.current = true;
          void actions.accept();
        }
      },
      {
        ariaLabel: `Accept call and leave ${room.name}`,
        label: "Accept + Leave",
        tone: "accept" as const,
        onSelect: (_call, actions) => {
          leaveListedRoom(room);
          skipNextDirectAcceptPrompt.current = true;
          void actions.accept();
        }
      },
      {
        ariaLabel: "Decline call",
        label: "Decline",
        tone: "danger" as const,
        onSelect: (_call, actions) => actions.decline()
      }
    ];
  }, [activeListedRoom, holdListedRoom, leaveListedRoom]);
  const directCalls = useChatDirectCalls({
    actor: live.actor,
    incomingActions: incomingDirectCallActions,
    live,
    onBeforeAccept: handleBeforeAcceptDirectCall,
    mediaDeviceController: mediaDevices,
    roomName,
    state,
    voicePreferences,
    audioSuspended: voiceSettingsOpen,
    heldDirectCallRoomId,
    blockedMemberIds: Object.keys(memberPreferences).filter((memberId) => memberPreferences[memberId].blocked)
  });
  const view = useChatViewData({
    activeChannelId,
    activeDirectCallMemberIds: directCalls.memberIds,
    activeDirectCallThreadId: directCalls.threadId,
    activeThreadId,
    activeView,
    closedDirectThreads,
    draftDirectThread,
    joinedMediaRoomId,
    live,
    media,
    memberPreferences,
    recentVoiceJoin,
    readAtByThread,
    selectedMediaRoomId,
    voicePreferences,
    voiceSettingsOpen
  });
  const actions = chatActionHandlers({
    heldDirectCallRoomId,
    heldMediaRoomIds,
    joinedMediaRoomId,
    live,
    localMediaSettings,
    localVoicePreferences: voicePreferences,
    directCalls,
    media,
    recentVoiceJoin,
    requestCallSwitch,
    ui,
    view,
    voiceModerationState
  });

  useEffect(() => {
    if (heldDirectCallRoomId && directCalls.state.directRoomId !== heldDirectCallRoomId) {
      ui.clearDirectCallHold(heldDirectCallRoomId);
    }
  }, [directCalls.state.directRoomId, heldDirectCallRoomId, ui]);

  useEffect(() => {
    const connectedId = media.sfu.status === "connected" ? media.sfu.mediaRoomId : undefined;
    if (joinedMediaRoomId !== connectedId) ui.setJoinedMediaRoomId(connectedId);
  }, [media.sfu.status, media.sfu.mediaRoomId, joinedMediaRoomId, ui]);

  const admittedLanding = useRef<string | undefined>(undefined);
  useEffect(() => {
    const scopeType = live.appContext?.inviteLandingScopeType;
    const scopeId = live.appContext?.inviteLandingScopeId;
    if (typeof scopeType !== "string" || typeof scopeId !== "string" || admittedLanding.current === `${scopeType}:${scopeId}`) return;
    if (scopeType === "channel" && view.channels.some((channel) => channel.id === scopeId)) { ui.selectChannel(scopeId); admittedLanding.current = `${scopeType}:${scopeId}`; }
    if (scopeType === "media-room" && view.visibleRooms.some((room) => room.id === scopeId)) { ui.selectMediaRoom(scopeId); admittedLanding.current = `${scopeType}:${scopeId}`; }
  }, [live.appContext, view.channels, view.visibleRooms, ui]);

  const accountRoute = useRef<string | undefined>(undefined);
  useEffect(() => {
    const context = live.appContext;
    const route = JSON.stringify([roomName, context?.view, context?.channelId, context?.threadId, context?.messageId]);
    if (accountRoute.current === route) return;
    if (context?.view === "channel" && typeof context.channelId === "string" && view.channels.some((channel) => channel.id === context.channelId)) {
      ui.selectChannel(context.channelId); accountRoute.current = route;
    } else if (context?.view === "dm" && typeof context.threadId === "string" && Object.values(state.directThreads || {}).some((thread) => thread.id === context.threadId && !thread.archivedAt && thread.userIds.includes(live.actor.memberId))) {
      ui.showDirectThread(context.threadId); ui.selectDirectThread(context.threadId); accountRoute.current = route;
    } else if (context?.view === "thread" && typeof context.threadId === "string") {
      const thread = Object.values(state.commentThreads || {}).find((item) => item.id === context.threadId && !item.archivedAt && view.channels.some((channel) => channel.id === item.scopeId));
      if (thread) { ui.selectChannel(thread.scopeId); ui.setPendingCommentThreadId(thread.id); accountRoute.current = route; }
    }
    if (accountRoute.current === route && typeof context?.messageId === "string" && context.messageId) ui.setPendingScrollMessageId(context.messageId);
  }, [live.appContext, live.actor.memberId, roomName, view.channels, state.directThreads, state.commentThreads, ui]);

  useChatNotifications({ actions, live, ui });

  const soundRoomParticipantIds = useMemo(() => Object.keys(state.rooms.find((room) => room.id === joinedMediaRoomId)?.participants || {}), [joinedMediaRoomId, state.rooms]);
  const blockedForSounds = useMemo(() => Object.keys(memberPreferences).filter((memberId) => memberPreferences[memberId].blocked || memberPreferences[memberId].ignored), [memberPreferences]);
  useChatSounds({
    actorId: live.actor.memberId,
    state,
    joinedMediaRoomId,
    joinedRoomParticipantIds: soundRoomParticipantIds,
    muted: voicePreferences.muted,
    deafened: voicePreferences.deafened,
    callStatus: directCalls.state.status,
    blockedMemberIds: blockedForSounds,
    visibleMessageScope: view.showingDm ? view.currentThreadId : view.currentChannelId
  });

  useChatSyncEffects({
    live,
    channels: view.channels,
    currentChannelId: view.currentChannelId,
    currentThreadId: view.currentThreadId,
    draftDirectThread,
    feedMessages: view.feedMessages,
    joinedMediaRoomId,
    pendingScrollMessageId,
    recentVoiceJoin,
    showingDm: view.showingDm,
    state,
    threads: view.threads,
    ui
  });

  return (
    <ChatRuntimeContext.Provider value={{ actions, directCalls, live, media, mediaDevices, mediaDeviceState, notificationPreferences, productivity, social, voiceListeners, roomName, view }}>
      {children}
      {callSwitchPrompt ? (
        <CallSwitchDialog
          currentLabel={callSwitchPrompt.currentLabel}
          targetLabel={callSwitchPrompt.targetLabel}
          allowHold={callSwitchPrompt.allowHold}
          onCancel={() => {
            callSwitchPrompt.resolve("cancel");
            setCallSwitchPrompt(undefined);
          }}
          onEnd={() => {
            callSwitchPrompt.resolve("end");
            setCallSwitchPrompt(undefined);
          }}
          onHold={() => {
            callSwitchPrompt.resolve("hold");
            setCallSwitchPrompt(undefined);
          }}
        />
      ) : null}
    </ChatRuntimeContext.Provider>
  );
}

/** The chat runtime, or undefined outside a room (isolated component tests, previews). */
export function useOptionalChatRuntime() {
  return useContext(ChatRuntimeContext);
}

export function useChatRuntime() {
  const runtime = useContext(ChatRuntimeContext);
  if (!runtime) throw new Error("useChatRuntime must be used inside ChatRuntimeProvider");
  return runtime;
}
