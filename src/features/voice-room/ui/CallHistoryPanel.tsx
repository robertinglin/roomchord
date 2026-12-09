import React, { useEffect, useState } from "react";
import type { CallHistoryRecord } from "@mtngg/sdk/browser/personalProductivity";
import { Button } from "@shared/ui/design";

export function CallHistoryPanel({ history, error, memberName, currentUserId, onRedial, onRemove, onRefresh, onRetry, onOpenConversation }: {
  history: CallHistoryRecord[]; error?: string; currentUserId: string;
  memberName: (id: string) => string;
  onRedial: (record: CallHistoryRecord) => void;
  onRemove: (id: string) => void;
  onRefresh?: () => void;
  onRetry?: () => void;
  onOpenConversation?: (record: CallHistoryRecord) => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) onRefresh?.(); }, [open, onRefresh]);
  return <section aria-label="Call history" style={{ padding: 8 }}>
    <Button aria-expanded={open} onClick={() => setOpen(!open)}>Call history</Button>
    {error ? <p role="status">{error} {onRetry ? <Button onClick={onRetry}>Retry saving</Button> : null}</p> : null}
    {open ? <div style={{ maxHeight: "40vh", overflow: "auto" }}>
      {!history.length ? <p>No recent calls.</p> : <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>{history.map((record) => <li key={record.id} style={{ padding: "8px 0", borderBottom: "1px solid #555" }}>
        <strong>{record.memberIds.filter((id) => id !== currentUserId).map(memberName).join(", ") || "Call"}</strong>
        <p>{record.direction} · {record.outcome.replace(/-/g, " ")} · <time dateTime={new Date(record.startedAt).toISOString()}>{new Date(record.startedAt).toLocaleString()}</time>{record.answeredAt ? ` · ${Math.max(0, Math.round((record.endedAt - record.answeredAt) / 1000))} seconds` : ""}</p>
        <Button aria-label={`Call again ${record.memberIds.filter((id) => id !== currentUserId).map(memberName).join(", ")}`} onClick={() => onRedial(record)}>Call again</Button>
        {onOpenConversation ? <Button onClick={() => onOpenConversation(record)}>Open conversation</Button> : null}
        <Button aria-label="Remove call record" onClick={() => onRemove(record.id)}>Remove</Button>
      </li>)}</ol>}
    </div> : null}
  </section>;
}
