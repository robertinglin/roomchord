import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useChatMediaRooms } from "./useChatMediaRooms";
import { defaultVoicePreferences } from "./localVoicePreferences";
const mock = vi.hoisted(() => ({ meshOptions: undefined as any, sfuOptions: undefined as any, start: vi.fn(), update: vi.fn(), end: vi.fn() }));
vi.mock("@mtngg/sdk/browser/meshRoomCalls", () => ({ MeshRoomCallController: class {
  constructor(options: any) { mock.meshOptions = options; }
  start = mock.start; updateMedia = mock.update; end = mock.end;
  setParticipants() {} destroy() {} handlePeerSignal() {} handleMediaCall() { return false; }
  localParticipant() { return { clientId: "alice-client", callPubkey: "pubkey" }; }
  diagnosticsPeers() { return []; }
} }));
vi.mock("@mtngg/sdk/browser/sfuCalls", () => ({ SfuCallController: class {
  constructor(options: any) { mock.sfuOptions = options; }
  setRelaySfu() {} end() {} destroy() {} handleRelayMessage() {} handleMediaCall() {}
  diagnosticsPeers() { return []; }
} }));
const room = { id: "voice-1", name: "Lounge", allowsVideo: true } as any;
function fixture() {
  const peer = { id: "peer-1", on: vi.fn(), off: vi.fn() };
  const onVoiceConnected = vi.fn();
  const input = {
    roomName: "room-1", voicePreferences: defaultVoicePreferences(), onVoiceConnected,
    live: { actor: { memberId: "alice", displayName: "Alice" }, media: { clientId: "alice-client", getCallPublicKey: () => "pubkey", getMediaPeer: () => peer, sendPeerSignal: () => true, subscribeRelayMessage: () => () => {}, getEphemeralTokens: () => [] } }
  } as any;
  return { input, peer, onVoiceConnected };
}
beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); vi.spyOn(console, "info").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
it("refuses joins before controller/signaling readiness and preserves mute and processing choices when ready", async () => {
  const f = fixture();
  f.input.voicePreferences = { ...defaultVoicePreferences(), muted: true, pushToTalk: true };
  const hook = renderHook(() => useChatMediaRooms(f.input));
  act(() => { expect(hook.result.current.joinRoom(room)).toBe(false); });
  expect(mock.start).not.toHaveBeenCalled();
  await act(async () => { await Promise.resolve(); });
  act(() => { expect(hook.result.current.joinRoom(room, { audio: true, video: true })).toBe(true); });
  expect(mock.start).toHaveBeenCalledWith(expect.objectContaining({ audio: false, video: true, voice: expect.objectContaining({ inputMode: "ptt" }) }), "voice-1");
  f.peer.id = "";
  act(() => { expect(hook.result.current.joinRoom(room)).toBe(false); });
  expect(mock.start).toHaveBeenCalledTimes(1);
});
it("refreshes recovery evidence throughout a long call and stops refreshing after explicit leave", async () => {
  const f = fixture();
  const hook = renderHook(() => useChatMediaRooms(f.input));
  await act(async () => { await Promise.resolve(); });
  act(() => { hook.result.current.joinRoom(room); mock.meshOptions.onState({ status: "connected", sessionId: "session-1", mediaRoomId: room.id, media: { audio: true, video: false }, remoteStreams: [] }); });
  expect(f.onVoiceConnected).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(10 * 60_000); });
  expect(f.onVoiceConnected).toHaveBeenCalledTimes(21);
  act(() => { hook.result.current.leaveRoom(); });
  await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
  expect(f.onVoiceConnected).toHaveBeenCalledTimes(21);
});
it("synchronizes global mute, processing and settings suspension without changing rooms or clearing holds", async () => {
  const f = fixture();
  const hook = renderHook(() => useChatMediaRooms(f.input));
  await act(async () => { await Promise.resolve(); });
  const track = { enabled: true };
  const stream = { getAudioTracks: () => [track], getVideoTracks: () => [], getTracks: () => [] } as unknown as MediaStream;
  const connected = { status: "connected", sessionId: "s1", mediaRoomId: room.id, media: { audio: true, video: false }, localStream: stream, remoteStreams: [] };
  act(() => { hook.result.current.joinRoom(room); mock.meshOptions.onState(connected); });
  mock.update.mockClear();
  f.input = { ...f.input, voicePreferences: { ...f.input.voicePreferences, muted: true, pushToTalk: true } };
  hook.rerender();
  expect(track.enabled).toBe(false);
  expect(mock.update).toHaveBeenLastCalledWith(expect.objectContaining({ audio: false, voice: expect.objectContaining({ inputMode: "ptt" }) }));
  f.input = { ...f.input, voicePreferences: { ...f.input.voicePreferences, muted: false }, audioSuspended: true };
  hook.rerender();
  expect(mock.update).toHaveBeenLastCalledWith(expect.objectContaining({ audio: false }));
  f.input = { ...f.input, audioSuspended: false, heldMediaRoomIds: { [room.id]: true } };
  hook.rerender();
  expect(mock.update).toHaveBeenLastCalledWith(expect.objectContaining({ audio: false, video: false, screen: false }));
  expect(mock.start).toHaveBeenCalledTimes(1);
});
