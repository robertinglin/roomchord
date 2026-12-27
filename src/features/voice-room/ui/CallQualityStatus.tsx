import React from "react";
import type { CallQuality } from "@entities/chat/model/callQuality";
import { callProblem } from "@entities/chat/model/callProblem";
import { Button } from "@shared/ui/design";

/** Shows a problem of the call with its remedies, and nothing while the call works. */
export function CallQualityStatus({ quality, error, notice, onRetry, onDisableVideo }: { quality?: CallQuality; error?: string; notice?: string; onRetry?: () => void; onDisableVideo?: () => void }) {
  const problem = callProblem(quality, error);
  if (!problem && !notice) return null;
  return <div aria-label="Call connection quality" style={{ padding: "8px 12px", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
    <span role="status">{problem || notice}</span>
    {problem && onDisableVideo ? <Button onClick={onDisableVideo}>Turn off video</Button> : null}
    {problem && onRetry ? <Button onClick={onRetry}>Reconnect call</Button> : null}
  </div>;
}
