import type { CallMediaSettings, RelaySfuInfo, SfuCallState } from "@mtngg/sdk/browser/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoomCallRoute, type RoomCallRoute } from "./roomCallRoute";

const OWN = "relay-a";
const OTHER = "relay-b";
const VOICE = { audio: true, video: false, screen: false };

const sfuOf = (relayAddress: string): RelaySfuInfo => ({
  enabled: true, relayAddress, peerId: `${relayAddress}-peer`, relayClientPublicKey: `${relayAddress}-key`
}) as RelaySfuInfo;

class Track {
  readyState = "live";
  kind = "video";
  label = "screen:0:0";
  copies: Track[] = [];
  clone() { const copy = new Track(); this.copies.push(copy); return copy; }
  stop() { this.readyState = "ended"; }
  addEventListener() { /* no test ends the screen in the browser */ }
}

function sharedScreen() {
  const track = new Track();
  const state = {
    media: { ...VOICE, screen: true },
    localStream: { getVideoTracks: () => [track] },
    localMediaTracks: [{ trackId: undefined, kind: "video", role: "screen" }]
  } as unknown as Partial<SfuCallState>;
  return { track, state };
}

/** Both controllers report their states as the controllers of the SDK do. */
function device(options: { own?: RelaySfuInfo; others?: { sfuRelay?: string }[]; reachable?: string[]; openSfu?: false } = {}) {
  let own = "own" in options ? options.own : sfuOf(OWN);
  let selected: RelaySfuInfo | undefined;
  let relayRoom: string | undefined;
  let relayMedia: CallMediaSettings | undefined;
  const others = options.others || [];
  const pending: ({ roomId: string; media: CallMediaSettings } | undefined)[] = [];
  const screens: unknown[] = [];
  const onNotice = vi.fn();
  const relayEmit = (state: Partial<SfuCallState> & Pick<SfuCallState, "status">) =>
    route.relayState({ remoteStreams: [], sfu: selected || own, ...state } as SfuCallState);
  const directEmit = (state: Partial<SfuCallState> & Pick<SfuCallState, "status">) =>
    route.directState({ remoteStreams: [], ...state } as SfuCallState);
  const relay = {
    start: vi.fn((media: CallMediaSettings, roomId: string) => {
      relayRoom = roomId;
      relayMedia = media;
      relayEmit({ status: "idle" });
      relayEmit({ status: "connecting", mediaRoomId: roomId, media });
      screens.push(route.screenTrack("sfu"));
    }),
    updateMedia: vi.fn(),
    end: vi.fn(() => { relayRoom = undefined; relayEmit({ status: "idle" }); }),
    setRelaySfu: vi.fn(),
    useRelaySfu: vi.fn((sfu?: RelaySfuInfo) => { selected = sfu; })
  };
  const direct = {
    start: vi.fn((media: CallMediaSettings, roomId: string) => {
      directEmit({ status: "connecting", mediaRoomId: roomId, media });
      screens.push(route.screenTrack("mesh"));
    }),
    updateMedia: vi.fn(),
    end: vi.fn(() => directEmit({ status: "idle" }))
  };
  const route: RoomCallRoute = createRoomCallRoute({
    ownSfu: () => own,
    openSfu: options.openSfu === false ? undefined : async (address) => (options.reachable || []).includes(address!) ? sfuOf(address!) : undefined,
    closeSfu: async () => undefined,
    others: () => others,
    relay,
    direct,
    onPending: (call) => pending.push(call),
    onNotice
  });
  return {
    route, relay, direct, others, screens, onNotice,
    pending: () => pending.at(-1),
    async join(media: CallMediaSettings = VOICE) { route.join("lobby", media); await vi.advanceTimersByTimeAsync(0); },
    relayConnected: (state: Partial<SfuCallState> = {}) => relayEmit({ status: "connected", mediaRoomId: relayRoom, media: relayMedia, ...state }),
    directConnected: () => directEmit({ status: "connected", mediaRoomId: "lobby", media: direct.start.mock.calls.at(-1)![0] }),
    relayFailed: () => relayEmit({ status: "idle" }),
    directFailed: () => directEmit({ status: "idle" }),
    relayLost() { own = undefined; selected = undefined; relayEmit({ status: "unavailable", sfu: undefined }); },
    relayReturned() { own = sfuOf(OWN); relayEmit({ status: "idle" }); }
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("the start of a room call", () => {
  it("uses the SFU of the own relay when nobody else is in the call", async () => {
    const own = device();
    await own.join();
    expect(own.relay.start).toHaveBeenCalledExactlyOnceWith(VOICE, "lobby");
    expect(own.direct.start).not.toHaveBeenCalled();
    own.relayConnected();
    expect(own.route.topology()).toBe("sfu");
    expect(own.pending()).toBeUndefined();
  });

  it("uses the SFU that the others in the call use", async () => {
    const own = device({ others: [{ sfuRelay: OTHER }], reachable: [OTHER] });
    await own.join();
    expect(own.relay.useRelaySfu).toHaveBeenLastCalledWith(expect.objectContaining({ relayAddress: OTHER }));
    expect(own.relay.start).toHaveBeenCalledOnce();
    expect(own.direct.start).not.toHaveBeenCalled();
  });

  it("starts a direct call when it cannot reach the SFU of the others", async () => {
    const own = device({ others: [{ sfuRelay: OTHER }] });
    own.route.join("lobby", VOICE);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(own.relay.start).not.toHaveBeenCalled();
    expect(own.direct.start).toHaveBeenCalledExactlyOnceWith(VOICE, "lobby");
  });

  it("starts a direct call in the same step when no SFU can exist", () => {
    const own = device({ own: undefined, openSfu: false });
    own.route.join("lobby", VOICE);
    expect(own.direct.start).toHaveBeenCalledExactlyOnceWith(VOICE, "lobby");
  });

  it("starts nothing when the person leaves before the SFU is selected", async () => {
    const own = device();
    own.route.join("lobby", VOICE);
    expect(own.pending()).toEqual({ roomId: "lobby", media: VOICE });
    own.route.leave();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(own.relay.start).not.toHaveBeenCalled();
    expect(own.direct.start).not.toHaveBeenCalled();
    expect(own.pending()).toBeUndefined();
  });

  it("uses the settings that the person changed while the SFU was selected", async () => {
    const own = device();
    own.route.join("lobby", VOICE);
    expect(own.route.updateMedia("lobby", { ...VOICE, audio: false })).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(own.relay.start).toHaveBeenCalledExactlyOnceWith({ ...VOICE, audio: false }, "lobby");
  });
});

describe("a lost SFU", () => {
  async function inRelayCall(state?: Partial<SfuCallState>, media?: CallMediaSettings) {
    const own = device();
    await own.join(media);
    own.relayConnected(state);
    return own;
  }

  it("changes the call to direct connections after 8 seconds", async () => {
    const own = await inRelayCall();
    own.relayLost();
    expect(own.pending()).toEqual({ roomId: "lobby", media: VOICE });
    await vi.advanceTimersByTimeAsync(7_999);
    expect(own.direct.start).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(own.direct.start).toHaveBeenCalledOnce();
    own.directConnected();
    expect(own.onNotice).toHaveBeenCalledExactlyOnceWith("Switched to direct connection after relay loss.");
    expect(own.route.topology()).toBe("mesh");
    expect(own.pending()).toBeUndefined();
  });

  it("continues the call on the SFU when it returns in time", async () => {
    const own = await inRelayCall();
    own.relayLost();
    await vi.advanceTimersByTimeAsync(3_000);
    own.route.updateMedia("lobby", { ...VOICE, audio: false });
    own.relayReturned();
    expect(own.relay.start).toHaveBeenCalledTimes(2);
    expect(own.relay.start).toHaveBeenLastCalledWith({ ...VOICE, audio: false }, "lobby");
    own.relayConnected();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(own.relay.start).toHaveBeenCalledTimes(2);
    expect(own.direct.start).not.toHaveBeenCalled();
    expect(own.onNotice).not.toHaveBeenCalled();
  });

  it("changes to direct connections when the call fails on the returned SFU", async () => {
    const own = await inRelayCall();
    own.relayLost();
    await vi.advanceTimersByTimeAsync(3_000);
    own.relayReturned();
    own.relayFailed();
    expect(own.relay.start).toHaveBeenCalledTimes(2);
    expect(own.pending()).toEqual({ roomId: "lobby", media: VOICE });
    await vi.advanceTimersByTimeAsync(8_000);
    expect(own.direct.start).toHaveBeenCalledOnce();
  });

  it("continues the screen share on the returned SFU without a new question", async () => {
    const screen = sharedScreen();
    const own = await inRelayCall(screen.state, { ...VOICE, screen: true });
    const [kept] = screen.track.copies;
    own.relayLost();
    screen.track.stop();
    own.relayReturned();
    expect(own.relay.start).toHaveBeenLastCalledWith({ ...VOICE, screen: true }, "lobby");
    expect(own.screens.at(-1)).toBe(kept);
    expect(kept.readyState).toBe("live");
  });

  it("continues the screen share in the direct call", async () => {
    const screen = sharedScreen();
    const own = await inRelayCall(screen.state, { ...VOICE, screen: true });
    const [kept] = screen.track.copies;
    own.relayLost();
    await vi.advanceTimersByTimeAsync(8_000);
    expect(own.direct.start).toHaveBeenLastCalledWith({ ...VOICE, screen: true }, "lobby");
    expect(own.screens.at(-1)).toBe(kept);
    own.directConnected();
    // The browser shows that it captures the screen while a copy is live.
    expect(kept.readyState).toBe("ended");
    expect(own.onNotice).toHaveBeenCalledExactlyOnceWith("Switched to direct connection after relay loss.");
  });

  it("gives the direct call a mute that the person made during the change", async () => {
    const own = await inRelayCall();
    own.relayLost();
    await vi.advanceTimersByTimeAsync(8_000);
    own.route.updateMedia("lobby", { ...VOICE, audio: false });
    own.directConnected();
    expect(own.direct.updateMedia).toHaveBeenLastCalledWith({ ...VOICE, audio: false });
  });

  it("ends the call when two direct tries fail", async () => {
    const own = await inRelayCall();
    own.relayLost();
    await vi.advanceTimersByTimeAsync(8_000);
    own.directFailed();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(own.direct.start).toHaveBeenCalledTimes(2);
    own.directFailed();
    expect(own.pending()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(own.direct.start).toHaveBeenCalledTimes(2);
  });

  it("starts no direct call after the person left", async () => {
    const own = await inRelayCall();
    own.relayLost();
    own.route.leave();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(own.direct.start).not.toHaveBeenCalled();
  });
});

describe("a person who can only use a direct call", () => {
  it("changes the call and keeps the SFU call until the direct call is ready", async () => {
    const own = device();
    await own.join();
    own.relayConnected();
    own.relay.end.mockClear();
    own.route.requestDirect("other-room");
    expect(own.direct.start).not.toHaveBeenCalled();
    own.route.requestDirect("lobby");
    expect(own.direct.start).toHaveBeenCalledOnce();
    expect(own.relay.end).not.toHaveBeenCalled();
    // The others still hear the SFU call.
    own.route.updateMedia("lobby", { ...VOICE, audio: false });
    expect(own.relay.updateMedia).toHaveBeenLastCalledWith({ ...VOICE, audio: false });
    own.directConnected();
    expect(own.relay.end).toHaveBeenCalledOnce();
    expect(own.onNotice).toHaveBeenCalledExactlyOnceWith("Switched to direct connection because another person cannot use the relay call.");
  });

  it("keeps the SFU call when the direct call does not start", async () => {
    const own = device();
    await own.join();
    own.relayConnected();
    own.relay.end.mockClear();
    own.route.requestDirect("lobby");
    own.directFailed();
    await vi.advanceTimersByTimeAsync(2_000);
    own.directFailed();
    expect(own.relay.end).not.toHaveBeenCalled();
    expect(own.route.topology()).toBe("sfu");
    expect(own.route.updateMedia("lobby", { ...VOICE, video: true })).toBe(true);
    expect(own.relay.updateMedia).toHaveBeenLastCalledWith({ ...VOICE, video: true });
  });
});
