import React, { useEffect, useState } from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { getRooms, type Room } from "@mtngg/sdk/client";
import type { NotificationInboxSnapshot, NotificationIntent } from "@mtngg/sdk/browser/notifications";
import type { ConversationNavigationTarget } from "@shared/model/conversationNavigation";
import type { Mosh } from "../../../../types";

const empty: NotificationInboxSnapshot = { entries: [], unread: 0, status: "loading", truncated: false };
type Source = { room: Room<Mosh>; roomId: string; label: string; snapshot: NotificationInboxSnapshot };
type InboxItem = { source: Source; entry: NotificationInboxSnapshot["entries"][number] };

function inboxSource(room: Room<Mosh>): Source {
  const roomId = String(room.envelope?.room?.id || "");
  return { room, roomId, label: room.envelope?.room?.name || roomId || "Current room", snapshot: room.notifications?.inbox?.() || empty };
}

function targetFor({ entry }: InboxItem): ConversationNavigationTarget {
  const intent = entry.intent as NotificationIntent;
  const params = intent.link?.params || {};
  const directId = params.directThreadId || (intent.scope.type === "direct.thread" ? intent.scope.id : undefined);
  const threadId = params.threadId || (intent.scope.type === "thread" ? intent.scope.id : undefined);
  const channelId = params.channelId || (intent.scope.type === "channel" ? intent.scope.id : undefined);
  const scope = directId ? { scopeType: "direct.thread" as const, scopeId: directId }
    : threadId ? { scopeType: "thread" as const, scopeId: threadId }
      : channelId ? { scopeType: "channel" as const, scopeId: channelId } : undefined;
  return { scope, messageId: params.messageId || entry.operationId };
}

