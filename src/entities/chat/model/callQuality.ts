export type CallQuality = {
  status: "checking" | "good" | "poor" | "reconnecting" | "unavailable";
  roundTripMs?: number;
  jitterMs?: number;
  packetLossPercent?: number;
  message: string;
};

export type DiagnosticPeer = { peer: unknown };
type Counters = { received: number; lost: number };
export type QualitySamples = Map<object, Map<string, Counters>>;

/** Read aggregate WebRTC counters only. Addresses and device identifiers are never retained. */
export async function readCallQuality(peers: DiagnosticPeer[], previous: QualitySamples): Promise<CallQuality> {
  let roundTripMs: number | undefined;
  let jitterMs: number | undefined;
  let received = 0;
  let lost = 0;
  let hasStats = false;
  let failed = false;
  const active = new Set<object>();
  await Promise.all(peers.map(async ({ peer }) => {
    if (!peer || typeof peer !== "object") return;
    const connection = peer as { getStats?: () => Promise<RTCStatsReport>; connectionState?: string; iceConnectionState?: string };
    active.add(peer);
    failed ||= ["failed", "disconnected"].includes(connection.connectionState || connection.iceConnectionState || "");
    if (!connection.getStats) return;
    try {
      const report = await connection.getStats();
      const counters = previous.get(peer) || new Map<string, Counters>();
      report.forEach((stat) => {
        if (stat.type === "candidate-pair" && stat.state === "succeeded" && (stat.nominated || stat.selected) && Number.isFinite(stat.currentRoundTripTime)) {
          roundTripMs = Math.max(roundTripMs || 0, stat.currentRoundTripTime * 1000);
          hasStats = true;
        }
        if (stat.type !== "inbound-rtp" || stat.isRemote) return;
        hasStats = true;
        if (Number.isFinite(stat.jitter)) jitterMs = Math.max(jitterMs || 0, stat.jitter * 1000);
        const current = { received: Math.max(0, Number(stat.packetsReceived) || 0), lost: Math.max(0, Number(stat.packetsLost) || 0) };
        const before = counters.get(stat.id);
        if (before) { received += Math.max(0, current.received - before.received); lost += Math.max(0, current.lost - before.lost); }
        counters.set(stat.id, current);
      });
      previous.set(peer, counters);
    } catch { /* A closing peer is sampled again on the next poll. */ }
  }));
  for (const peer of previous.keys()) if (!active.has(peer)) previous.delete(peer);
  const packetLossPercent = received + lost > 0 ? lost / (received + lost) * 100 : undefined;
  const poor = (roundTripMs || 0) > 300 || (jitterMs || 0) > 40 || (packetLossPercent || 0) > 5;
  return {
    status: failed ? "reconnecting" : !hasStats ? "unavailable" : poor ? "poor" : "good",
    roundTripMs, jitterMs, packetLossPercent,
    message: failed ? "Connection interrupted. Reconnect if audio does not recover." : !hasStats ? "Connection statistics are not available yet." : poor ? "Connection quality is poor. Turn off video or reconnect." : "Connection quality is good."
  };
}
