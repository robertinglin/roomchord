import { expect, it } from "vitest";
import { readCallQuality } from "./callQuality";

it("reports quality from interval packet loss and aggregate latency without retaining addresses", async () => {
  let received = 1000;
  let lost = 0;
  const peer = { connectionState: "connected", getStats: async () => new Map([
    ["pair", { type: "candidate-pair", state: "succeeded", nominated: true, currentRoundTripTime: 0.42, remoteCandidateId: "private-address" }],
    ["in", { id: "in", type: "inbound-rtp", packetsReceived: received, packetsLost: lost, jitter: 0.05 }]
  ]) as unknown as RTCStatsReport };
  const previous = new Map();
  await readCallQuality([{ peer }], previous);
  received += 90;
  lost += 10;
  const quality = await readCallQuality([{ peer }], previous);
  expect(quality).toMatchObject({ status: "poor", roundTripMs: 420, jitterMs: 50, packetLossPercent: 10 });
  expect(JSON.stringify(quality)).not.toContain("private-address");
  peer.connectionState = "failed";
  expect((await readCallQuality([{ peer }], previous)).status).toBe("reconnecting");
  expect((await readCallQuality([], previous)).status).toBe("unavailable");
  expect(previous.size).toBe(0);
});
