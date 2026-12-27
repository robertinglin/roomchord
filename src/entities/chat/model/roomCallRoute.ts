import type { CallMediaSettings, RelaySfuInfo, SfuCallState } from "@mtngg/sdk/browser/types";
import { createHeldScreen, relayCallActive } from "./heldScreen";
import { createSharedSfu, sfuUsable, type RoomCallTopology } from "./sharedSfu";

// A relay that restarts, or a backup relay with an SFU, gets this time before the call becomes direct.
const RELAY_RETURN_MS = 8_000;
const DIRECT_TRIES = 2;
const DIRECT_RETRY_MS = 2_000;

const RELAY_LOST = "Switched to direct connection after relay loss.";
const DIRECT_REQUESTED = "Switched to direct connection because another person cannot use the relay call.";
const SHARE_AGAIN = " Share your screen again.";

type CallController = {
  start(media: CallMediaSettings, roomId: string): void;
  updateMedia(media: CallMediaSettings): void;
  end(): void;
};

export type PendingRoomCall = { roomId: string; media: CallMediaSettings };

export type RoomCallRoutePorts = {
  ownSfu(): RelaySfuInfo | undefined;
  /** Not present in an older launcher, which cannot connect to the SFU of a different relay. */
  openSfu?: (relayAddress?: string) => Promise<RelaySfuInfo | undefined>;
  closeSfu?: (relayAddress?: string) => Promise<void>;
  /** The other devices in this room call. A device in a direct call has no SFU. */
  others(roomId: string): { sfuRelay?: string }[];
  relay: CallController & {
    setRelaySfu(sfu?: RelaySfuInfo): void;
    useRelaySfu(sfu?: RelaySfuInfo): void;
  };
  direct: CallController;
  /** The call that no controller has at this moment, because its connection is being selected or changed. */
  onPending(call: PendingRoomCall | undefined): void;
  onNotice(message: string): void;
};

export type RoomCallRoute = ReturnType<typeof createRoomCallRoute>;

type Call = PendingRoomCall & {
  phase: "choosing" | "relay" | "waiting" | "changing" | "direct";
  notice: string;
  tries: number;
  /** The call started again on its returned SFU and is not connected yet. */
  restarted: boolean;
  /** The settings that the direct call started with. */
  started?: CallMediaSettings;
  timer?: ReturnType<typeof setTimeout>;
};

/**
 * Selects how the media of a room call goes to the other people: through one SFU that all of them
 * use, or directly. The call changes to direct connections when its SFU stops or when another person
 * cannot reach it.
 */
