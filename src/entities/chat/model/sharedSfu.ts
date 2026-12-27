import type { RelaySfuInfo, SfuCallState } from "@mtngg/sdk/browser/types";

export type RoomCallTopology = "sfu" | "mesh";

export function sfuUsable(info?: RelaySfuInfo): boolean {
  return Boolean(info?.enabled && info.peerId && info.relayClientPublicKey);
}

const OPEN_TRIES = 2;
const CHOICE_TRIES = 3;
// A room whose other relays have no SFU must not wait for them at the start of each call.
const SEARCH_AGAIN_MS = 5 * 60_000;

export type SharedSfuPorts = {
  /** The relay address of the SFU of each other device in this room call. A direct call has none. */
  votes(roomId: string): string[];
  /** True when a different device is in this room call. */
  occupied(roomId: string): boolean;
  ownSfu(): RelaySfuInfo | undefined;
  /** Connects to the SFU of one relay or, without an address, to any other relay that has one. */
  open(relayAddress?: string): Promise<RelaySfuInfo | undefined> | undefined;
  /** Closes the connection to one other relay, or to all of them. */
  close(relayAddress?: string): void;
  /** Gives the SFU to the call. Undefined is the SFU of the own relay. */
  use(sfu: RelaySfuInfo | undefined): void;
  requestDirect(roomId: string): void;
};

export type SharedSfu = ReturnType<typeof createSharedSfu>;

type Call = {
  roomId: string;
  sfu?: RelaySfuInfo;
  /** The call uses the SFU of the relay that this device is connected to. */
  own: boolean;
  moving: boolean;
  /** Addresses that need no more tries in this call. */
  settled: Set<string>;
  canceled: Promise<undefined>;
  cancel(): void;
};

/** The SFU with the most devices. At equal numbers the smallest address wins, so all devices select the same one. */
export function sharedRelay(votes: string[]): string | undefined {
  const counts = new Map<string, number>();
  for (const vote of votes) counts.set(vote, (counts.get(vote) || 0) + 1);
  return [...counts].sort(([left, leftCount], [right, rightCount]) => rightCount - leftCount || (left < right ? -1 : 1))[0]?.[0];
}

/**
 * Puts all people of a room call on the same SFU. People on different relays of a room have
 * different SFUs, and an SFU sends media only to its own devices. Each device tells the others which
 * SFU it uses, and moves to the SFU that most of them use.
 */
export function createSharedSfu(ports: SharedSfuPorts) {
  let call: Call | undefined;
  let searchAgainAt = 0;

  function begin(roomId: string): Call {
    let cancel = () => {};
    const canceled = new Promise<undefined>((resolve) => { cancel = () => resolve(undefined); });
    call = { roomId, own: true, moving: false, settled: new Set(), canceled, cancel };
    return call;
  }

  /** The room call ended. End the media call first, because its last signal needs the connection. */
  function end(): void {
    const ended = call;
    if (!ended) return;
    call = undefined;
    ended.cancel();
    if (!ended.own) ports.use(undefined);
    ports.close();
  }

  async function open(target: Call, relayAddress?: string): Promise<RelaySfuInfo | undefined> {
    const own = ports.ownSfu();
    if (relayAddress && sfuUsable(own) && own?.relayAddress === relayAddress) return own;
    const opened = await Promise.race([(async () => ports.open(relayAddress))().catch(() => undefined), target.canceled]);
    return call === target && sfuUsable(opened) ? opened : undefined;
  }

  function select(target: Call, sfu: RelaySfuInfo): void {
    const previous = target.own ? undefined : target.sfu?.relayAddress;
    target.sfu = sfu;
    target.own = ports.ownSfu()?.peerId === sfu.peerId;
    ports.use(target.own ? undefined : sfu);
    if (previous && previous !== sfu.relayAddress) ports.close(previous);
  }

  async function find(target: Call): Promise<RelaySfuInfo | undefined> {
    const tried = new Set<string>();
    while (call === target) {
      const winner = sharedRelay(ports.votes(target.roomId));
      if (!winner) break;
      // The others stay on an SFU that this device cannot reach, so the call must be direct.
      if (tried.has(winner) || tried.size === CHOICE_TRIES) return undefined;
      tried.add(winner);
      const sfu = await open(target, winner);
      if (sfu) return sfu;
    }
    const own = ports.ownSfu();
    if (sfuUsable(own)) return own;
    if (call !== target || ports.occupied(target.roomId) || Date.now() < searchAgainAt) return undefined;
    const found = await open(target);
    if (!found && call === target) searchAgainAt = Date.now() + SEARCH_AGAIN_MS;
    return found;
  }

  /** Selects the SFU for a new room call. The result is undefined when the person left during the choice. */
  async function choose(roomId: string): Promise<RoomCallTopology | undefined> {
    end();
    const target = begin(roomId);
    const own = ports.ownSfu();
    // An older launcher gives no address and cannot connect to a different relay.
    const sfu = sfuUsable(own) && !own?.relayAddress ? own : await find(target);
    if (call !== target) return undefined;
    if (sfu) {
      select(target, sfu);
      return "sfu";
    }
    end();
    return "mesh";
  }

  // The own relay of this device can change during a call.
  const callRelay = (target: Call) => (target.own ? ports.ownSfu() : target.sfu)?.relayAddress;
  const winnerFor = (target: Call) => sharedRelay([...ports.votes(target.roomId), callRelay(target) || []].flat());
  const stays = (target: Call, winner?: string) => !winner || winner === callRelay(target) || target.settled.has(winner);

  async function move(target: Call): Promise<void> {
    const failures = new Map<string, number>();
    while (call === target) {
      const winner = winnerFor(target);
      if (!winner || stays(target, winner)) return;
      const sfu = await open(target, winner);
      if (call !== target) return;
      if (sfu) {
        // A different text can name the same relay.
        if (sfu.peerId === callSfu()?.peerId) target.settled.add(winner);
        else select(target, sfu);
        continue;
      }
      const failed = (failures.get(winner) || 0) + 1;
      failures.set(winner, failed);
      if (failed < OPEN_TRIES) continue;
      target.settled.add(winner);
      // The other people could have moved here during the tries.
      if (winnerFor(target) === winner) ports.requestDirect(target.roomId);
      return;
    }
  }

  /** Compares the SFU of this call with the SFUs of the others, and moves the call when most of them use another one. */
  function follow(roomId: string): void {
    const target = call;
    if (!target || target.roomId !== roomId || target.moving || !sfuUsable(callSfu()) || !callRelay(target)) return;
    if (stays(target, winnerFor(target))) return;
    target.moving = true;
    void move(target).finally(() => { target.moving = false; });
  }

  /** Keeps the last report about the SFU of a different relay. The own relay does not report that SFU. */
  function observe(state: SfuCallState): void {
    if (call?.sfu && !call.own && state.sfu?.relayAddress === call.sfu.relayAddress) call.sfu = state.sfu;
  }

  /** The SFU that this call needs, also after the call lost it. */
  function callSfu(): RelaySfuInfo | undefined {
    return call?.sfu && !call.own ? call.sfu : ports.ownSfu();
  }

  return { choose, follow, observe, callSfu, end };
}
