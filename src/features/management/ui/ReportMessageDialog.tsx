import React, { useId, useState } from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { Modal } from "@features/management/ui/Modal";

export type ReportMessageDialogProps = {
  targetMemberId: string;
  scopeId?: string;
  references?: string[];
  onClose: () => void;
};

export function ReportMessageDialog({ targetMemberId, scopeId, references = [], onClose }: ReportMessageDialogProps) {
  const { actions, view } = useChatRuntime();
  const formId = useId();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await actions.reportMember(targetMemberId, reason.trim(), { scopeId, references: [...new Set(references)].slice(0,20) });
      setSent(true);
    } catch (value) { setError(value instanceof Error ? value.message : "Report could not be submitted."); }
    finally { setBusy(false); }
  }
  const callReport = references.some(reference => reference.startsWith("call:") || reference.startsWith("media-room:"));
  return <Modal open title={callReport ? "Report call participant" : references.length ? "Report message" : "Report member"} description="Only authorized room moderators can read this report." icon="!" onClose={onClose} footer={<><button type="button" onClick={onClose}>{sent ? "Close" : "Cancel"}</button>{!sent ? <button form={formId} type="submit" disabled={busy || !reason.trim()}>{busy ? "Submitting…" : "Submit private report"}</button> : null}</>}>
    {sent ? <p role="status">Report submitted privately.</p> : <form id={formId} onSubmit={submit}>
      <p>Reporting {view.memberNamesById[targetMemberId] || targetMemberId}{references.length ? ` · ${references.length} context reference${references.length === 1 ? "" : "s"}` : ""}</p>
      <label>Reason<textarea required maxLength={4000} rows={5} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}
    </form>}
  </Modal>;
}
