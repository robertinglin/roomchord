import type { CallQuality } from "./callQuality";

function deviceHint(error: string) {
  if (/permission|notallowed|denied/i.test(error)) return " Allow microphone and camera access in the browser site settings, then reconnect.";
  if (/notfound|not found|no.*device|missing device/i.test(error)) return " Choose an available device in Audio Settings, then reconnect.";
  if (/notreadable|in use|busy/i.test(error)) return " Check whether another app is using the device, then reconnect.";
  return "";
}

/** The one line that a person must read about a call. A call that works has none. */
export function callProblem(quality?: CallQuality, error?: string): string | undefined {
  if (error) return `${error}${deviceHint(error)}`;
  if (quality?.status === "poor") return "Poor connection";
  if (quality?.status === "reconnecting") return "Connection interrupted";
  return undefined;
}

/** The measured values of the connection, for a tooltip. */
export function callQualityDetail(quality?: CallQuality): string | undefined {
  if (!quality) return undefined;
  const values = [
    quality.roundTripMs === undefined ? "" : `${Math.round(quality.roundTripMs)} ms round trip`,
    quality.jitterMs === undefined ? "" : `${Math.round(quality.jitterMs)} ms jitter`,
    quality.packetLossPercent === undefined ? "" : `${quality.packetLossPercent.toFixed(1)}% packet loss`
  ].filter(Boolean).join(" · ");
  return values ? `${quality.message} ${values}` : quality.message;
}
