import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RelaySfuInfo } from "@mtngg/sdk/browser/types";
import { useChatMediaRooms } from "./useChatMediaRooms";
import { defaultVoicePreferences } from "./localVoicePreferences";

const calls = vi.hoisted(() => ({ relay: undefined as any, direct: undefined as any, preview: undefined as any }));

vi.mock("@mtngg/sdk/browser/meshRoomCalls", () => ({ MeshRoomCallController: class {
  options: any;
  start = vi.fn((media: any, mediaRoomId: string) => this.options.onState({ status: "connected", sessionId: "direct-1", mediaRoomId, media, remoteStreams: [] }));
  updateMedia = vi.fn();
  end = vi.fn(() => this.options.onState({ status: "idle", remoteStreams: [] }));
  playClip = vi.fn(async () => true);
  handlePeerSignal = vi.fn(() => false);
  constructor(options: any) { this.options = options; calls.direct = this; }
  setParticipants() {} destroy() {} handleMediaCall() { return false; }
  localParticipant() { return { clientId: "alice-client", callPubkey: "pubkey" }; }
  diagnosticsPeers() { return []; }
} }));

vi.mock("@mtngg/sdk/browser/sfuCalls", () => ({ SfuCallController: class {
  options: any;
  sfu: any;
  chosen: any;
  start = vi.fn((media: any, mediaRoomId: string) => this.options.onState({ status: "connected", sessionId: "relay-1", mediaRoomId, media, sfu: this.chosen || this.sfu, remoteStreams: [] }));
  updateMedia = vi.fn();
  end = vi.fn(() => this.options.onState({ status: "idle", sfu: this.sfu, remoteStreams: [] }));
  playClip = vi.fn(async () => false);
  handleRelayMessage = vi.fn();
  useRelaySfu = vi.fn((sfu: any) => { this.chosen = sfu; });
  constructor(options: any) { this.options = options; calls.relay = this; }
  setRelaySfu(sfu: any) { this.sfu = sfu; }
  destroy() {} handleMediaCall() {}
  diagnosticsPeers() { return []; }
} }));

vi.mock("@mtngg/sdk/browser/mediaCapture", async (original) => ({
  ...await original<object>(),
  mediaStreamForTrackRole: () => ({}),
  startScreenPreviewSnapshots: (_stream: unknown, publish: (snapshot: unknown) => void) => {
    calls.preview = publish;
    return () => {};
  }
}));

const room = { id: "voice-1", name: "Lounge", allowsVideo: true } as any;
const sfuOf = (name: string): RelaySfuInfo => ({
  enabled: true, relayAddress: `wss://${name}.example`, peerId: `sfu:${name}`, relayClientPublicKey: `key-${name}`
} as RelaySfuInfo);
const bobIn = (sfuRelay?: string) => ({
  kind: "media-room.join", scope: room.id, ownerName: "Bob",
  payload: { roomId: room.id, clientId: "bob-client", callPubkey: "bob-key", sfuRelay }
});

/** Renders the hook on a relay with the SFU `own`. `published` is the call token that the others see now. */
async function person(own?: RelaySfuInfo, others: unknown[] = []) {
  let published: any;
  let onMessage: (message: unknown) => void = () => {};
  const media = {
    clientId: "alice-client",
    getCallPublicKey: () => "pubkey",
    getMediaPeer: () => ({ id: "peer-1", on: vi.fn(), off: vi.fn() }),
    sendPeerSignal: () => true,
    subscribeRelayMessage: (listener: typeof onMessage) => { onMessage = listener; return () => {}; },
    getRelaySfuInfo: () => own,
    openRelaySfu: vi.fn(async (address?: string) => address === sfuOf("b").relayAddress ? sfuOf("b") : undefined),
    closeRelaySfu: vi.fn(async () => {}),
    getEphemeralTokens: () => others,
    claimEphemeralToken: ({ scope, payload }: any) => {
      published = payload;
      return { token: () => ({ scope }), update: (next: any) => { published = next; }, release: () => { published = undefined; } };
    }
  };
  const input = {
    roomName: "room-1", voicePreferences: defaultVoicePreferences(),
    live: { actor: { memberId: "alice", displayName: "Alice" }, media }
  } as any;
  const hook = renderHook((props: any) => useChatMediaRooms(props), { initialProps: input });
  await act(async () => { await Promise.resolve(); });
  return {
    hook, input, media,
    call: () => hook.result.current,
    published: () => published,
    message: (message: unknown) => act(() => onMessage(message)),
    join: () => act(async () => { expect(hook.result.current.joinRoom(room)).toBe(true); await vi.advanceTimersByTimeAsync(0); }),
    relayState: (state: object) => act(() => calls.relay.options.onState({ remoteStreams: [], ...state })),
    directState: (state: object) => act(() => calls.direct.options.onState({ remoteStreams: [], ...state })),
    wait: (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); })
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it.each([
  ["a relay with a different SFU", sfuOf("a")],
  ["a relay without an SFU", undefined]
])("joins the SFU of the others from %s", async (_name, own) => {
  const alice = await person(own, [bobIn(sfuOf("b").relayAddress)]);
  await alice.join();
  expect(calls.relay.useRelaySfu).toHaveBeenLastCalledWith(sfuOf("b"));
  expect(calls.relay.start).toHaveBeenCalledTimes(1);
  expect(calls.direct.start).not.toHaveBeenCalled();
  expect(alice.published()).toMatchObject({ transport: "sfu", sfuRelay: sfuOf("b").relayAddress });
});

