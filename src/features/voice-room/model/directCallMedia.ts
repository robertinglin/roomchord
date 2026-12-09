import type { DirectCallState, SfuCallState } from "@mtngg/sdk/browser/types";

export type DirectStreamCache = Map<string, { tracks: MediaStreamTrack[]; stream: MediaStream }>;

function usableTracks(stream: MediaStream | null | undefined, kind: "audio" | "video") {
  return (kind === "audio" ? stream?.getAudioTracks() : stream?.getVideoTracks())?.filter((track) => track.readyState !== "ended") || [];
}

/** Adapt both native direct media legs and the legacy mesh projection to the room view. */
export function directCallMediaState(call: DirectCallState, cache: DirectStreamCache): SfuCallState {
  const state: SfuCallState = {
    ...call.room,
    status: call.status === "connected" ? "connected" : ["idle", "unavailable", "no-answer"].includes(call.status) ? "idle" : "connecting",
    mediaRoomId: call.directRoomId,
    sessionId: call.sessionId,
    media: call.media || call.room?.media,
    localStream: call.localStream || call.room?.localStream,
    localMediaTracks: call.localMediaTracks || call.room?.localMediaTracks,
    remoteStreams: [...(call.room?.remoteStreams || [])],
    remoteScreenStreams: [...(call.room?.remoteScreenStreams || [])],
    peers: [...(call.room?.peers || [])]
  };
  const activeIds = new Set<string>();
  for (const participant of call.remoteParticipants || []) {
    const id = participant.clientId;
    activeIds.add(id);
    const audio = usableTracks(participant.streams.audio, "audio");
    const camera = usableTracks(participant.streams.camera, "video");
    const screen = usableTracks(participant.streams.screen, "video");
    const tracks = [...new Set([...audio, ...camera])];
    const media = { audio: audio.some((track) => track.enabled !== false), video: camera.some((track) => track.enabled !== false), screen: screen.some((track) => track.enabled !== false) };
    let cached = cache.get(id);
    if (tracks.length) {
      if (!cached || cached.tracks.length !== tracks.length || cached.tracks.some((track, index) => track !== tracks[index])) {
        cached = { tracks, stream: new MediaStream(tracks) };
        cache.set(id, cached);
      }
      state.remoteStreams = state.remoteStreams.filter((remote) => remote.clientId !== id);
      state.remoteStreams.push({ clientId: id, name: participant.name, avatar: participant.avatar, stream: cached.stream, media });
    }
    if (screen.length && participant.streams.screen) {
      state.remoteScreenStreams = state.remoteScreenStreams!.filter((remote) => remote.clientId !== id);
      state.remoteScreenStreams.push({ clientId: id, name: participant.name, avatar: participant.avatar, stream: participant.streams.screen, media });
    }
    if (!state.peers!.some((peer) => peer.clientId === id)) state.peers!.push({ clientId: id, name: participant.name, avatar: participant.avatar, phase: participant.state === "streaming" ? "streaming" : "media-pending", sinceMs: 0 });
  }
  for (const id of cache.keys()) if (!activeIds.has(id)) cache.delete(id);
  return state;
}
