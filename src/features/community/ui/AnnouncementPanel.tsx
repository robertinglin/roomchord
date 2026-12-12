import React, { useEffect, useRef, useState } from "react";
import { useConfirm } from "@shared/ui/ConfirmDialog";
import type { AnnouncementScopeState, AnnouncementSource, AnnouncementsClient } from "@mtngg/sdk/browser/announcements";
import * as stylex from "@stylexjs/stylex";
import { Button, ToolButton } from "@shared/ui/design";
import { MegaphoneGlyph } from "@shared/ui/design/icons";
import { Modal } from "@shared/ui/Modal";
import { tokens } from "../../../shared/ui/theme.stylex";

const styles = stylex.create({
  panel: { display: "grid", gap: "20px" },
  fieldset: { border: 0, margin: 0, padding: 0, minWidth: 0, display: "grid", gap: "20px" },
  section: { display: "grid", gap: "10px", minWidth: 0 },
  heading: { margin: 0, fontSize: "11.5px", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: tokens.quiet },
  help: { margin: 0, fontSize: "13px", lineHeight: 1.45, color: tokens.muted },
  row: { display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "8px" },
  field: { display: "grid", gap: "5px", flex: "1 1 220px", minWidth: 0 },
  fieldLabel: { fontSize: "12px", fontWeight: 600, color: tokens.muted },
  select: { height: "34px", padding: "0 10px", borderRadius: tokens.radiusItem, border: `1px solid ${tokens.border}`, backgroundColor: tokens.fieldBg, color: tokens.fg, font: "inherit", fontSize: "13.5px" },
  textarea: { padding: "8px 10px", borderRadius: tokens.radiusItem, border: `1px solid ${tokens.border}`, backgroundColor: tokens.fieldBg, color: tokens.fg, font: "inherit", fontSize: "14px", resize: "vertical" },
  primary: { height: "34px", padding: "0 14px", border: 0, borderRadius: tokens.radiusItem, backgroundColor: tokens.accent, color: tokens.accentInk, fontWeight: 600, fontSize: "13.5px", cursor: "pointer", ":hover": { backgroundColor: tokens.accentHover }, ":disabled": { backgroundColor: tokens.fieldBg, color: tokens.quiet, cursor: "not-allowed" } },
  secondary: { height: "34px", padding: "0 12px", border: `1px solid ${tokens.border}`, borderRadius: tokens.radiusItem, backgroundColor: "transparent", color: tokens.fg, fontWeight: 600, fontSize: "13.5px", cursor: "pointer", ":hover": { backgroundColor: tokens.panelHover }, ":disabled": { color: tokens.quiet, cursor: "not-allowed" } },
  link: { justifySelf: "start", padding: 0, border: 0, background: "none", color: tokens.accent, fontSize: "13px", fontWeight: 600, cursor: "pointer", ":hover": { textDecoration: "underline" }, ":disabled": { color: tokens.quiet, cursor: "not-allowed" } },
  list: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "6px" },
  delivery: { display: "grid", gap: "4px", padding: "10px 12px", borderRadius: tokens.radiusPanel, backgroundColor: tokens.surfaceDeep },
  deliveryHead: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 10px", fontSize: "13.5px" },
  meta: { fontSize: "12px", color: tokens.quiet },
  body: { margin: 0, fontSize: "14px", lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
  withdrawn: { color: tokens.quiet, fontStyle: "italic" },
  follow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "6px 10px", borderRadius: tokens.radiusItem, backgroundColor: tokens.surfaceDeep, fontSize: "13.5px" },
  clip: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  empty: { margin: 0, padding: "14px 12px", borderRadius: tokens.radiusPanel, border: `1px dashed ${tokens.border}`, fontSize: "13px", color: tokens.muted, textAlign: "center" },
  error: { margin: 0, fontSize: "13px", color: tokens.danger },
  warning: { margin: 0, padding: "8px 10px", borderRadius: tokens.radiusItem, backgroundColor: "oklch(0.80 0.12 82 / 0.1)", fontSize: "13px", color: tokens.warning },
});

const sourceKey = (source: Pick<AnnouncementSource, "roomId" | "scopeType" | "scopeId">) => JSON.stringify([source.roomId, source.scopeType, source.scopeId]);