it("joins a direct call when this device cannot reach the SFU of the others", async () => {
  const alice = await person(sfuOf("a"), [bobIn("wss://c.example")]);
  await alice.join();
  expect(calls.relay.start).not.toHaveBeenCalled();
  expect(calls.direct.start).toHaveBeenCalledTimes(1);
  expect(alice.published()).toMatchObject({ transport: "mesh" });
  expect(alice.published().sfuRelay).toBeUndefined();
});

it("stays in the room during a lost SFU and continues with a direct call and a notice", async () => {
  const alice = await person(sfuOf("a"));
  await alice.join();
  await alice.relayState({ status: "unavailable" });
  expect(alice.call().sfu).toMatchObject({ status: "connecting", mediaRoomId: room.id });
  expect(alice.published()).toBeDefined();
  await alice.wait(8_100);
  expect(calls.direct.start).toHaveBeenCalledTimes(1);
  expect(alice.call().sfu).toMatchObject({ status: "connected", mediaRoomId: room.id });
  expect(alice.call().notice).toBe("Switched to direct connection after relay loss.");
  expect(alice.call().error).toBe("");
  expect(alice.published()).toMatchObject({ transport: "mesh" });
});

it("changes to a direct call when another person asks for one", async () => {
  const alice = await person(sfuOf("a"), [bobIn()]);
  await alice.join();
  await act(async () => { calls.direct.options.onDirectCallRequested({ clientId: "bob-client", mediaRoomId: room.id }); });
  expect(calls.direct.start).toHaveBeenCalledTimes(1);
  expect(alice.published()).toMatchObject({ transport: "mesh" });
});

it("plays a sound clip in the call that is active", async () => {
  const alice = await person();
  alice.media.openRelaySfu.mockResolvedValue(undefined);
  await alice.join();
  await expect(alice.call().playSoundClip(new ArrayBuffer(1))).resolves.toBe(true);
  expect(calls.direct.playClip).toHaveBeenCalledTimes(1);
});

it("keeps a mute published while the screen preview updates", async () => {
  const alice = await person(sfuOf("a"));
  await alice.join();
  const shared = { status: "connected", sessionId: "relay-1", mediaRoomId: room.id, sfu: sfuOf("a"), localStream: { getAudioTracks: () => [], getVideoTracks: () => [], getTracks: () => [] } };
  await alice.relayState({ ...shared, media: { audio: true, screen: true } });
  await alice.relayState({ ...shared, media: { audio: false, screen: true } });
  expect(alice.published().media).toMatchObject({ audio: false });
  act(() => calls.preview({ dataUrl: "data:image/jpeg;base64,AA==" }));
  expect(alice.published()).toMatchObject({ media: { audio: false, screen: true }, screenPreview: { dataUrl: "data:image/jpeg;base64,AA==" } });
});

it("does not show the person in a call that ended with a failure", async () => {
  const alice = await person();
  alice.media.openRelaySfu.mockResolvedValue(undefined);
  await alice.join();
  expect(alice.published()).toBeDefined();
  await alice.directState({ status: "idle" });
  expect(alice.published()).toBeUndefined();
});

it("gives an error about a signal to the SFU only to the relay call", async () => {
  const alice = await person(sfuOf("a"));
  const error = { type: "client/peer-signal.error", targetClientId: "sfu:a" };
  await alice.message(error);
  expect(calls.direct.handlePeerSignal).not.toHaveBeenCalled();
  expect(calls.relay.handleRelayMessage).toHaveBeenCalledWith(error);
});
