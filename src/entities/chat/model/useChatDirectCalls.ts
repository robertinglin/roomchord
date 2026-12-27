import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DirectCallOrchestrator } from "@mtngg/sdk/browser/directCalls";
import { friendlyError } from "@shared/lib/friendlyError";
import type { DirectCallDockOptions } from "@mtngg/sdk/browser/directCallDock";
import { MeshRoomCallController } from "@mtngg/sdk/browser/meshRoomCalls";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import type { CallMediaSettings, CallMode, DirectCallState, PeerJsMediaConnection, RoomParticipant } from "@mtngg/sdk/browser/types";
import { mediaBridgeFromHost } from "@entities/chat/api/callBridge";
import { avatarForActor } from "@entities/chat/model/chatViewModel";
import type { Actor, AvatarSource, ChatState, MemberModeration, RoomMember } from "@entities/chat/model/types";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh } from "../../../../types";
import { defaultVoicePreferences, mediaWithVoicePreferences, type VoicePreferences } from "./localVoicePreferences";
import { swapCameraFacing, canSwapCamera } from "./cameraControls";
import { useCallQuality } from "./useCallQuality";
import { useCallHistory } from "./useCallHistory";

type Input = {
  actor: Actor;
  live: Room<Mosh>;
  mediaDeviceController?: MediaDeviceController;
  incomingActions?: DirectCallDockOptions["incomingActions"];
  onBeforeAccept?: (call: DirectCallState) => boolean | void | Promise<boolean | void>;
  roomName: string;
  state: ChatState;
  voicePreferences?: VoicePreferences;
  audioSuspended?: boolean;
  heldDirectCallRoomId?: string;
  blockedMemberIds?: readonly string[];
};

type MemberCallRoute = MemberModeration & {
  callClientId?: string;
  callPubkey?: string;
  memberId?: string;
  peerAddress?: string;
  peerId?: string;
};

function actorName(actor: Actor) {
  return actor.displayName || actor.memberId || "Member";
}

function actorAvatar(actor: Actor) {
  return avatarForActor(actor) || actorName(actor).slice(0, 1).toUpperCase();
}

function callRoutesForState(state: ChatState): Record<string, MemberCallRoute> {
  const routedState = state as ChatState & { callRoutes?: Record<string, MemberCallRoute> };
  return { ...(state.guests || {}), ...(routedState.callRoutes || {}) };
}

function participantForRoute(memberId: string, route: MemberCallRoute | undefined, state: ChatState): RoomParticipant | undefined {
  if (!route?.callClientId || !route.callPubkey) {
    return undefined;
  }
  const member = state.members?.[memberId as keyof typeof state.members] as RoomMember | undefined;
  const membership = member as (RoomMember & { removedAt?: number; revokedAt?: number; leftAt?: number; bannedAt?: number }) | undefined;
  if (route.bannedAt || membership?.removedAt || membership?.revokedAt || membership?.leftAt || membership?.bannedAt) return undefined;
  const presence = state.presence?.[memberId as keyof typeof state.presence];
  const presenceAvatar = presence as (typeof presence & AvatarSource) | undefined;
  const presenceName = (presence as (typeof presence & { name?: string }) | undefined)?.name;
  const name = route.name || member?.displayName || member?.name || presenceName || memberId;
  return {
    id: route.callClientId,
    name,
    avatar: route.avatar || member?.avatar || member?.avatarUrl || member?.profileImageUrl || presenceAvatar?.avatar || presenceAvatar?.avatarUrl || presenceAvatar?.profileImageUrl || name.slice(0, 1).toUpperCase(),
    peerAddress: route.peerAddress,
    peerId: route.peerId,
    callPubkey: route.callPubkey,
    bannedAt: route.bannedAt ? Number(route.bannedAt) : undefined
  };
}