export function createRoomCallRoute(ports: RoomCallRoutePorts) {
  let call: Call | undefined;
  let relayActive = false;
  let directActive = false;

  const heldScreen = createHeldScreen({
    onEnded: () => { if (call) setMedia(call, { ...call.media, screen: false }); }
  });

  const shared = createSharedSfu({
    votes: (roomId) => ports.others(roomId).flatMap((person) => person.sfuRelay || []),
    occupied: (roomId) => ports.others(roomId).length > 0,
    ownSfu: ports.ownSfu,
    open: (relayAddress) => ports.openSfu?.(relayAddress),
    close: (relayAddress) => { void Promise.resolve(ports.closeSfu?.(relayAddress)).catch(() => undefined); },
    use: (sfu) => ports.relay.useRelaySfu(sfu),
    requestDirect
  });

  function report(): void {
    const pending = call && ["choosing", "waiting", "changing"].includes(call.phase);
    ports.onPending(call && pending ? { roomId: call.roomId, media: call.media } : undefined);
  }

  function setPhase(target: Call, phase: Call["phase"]): void {
    clearTimeout(target.timer);
    target.phase = phase;
    report();
  }

  function setMedia(target: Call, media: CallMediaSettings): void {
    target.media = media;
    report();
  }

  /** Forgets the call before it ends the controllers, so their last states start no change. */
  function leave(): void {
    const ended = call;
    call = undefined;
    clearTimeout(ended?.timer);
    ports.direct.end();
    ports.relay.end();
    shared.end();
    heldScreen.release();
    report();
  }

  function join(roomId: string, media: CallMediaSettings): void {
    if (call) leave();
    const target: Call = { roomId, media, phase: "choosing", notice: "", tries: 0, restarted: false };
    call = target;
    // Nothing can give an SFU, so the call starts in the same step as the click.
    if (!sfuUsable(ports.ownSfu()) && !ports.openSfu) {
      startDirect(target);
      return;
    }
    report();
    void shared.choose(roomId).then((topology) => {
      if (call !== target || !topology) return;
      if (topology === "sfu") startRelay(target);
      else startDirect(target);
    });
  }

  function startRelay(target: Call): void {
    setPhase(target, "relay");
    ports.direct.end();
    ports.relay.setRelaySfu(ports.ownSfu());
    ports.relay.start(target.media, target.roomId);
    // The controller reported why it cannot start.
    if (call === target && !relayActive) leave();
  }

  function startDirect(target: Call): void {
    setPhase(target, "direct");
    ports.relay.end();
    ports.direct.start(target.media, target.roomId);
  }

  function relayState(state: SfuCallState): void {
    shared.observe(state);
    relayActive = relayCallActive(state);
    // A call that starts has no stream yet. The kept screen must stay until the capture used it.
    const capturing = state.status === "connecting" && !state.localStream;
    if (!capturing) heldScreen.follow(state);
    const target = call;
    if (!target) return;
    if (target.phase === "waiting") {
      if (state.status === "unavailable") target.restarted = false;
      // Each start reports "idle" first, so only the first "idle" after the return of the SFU starts the call.
      else if (state.status === "idle" && !target.restarted && sfuUsable(state.sfu)) restartRelay(target);
      if (call !== target || target.phase !== "waiting" || state.status !== "connected") return;
      setPhase(target, "relay");
    }
    if (target.phase !== "relay") return;
    if (relayActive) {
      // The person can cancel a capture, or stop the screen in the browser.
      if (!capturing && state.media) target.media = { ...target.media, video: Boolean(state.media.video), screen: Boolean(state.media.screen) };
      return;
    }
    if (state.status === "unavailable") {
      target.restarted = false;
      waitForRelay(target);
      return;
    }
    heldScreen.release();
  }

  /** The call becomes direct when the SFU call is not connected in time. */
  function waitForRelay(target: Call): void {
    setPhase(target, "waiting");
    target.timer = setTimeout(() => goDirect(target, RELAY_LOST), RELAY_RETURN_MS);
  }

  function restartRelay(target: Call): void {
    target.restarted = true;
    target.media = { ...target.media, screen: Boolean(target.media.screen && heldScreen.track()) };
    waitForRelay(target);
    ports.relay.start(target.media, target.roomId);
  }

  /** Another person can only use a direct call. */
  function requestDirect(roomId: string): void {
    if (call?.roomId !== roomId) return;
    if (call.phase === "waiting" || (call.phase === "relay" && relayActive)) goDirect(call, DIRECT_REQUESTED);
  }

  function goDirect(target: Call, notice: string): void {
    if (call !== target) return;
    const screen = Boolean(target.media.screen && heldScreen.track());
    target.notice = target.media.screen && !screen ? `${notice}${SHARE_AGAIN}` : notice;
    target.media = { ...target.media, screen };
    target.tries = 0;
    setPhase(target, "changing");
    tryDirect(target);
  }

  function tryDirect(target: Call): void {
    if (call !== target) return;
    target.tries += 1;
    target.started = undefined;
    const media = { ...target.media, screen: Boolean(target.media.screen && heldScreen.track()) };
    ports.direct.start(media, target.roomId);
    if (call !== target || target.phase !== "changing") return;
    if (directActive) target.started = media;
    else directFailed(target);
  }

  function directState(state: SfuCallState): void {
    directActive = Boolean(state.mediaRoomId) && relayCallActive(state);
    const target = call;
    if (target?.phase !== "changing") return;
    if (state.status === "connected" && state.mediaRoomId === target.roomId) directReady(target, state);
    else if (target.started && !directActive) directFailed(target);
  }

  function directReady(target: Call, state: SfuCallState): void {
    // The person can use the call controls during the change.
    const changed = target.started && target.media !== target.started && !sameMedia(target.media, target.started);
    target.started = undefined;
    if (state.media && !changed) target.media = { ...target.media, video: Boolean(state.media.video), screen: Boolean(state.media.screen) };
    setPhase(target, "direct");
    if (changed) ports.direct.updateMedia(target.media);
    ports.relay.end();
    shared.end();
    heldScreen.release();
    ports.onNotice(target.notice);
  }

  function directFailed(target: Call): void {
    target.started = undefined;
    if (target.tries < DIRECT_TRIES) {
      clearTimeout(target.timer);
      target.timer = setTimeout(() => tryDirect(target), DIRECT_RETRY_MS);
      return;
    }
    // The call stays on the SFU while that SFU still works.
    if (relayActive) setPhase(target, "relay");
    else leave();
  }

  /** The result is false when this route does not have the room call. */
  function updateMedia(roomId: string, media: CallMediaSettings): boolean {
    const target = call;
    if (target?.roomId !== roomId) return false;
    if (target.phase === "relay" || target.phase === "direct") {
      if (!(target.phase === "relay" ? relayActive : directActive)) return false;
      target.media = media;
      (target.phase === "relay" ? ports.relay : ports.direct).updateMedia(media);
      return true;
    }
    const shares = Boolean(target.media.screen);
    setMedia(target, media);
    // The others still hear the SFU call during the change, so a mute must work there at once.
    if (relayActive) ports.relay.updateMedia({ ...media, screen: Boolean(media.screen && shares) });
    return true;
  }

  /** Moves the call when most of the others use a different SFU. */
  function follow(roomId: string): void {
    if (call?.phase === "relay" && call.roomId === roomId && relayActive) shared.follow(roomId);
  }

  return {
    join,
    leave,
    updateMedia,
    follow,
    requestDirect,
    relayState,
    directState,
    /** The kept screen, for a capture that continues the call on a new connection. */
    screenTrack: (topology: RoomCallTopology) =>
      call?.phase === (topology === "sfu" ? "waiting" : "changing") ? heldScreen.track() : undefined,
    /** The connection that carries the media now. */
    topology: (): RoomCallTopology | undefined => relayActive ? "sfu" : directActive ? "mesh" : undefined
  };
}

function sameMedia(left: CallMediaSettings, right: CallMediaSettings): boolean {
  return left.audio === right.audio && Boolean(left.video) === Boolean(right.video) && Boolean(left.screen) === Boolean(right.screen)
    && JSON.stringify(left.voice || {}) === JSON.stringify(right.voice || {});
}
