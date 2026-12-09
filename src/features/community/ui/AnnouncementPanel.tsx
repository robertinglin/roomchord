import React, { useEffect, useRef, useState } from "react";
import type { AnnouncementScopeState, AnnouncementSource, AnnouncementsClient } from "@mtngg/sdk/browser/announcements";
import { Button } from "@shared/ui/design";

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
  return <details className="community-card" aria-label="Announcements">
    <summary>Announcements{deliveries.length ? ` (${deliveries.length})` : ""}</summary>
    {error ? <p role="alert">{error}</p> : null}
    {state?.issues.map(issue => <p role="status" key={issue.followId}>{issue.reason}</p>)}
    {state && (state.canManage || state.canEnable) ? <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
      {state.canManage ? <>
        <h3>Follow an announcement channel</h3>
        <p>Only publishers named by the source room’s owner or admin are accepted; this room checks that list against the source room’s signed history. New announcements are copied while the following moderator has both rooms open. Delivery resumes when that moderator reconnects. Unfollowing stops future copies and keeps existing copies.</p>
        <Button onClick={() => void run(async () => { const result = await client.sources(); if (current.current === channelId) setSources(result); })}>Find joined announcement channels</Button>
        <label>Source channel <select value={sourceValue} onChange={event => setSourceValue(event.target.value)}>
          <option value="">Select a source</option>
          {sources.map(source => <option key={sourceKey(source)} value={sourceKey(source)}>{source.roomName} / #{source.scopeName}</option>)}
        </select></label>
        <Button disabled={!selectedSource} onClick={() => selectedSource && void run(() => client.follow({ ...scope, source: selectedSource }))}>Follow channel</Button>
        <ul>{state.follows.filter(follow => follow.active).map(follow => <li key={follow.id}>
          {follow.source.roomName} / #{follow.source.scopeName}{" "}
          <Button onClick={() => void run(() => client.unfollow({ ...scope, followId: follow.id }))}>Unfollow {follow.source.scopeName}</Button>
        </li>)}</ul>
        <Button onClick={() => void run(() => client.sync(scope))}>Retry announcement delivery</Button>
      </> : null}
      {!state.isSource && state.canEnable ? <>
        <h3>Publish from this channel</h3>
        <p>Other rooms can follow this channel after you make it an announcement source. Its moderators become the publishers.</p>
        <Button onClick={() => void run(() => client.enable({ ...scope, scopeName: channelName }))}>Make this channel an announcement source</Button>
      </> : null}
      {state.isSource && state.canManage ? <>
        <h3>Publish to followers</h3>
        <p>Rooms that follow this channel receive the announcement after a moderator with both rooms open delivers it.</p>
        <label>Announcement <textarea value={body} maxLength={32000} onChange={event => setBody(event.target.value)} /></label>
        <Button disabled={!body.trim()} onClick={() => void run(async () => { await client.publish({ ...scope, body }); setBody(""); })}>Publish announcement</Button>
        <ul>{state.publications.filter(publication => !publication.proof.payload.withdrawn).map(publication => <li key={publication.id}>
          {publication.proof.payload.body.slice(0, 120)}{" "}
          <Button onClick={() => void run(() => client.publish({ ...scope, announcementId: publication.announcementId, withdrawn: true }))}>Withdraw announcement</Button>
        </li>)}</ul>
      </> : null}
    </fieldset> : null}
    <section aria-label="Followed announcements">
      {!deliveries.length ? <p>No followed announcements have arrived.</p> : <ol style={{ paddingLeft: 20 }}>
        {deliveries.slice(0, limit).map(delivery => <li key={delivery.id}>
          <strong>{delivery.source.roomName} / #{delivery.source.scopeName}</strong>{" · "}{delivery.authorName}{" · "}
          <time dateTime={new Date(delivery.publishedAt).toISOString()}>{new Date(delivery.publishedAt).toLocaleString()}</time>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{delivery.withdrawn ? "This announcement was withdrawn." : delivery.body}</p>
          {onOpenSource ? <Button onClick={() => void run(async () => { await onOpenSource(delivery.source.roomId); })}>Open source room</Button> : null}
        </li>)}
      </ol>}
      {deliveries.length > limit ? <Button onClick={() => setLimit(value => value + 20)}>Show more announcements</Button> : null}
    </section>
  </details>;
}