function participantResolverForState(state: ChatState) {
  const routes = callRoutesForState(state);
  return (id: string): RoomParticipant | undefined => {
    const direct = participantForRoute(id, routes[id], state);
    if (direct) return direct;
    for (const [memberId, route] of Object.entries(routes)) {
      if (route?.memberId === id || route?.callClientId === id) {
        const participant = participantForRoute(memberId, route, state);
        if (participant) return participant;
      }
    }
    return undefined;
  };
}

function memberIdForCallClientId(state: ChatState, id: string) {
  const routes = callRoutesForState(state);
  for (const [memberId, route] of Object.entries(routes)) {
    if (route?.memberId === id || route?.callClientId === id) return memberId;
  }
  return id;
}

function activeDirectCallMemberIds(state: ChatState, actorMemberId: string, call: DirectCallState) {
  if (call.status === "idle") return [];
  const ids = [
    actorMemberId,
    call.remoteClientId,
    ...(call.remoteParticipants || []).map((participant) => participant.clientId),
    ...(call.invitedMemberIds || []),
    ...(call.room?.remoteStreams || []).map((stream) => stream.clientId),
    ...(call.room?.peers || []).map((peer) => peer.clientId)
  ].filter((id): id is string => Boolean(id));
  return Array.from(new Set(ids.map((id) => memberIdForCallClientId(state, id))));
}

function removePeerCallListener(peer: unknown, handler: (call: PeerJsMediaConnection) => void) {
  if (!peer || typeof peer !== "object") return;
  const target = peer as { off?: (event: string, listener: (call: PeerJsMediaConnection) => void) => void; removeListener?: (event: string, listener: (call: PeerJsMediaConnection) => void) => void };
  target.off?.("call", handler);
  target.removeListener?.("call", handler);
}

