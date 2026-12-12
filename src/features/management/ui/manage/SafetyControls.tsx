import React, { useEffect, useState } from "react";
import type { MemberOption } from "@entities/chat/model/roles";
import type { ActiveRules, MemberModerationStatus, ModerationAuditEntry, ModerationAuditQuery, ModerationReport } from "@mtngg/sdk/browser";
import { messageHref } from "@entities/chat/model/messageLinks";
import { panel, button, field, layout, misc, notice, section } from "@shared/ui/manage.styles";
import * as stylex from "@stylexjs/stylex";

type Props = {
  members: MemberOption[];
  channels?: Array<{ id: string; name: string }>;
  canModerate: boolean;
  canReport: boolean;
  initialMemberId?: string;
  currentMemberId?: string;
  onTimeoutMember?: (memberId: string, input: { durationMs?: number; permanent?: boolean; reason?: string }) => Promise<void>;
  onQuarantineMember?: (memberId: string, input: { durationMs?: number; permanent?: boolean; scopeId?: string; reason?: string }) => Promise<void>;
  onSetSlowmode?: (scopeId: string, intervalMs: number, input?: { reason?: string }) => Promise<void>;
  onReportMember?: (memberId: string, reason: string) => Promise<void>;
  onGetStatus?: (memberId: string) => Promise<MemberModerationStatus>;
  onClearTimeout?: (memberId: string, revision: number, reason?: string) => Promise<void>;
  onClearQuarantine?: (memberId: string, revision: number, reason?: string) => Promise<void>;
  onActiveRules?: () => Promise<ActiveRules | undefined>;
  onPublishRules?: (text: string, version: number, required?: boolean, reason?: string) => Promise<void>;
  onAcceptRules?: (version?: number) => Promise<void>;
  onReportInbox?: () => Promise<ModerationReport[]>;
  onOpenReportContext?: (report: ModerationReport, reference?: string) => void;
  onResolveReport?: (reportId: string, status: "resolved" | "dismissed", reason?: string) => Promise<void>;
  onAuditQuery?: (query?: ModerationAuditQuery) => Promise<ModerationAuditEntry[]>;
};

