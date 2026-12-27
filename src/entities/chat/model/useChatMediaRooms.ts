import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MeshRoomCallController, type MeshRoomParticipant } from "@mtngg/sdk/browser/meshRoomCalls";
import { friendlyError } from "@shared/lib/friendlyError";
import { SfuCallController } from "@mtngg/sdk/browser/sfuCalls";
import { captureLocalMedia, mediaStreamForTrackRole, mediaTrackRole, publicCallMediaSettings, startScreenPreviewSnapshots } from "@mtngg/sdk/browser/mediaCapture";
import type { CallMediaSettings, PeerJsMediaConnection, SfuCallState, ScreenPreviewSnapshot } from "@mtngg/sdk/browser/types";
import type { EphemeralToken, EphemeralTokenHandle } from "@mtngg/sdk/browser/liveRoomConnector";
import { mediaBridgeFromHost } from "@entities/chat/api/callBridge";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import { mediaWithVoicePreferences, type VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import type { Actor, MediaRoom } from "@entities/chat/model/types";
import type { Media } from "@mtngg/sdk/client";
import { useCallQuality } from "./useCallQuality";
import { canSwapCamera, swapCameraFacing } from "./cameraControls";
import { createRoomCallRoute, type PendingRoomCall, type RoomCallRoute } from "./roomCallRoute";
import type { RoomCallTopology } from "./sharedSfu";

type LiveInput = {
  actor: Actor;
  media: Media;
};

type Input = {
  heldMediaRoomIds?: Record<string, boolean>;
  live: LiveInput;
  mediaDeviceController?: MediaDeviceController;
  onVoiceConnected?: (roomId: string, media: CallMediaSettings) => void;
  roomName: string;
  voicePreferences: VoicePreferences;
  audioSuspended?: boolean;
};

function removePeerCallListener(peer: unknown, handler: (call: PeerJsMediaConnection) => void) {
  if (!peer || typeof peer !== "object") return;
  const target = peer as { off?: (event: string, listener: (call: PeerJsMediaConnection) => void) => void; removeListener?: (event: string, listener: (call: PeerJsMediaConnection) => void) => void };
  target.off?.("call", handler);
  target.removeListener?.("call", handler);
}

/** The relay names the SFU in an error for a signal to that SFU. The direct call must not use such an error. */
function isRelayCallError(message: unknown) {
  if (!message || typeof message !== "object") return false;
  const error = message as { type?: unknown; targetClientId?: unknown; signalType?: unknown };
  return error.type === "client/peer-signal.error" && (String(error.targetClientId || "").startsWith("sfu:") || String(error.signalType || "").startsWith("sfu."));
}

function actorAvatar(actor: Actor) {
  return actor.profileImageUrl || actor.avatarUrl || actor.avatar || (actor.displayName || actor.memberId).slice(0, 1).toUpperCase() || "M";
}

export function useChatMediaRooms(input: Input) {
  const bridge = useMemo(() => mediaBridgeFromHost(input.live.media), [input.live.media]);
  const clientId = bridge?.clientId || input.live.actor.memberId;
  const actorName = input.live.actor.displayName || input.live.actor.memberId;
  const actorProfileAvatar = actorAvatar(input.live.actor);
  const [sfuState, setSfuState] = useState<SfuCallState>({ status: "unavailable", remoteStreams: [] });
  const [meshState, setMeshState] = useState<SfuCallState>({ status: "idle", remoteStreams: [] });
  const [voiceTokens, setVoiceTokens] = useState<EphemeralToken[]>(() => bridge?.getEphemeralTokens?.().filter((token) => token.kind === "media-room.join") || []);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingCall, setPendingCall] = useState<PendingRoomCall | undefined>(undefined);
  const sfuRef = useRef<SfuCallController | undefined>(undefined);
  const meshRef = useRef<MeshRoomCallController | undefined>(undefined);
  const routeRef = useRef<RoomCallRoute | undefined>(undefined);
  const pendingCallRef = useRef<PendingRoomCall | undefined>(undefined);
  const voiceTokensRef = useRef(voiceTokens);
  voiceTokensRef.current = voiceTokens;
  const voiceTokenRef = useRef<EphemeralTokenHandle | undefined>(undefined);
  const activeRoomRef = useRef<MediaRoom | undefined>(undefined);
  const screenPreviewRef = useRef<ScreenPreviewSnapshot | undefined>(undefined);
  const connectedSessionRef = useRef<string | undefined>(undefined);
  const latestInput = useRef(input);
  latestInput.current = input;

  function callTransport() {
    const topology = routeRef.current?.topology();
    return topology === "sfu" ? "sfu" : topology === "mesh" ? "p2p" : "none";
  }

  function logVoiceError(message: string, code?: string) {
    console.error("[mosh.voice] media connection failed", {
      roomName: input.roomName,
      message,
      code,
      transport: callTransport()
    });
    setError(message);
  }

  function logVoiceState(transport: "sfu" | "p2p", state: SfuCallState) {
    console.info("[mosh.voice] media state", {
      roomName: input.roomName,
      transport,
      status: state.status,
      mediaRoomId: state.mediaRoomId,
      sessionId: state.sessionId,
      peerCount: state.peers?.length || 0
    });
  }

  function notifyVoiceConnected(state: SfuCallState) {
    if (state.status !== "connected" || !state.mediaRoomId || !state.media || !state.sessionId) return;
    if (connectedSessionRef.current === state.sessionId) return;
    connectedSessionRef.current = state.sessionId;
    latestInput.current.onVoiceConnected?.(state.mediaRoomId, state.media);
  }

  function enforceAudioPolicy(state: SfuCallState) {
    const latest = latestInput.current;
    const held = Boolean(state.mediaRoomId && latest.heldMediaRoomIds?.[state.mediaRoomId]);
    const expected = mediaWithVoicePreferences(state.media || {}, latest.voicePreferences);
    const audioBlocked = latest.voicePreferences.muted || latest.voicePreferences.deafened || latest.audioSuspended || held;
    const processingChanged = JSON.stringify(state.media?.voice || {}) !== JSON.stringify(expected.voice || {});
    if (audioBlocked || processingChanged) for (const track of state.localStream?.getAudioTracks() || []) track.enabled = false;
  }

  function activeRoomState() {
    if (sfuState.mediaRoomId === activeRoomRef.current?.id) return sfuState;
    if (meshState.mediaRoomId === activeRoomRef.current?.id) return meshState;
    return null;
  }

  function localCameraTrack(state: SfuCallState) {
    if (!state.localStream) return undefined;
    const tracks = state.localStream.getVideoTracks();
    if (!tracks.length) return undefined;
    const mediaTracks = state.localMediaTracks;
    if (mediaTracks) {
      const cameraTrack = tracks.find((track, index) => mediaTrackRole(track, index, mediaTracks) === "camera");
      if (cameraTrack) return cameraTrack;
    }
    return tracks.find((track) => !track.label.toLowerCase().includes("screen")) || tracks[0];
  }

  function isFacingModeSwappable(state: SfuCallState) {
    return Boolean(state.media?.video && canSwapCamera(state.localStream, input.mediaDeviceController));
  }

  const pendingState = useMemo<SfuCallState | undefined>(() => pendingCall && {
    status: "connecting", mediaRoomId: pendingCall.roomId, media: pendingCall.media, remoteStreams: []
  }, [pendingCall]);

  function activeCallState() {
    if (sfuState.mediaRoomId) return sfuState;
    if (pendingState) return pendingState;
    if (meshState.mediaRoomId) return meshState;
    return sfuState.status !== "unavailable" ? sfuState : meshState;
  }
  const roomCallState = activeCallState();
  const currentCallRef = useRef(roomCallState);
  currentCallRef.current = roomCallState;
  const diagnosticPeers = useCallback(() => [...(sfuRef.current?.diagnosticsPeers?.() || []), ...(meshRef.current?.diagnosticsPeers?.() || [])], []);
  const quality = useCallQuality(roomCallState.status === "connected" || roomCallState.status === "connecting", diagnosticPeers, roomCallState.sessionId || roomCallState.mediaRoomId);
  useEffect(() => {
    if (roomCallState.status !== "connected" || !roomCallState.mediaRoomId) return;
    const refresh = () => {
      const current = currentCallRef.current;
      if (current.status === "connected" && current.mediaRoomId && current.media && activeRoomRef.current?.id === current.mediaRoomId) latestInput.current.onVoiceConnected?.(current.mediaRoomId, current.media);
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("pagehide", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("pagehide", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [roomCallState.status, roomCallState.mediaRoomId]);

  function captureSettings(room: MediaRoom, media: CallMediaSettings) {
    const preferences = latestInput.current.voicePreferences;
    return mediaWithVoicePreferences({ ...media, audio: media.audio !== false && !preferences.muted && !preferences.deafened && !latestInput.current.audioSuspended, video: Boolean(media.video && room.allowsVideo !== false), screen: Boolean(media.screen) }, preferences);
  }

  function meshParticipantFromToken(token: EphemeralToken): MeshRoomParticipant | undefined {
    const payload = token.payload || {};
    if (typeof payload.roomId !== "string" || payload.roomId !== activeCallState().mediaRoomId) return undefined;
    if (typeof payload.clientId !== "string" || typeof payload.callPubkey !== "string") return undefined;
    return {
      clientId: payload.clientId,
      roomId: payload.roomId,
      name: typeof payload.name === "string" ? payload.name : token.ownerName,
      avatar: typeof payload.avatar === "string" ? payload.avatar : token.ownerName.slice(0, 1).toUpperCase(),
      peerId: typeof payload.peerId === "string" ? payload.peerId : undefined,
      peerAddress: typeof payload.peerAddress === "string" ? payload.peerAddress : undefined,
      callPubkey: payload.callPubkey,
      media: payload.media && typeof payload.media === "object" ? payload.media as CallMediaSettings : undefined,
      mediaTracks: Array.isArray(payload.mediaTracks) ? payload.mediaTracks as MeshRoomParticipant["mediaTracks"] : undefined
    };
  }

  useEffect(() => {
    if (!bridge) {
      return undefined;
    }
    let disposed = false;
    let disposeControllers = () => {};
    void Promise.resolve(bridge.getCallPublicKey?.()).then((callPubkey) => {
      if (disposed) return;
      const profile = {
        id: clientId,
        name: actorName,
        avatar: actorProfileAvatar,
        ...(callPubkey ? { callPubkey } : {})
      };
      let route: RoomCallRoute | undefined;
      const capture = (topology: RoomCallTopology) => (media: CallMediaSettings) => captureLocalMedia(media, {
        screenTrack: route?.screenTrack(topology),
        onCameraError: (message, errorName) => logVoiceError(message, errorName ? `capture:${errorName}` : "capture-camera"),
        onScreenError: (message, errorName) => logVoiceError(message, errorName ? `capture:${errorName}` : "capture-screen"),
        mediaDeviceController: input.mediaDeviceController
      });
      const sfu = new SfuCallController({
        roomId: input.roomName,
        profile,
        skipLegacySignalSigning: true,
        getPeer: () => bridge.getMediaPeer?.(),
        getPeerAddress: () => bridge.getMediaPeerAddress?.(),
        createPeer: bridge.createMediaPeer,
        mediaDeviceController: input.mediaDeviceController,
        captureLocalMedia: capture("sfu"),
        sendSignal: (targetClientId, targetPeerId, signal, auth) => {
          return bridge.sendPeerSignal?.(targetClientId, targetPeerId, signal, auth) ?? false;
        },
        onState: (state) => {
          enforceAudioPolicy(state);
          logVoiceState("sfu", state);
          setSfuState(state);
          route?.relayState(state);
          notifyVoiceConnected(state);
        },
        onError: logVoiceError
      });
      const mesh = new MeshRoomCallController({
        roomId: input.roomName,
        profile,
        skipLegacySignalSigning: true,
        getPeer: () => bridge.getMediaPeer?.(),
        getPeerAddress: () => bridge.getMediaPeerAddress?.(),
        createPeer: bridge.createMediaPeer,
        mediaDeviceController: input.mediaDeviceController,
        captureLocalMedia: capture("mesh"),
        onDirectCallRequested: ({ mediaRoomId }) => route?.requestDirect(mediaRoomId),
        sendSignal: (targetClientId, targetPeerId, signal, auth) => {
          return bridge.sendPeerSignal?.(targetClientId, targetPeerId, signal, auth) ?? false;
        },
        onState: (state) => {
          enforceAudioPolicy(state);
          logVoiceState("p2p", state);
          setMeshState(state);
          route?.directState(state);
          notifyVoiceConnected(state);
        },
        onError: logVoiceError
      });
      const roomCallRoute = createRoomCallRoute({
        ownSfu: () => bridge.getRelaySfuInfo?.(),
        openSfu: bridge.openRelaySfu && ((relayAddress) => bridge.openRelaySfu!(relayAddress)),
        closeSfu: bridge.closeRelaySfu && ((relayAddress) => bridge.closeRelaySfu!(relayAddress)),
        others: (roomId) => voiceTokensRef.current.flatMap(({ payload = {} }) => payload.roomId === roomId && payload.clientId !== clientId
          ? [{ sfuRelay: typeof payload.sfuRelay === "string" ? payload.sfuRelay : undefined }]
          : []),
        relay: sfu,
        direct: mesh,
        onPending: (call) => {
          if (pendingCallRef.current === call) return;
          pendingCallRef.current = call;
          setPendingCall(call);
        },
        onNotice: (message) => {
          setError("");
          setNotice(message);
        }
      });
      route = roomCallRoute;
      routeRef.current = roomCallRoute;
      sfuRef.current = sfu;
      meshRef.current = mesh;
      sfu.setRelaySfu(bridge.getRelaySfuInfo?.());

      const onCall = (call: PeerJsMediaConnection) => {
        if (mesh.handleMediaCall(call)) {
          return;
        }
        sfu.handleMediaCall(call);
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
      const unsubscribe = bridge.subscribeRelayMessage?.((message) => {
        if (!isRelayCallError(message) && mesh.handlePeerSignal(message)) return;
        sfu.handleRelayMessage(message);
      });
      disposeControllers = () => {
        unsubscribe?.();
        removeMediaPeerListener?.();
        removePeerCallListener(peer, onCall);
        voiceTokenRef.current?.release();
        voiceTokenRef.current = undefined;
        roomCallRoute.leave();
        mesh.destroy();
        sfu.destroy();
      };
    }).catch((error: unknown) => {
      if (!disposed) logVoiceError(friendlyError(error, "Could not load the call identity."));
    });

    return () => {
      disposed = true;
      disposeControllers();
      routeRef.current = undefined;
      meshRef.current = undefined;
      sfuRef.current = undefined;
      setMeshState({ status: "idle", remoteStreams: [] });
      setSfuState({ status: "unavailable", remoteStreams: [] });
    };
  }, [actorName, actorProfileAvatar, bridge, clientId, input.roomName]);

  useEffect(() => {
    const nextTokens = () => bridge?.getEphemeralTokens?.().filter((token) => token.kind === "media-room.join") || [];
    setVoiceTokens(nextTokens());
    return bridge?.subscribeEphemeralTokens?.((tokens) => {
      setVoiceTokens(tokens.filter((token) => token.kind === "media-room.join"));
    });
  }, [bridge, meshState.mediaRoomId, meshState.status, sfuState.mediaRoomId, sfuState.status]);

  useEffect(() => {
    meshRef.current?.setParticipants(voiceTokens.map(meshParticipantFromToken).filter((participant): participant is MeshRoomParticipant => Boolean(participant)));
  }, [voiceTokens, meshState.mediaRoomId, sfuState.mediaRoomId, pendingCall?.roomId]);

  useEffect(() => {
    if (activeRoomRef.current) routeRef.current?.follow(activeRoomRef.current.id);
  }, [voiceTokens, sfuState.status, sfuState.sfu?.relayAddress]);

  function claimVoiceToken(room: MediaRoom, media: CallMediaSettings) {
    const announcedMedia = publicCallMediaSettings(media);
    const meshParticipant = meshRef.current?.localParticipant(room.id, announcedMedia);
    const activeState = activeCallState();
    const held = Boolean(input.heldMediaRoomIds?.[room.id]);
    const payload = {
      roomId: room.id,
      media: announcedMedia,
      voiceStatus: {
        deafened: input.voicePreferences.deafened || held,
        muted: input.voicePreferences.muted || held
      },
      mediaTracks: activeState.mediaRoomId === room.id ? activeState.localMediaTracks : undefined,
      screenPreview: media.screen ? screenPreviewRef.current : undefined,
      transport: sfuState.mediaRoomId ? "sfu" : "mesh",
      // The others use this address to select the same SFU.
      sfuRelay: sfuState.mediaRoomId && sfuState.sfu?.enabled ? sfuState.sfu.relayAddress : undefined,
      ...(meshParticipant ? {
        clientId: meshParticipant.clientId,
        peerId: meshParticipant.peerId,
        peerAddress: meshParticipant.peerAddress,
        callPubkey: meshParticipant.callPubkey,
        name: meshParticipant.name,
        avatar: meshParticipant.avatar
      } : {})
    };
    if (voiceTokenRef.current?.token()?.scope === room.id) {
      voiceTokenRef.current.update(payload);
      return;
    }
    voiceTokenRef.current?.release();
    voiceTokenRef.current = bridge?.claimEphemeralToken?.({
      kind: "media-room.join",
      scope: room.id,
      payload
    });
  }

  function releaseVoiceToken() {
    voiceTokenRef.current?.release();
    voiceTokenRef.current = undefined;
  }

  function refreshVoiceToken() {
    const room = activeRoomRef.current;
    const state = activeCallState();
    if (!room || state.mediaRoomId !== room.id || state.status !== "connected" || !state.media) return;
    claimVoiceToken(room, state.media);
  }
  // A timer must publish the settings of the present render, not the settings from the start of the timer.
  const refreshVoiceTokenRef = useRef(refreshVoiceToken);
  refreshVoiceTokenRef.current = refreshVoiceToken;

  useEffect(() => {
    refreshVoiceToken();
  }, [input.heldMediaRoomIds, input.voicePreferences.deafened, input.voicePreferences.muted, meshState.status, meshState.media, meshState.mediaRoomId, sfuState.status, sfuState.media, sfuState.mediaRoomId, sfuState.sfu?.enabled, sfuState.sfu?.relayAddress]);

  // The others must not see a person in a call that ended.
  useEffect(() => {
    if (!roomCallState.mediaRoomId) releaseVoiceToken();
  }, [roomCallState.mediaRoomId]);

  useEffect(() => {
    const state = activeCallState();
    const room = activeRoomRef.current;
    if (state.status !== "connected" || !state.media?.screen || !state.localStream || !room || state.mediaRoomId !== room.id) {
      const hadPreview = Boolean(screenPreviewRef.current);
      screenPreviewRef.current = undefined;
      if (hadPreview && room && state.mediaRoomId === room.id && state.media) claimVoiceToken(room, state.media);
      return undefined;
    }
    const screenStream = mediaStreamForTrackRole(state.localStream, "screen", state.localMediaTracks);
    if (!screenStream) return undefined;
    return startScreenPreviewSnapshots(screenStream, (snapshot) => {
      screenPreviewRef.current = snapshot;
      refreshVoiceTokenRef.current();
    }, { intervalMs: 5_000, maxBytes: 24_000, maxWidth: 320, maxHeight: 180, quality: 0.38 });
  }, [meshState.status, meshState.localStream, meshState.localMediaTracks, meshState.media?.screen, meshState.mediaRoomId, sfuState.status, sfuState.localStream, sfuState.localMediaTracks, sfuState.media?.screen, sfuState.mediaRoomId]);

  const joinRoom = useCallback((room: MediaRoom, media: CallMediaSettings = { audio: true, video: false }) => {
    setError("");
    setNotice("");
    const nextMedia = captureSettings(room, media);
    const currentState = currentCallRef.current;
    if (currentState.mediaRoomId === room.id && (currentState.status === "connecting" || currentState.status === "connected")) {
      activeRoomRef.current = room;
      return true;
    }
    if (currentState.mediaRoomId && currentState.mediaRoomId !== room.id) releaseVoiceToken();
    if (!bridge) {
      logVoiceError("Voice media bridge is unavailable.");
      return false;
    }
    const route = routeRef.current;
    if (!bridge.getMediaPeer?.()?.id || !route) {
      logVoiceError("Voice is still connecting to signaling. Try joining again when the room is connected.");
      return false;
    }
    activeRoomRef.current = room;
    console.info("[mosh.voice] starting media connection", {
      roomName: input.roomName,
      roomId: room.id,
      peerId: bridge.getMediaPeer?.()?.id,
      peerAddress: bridge.getMediaPeerAddress?.()
    });
    route.join(room.id, nextMedia);
    return true;
  }, [bridge]);

  const updateRoomMedia = useCallback((room: MediaRoom, media: CallMediaSettings) => {
    setError("");
    const nextMedia = captureSettings(room, media);
    if (nextMedia.audio === false) for (const track of currentCallRef.current.localStream?.getAudioTracks() || []) track.enabled = false;
    if (!bridge) {
      return false;
    }
    const route = routeRef.current;
    // A call that changes its connection keeps the new settings until it can use them.
    const pending = pendingCallRef.current?.roomId === room.id;
    if (!route || (!pending && !bridge.getMediaPeer?.()?.id)) {
      logVoiceError("Voice is still connecting to signaling. Try again when the room is connected.");
      return false;
    }
    activeRoomRef.current = room;
    if (!route.updateMedia(room.id, nextMedia)) {
      releaseVoiceToken();
      route.join(room.id, nextMedia);
    }
    return true;
  }, [bridge]);

  useEffect(() => {
    const room = activeRoomRef.current;
    const current = currentCallRef.current;
    if (!room || current.status !== "connected" || current.mediaRoomId !== room.id) return;
    const held = Boolean(input.heldMediaRoomIds?.[room.id]);
    const audio = !input.voicePreferences.muted && !input.voicePreferences.deafened && !input.audioSuspended && !held;
    updateRoomMedia(room, { ...current.media, audio, video: !held && Boolean(current.media?.video), screen: !held && Boolean(current.media?.screen) });
  }, [input.voicePreferences, input.audioSuspended, input.heldMediaRoomIds, roomCallState.status, roomCallState.sessionId, updateRoomMedia]);

  const toggleCameraFacing = useCallback(async () => {
    const room = activeRoomRef.current;
    const state = activeRoomState();
    const roomId = room?.id;
    if (!roomId || !state || state.mediaRoomId !== roomId || !state.localStream) return false;
    const track = localCameraTrack(state);
    if (!track) return false;
    setError("");
    try {
      return await swapCameraFacing(state.localStream, input.mediaDeviceController);
    } catch (error) {
      const message = friendlyError(error, "Couldn't switch camera.");
      setError(message);
      return false;
    }
  }, [sfuState, meshState]);

  const leaveRoom = useCallback(() => {
    voiceTokenRef.current?.release();
    voiceTokenRef.current = undefined;
    activeRoomRef.current = undefined;
    setNotice("");
    routeRef.current?.leave();
  }, []);

  const watchScreenShare = useCallback((clientId: string) => {
    if (meshState.mediaRoomId) meshRef.current?.watchScreen(clientId);
  }, [meshState.mediaRoomId]);

  const stopWatchingScreenShare = useCallback((clientId: string) => {
    if (meshState.mediaRoomId) meshRef.current?.stopWatchingScreen(clientId);
  }, [meshState.mediaRoomId]);

  const roomState = activeRoomState();
  const retry = useCallback(() => {
    const room = activeRoomRef.current;
    if (!room) return false;
    const previous = currentCallRef.current.media;
    routeRef.current?.leave();
    currentCallRef.current = { status: "idle", remoteStreams: [] };
    return joinRoom(room, { audio: true, video: Boolean(previous?.video), screen: false });
  }, [joinRoom]);

  // Soundboard: mixes a clip into this member's outgoing call audio. False when not in a call.
  const playSoundClip = useCallback(async (audio: ArrayBuffer, volume = 0.8) => {
    const call = (routeRef.current?.topology() === "sfu" ? sfuRef.current : meshRef.current) as unknown as { playClip?: (audio: ArrayBuffer, options?: { volume?: number }) => Promise<boolean> } | undefined;
    if (!call?.playClip) return false;
    return call.playClip(audio, { volume });
  }, []);

  return {
    error,
    notice,
    playSoundClip,
    quality,
    retry,
    sfu: roomCallState,
    voiceTokens,
    joinRoom,
    updateRoomMedia,
    leaveRoom,
    watchScreenShare,
    stopWatchingScreenShare,
    toggleCameraFacing,
    canSwapCamera: Boolean(roomState && isFacingModeSwappable(roomState))
  };
}

export type ChatMediaRooms = ReturnType<typeof useChatMediaRooms>;
