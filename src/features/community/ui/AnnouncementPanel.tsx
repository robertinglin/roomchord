import React, { useEffect, useRef, useState } from "react";
import type { AnnouncementChannelState, AnnouncementSource, AnnouncementsClient } from "@mtngg/sdk/browser/announcements";
import { Button } from "@shared/ui/design";

type Message = { id: string; body?: string; deletedAt?: number | null; removedAt?: number | null };
export function AnnouncementPanel({ client, channelId, messages, onOpenSource }: {
  client?: AnnouncementsClient; channelId: string; messages: readonly Message[];
  onOpenSource?: (roomId: string) => void | Promise<void>;
}) {
  const [state, setState] = useState<AnnouncementChannelState>();
  const [sources, setSources] = useState<AnnouncementSource[]>([]);
  const [sourceValue, setSourceValue] = useState("");
  const [messageId, setMessageId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(20);
  const scope = useRef(channelId);
  scope.current = channelId;
  useEffect(() => {
    setState(undefined); setSources([]); setSourceValue(""); setMessageId(""); setError(""); setBusy(false); setLimit(20);
    if (!client) return;
    let active = true;
    let loading = false;
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try { const next = await client.state(channelId); if (active) setState(next); }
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
      const next = await client.state(startedIn);
      if (scope.current === startedIn) setState(next);
    } catch (value) {
      if (scope.current === startedIn) setError(value instanceof Error ? value.message : "The announcement action did not complete.");
    } finally { if (scope.current === startedIn) setBusy(false); }
  }
  if (!client) return null;
  if (state && !state.canManage && !state.deliveries.length) return null;
  const deliveries = state?.deliveries || [];
  const availableMessages = messages.filter(message => !message.deletedAt && !message.removedAt).slice(-100).reverse();
  const selectedSource = sources.find(source => JSON.stringify([source.roomId, source.channelId]) === sourceValue);
  return <details className="community-card" aria-label="Announcements">
    <summary>Announcements{deliveries.length ? ` (${deliveries.length})` : ""}</summary>
    {error ? <p role="alert">{error}</p> : null}
    {state?.issues.map(issue => <p role="status" key={issue.followId}>{issue.reason}</p>)}
    {state?.canManage ? <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
      <h3>Follow an announcement channel</h3>
      <p>Only publishers named by the source room’s owner or admin are accepted; this room checks that list against the source room’s signed history. New publications are copied while the following moderator has both rooms open. Delivery resumes when that moderator reconnects. Unfollowing stops future copies and keeps existing copies.</p>
      <Button onClick={() => void run(async () => { const result = await client.sources(); if (scope.current === channelId) setSources(result); })}>Find joined announcement channels</Button>
      <label>Source channel <select value={sourceValue} onChange={event => setSourceValue(event.target.value)}>
        <option value="">Select a source</option>
        {sources.map(source => <option key={JSON.stringify([source.roomId, source.channelId])} value={JSON.stringify([source.roomId, source.channelId])}>{source.roomName} / #{source.channelName}</option>)}
      </select></label>
      <Button disabled={!selectedSource} onClick={() => selectedSource && void run(() => client.follow({ channelId, sourceRoomId: selectedSource.roomId, sourceChannelId: selectedSource.channelId }))}>Follow channel</Button>
      <ul>{state.follows.filter(follow => follow.active).map(follow => <li key={follow.id}>
        {follow.source.roomName} / #{follow.source.channelName}{" "}
        <Button onClick={() => void run(() => client.unfollow({ channelId, followId: follow.id }))}>Unfollow {follow.source.channelName}</Button>
      </li>)}</ul>
      <Button onClick={() => void run(() => client.sync(channelId))}>Retry announcement delivery</Button>
      {state.isAnnouncement ? <>
        <h3>Publish to followers</h3>
        <p>Publishing shares this message with rooms that follow this channel. Edits and deletion update copies after a source moderator reconnects and delivery resumes. Attachments stay in the source channel.</p>
        <label>Message to publish <select value={messageId} onChange={event => setMessageId(event.target.value)}>
          <option value="">Select a message</option>
          {availableMessages.map(message => <option key={message.id} value={message.id}>{message.body?.slice(0, 140) || "Message with attachments"}</option>)}
        </select></label>
        <Button disabled={!messageId} onClick={() => void run(() => client.publish({ channelId, messageId }))}>Publish selected message</Button>
        <ul>{state.publications.filter(publication => !publication.proof.payload.withdrawn).map(publication => <li key={publication.id}>
          {publication.proof.payload.body.slice(0, 120) || "Message with attachments"}{" "}
          <Button onClick={() => void run(() => client.publish({ channelId, messageId: publication.messageId, withdrawn: true }))}>Withdraw publication</Button>
        </li>)}</ul>
      </> : null}
    </fieldset> : null}
    <section aria-label="Followed announcements">
      {!deliveries.length ? <p>No followed announcements have arrived.</p> : <ol style={{ paddingLeft: 20 }}>
        {deliveries.slice(0, limit).map(delivery => <li key={delivery.id}>
          <strong>{delivery.source.roomName} / #{delivery.source.channelName}</strong>{" · "}{delivery.authorName}{" · "}
          <time dateTime={new Date(delivery.publishedAt).toISOString()}>{new Date(delivery.publishedAt).toLocaleString()}</time>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{delivery.withdrawn ? "This publication was withdrawn." : delivery.body}</p>
          {!delivery.withdrawn && delivery.attachmentCount ? <p>{delivery.attachmentCount} attachment{delivery.attachmentCount === 1 ? "" : "s"} in the source channel.</p> : null}
          {onOpenSource ? <Button onClick={() => void run(async () => { await onOpenSource(delivery.source.roomId); })}>Open source room</Button> : null}
        </li>)}
      </ol>}
      {deliveries.length > limit ? <Button onClick={() => setLimit(value => value + 20)}>Show more announcements</Button> : null}
    </section>
  </details>;
}
