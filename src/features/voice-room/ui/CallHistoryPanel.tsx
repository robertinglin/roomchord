import React, { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import type { CallHistoryRecord } from "@mtngg/sdk/browser/personalProductivity";
import { Button, NavRow } from "@shared/ui/design";
import { CloseGlyph, DirectMessageGlyph, PhoneGlyph, VideoGlyph } from "@shared/ui/design/icons";
import { Modal } from "@shared/ui/Modal";
import { tokens } from "../../../shared/ui/theme.stylex";

const styles = stylex.create({
  list: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "2px" },
  item: { display: "grid", gridTemplateColumns: "32px minmax(0, 1fr) auto", alignItems: "center", gap: "10px", padding: "8px 10px", borderRadius: tokens.radiusItem, ":hover": { backgroundColor: tokens.panelHover } },
  icon: { width: "32px", height: "32px", display: "grid", placeItems: "center", borderRadius: "50%", backgroundColor: tokens.surfaceDeep, color: tokens.muted },
  missed: { color: tokens.danger },
  text: { minWidth: 0, display: "grid", gap: "2px" },
  name: { fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  meta: { margin: 0, fontSize: "12px", color: tokens.quiet },
  actions: { display: "flex", gap: "4px" },
  status: { margin: "0 0 12px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: tokens.warning },
  empty: { margin: 0, padding: "28px 0", textAlign: "center", color: tokens.muted, fontSize: "14px" },
});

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
  const names = (record: CallHistoryRecord) => record.memberIds.filter((id) => id !== currentUserId).map(memberName).join(", ");
  return <>
    <NavRow icon={<PhoneGlyph size={18} />} label="Call history" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} />
    <Modal open={open} onClose={() => setOpen(false)} wide icon={<PhoneGlyph size={20} />} title="Call history" description="Recent voice and video calls from direct messages.">
      <section aria-label="Call history">
        {error ? <p role="status" {...stylex.props(styles.status)}>{error} {onRetry ? <Button size="sm" onClick={onRetry}>Retry saving</Button> : null}</p> : null}
        {!history.length ? <p {...stylex.props(styles.empty)}>No recent calls.</p> : <ol {...stylex.props(styles.list)}>{history.map((record) => {
          const missed = record.outcome !== "completed" && !record.answeredAt;
          return <li key={record.id} {...stylex.props(styles.item)}>
            <span aria-hidden="true" {...stylex.props(styles.icon, missed && styles.missed)}>{record.mode === "video" ? <VideoGlyph size={16} /> : <PhoneGlyph size={16} />}</span>
            <span {...stylex.props(styles.text)}>
              <strong {...stylex.props(styles.name)}>{names(record) || "Call"}</strong>
              <p {...stylex.props(styles.meta)}>{record.direction} · {record.outcome.replace(/-/g, " ")} · <time dateTime={new Date(record.startedAt).toISOString()}>{new Date(record.startedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>{record.answeredAt ? ` · ${Math.max(0, Math.round((record.endedAt - record.answeredAt) / 1000))} seconds` : ""}</p>
            </span>
            <span {...stylex.props(styles.actions)}>
              <Button size="sm" aria-label={`Call again ${names(record)}`} title="Call again" onClick={() => { setOpen(false); onRedial(record); }}><PhoneGlyph size={15} /></Button>
              {onOpenConversation ? <Button size="sm" aria-label="Open conversation" title="Open conversation" onClick={() => { setOpen(false); onOpenConversation(record); }}><DirectMessageGlyph size={15} /></Button> : null}
              <Button size="sm" tone="danger" aria-label="Remove call record" title="Remove" onClick={() => onRemove(record.id)}><CloseGlyph size={14} /></Button>
            </span>
          </li>;
        })}</ol>}
      </section>
    </Modal>
  </>;
}