export function SafetyControls({ initialMemberId, currentMemberId, members, channels = [], canModerate, canReport, onTimeoutMember, onQuarantineMember, onSetSlowmode, onReportMember, onGetStatus, onClearTimeout, onClearQuarantine, onActiveRules, onPublishRules, onAcceptRules, onReportInbox, onOpenReportContext, onResolveReport, onAuditQuery }: Props) {
  const [memberId, setMemberId] = useState(initialMemberId || members[0]?.id || "");
  const [duration, setDuration] = useState("60");
  const [reason, setReason] = useState("");
  const [scopeId, setScopeId] = useState(channels[0]?.id || "");
  const [slowmodeSeconds, setSlowmodeSeconds] = useState("0");
  const [reportReason, setReportReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<MemberModerationStatus>();
  const [rules, setRules] = useState<ActiveRules>();
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [audit, setAudit] = useState<ModerationAuditEntry[]>([]);
  const [reportsLoaded, setReportsLoaded] = useState(false);
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [rulesText, setRulesText] = useState("");
  const [rulesVersion, setRulesVersion] = useState("");
  const [rulesRequired, setRulesRequired] = useState(true);
  const [auditAction, setAuditAction] = useState("");
  const [auditTarget, setAuditTarget] = useState("");
  const [auditActor, setAuditActor] = useState("");
  const [auditAfter, setAuditAfter] = useState("");
  const [auditBefore, setAuditBefore] = useState("");
  const [resolutionReason, setResolutionReason] = useState("");
  function auditQuery(afterSequence?: number): ModerationAuditQuery {
    return { limit: 50, ...(afterSequence === undefined ? {} : { afterSequence }), ...(auditAction.trim() ? { action: auditAction.trim() } : {}), ...(auditTarget.trim() ? { targetMemberId: auditTarget.trim() } : {}),
      ...(auditActor.trim() ? { actorMemberId: auditActor.trim() } : {}), ...(auditAfter ? { afterAt: new Date(auditAfter).getTime() } : {}), ...(auditBefore ? { beforeAt: new Date(auditBefore).getTime() } : {}) };
  }
  const memberName = (id: string) => members.find((member) => member.id === id)?.name || "Former member";
  const validReportMember = members.some((member) => member.id === memberId);
  useEffect(() => { if (initialMemberId) setMemberId(initialMemberId); }, [initialMemberId]);

  async function refreshReports() {
    if (!onReportInbox || !reportsLoaded) return;
    try { setReports(await onReportInbox()); } catch (value) { setError(value instanceof Error ? value.message : "Unable to load moderation reports."); }
  }

  async function refreshAudit() {
    if (!onAuditQuery || !auditLoaded) return;
    try { setAudit(await onAuditQuery(auditQuery())); } catch (value) { setError(value instanceof Error ? value.message : "Unable to load moderation audit."); }
  }

  async function refreshProjections() {
    await Promise.all([refreshStatus(), refreshRules(), refreshReports(), refreshAudit()]);
  }

  async function run(task: () => Promise<void>, success: string) {
    setError("");
    setMessage("");
    try {
      await task();
      await refreshProjections();
      setMessage(success);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Safety action failed.");
    }
  }

  async function refreshStatus() {
    if (!onGetStatus || !memberId) return;
    try { setStatus(await onGetStatus(memberId)); } catch (value) { setError(value instanceof Error ? value.message : "Unable to load moderation status."); }
  }

  async function refreshRules() {
    if (!onActiveRules) return;
    try { setRules(await onActiveRules()); } catch (value) { setError(value instanceof Error ? value.message : "Unable to load room rules."); }
  }

  useEffect(() => { void refreshStatus(); }, [memberId, onGetStatus]);
  useEffect(() => { void refreshRules(); }, [onActiveRules]);

  if (!canModerate && !canReport && !onActiveRules) return null;
  const durationMinutes = Number(duration);
  const durationValid = Number.isFinite(durationMinutes) && durationMinutes > 0;
  const durationMs = durationValid ? durationMinutes * 60 * 1000 : 0;
  const slowmodeValue = Number(slowmodeSeconds || 0);
  const slowmodeValid = Number.isFinite(slowmodeValue) && slowmodeValue >= 0;
  const viewingSelf = Boolean(currentMemberId) && memberId === currentMemberId;
  const subject = viewingSelf ? "You are" : `${memberName(memberId)} is`;
  const channelName = (id: string) => channels.find((channel) => channel.id === id)?.name || "a channel";

  return (
    <section {...stylex.props(panel.panel)} aria-label="Safety controls">
      <header {...stylex.props(panel.head)}><h3 {...stylex.props(panel.h3)}>Safety controls</h3></header>
      <div {...stylex.props(panel.body)}>
        {canModerate ? (
          <>
            <h4 {...stylex.props(section.heading)}>Member access</h4>
            <p {...stylex.props(notice.warning)}>Timeouts and quarantines limit a member’s participation. Record a reason before applying either action.</p>
            <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Member</span><select {...stylex.props(field.input)} value={memberId} onChange={(event) => setMemberId(event.target.value)}>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
            <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Duration (minutes)</span><input {...stylex.props(field.input)} inputMode="numeric" value={duration} onChange={(event) => setDuration(event.target.value)} /></label>
            <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Reason</span><textarea {...stylex.props(field.input)} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Only authorized moderators can view this reason" /></label>
            <div {...stylex.props(button.actions)}>
              {onTimeoutMember ? <button type="button" disabled={!memberId || !durationValid} {...stylex.props(button.btn, button.secondary)} onClick={() => void run(() => onTimeoutMember(memberId, { durationMs, reason }), "Member timed out.")}>Timeout member</button> : null}
              {onQuarantineMember ? <button type="button" disabled={!memberId || !durationValid} {...stylex.props(button.btn, button.secondary)} onClick={() => void run(() => onQuarantineMember(memberId, { durationMs, scopeId, reason }), "Member quarantined.")}>Quarantine member</button> : null}
            </div>
            {status?.timeout ? <div><p {...stylex.props(misc.hint)}>Timed out{status.timeout.expiresAt ? ` until ${new Date(status.timeout.expiresAt).toLocaleString()}` : " indefinitely"}.</p>{onClearTimeout ? <button type="button" {...stylex.props(button.btn, button.secondary)} onClick={() => void run(() => onClearTimeout(memberId, status.timeout!.revision, reason), "Timeout cleared.")}>Clear timeout</button> : null}</div> : null}
            {status?.quarantine ? <div><p {...stylex.props(misc.hint)}>Quarantined{status.quarantine.scopeId ? ` in #${channelName(status.quarantine.scopeId)}` : ""}{status.quarantine.expiresAt ? ` until ${new Date(status.quarantine.expiresAt).toLocaleString()}` : " indefinitely"}.</p>{onClearQuarantine ? <button type="button" {...stylex.props(button.btn, button.secondary)} onClick={() => void run(() => onClearQuarantine(memberId, status.quarantine!.revision, reason), "Quarantine cleared.")}>Clear quarantine</button> : null}</div> : null}
            {channels.length ? <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Channel</span><select {...stylex.props(field.input)} value={scopeId} onChange={(event) => setScopeId(event.target.value)}>{channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</select></label> : null}
            {channels.length && onSetSlowmode ? <form onSubmit={(event) => { event.preventDefault(); if (!slowmodeValid) return; void run(() => onSetSlowmode(scopeId, slowmodeValue * 1000, { reason }), "Slow mode updated."); }}>
              <h4 {...stylex.props(section.heading)}>Channel pacing</h4>
              <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Slow mode (seconds)</span><input {...stylex.props(field.input)} inputMode="numeric" value={slowmodeSeconds} onChange={(event) => setSlowmodeSeconds(event.target.value)} /></label>
              <button type="submit" disabled={!slowmodeValid} {...stylex.props(button.btn, button.secondary)}>Set slow mode</button>
            </form> : null}
          </>
        ) : null}
        {!canModerate && status?.timeout ? <p {...stylex.props(misc.hint)}>{subject} timed out{status.timeout.expiresAt ? ` until ${new Date(status.timeout.expiresAt).toLocaleString()}` : " indefinitely"}.</p> : null}
        {!canModerate && status?.quarantine ? <p {...stylex.props(misc.hint)}>{subject} quarantined{status.quarantine.scopeId ? ` in #${channelName(status.quarantine.scopeId)}` : ""}{status.quarantine.expiresAt ? ` until ${new Date(status.quarantine.expiresAt).toLocaleString()}` : " indefinitely"}.</p> : null}
        {onActiveRules ? <section aria-label="Room rules">
          <h4 {...stylex.props(section.heading)}>Room rules</h4>
          {rules ? <><p {...stylex.props(misc.hint)}>{rules.text}</p><p {...stylex.props(misc.hint)}>{rules.accepted ? "You accepted the current rules." : "You have not accepted the current rules."}</p>{onAcceptRules && !rules.accepted ? <button type="button" {...stylex.props(button.btn, button.secondary)} onClick={() => void run(() => onAcceptRules(rules.version), "Rules accepted.")}>Accept rules</button> : null}</> : <p {...stylex.props(misc.hint)}>No active rules.</p>}
          {canModerate && onPublishRules ? <form onSubmit={(event) => { event.preventDefault(); void run(() => onPublishRules(rulesText, Number(rulesVersion), rulesRequired, reason), "Rules published."); }}>
            <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Rules</span><textarea {...stylex.props(field.input)} rows={3} value={rulesText} onChange={(event) => setRulesText(event.target.value)} /></label>
            <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Version</span><input {...stylex.props(field.input)} inputMode="numeric" value={rulesVersion} onChange={(event) => setRulesVersion(event.target.value)} /></label>
            <label {...stylex.props(layout.checkbox)}><input type="checkbox" checked={rulesRequired} onChange={(event) => setRulesRequired(event.target.checked)} /> Require acceptance</label>
            <button type="submit" {...stylex.props(button.btn, button.secondary)}>Publish rules</button>
          </form> : null}
        </section> : null}
        {canReport && onReportMember ? <form onSubmit={(event) => { event.preventDefault(); if (validReportMember && reportReason.trim()) void run(() => onReportMember(memberId, reportReason.trim()), "Report submitted privately."); }}>
          <h4 {...stylex.props(section.heading)}>Private report</h4>
          <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Report a member</span><select {...stylex.props(field.input)} value={memberId} onChange={(event) => setMemberId(event.target.value)}>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
          <textarea {...stylex.props(field.input)} rows={2} value={reportReason} onChange={(event) => setReportReason(event.target.value)} placeholder="Describe the issue" aria-label="Report reason" />
          <button type="submit" disabled={!validReportMember || !reportReason.trim()} {...stylex.props(button.btn, button.danger)}>Submit private report</button>
        </form> : null}
        {canModerate && onReportInbox ? <section aria-label="Report inbox">
          <button type="button" {...stylex.props(button.btn, button.secondary)} onClick={() => void run(async () => { setReports(await onReportInbox()); setReportsLoaded(true); }, "Reports loaded.")}>Load report inbox</button>
          {reportsLoaded && !reports.length ? <p>No reports.</p> : null}
          <label>Resolution reason<textarea value={resolutionReason} onChange={(event) => setResolutionReason(event.target.value)} /></label>
          {reports.map((report) => <article key={report.id}>
            <h4>{memberName(report.targetMemberId)}</h4>{onOpenReportContext ? <button type="button" onClick={() => onOpenReportContext(report)}>Open member profile</button> : null}
            <p>Reported by {memberName(report.reporterMemberId)} · <time dateTime={new Date(report.createdAt).toISOString()}>{new Date(report.createdAt).toLocaleString()}</time></p>
            {report.scopeId ? <p>Channel: {report.scopeId}</p> : null}
            <p>{report.reason || "Reason unavailable"}</p><span>{report.status}</span>
            {report.resolvedBy ? <p>Reviewed by {memberName(report.resolvedBy)}{report.resolutionReason ? `: ${report.resolutionReason}` : ""}</p> : null}
            {(report.references || []).map((reference) => <p key={reference}>{reference.startsWith("media-room:") || reference.startsWith("call:") ? <><code>{reference}</code>{onOpenReportContext ? <button type="button" onClick={() => onOpenReportContext(report, reference)}>{reference.startsWith("media-room:") ? "Open reported voice room" : "Open participant context"}</button> : null}</> : <a href={messageHref(reference)}>Open reported message</a>}</p>)}
            {onResolveReport && report.status === "open" ? <><button type="button" onClick={() => void run(() => onResolveReport(report.id, "resolved", resolutionReason.trim() || undefined), "Report resolved.")}>Resolve</button><button type="button" onClick={() => void run(() => onResolveReport(report.id, "dismissed", resolutionReason.trim() || undefined), "Report dismissed.")}>Dismiss</button></> : null}
          </article>)}
        </section> : null}
        {canModerate && onAuditQuery ? <section aria-label="Moderation audit">
          <label>Audit action<input value={auditAction} onChange={(event) => setAuditAction(event.target.value)} placeholder="All actions" /></label>
          <label>Audit target<input value={auditTarget} onChange={(event) => setAuditTarget(event.target.value)} placeholder="All members" /></label>
          <label>Audit actor<input value={auditActor} onChange={(event) => setAuditActor(event.target.value)} placeholder="Member ID" /></label>
          <label>Audit from<input type="datetime-local" value={auditAfter} onChange={(event) => setAuditAfter(event.target.value)} /></label>
          <label>Audit through<input type="datetime-local" value={auditBefore} onChange={(event) => setAuditBefore(event.target.value)} /></label>
          <button type="button" {...stylex.props(button.btn, button.secondary)} onClick={() => void run(async () => { setAudit(await onAuditQuery(auditQuery())); setAuditLoaded(true); }, "Audit loaded.")}>Load moderation audit</button>
          {audit.map((entry) => <article key={`${entry.sequence}-${entry.operationId}`}>
            <p>{entry.action}: {entry.reason || "No reason"}</p>
            <p>{memberName(entry.actorMemberId)}{entry.targetMemberId ? ` → ${memberName(entry.targetMemberId)}` : ""} · <time dateTime={new Date(entry.createdAt).toISOString()}>{new Date(entry.createdAt).toLocaleString()}</time>{entry.scopeId ? ` · ${entry.scopeId}` : ""}</p>
            {entry.changes && Object.keys(entry.changes).length ? <dl>{Object.entries(entry.changes).map(([key, value]) => <React.Fragment key={key}><dt>{key}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd></React.Fragment>)}</dl> : null}
          </article>)}
          {auditLoaded && audit.length ? <button type="button" onClick={() => void run(async () => {
            const next = await onAuditQuery(auditQuery(Math.max(...audit.map((entry) => entry.sequence))));
            setAudit((current) => [...new Map([...current, ...next].map((entry) => [entry.operationId, entry])).values()]);
          }, "Audit page loaded.")}>Load more audit entries</button> : null}
        </section> : null}
        {message ? <p role="status" {...stylex.props(misc.hint)}>{message}</p> : null}
        {error ? <p role="alert" {...stylex.props(misc.hint)}>{error}</p> : null}
        <p {...stylex.props(misc.hint)}>Automated moderation follows this room&apos;s notification settings.</p>
      </div>
    </section>
  );
}
