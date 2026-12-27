import type { RelaySfuInfo } from "@mtngg/sdk/browser/types";
import { describe, expect, it, vi } from "vitest";
import { createSharedSfu, sharedRelay } from "./sharedSfu";

const sfu = (relayAddress: string): RelaySfuInfo => ({ enabled: true, peerId: `sfu-${relayAddress}`, relayClientPublicKey: "key", relayAddress });
const settle = async () => { for (let index = 0; index < 20; index += 1) await Promise.resolve(); };

/** One device in a room call. `others` has the relay of the SFU of each other device. */
function device(own: RelaySfuInfo | undefined, others: Array<string | undefined> = [], reachable: string[] = ["a", "b", "c"]) {
  const world = { own, others, reachable, opened: [] as Array<string | undefined>, closed: [] as Array<string | undefined>, used: [] as Array<string | undefined>, direct: [] as string[] };
  const ports = {
    votes: () => world.others.flatMap((relay) => relay || []),
    occupied: () => world.others.length > 0,
    ownSfu: () => world.own,
    open: vi.fn(async (relay?: string) => {
      world.opened.push(relay);
      const address = relay || world.reachable[0];
      return address && world.reachable.includes(address) ? sfu(address) : undefined;
    }),
    close: (relay?: string) => { world.closed.push(relay); },
    use: (info?: RelaySfuInfo) => { world.used.push(info?.relayAddress); },
    requestDirect: (roomId: string) => { world.direct.push(roomId); }
  };
  return Object.assign(world, { ports, shared: createSharedSfu(ports) });
}

describe("sharedRelay", () => {
  it("selects the SFU of most devices, and the smallest address at equal numbers", () => {
    expect(sharedRelay([])).toBeUndefined();
    expect(sharedRelay(["b", "a", "b"])).toBe("b");
    expect(sharedRelay(["b", "a"])).toBe("a");
    expect(sharedRelay(["a", "b"])).toBe("a");
  });
});

describe("the SFU of a new call", () => {
  it("is the SFU of the own relay when nobody is in the call", async () => {
    const alice = device(sfu("b"));
    expect(await alice.shared.choose("room")).toBe("sfu");
    expect(alice.opened).toEqual([]);
    expect(alice.used).toEqual([undefined]);
  });

  it("is the SFU that the others use on a different relay", async () => {
    const alice = device(sfu("a"), ["b", "b"]);
    expect(await alice.shared.choose("room")).toBe("sfu");
    expect(alice.used).toEqual(["b"]);
    expect(alice.shared.callSfu()?.relayAddress).toBe("b");
  });

  it("is the SFU of the others for a device whose relay has none", async () => {
    const alice = device(undefined, ["b"]);
    expect(await alice.shared.choose("room")).toBe("sfu");
    expect(alice.used).toEqual(["b"]);
  });

  it("is any SFU of the room for the first person whose relay has none", async () => {
    const alice = device(undefined, [], ["c"]);
    expect(await alice.shared.choose("room")).toBe("sfu");
    expect(alice.opened).toEqual([undefined]);
    expect(alice.used).toEqual(["c"]);
  });

  it("does not search again at each call when no relay of the room has an SFU", async () => {
    const alice = device(undefined, [], []);
    expect(await alice.shared.choose("room")).toBe("mesh");
    expect(await alice.shared.choose("room")).toBe("mesh");
    expect(alice.opened).toEqual([undefined]);
  });

  it("is a direct call when the others stay on an SFU that this device cannot reach", async () => {
    const alice = device(sfu("a"), ["b"], []);
    expect(await alice.shared.choose("room")).toBe("mesh");
    expect(alice.opened).toEqual(["b"]);
    expect(alice.used).toEqual([]);
  });

  it("is a direct call when the others have a direct call and the own relay has no SFU", async () => {
    const alice = device(undefined, [undefined]);
    expect(await alice.shared.choose("room")).toBe("mesh");
    expect(alice.opened).toEqual([]);
  });

  it("follows the others when they move during the choice", async () => {
    const alice = device(sfu("a"), ["b"], ["a"]);
    alice.ports.open.mockImplementationOnce(async () => { alice.others = ["a"]; return undefined; });
    expect(await alice.shared.choose("room")).toBe("sfu");
    expect(alice.used).toEqual([undefined]);
  });

  it("stops when the person leaves during the choice", async () => {
    const alice = device(sfu("a"), ["b"]);
    alice.ports.open.mockImplementationOnce(() => new Promise(() => {}));
    const choice = alice.shared.choose("room");
    alice.shared.end();
    expect(await choice).toBeUndefined();
    expect(alice.used).toEqual([]);
    expect(alice.closed).toEqual([undefined]);
  });

  it("is the own SFU with an older launcher, which cannot reach a different relay", async () => {
    const { relayAddress: _none, ...older } = sfu("a");
    const alice = device(older, ["b"]);
    expect(await alice.shared.choose("room")).toBe("sfu");
    expect(alice.opened).toEqual([]);
    alice.shared.follow("room");
    await settle();
    expect(alice.opened).toEqual([]);
  });
});