/** The launcher supplies a separate authenticated handle for every selected room. */
export function ActivityInbox({ onOpen }: { onOpen: (target: ConversationNavigationTarget) => void }) {
  const { live, social } = useChatRuntime();
  const [sources, setSources] = useState<Source[]>(() => [inboxSource(live)]);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"unread" | "mentions" | "all">("unread");
  const [error, setError] = useState("");
  const currentRoomId = String(live.envelope?.room?.id || "");
  useEffect(() => {
    let active = true;
    let rooms: readonly Room<Mosh>[] = [live];
    try { rooms = getRooms<Mosh>(); } catch { /* An injected single-room client has no launcher stack. */ }
    const unique = new Map(rooms.map((room) => [String(room.envelope?.room?.id || ""), room]));
    unique.set(currentRoomId, live);
    const initial = [...unique.values()].map(inboxSource);
    setSources(initial);
    const refresh = (roomId: string, snapshot: NotificationInboxSnapshot) => {
      if (active) setSources((current) => current.map((source) => source.roomId === roomId ? { ...source, snapshot } : source));
    };
    const unsubscribe = initial.flatMap((source) => [
      source.room.notifications?.subscribeInbox?.((snapshot) => refresh(source.roomId, snapshot)),
      source.room.subscribe?.(() => refresh(source.roomId, source.room.notifications?.inbox?.() || empty))
    ]);
    return () => { active = false; unsubscribe.forEach((stop) => stop?.()); };
  }, [live, currentRoomId]);
  const unread = ({ source, entry }: InboxItem) => {
    const read = source.room.notifications?.getReadCursor(entry.scopeKey);
    return !read || entry.cursor.createdAt > read.createdAt || entry.cursor.createdAt === read.createdAt && entry.cursor.operationId > read.operationId;
  };
  const permittedEntries = sources.flatMap((source) => source.snapshot.entries.map((entry) => ({ source, entry }))).filter((item) => {
    const { source, entry } = item;
    const intent = entry.intent as NotificationIntent;
    if (!intent?.operation || source.room.status && source.room.status !== "connected") return false;
    if (intent.roomId && intent.roomId !== source.roomId) return false;
    const memberId = intent.actor?.memberId || "";
    if (source.roomId === currentRoomId && (social.blockedMemberIds.includes(memberId) || social.ignoredMemberIds.includes(memberId))) return false;
    if (social.state?.contacts.some((contact) => contact.memberIds[source.roomId] === memberId && (contact.blocked || contact.ignored))) return false;
    // Repeat the live projection check on a permission change before the next
    // journal refresh. Each room retains its own actor and capability.
    const scope = targetFor(item).scope;
    if (source.room.state && scope?.scopeType === "channel" && !source.room.state.channels.some((channel) => channel.id === scope.scopeId && !channel.archivedAt)) return false;
    if (source.room.state && scope?.scopeType === "direct.thread") {
      const thread = source.room.state.directThreads?.[scope.scopeId as keyof typeof source.room.state.directThreads];
      if (!thread || thread.archivedAt || !thread.userIds.includes(source.room.actor.memberId)) return false;
    }
    if (source.room.state && scope?.scopeType === "thread") {
      const thread = source.room.state.commentThreads?.[scope.scopeId as keyof typeof source.room.state.commentThreads];
      if (!thread || thread.archivedAt) return false;
    }
    return true;
  });
  const unreadCount = permittedEntries.filter(unread).length;
  const entries = permittedEntries.filter((item) => {
    const intent = item.entry.intent as NotificationIntent;
    if (filter === "unread") return unread(item);
    if (filter === "mentions") return intent.mentionedUserIds?.includes(item.source.room.actor.memberId);
    return true;
  }).sort((a, b) => b.entry.createdAt - a.entry.createdAt);
  async function markRead({ source, entry }: InboxItem) {
    try { await source.room.notifications?.markRead(entry.scopeKey, entry.cursor, { source: "manual" }); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save the read position."); }
  }
  async function openEntry(item: InboxItem) {
    const target = targetFor(item);
    if (item.source.roomId === currentRoomId) { onOpen(target); return; }
    try {
      const scope = target.scope;
      if (!scope) throw new Error("The original conversation is unavailable.");
      const appContext: Record<string, string> = { messageId: target.messageId || "" };
      if (scope.scopeType === "channel") Object.assign(appContext, { view: "channel", channelId: scope.scopeId });
      else if (scope.scopeType === "direct.thread") Object.assign(appContext, { view: "dm", threadId: scope.scopeId });
      else Object.assign(appContext, { view: "thread", threadId: scope.scopeId });
      await live.social.openRoom(item.source.roomId, appContext);
      setError("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The room could not be opened."); }
  }
  return <section aria-label="Activity inbox" style={{ padding: 8 }}>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Inbox{unreadCount ? ` (${unreadCount})` : ""}</button>
    {open ? <div>
      <label>Show <select aria-label="Inbox filter" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="unread">Unread</option><option value="mentions">Mentions</option><option value="all">All activity</option></select></label>
      {sources.length > 1 ? <p>Activity from {sources.length} rooms in this stack.</p> : <p>Add Mosh rooms to a room stack in the launcher to combine their activity.</p>}
      {sources.some((source) => source.snapshot.status !== "ready") ? <p role="status">{sources.some((source) => source.snapshot.status === "loading") ? "Loading verified activity…" : "Some activity could not be loaded. Reconnect to retry."}</p> : null}
      {sources.some((source) => source.snapshot.truncated) ? <p>Older activity is available in conversation history.</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <ol style={{ maxHeight: "45vh", overflow: "auto", paddingLeft: 20 }}>{entries.map((item) => {
        const { source, entry } = item;
        const intent = entry.intent as NotificationIntent;
        return <li key={`${source.roomId}:${entry.id}`} style={{ marginBlock: 8 }}>
          <button type="button" onClick={() => { void openEntry(item); }} style={{ textAlign: "left" }}>
            {sources.length > 1 ? <small>{source.label}</small> : null}<strong>{intent.presentation.title}</strong><span style={{ display: "block" }}>{intent.presentation.body}</span><time dateTime={new Date(entry.createdAt).toISOString()}>{new Date(entry.createdAt).toLocaleString()}</time>
          </button>
          {unread(item) ? <button type="button" onClick={() => { void markRead(item); }}>Mark read</button> : <span> Read</span>}
        </li>;
      })}</ol>
      {sources.every((source) => source.snapshot.status === "ready") && !entries.length ? <p>No {filter === "all" ? "recent" : filter} activity.</p> : null}
    </div> : null}
  </section>;
}