export function AnnouncementPanel({ client, channelId, channelName, onOpenSource }: {
  client?: AnnouncementsClient; channelId: string; channelName: string;
  onOpenSource?: (roomId: string) => void | Promise<void>;
}) {
  const [state, setState] = useState<AnnouncementScopeState>();
  const [sources, setSources] = useState<AnnouncementSource[]>([]);
  const [sourceValue, setSourceValue] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(20);
  const [open, setOpen] = useState(false);
  const current = useRef(channelId);
  current.current = channelId;
  const scope = { scopeType: "channel", scopeId: channelId };
  useEffect(() => {
    setState(undefined); setSources([]); setSourceValue(""); setBody(""); setError(""); setBusy(false); setLimit(20);
    if (!client) return;
    let active = true;
    let loading = false;
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try { const next = await client.state({ scopeType: "channel", scopeId: channelId }); if (active) setState(next); }
      catch (value) { if (active) setError(value instanceof Error ? value.message : "Announcements could not be loaded."); }
      finally { loading = false; }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [client, channelId]);
  async function run(task: () => Promise<unknown>) {
    if (!client) return;
    const startedIn = channelId;
    setBusy(true); setError("");
    try {
      await task();
      const next = await client.state({ scopeType: "channel", scopeId: startedIn });
      if (current.current === startedIn) setState(next);
    } catch (value) {
      if (current.current === startedIn) setError(value instanceof Error ? value.message : "The announcement action did not complete.");
    } finally { if (current.current === startedIn) setBusy(false); }
  }
  if (!client) return null;
  if (state && !state.canManage && !state.canEnable && !state.deliveries.length) return null;
  const deliveries = state?.deliveries || [];
  const selectedSource = sources.find(source => sourceKey(source) === sourceValue);
  const loadSources = () => run(async () => { const result = await client.sources(); if (current.current === channelId) setSources(result); });
  const canAdminister = !!state && (state.canManage || state.canEnable);
  const close = () => setOpen(false);
  const [confirmDialog, confirm] = useConfirm();
  return <>{confirmDialog}
    <ToolButton icon={<MegaphoneGlyph size={19} />} label="Announcements" count={deliveries.length} aria-haspopup="dialog" aria-expanded={open} active={open} onClick={() => setOpen(true)} />
    <Modal open={open} onClose={close} wide icon={<MegaphoneGlyph size={20} />} title="Announcements" description={`Follow or publish announcement channels for #${channelName}.`}>
    <div aria-label="Announcements" role="region" {...stylex.props(styles.panel)}>
    {error ? <p role="alert" {...stylex.props(styles.error)}>{error}</p> : null}
    {state?.issues.map(issue => <p role="status" key={issue.followId} {...stylex.props(styles.warning)}>{issue.reason}</p>)}
    <section aria-label="Followed announcements" {...stylex.props(styles.section)}>
      <h4 {...stylex.props(styles.heading)}>Latest</h4>
      {!deliveries.length ? <p {...stylex.props(styles.empty)}>No followed announcements have arrived.</p> : <ol {...stylex.props(styles.list)}>
        {deliveries.slice(0, limit).map(delivery => <li key={delivery.id} {...stylex.props(styles.delivery)}>
          <div {...stylex.props(styles.deliveryHead)}>
            <strong>{delivery.source.roomName} / #{delivery.source.scopeName}</strong>
            <span {...stylex.props(styles.meta)}>{delivery.authorName} · <time dateTime={new Date(delivery.publishedAt).toISOString()}>{new Date(delivery.publishedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time></span>
          </div>
          <p {...stylex.props(styles.body, delivery.withdrawn && styles.withdrawn)}>{delivery.withdrawn ? "This announcement was withdrawn." : delivery.body}</p>
          {onOpenSource ? <button type="button" {...stylex.props(styles.link)} onClick={() => void run(async () => { await onOpenSource(delivery.source.roomId); close(); })}>Open source room</button> : null}
        </li>)}
      </ol>}
      {deliveries.length > limit ? <Button onClick={() => setLimit(value => value + 20)}>Show more announcements</Button> : null}
    </section>
    {canAdminister ? <fieldset disabled={busy} {...stylex.props(styles.fieldset)}>
      {state.canManage ? <section {...stylex.props(styles.section)}>
        <h4 {...stylex.props(styles.heading)}>Follow a channel</h4>
        <p {...stylex.props(styles.help)}>Copy announcements from a channel in another room you’ve joined. Only publishers approved by that room’s owner or admin are accepted, and new posts arrive while a moderator has both rooms open.</p>
        <div {...stylex.props(styles.row)}>
          <label {...stylex.props(styles.field)}><span {...stylex.props(styles.fieldLabel)}>Source channel</span><select value={sourceValue} onChange={event => setSourceValue(event.target.value)} onFocus={() => { if (!sources.length && !busy) void loadSources(); }} {...stylex.props(styles.select)}>
            <option value="">{sources.length ? "Select a source" : "Select a source (find channels first)"}</option>
            {sources.map(source => <option key={sourceKey(source)} value={sourceKey(source)}>{source.roomName} / #{source.scopeName}</option>)}
          </select></label>
          <button type="button" {...stylex.props(styles.secondary)} onClick={() => void loadSources()}>Find joined announcement channels</button>
          <button type="button" {...stylex.props(styles.primary)} disabled={!selectedSource} onClick={() => selectedSource && void run(() => client.follow({ ...scope, source: selectedSource }))}>Follow channel</button>
        </div>
        {state.follows.some(follow => follow.active) ? <ul {...stylex.props(styles.list)}>{state.follows.filter(follow => follow.active).map(follow => <li key={follow.id} {...stylex.props(styles.follow)}>
          <span>{follow.source.roomName} / #{follow.source.scopeName}</span>
          <button type="button" {...stylex.props(styles.link)} onClick={() => void run(() => client.unfollow({ ...scope, followId: follow.id }))}>Unfollow {follow.source.scopeName}</button>
        </li>)}</ul> : null}
        <button type="button" {...stylex.props(styles.link)} onClick={() => void run(() => client.sync(scope))}>Retry announcement delivery</button>
      </section> : null}
      {!state.isSource && state.canEnable ? <section {...stylex.props(styles.section)}>
        <h4 {...stylex.props(styles.heading)}>Publish from #{channelName}</h4>
        <p {...stylex.props(styles.help)}>Let other rooms follow this channel. Its moderators become the publishers.</p>
        <div><button type="button" {...stylex.props(styles.secondary)} onClick={() => void run(() => client.enable({ ...scope, scopeName: channelName }))}>Make this channel an announcement source</button></div>
      </section> : null}
      {state.isSource && state.canManage ? <section {...stylex.props(styles.section)}>
        <h4 {...stylex.props(styles.heading)}>Publish to followers</h4>
        <label {...stylex.props(styles.field)}><span {...stylex.props(styles.fieldLabel)}>Announcement</span><textarea value={body} maxLength={32000} rows={3} onChange={event => setBody(event.target.value)} {...stylex.props(styles.textarea)} /></label>
        <div><button type="button" {...stylex.props(styles.primary)} disabled={!body.trim()} onClick={() => void run(async () => { await client.publish({ ...scope, body }); setBody(""); })}>Publish announcement</button></div>
        {state.publications.some(publication => !publication.proof.payload.withdrawn) ? <ul {...stylex.props(styles.list)}>{state.publications.filter(publication => !publication.proof.payload.withdrawn).map(publication => <li key={publication.id} {...stylex.props(styles.follow)}>
          <span {...stylex.props(styles.clip)}>{publication.proof.payload.body.slice(0, 120)}</span>
          <button type="button" {...stylex.props(styles.link)} onClick={() => { void confirm({ title: "Withdraw this announcement?", description: "Followers will see that it was withdrawn.", confirmLabel: "Withdraw" }).then((ok) => { if (ok) void run(() => client.publish({ ...scope, announcementId: publication.announcementId, withdrawn: true })); }); }}>Withdraw announcement</button>
        </li>)}</ul> : null}
      </section> : null}
    </fieldset> : null}
    </div>
    </Modal>
  </>;
}
