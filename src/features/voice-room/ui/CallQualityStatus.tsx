import React from "react";
import type { CallQuality } from "@entities/chat/model/callQuality";
import { Button } from "@shared/ui/design";

export function CallQualityStatus({ quality, error, onRetry, onDisableVideo }: { quality?: CallQuality; error?: string; onRetry?: () => void; onDisableVideo?: () => void }) {
  if (!quality && !error) return null;
  const details = [
    quality?.roundTripMs === undefined ? "" : `${Math.round(quality.roundTripMs)} ms round trip`,
    quality?.jitterMs === undefined ? "" : `${Math.round(quality.jitterMs)} ms jitter`,
    quality?.packetLossPercent === undefined ? "" : `${quality.packetLossPercent.toFixed(1)}% packet loss`
  ].filter(Boolean).join(" · ");
  const problem = Boolean(error) || quality?.status === "poor" || quality?.status === "reconnecting";
  const hint = !error ? "" : /permission|notallowed|denied/i.test(error) ? " Allow microphone and camera access in browser site settings, then reconnect." : /notfound|not found|no.*device|missing device/i.test(error) ? " Choose an available device in Audio Settings, then reconnect." : /notreadable|in use|busy/i.test(error) ? " Check whether another app is using the device, then reconnect." : "";
  return <div aria-label="Call connection quality" style={{ padding: "8px 12px", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
    <span role={problem ? "status" : undefined}>{error || quality?.message}{hint}{details ? ` (${details})` : ""}</span>
    {problem && onDisableVideo ? <Button onClick={onDisableVideo}>Turn off video</Button> : null}
    {problem && onRetry ? <Button onClick={onRetry}>Reconnect call</Button> : null}
  </div>;
}