export function useChatDirectCalls(input: Input) {
  const bridge = useMemo(() => mediaBridgeFromHost(input.live.media), [input.live.media]);
  const canPublishCallRoute = input.live.can("updateMemberCall");
  const actorMemberId = input.actor.memberId;
  const actorDisplayName = actorName(input.actor);
  const actorProfileAvatar = actorAvatar(input.actor);
  const clientId = bridge?.clientId || actorMemberId;
  const [state, setState] = useState<DirectCallState>({ status: "idle" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [threadId, setThreadId] = useState<string>();
  const threadIdRef = useRef<string | undefined>(undefined);
  const callHistory = useCallHistory({ personal: input.live.personal, roomId: input.roomName, connected: input.live.status === "connected" });
  const currentInput = useRef(input);
  currentInput.current = input;
  const currentCall = useRef(state);
  const pendingResumeMedia = useRef<CallMediaSettings | undefined>(undefined);
  currentCall.current = state;
  const directRef = useRef<DirectCallOrchestrator | undefined>(undefined);
  const joinRequestRef = useRef(0);
  const incomingActionsRef = useRef(input.incomingActions);
  const onBeforeAcceptRef = useRef(input.onBeforeAccept);
  const publishedKeyRef = useRef("");
  const routeRetryRef = useRef({ delayMs: 0, notBefore: 0 });
  const getParticipantRef = useRef(participantResolverForState(input.state));
  const isConversationMember = useCallback((conversationId: string, participantId: string) => {
    const latest = currentInput.current;
    const memberId = participantId === clientId ? latest.actor.memberId : memberIdForCallClientId(latest.state, participantId);
    const thread = (latest.state.directThreads as Record<string, { userIds: string[]; archivedAt?: number | null }>)[conversationId];
    const member = (latest.state.members as Record<string, { removedAt?: number; revokedAt?: number; leftAt?: number; bannedAt?: number }>)[memberId];
    return Boolean(thread && !thread.archivedAt && thread.userIds.includes(memberId)
      && !latest.blockedMemberIds?.includes(memberId) && !member?.removedAt && !member?.revokedAt && !member?.leftAt && !member?.bannedAt);
  }, [clientId]);
  const resolveMediaSettings = useCallback((requested: CallMediaSettings): CallMediaSettings => {
    const latest = currentInput.current;
    const preferences = latest.voicePreferences || defaultVoicePreferences();
    const held = Boolean(latest.heldDirectCallRoomId && latest.heldDirectCallRoomId === currentCall.current.directRoomId);
    return mediaWithVoicePreferences({
      ...requested,
      audio: requested.audio !== false && !preferences.muted && !preferences.deafened && !latest.audioSuspended && !held,
      video: !held && Boolean(requested.video),
      screen: !held && Boolean(requested.screen)
    }, preferences);
  }, []);
  const diagnosticPeers = useCallback(() => directRef.current?.diagnosticsPeers?.() || [], []);
  const quality = useCallQuality(state.status === "connected" || state.status === "connecting", diagnosticPeers, state.sessionId || state.directRoomId);

  useEffect(() => {
    onBeforeAcceptRef.current = input.onBeforeAccept;
  }, [input.onBeforeAccept]);

  useEffect(() => {
    incomingActionsRef.current = input.incomingActions;
  }, [input.incomingActions]);

  useEffect(() => {
    getParticipantRef.current = participantResolverForState(input.state);
  }, [input.state]);

  useEffect(() => {
    if (!bridge) {
      return undefined;
    }
    let disposed = false;
    let disposeDirect = () => {};
    void Promise.resolve(bridge.getCallPublicKey?.()).then((callPubkey) => {
      if (disposed) return;
      const profile = {
        id: clientId,
        name: actorDisplayName,
        avatar: actorProfileAvatar,
        ...(callPubkey ? { callPubkey } : {})
      };
      const direct = new DirectCallOrchestrator({
        roomId: input.roomName,
        profile,
        skipLegacySignalSigning: true,
        getPeer: () => bridge.getMediaPeer?.(),
        getPeerAddress: () => bridge.getMediaPeerAddress?.(),
        sendSignal: (targetClientId, targetPeerId, signal, auth) => {
          return bridge.sendPeerSignal?.(targetClientId, targetPeerId, signal, auth) ?? false;
        },
        subscribeRelayMessage: bridge.subscribeRelayMessage,
        acknowledgeSignalApplied: (signalId) => bridge.acknowledgeCallSignalApplied?.(signalId) ?? false,
        rejectSignalExpired: (signalId) => bridge.rejectCallSignalExpired?.(signalId) ?? false,
        getParticipant: (id) => currentInput.current.blockedMemberIds?.includes(memberIdForCallClientId(currentInput.current.state, id)) ? undefined : getParticipantRef.current(id),
        isConversationMember,
        mediaDeviceController: input.mediaDeviceController,
        resolveMediaSettings,
        renderDefaultCallDock: {
          theme: "dark",
          shouldRender: (call) => call.status === "incoming",
          incomingActions: (call) => incomingActionsRef.current?.(call),
          onBeforeAccept: (call) => {
            if (call.remoteClientId && currentInput.current.blockedMemberIds?.includes(memberIdForCallClientId(currentInput.current.state, call.remoteClientId))) return false;
            if (call.conversationId && (!isConversationMember(call.conversationId, clientId)
              || !call.remoteClientId || !isConversationMember(call.conversationId, call.remoteClientId))) return false;
            return onBeforeAcceptRef.current?.(call);
          }
        },
        createMeshController: ({ onState, onError }) => new MeshRoomCallController({
          roomId: input.roomName,
          profile,
          skipLegacySignalSigning: true,
          getPeer: () => bridge.getMediaPeer?.(),
          getPeerAddress: () => bridge.getMediaPeerAddress?.(),
          createPeer: bridge.createMediaPeer,
          mediaDeviceController: input.mediaDeviceController,
          sendSignal: (targetClientId, targetPeerId, signal, auth) => {
            return bridge.sendPeerSignal?.(targetClientId, targetPeerId, signal, auth) ?? false;
          },
          onState,
          onError: (message, code) => {
            onError(message, code);
          }
        }),
        onCallState: (nextState) => {
          if (nextState.conversationId) { threadIdRef.current = nextState.conversationId; setThreadId(nextState.conversationId); }
          callHistory.observeCall(nextState, activeDirectCallMemberIds(currentInput.current.state, actorMemberId, nextState), threadIdRef.current);
          currentCall.current = nextState;
          setState(nextState);
          if (nextState.status === "idle") { setThreadId(undefined); threadIdRef.current = undefined; }
        },
        onCallEnded: callHistory.finishCall,
        onError: (message, code) => {
          setError(message);
        }
      });
      directRef.current = direct;
      const onCall = (call: PeerJsMediaConnection) => {
        direct.handleMediaCall(call);
      };
      let peer = bridge.getMediaPeer?.();
      peer?.on("call", onCall);
      const removeMediaPeerListener = bridge.subscribeMediaPeer?.(() => {
        const nextPeer = bridge.getMediaPeer?.();
        if (!nextPeer || nextPeer === peer) return;
        removePeerCallListener(peer, onCall);
        peer = nextPeer;
        peer.on("call", onCall);
      });
      disposeDirect = () => {
        removeMediaPeerListener?.();
        removePeerCallListener(peer, onCall);
        direct.destroy();
      };
    }).catch((error: unknown) => {
      if (!disposed) setError(friendlyError(error, "Could not load the call identity."));
    });
    return () => {
      disposed = true;
      joinRequestRef.current += 1;
      disposeDirect();
      directRef.current = undefined;
      setState({ status: "idle" });
    };
  }, [actorDisplayName, actorProfileAvatar, bridge, clientId, input.roomName, isConversationMember]);

  const publishLocalCallRoute = useCallback(() => {
    const direct = directRef.current;
    if (!bridge || !canPublishCallRoute || !direct || input.live.status !== "connected") return;
    const peerId = bridge.getMediaPeer?.()?.id;
    if (!peerId) {
      return;
    }
    const peerAddress = bridge.getMediaPeerAddress?.() || "";
    const callPubkey = direct.callPubkey();
    const nextKey = `${clientId}:${peerId}:${peerAddress}:${callPubkey}`;
    const current = callRoutesForState(input.state)[actorMemberId];
    if (
      current?.callClientId === clientId
      && current?.peerId === peerId
      && current?.peerAddress === peerAddress
      && current?.callPubkey === callPubkey
    ) {
      return;
    }
    if (publishedKeyRef.current === nextKey) {
      return;
    }
    if (Date.now() < routeRetryRef.current.notBefore) {
      return;
    }
    publishedKeyRef.current = nextKey;
    // This route can be retried after recovery instead of holding an idle page open.
    void input.live.actions.updateMemberCall({
      clientId,
      peerId,
      peerAddress,
      callPubkey,
      name: actorDisplayName,
      avatar: actorProfileAvatar
    }, { requireCurrentAuthority: true }).then(() => {
      routeRetryRef.current = { delayMs: 0, notBefore: 0 };
    }, (publishError: unknown) => {
      publishedKeyRef.current = "";
      const delayMs = Math.min(60_000, routeRetryRef.current.delayMs ? routeRetryRef.current.delayMs * 2 : 5_000);
      routeRetryRef.current = { delayMs, notBefore: Date.now() + delayMs };
      console.warn("Publishing call route failed:", publishError);
      if (delayMs === 5_000) setError("Calls aren't available right now. Retrying…");
    });
  }, [actorDisplayName, actorMemberId, actorProfileAvatar, bridge, canPublishCallRoute, clientId, input.live, input.state]);

  useEffect(() => {
    if (!bridge) return undefined;
    publishLocalCallRoute();
    const timer = window.setInterval(publishLocalCallRoute, 1000);
    return () => window.clearInterval(timer);
  }, [bridge, publishLocalCallRoute]);

  useEffect(() => {
    if (["idle", "incoming", "unavailable", "no-answer"].includes(state.status)) return;
    const preferences = input.voicePreferences || defaultVoicePreferences();
    const requested = { ...(pendingResumeMedia.current || currentCall.current.media), audio: !preferences.muted && !preferences.deafened };
    if (!input.heldDirectCallRoomId) pendingResumeMedia.current = undefined;
    const next = resolveMediaSettings(requested);
    directRef.current?.updateMedia(next);
  }, [input.voicePreferences, input.audioSuspended, input.heldDirectCallRoomId, state.status === "idle", resolveMediaSettings]);

  const callMembers = useCallback((memberIds: string[], mode: CallMode = "voice", nextThreadId?: string) => {
    setError("");
    setNotice("");
    const latest = currentInput.current;
    const ids = [...new Set(memberIds)].filter((id) => id !== latest.actor.memberId);
    if (nextThreadId && (!isConversationMember(nextThreadId, latest.actor.memberId) || ids.some(id => !isConversationMember(nextThreadId, id)))) {
      setError("Only current conversation members can join this call.");
      return false;
    }
    const availableIds = ids.filter((id) => getParticipantRef.current(id));
    if (!availableIds.length || ids.some((id) => latest.blockedMemberIds?.includes(id))) {
      setError("No invited members are available, or the call includes a blocked member.");
      return false;
    }
    publishLocalCallRoute();
    const targets = availableIds.length === 1 ? availableIds[0] : availableIds;
    const directRoomId = nextThreadId ? directRef.current?.startDirectCall(targets, mode, nextThreadId) : directRef.current?.startDirectCall(targets, mode);
    if (directRoomId) {
      threadIdRef.current = nextThreadId;
      setThreadId(nextThreadId);
      callHistory.observeCall(currentCall.current, [latest.actor.memberId, ...ids], nextThreadId);
      if (availableIds.length !== ids.length) setNotice("Some group members are unavailable. You can invite them when they are online.");
    }
    return Boolean(directRoomId);
  }, [publishLocalCallRoute, isConversationMember]);

  const callThread = useCallback(async (memberIds: string[], mode: CallMode, nextThreadId: string) => {
    const latest = currentInput.current;
    const thread = (latest.state.directThreads as Record<string, unknown>)[nextThreadId];
    // A two-person draft has no durable thread yet. It still uses the ordinary direct-call path.
    if (!thread && new Set(memberIds).size <= 2) return callMembers(memberIds, mode);
    if (!isConversationMember(nextThreadId, latest.actor.memberId)) {
      setError("Current conversation membership is required for this call.");
      return false;
    }
    const direct = directRef.current;
    if (!direct) { setError("Call signaling is not connected."); return false; }
    const attempt = ++joinRequestRef.current;
    setError("");
    setNotice("Checking for an ongoing group call…");
    const existingRoomId = await direct.requestConversationJoin?.(nextThreadId, memberIds) || "";
    if (attempt !== joinRequestRef.current || directRef.current !== direct) return false;
    setNotice("");
    if (existingRoomId) {
      const incoming = currentCall.current;
      if (incoming.status !== "incoming" || incoming.directRoomId !== existingRoomId || incoming.conversationId !== nextThreadId) return false;
      if (await onBeforeAcceptRef.current?.(incoming) === false) { direct.declineInvite(existingRoomId); return false; }
      if (attempt !== joinRequestRef.current || !isConversationMember(nextThreadId, latest.actor.memberId)) return false;
      direct.acceptInvite(existingRoomId, resolveMediaSettings({ audio: true, video: mode === "video" && incoming.mode === "video", screen: false }));
      return true;
    }
    if (currentCall.current.status !== "idle") { setError("Another call is active. Finish it before starting this call."); return false; }
    return callMembers(memberIds, mode, nextThreadId);
  }, [callMembers, isConversationMember, resolveMediaSettings]);

  const callMember = useCallback((memberId: string, mode: CallMode = "voice") => callMembers([memberId], mode), [callMembers]);

  const inviteMember = useCallback((memberId: string) => {
    const call = currentCall.current;
    if (!call.directRoomId || currentInput.current.blockedMemberIds?.includes(memberId)) return false;
    if (call.conversationId && !isConversationMember(call.conversationId, memberId)) return false;
    return directRef.current?.inviteToRoom(memberId, call.directRoomId, call.mode || "voice") || false;
  }, [isConversationMember]);

  const acceptCall = useCallback(() => {
    if (state.status !== "incoming" || !state.directRoomId) return;
    setError("");
    directRef.current?.acceptInvite(state.directRoomId, resolveMediaSettings({ audio: true, video: false }));
  }, [state]);

  const declineCall = useCallback(() => {
    if (state.status !== "incoming" || !state.directRoomId) return;
    directRef.current?.declineInvite(state.directRoomId);
  }, [state]);

  const endCall = useCallback(() => {
    joinRequestRef.current += 1;
    directRef.current?.cancelConversationJoin?.();
    directRef.current?.endDirectCall();
  }, [state]);

  const updateMedia = useCallback((media: CallMediaSettings) => {
    if (currentInput.current.heldDirectCallRoomId === currentCall.current.directRoomId && (media.audio || media.video || media.screen)) pendingResumeMedia.current = media;
    directRef.current?.updateMedia(media);
  }, [state]);

  const watchScreenShare = useCallback((clientId: string) => {
    directRef.current?.watchScreen(clientId);
  }, []);

  const stopWatchingScreenShare = useCallback((clientId: string) => {
    directRef.current?.stopWatchingScreen(clientId);
  }, []);

  useEffect(() => {
    if (state.status === "idle" || !input.blockedMemberIds?.length) return;
    if (activeDirectCallMemberIds(input.state, actorMemberId, state).some((id) => input.blockedMemberIds!.includes(id))) {
      directRef.current?.endDirectCall();
      setError("The call ended because a participant is blocked.");
    }
  }, [input.blockedMemberIds, state, input.state, actorMemberId]);

  useEffect(() => {
    directRef.current?.reconcileConversationMembers?.();
  }, [input.state.directThreads, input.state.members, input.state.guests, input.blockedMemberIds, state.conversationId]);

  const toggleCameraFacing = useCallback(() => {
    void swapCameraFacing(currentCall.current.localStream || currentCall.current.room?.localStream, currentInput.current.mediaDeviceController).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "Could not switch the camera.");
    });
  }, []);

  const retry = useCallback(async () => {
    setError("");
    const call = currentCall.current;
    if (["connected", "connecting"].includes(call.status)) {
      const repaired = await directRef.current?.retryConnection?.();
      if (!repaired) setError("Could not restart this media connection. End the call and call again.");
      return Boolean(repaired);
    }
    return callMembers(activeDirectCallMemberIds(currentInput.current.state, currentInput.current.actor.memberId, call), call.mode || "voice", threadId);
  }, [callMembers, threadId]);

  return {
    acceptCall,
    canCallMember: (memberId: string) => !input.blockedMemberIds?.includes(memberId) && Boolean(getParticipantRef.current(memberId)),
    callMember,
    callMembers,
    callThread,
    inviteMember,
    threadId,
    quality,
    retry,
    canSwapCamera: Boolean(state.media?.video && canSwapCamera(state.localStream || state.room?.localStream, input.mediaDeviceController)),
    toggleCameraFacing,
    history: callHistory.history,
    historyError: callHistory.historyError,
    refreshHistory: callHistory.refreshHistory,
    retryHistory: callHistory.retryHistory,
    removeHistory: callHistory.removeHistory,
    clientId,
    declineCall,
    endCall,
    error,
    notice,
    memberIds: activeDirectCallMemberIds(input.state, actorMemberId, state),
    memberIdForClientId: (id: string) => memberIdForCallClientId(input.state, id),
    canInviteMembers: directRef.current?.canInviteMembers?.() || false,
    canInviteMember: (memberId: string) => !input.blockedMemberIds?.includes(memberId) && Boolean(getParticipantRef.current(memberId))
      && (!state.conversationId || isConversationMember(state.conversationId, memberId)),
    stopWatchingScreenShare,
    state,
    updateMedia,
    watchScreenShare
  };
}

export type ChatDirectCalls = ReturnType<typeof useChatDirectCalls>;
