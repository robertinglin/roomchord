import { useEffect, useState } from "react";
import { readCallQuality, type CallQuality, type DiagnosticPeer, type QualitySamples } from "./callQuality";

const CHECKING: CallQuality = { status: "checking", message: "Checking connection quality…" };

/**
 * Samples connection quality for the current call. Each reading is tagged with the call it came from,
 * so a new call (or a reconnect after the call ended) shows "checking" until its own first sample
 * instead of the previous call's status.
 */
export function useCallQuality(active: boolean, peers: () => DiagnosticPeer[], callKey?: string) {
  const key = active ? callKey ?? "" : undefined;
  const [reading, setReading] = useState<{ key?: string; quality: CallQuality }>({ quality: CHECKING });
  useEffect(() => {
    if (key === undefined) return;
    let stopped = false;
    let pending = false;
    const samples: QualitySamples = new Map();
    setReading({ key, quality: CHECKING });
    const sample = async () => {
      if (pending) return;
      pending = true;
      try { const next = await readCallQuality(peers(), samples); if (!stopped) setReading({ key, quality: next }); }
      finally { pending = false; }
    };
    void sample();
    const timer = window.setInterval(() => { void sample(); }, 5000);
    return () => { stopped = true; window.clearInterval(timer); setReading({ quality: CHECKING }); };
  }, [key, peers]);
  return key !== undefined && reading.key === key ? reading.quality : CHECKING;
}