describe("the SFU of an active call", () => {
  async function joined(own: RelaySfuInfo | undefined, others: Array<string | undefined> = [], reachable?: string[]) {
    const world = device(own, others, reachable);
    expect(await world.shared.choose("room")).toBe("sfu");
    world.used.length = world.opened.length = world.closed.length = 0;
    return world;
  }

  it("moves when two people started at the same moment on different relays, and only one of them moves", async () => {
    const alice = await joined(sfu("a"));
    const bob = await joined(sfu("b"));
    alice.others = ["b"];
    bob.others = ["a"];
    alice.shared.follow("room");
    bob.shared.follow("room");
    await settle();
    expect(alice.used).toEqual([]);
    expect(bob.used).toEqual(["a"]);
    alice.others = ["a"];
    alice.shared.follow("room");
    bob.shared.follow("room");
    await settle();
    expect(alice.used).toEqual([]);
    expect(bob.used).toEqual(["a"]);
  });

  it("goes back to the own SFU and closes the other connection", async () => {
    const alice = await joined(sfu("a"), ["b"]);
    alice.others = ["a", "a"];
    alice.shared.follow("room");
    await settle();
    expect(alice.used).toEqual([undefined]);
    expect(alice.opened).toEqual([]);
    expect(alice.closed).toEqual(["b"]);
  });

  it("becomes direct after two failed tries to reach the SFU of the others", async () => {
    const alice = await joined(sfu("a"), [], ["a"]);
    alice.others = ["b", "b"];
    alice.shared.follow("room");
    alice.shared.follow("room");
    await settle();
    expect(alice.opened).toEqual(["b", "b"]);
    expect(alice.direct).toEqual(["room"]);
    alice.shared.follow("room");
    await settle();
    expect(alice.opened).toEqual(["b", "b"]);
    expect(alice.direct).toEqual(["room"]);
  });

  it("stays when the others move here during the failed tries", async () => {
    const alice = await joined(sfu("a"), [], ["a"]);
    alice.others = ["b", "b"];
    alice.ports.open.mockImplementation(async () => { alice.others = ["a", "a"]; return undefined; });
    alice.shared.follow("room");
    await settle();
    expect(alice.direct).toEqual([]);
    expect(alice.used).toEqual([]);
  });

  it("opens a different spelling of the same relay only once", async () => {
    const alice = await joined(sfu("a"));
    alice.others = ["A", "A"];
    alice.ports.open.mockImplementation(async (relay) => { alice.opened.push(relay); return sfu("a"); });
    alice.shared.follow("room");
    await settle();
    alice.shared.follow("room");
    await settle();
    expect(alice.opened).toEqual(["A"]);
    expect(alice.used).toEqual([]);
  });

  it("compares with the present relay after the own relay of this device changes", async () => {
    const alice = await joined(sfu("a"));
    alice.own = sfu("b");
    alice.others = ["b"];
    alice.shared.follow("room");
    await settle();
    expect(alice.opened).toEqual([]);
    alice.others = ["a", "a"];
    alice.shared.follow("room");
    await settle();
    expect(alice.used).toEqual(["a"]);
  });

  it("reports the loss of the SFU of a different relay while the own relay still has one", async () => {
    const alice = await joined(sfu("a"), ["b"]);
    alice.shared.observe({ status: "unavailable", remoteStreams: [], sfu: { enabled: false, relayAddress: "b" } });
    alice.shared.observe({ status: "idle", remoteStreams: [], sfu: sfu("a") });
    expect(alice.shared.callSfu()?.enabled).toBe(false);
    alice.shared.end();
    expect(alice.used).toEqual([undefined]);
    expect(alice.closed).toEqual([undefined]);
    expect(alice.shared.callSfu()?.relayAddress).toBe("a");
  });
});
