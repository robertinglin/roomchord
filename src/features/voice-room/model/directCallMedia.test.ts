import { afterEach, expect, it, vi } from "vitest";
import { directCallMediaState } from "./directCallMedia";
import { remoteRoomAudioStreams, roomParticipants, screenShareStream } from "./voiceParticipants";
import { defaultVoicePreferences } from "@entities/chat/model/localVoicePreferences";
class TestStream {
  constructor(readonly tracks: MediaStreamTrack[] = []) {}
  getTracks() { return this.tracks; }
  getAudioTracks() { return this.tracks.filter((track) => track.kind === "audio"); }
  getVideoTracks() { return this.tracks.filter((track) => track.kind === "video"); }
}
afterEach(() => vi.unstubAllGlobals());
it("projects native direct group audio, camera and screen legs and keeps stream identity stable", () => {
  vi.stubGlobal("MediaStream", TestStream);
  const audio = { kind: "audio", enabled: true, readyState: "live" } as MediaStreamTrack;
  const camera = { kind: "video", enabled: true, readyState: "live" } as MediaStreamTrack;
  const screen = { kind: "video", enabled: true, readyState: "live" } as MediaStreamTrack;
  const screenStream = new TestStream([screen]);
  const call = { status: "connected", directRoomId: "direct-1", remoteParticipants: [{ clientId: "bob-client", name: "Bob", avatar: "B", state: "streaming", streams: { audio: new TestStream([audio]), camera: new TestStream([camera]), screen: screenStream } }], room: { status: "connected", remoteStreams: [] } } as any;
  const cache = new Map();
  const first = directCallMediaState(call, cache);
  const second = directCallMediaState({ ...call }, cache);
  expect(second.remoteStreams[0].stream).toBe(first.remoteStreams[0].stream);
  expect(first.remoteStreams[0].stream.getTracks()).toEqual([audio, camera]);
  expect(first.remoteScreenStreams![0].stream).toBe(screenStream);
  const props = { actorId: "alice-client", actorName: "Alice", joinedRoomId: "direct-1", room: { id: "direct-1", name: "Group" }, sfu: first, voiceTokens: [], voicePreferences: defaultVoicePreferences(), memberIdForClientId: (id: string) => id === "bob-client" ? "bob" : "alice", participantVolumes: { bob: 0.3 } } as any;
  expect(remoteRoomAudioStreams(props)).toEqual([expect.objectContaining({ volume: 0.3, stream: first.remoteStreams[0].stream })]);
  const participant = roomParticipants(props).find((item) => item.memberId === "bob")!;
  expect(screenShareStream(participant)).toBe(screenStream);
  expect(remoteRoomAudioStreams({ ...props, mutedVoiceParticipantIds: { bob: true } })).toEqual([]);
});
