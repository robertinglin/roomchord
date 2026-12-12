import React, { useEffect, useState } from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { getRooms, type Room } from "@mtngg/sdk/client";
import type { NotificationInboxSnapshot, NotificationIntent } from "@mtngg/sdk/browser/notifications";
import type { ConversationNavigationTarget } from "@shared/model/conversationNavigation";
import type { Mosh } from "../../../../types";
import * as stylex from "@stylexjs/stylex";
import { NavRow } from "@shared/ui/design";
import { InboxGlyph } from "@shared/ui/design/icons";
import { Modal } from "@shared/ui/Modal";
import { tokens } from "../../../shared/ui/theme.stylex";

const styles = stylex.create({
  panel: { display: "grid", gap: "12px" },
  filters: { display: "flex", gap: "4px", padding: "3px", borderRadius: "9px", backgroundColor: tokens.surfaceDeep, justifySelf: "start" },
  filter: { border: 0, padding: "5px 11px", borderRadius: "7px", fontSize: "13px", fontWeight: 600, color: tokens.muted, backgroundColor: "transparent", cursor: "pointer", ":hover": { color: tokens.fg } },
  filterOn: { color: tokens.fg, backgroundColor: tokens.panelActive },
  list: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "2px" },
  item: { position: "relative", display: "flex", alignItems: "flex-start", gap: "8px", borderRadius: tokens.radiusItem, ":hover": { backgroundColor: tokens.panelHover } },
  entry: { flex: 1, minWidth: 0, display: "grid", gap: "2px", padding: "9px 10px", border: 0, background: "none", color: tokens.fg, textAlign: "left", cursor: "pointer", borderRadius: tokens.radiusItem },
  entryHead: { display: "flex", alignItems: "center", gap: "8px", minWidth: 0 },
  dot: { width: "8px", height: "8px", borderRadius: "50%", backgroundColor: tokens.accent, flex: "0 0 auto" },
  title: { flex: 1, minWidth: 0, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  time: { fontSize: "11.5px", color: tokens.quiet, flex: "0 0 auto" },
  room: { fontSize: "11.5px", color: tokens.accent },
  body: { fontSize: "13px", color: tokens.muted, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" },
  markRead: { flex: "0 0 auto", margin: "8px 8px 0 0", border: 0, padding: "4px 8px", borderRadius: "6px", fontSize: "12px", color: tokens.muted, backgroundColor: "transparent", cursor: "pointer", ":hover": { color: tokens.fg, backgroundColor: tokens.panelActive } },
  note: { margin: 0, fontSize: "12.5px", color: tokens.quiet },
  error: { margin: 0, fontSize: "13px", color: tokens.danger },
  empty: { margin: 0, padding: "28px 0", textAlign: "center", color: tokens.muted, fontSize: "14px" },
});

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
    catch (reason) { console.warn("Marking activity read failed:", reason); setError("Couldn't mark that as read."); }
  }
  async function openEntry(item: InboxItem) {
    const target = targetFor(item);
    if (item.source.roomId === currentRoomId) { setOpen(false); onOpen(target); return; }
    try {
      const scope = target.scope;
      if (!scope) throw new Error("The original conversation is unavailable.");
      const appContext: Record<string, string> = { messageId: target.messageId || "" };
      if (scope.scopeType === "channel") Object.assign(appContext, { view: "channel", channelId: scope.scopeId });
      else if (scope.scopeType === "direct.thread") Object.assign(appContext, { view: "dm", threadId: scope.scopeId });
      else Object.assign(appContext, { view: "thread", threadId: scope.scopeId });
      await live.social.openRoom(item.source.roomId, appContext);
      setError("");
      setOpen(false);
    } catch (reason) {
      console.warn("Opening activity failed:", reason);
      setError("Couldn't open that conversation.");
    }
  }
  const settled = sources.every((source) => source.snapshot.status === "ready");
  return <>
    <NavRow icon={<InboxGlyph size={18} />} label="Inbox" badge={unreadCount} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} />
    <Modal open={open} onClose={() => setOpen(false)} wide icon={<InboxGlyph size={20} />} title="Inbox"
      description={sources.length > 1 ? `Activity from ${sources.length} rooms in this stack.` : "Mentions, replies and activity from this room."}>
      <section aria-label="Activity inbox" {...stylex.props(styles.panel)}>
        <div role="group" aria-label="Inbox filter" {...stylex.props(styles.filters)}>
          {(["unread", "mentions", "all"] as const).map((value) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} {...stylex.props(styles.filter, filter === value && styles.filterOn)}>
            {value === "unread" ? `Unread${unreadCount ? ` (${unreadCount})` : ""}` : value === "mentions" ? "Mentions" : "All activity"}
          </button>)}
        </div>
        {!settled ? <p role="status" {...stylex.props(styles.note)}>{sources.some((source) => source.snapshot.status === "loading") ? "Loading…" : "Some activity couldn't be loaded yet."}</p> : null}
        {error ? <p role="alert" {...stylex.props(styles.error)}>{error}</p> : null}
        {entries.length ? <ol {...stylex.props(styles.list)}>{entries.map((item) => {
          const { source, entry } = item;
          const intent = entry.intent as NotificationIntent;
          const isUnread = unread(item);
          return <li key={`${source.roomId}:${entry.id}`} {...stylex.props(styles.item)}>
            <button type="button" onClick={() => { void openEntry(item); }} {...stylex.props(styles.entry)}>
              <span {...stylex.props(styles.entryHead)}>
                {isUnread ? <span {...stylex.props(styles.dot)}><span className="visually-hidden">Unread</span></span> : null}
                <strong {...stylex.props(styles.title)}>{intent.presentation.title}</strong>
                <time dateTime={new Date(entry.createdAt).toISOString()} {...stylex.props(styles.time)}>{new Date(entry.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>
              </span>
              {sources.length > 1 ? <small {...stylex.props(styles.room)}>{source.label}</small> : null}
              {intent.presentation.body ? <span {...stylex.props(styles.body)}>{intent.presentation.body}</span> : null}
            </button>
            {isUnread ? <button type="button" onClick={() => { void markRead(item); }} {...stylex.props(styles.markRead)}>Mark read</button> : null}
          </li>;
        })}</ol> : settled ? <p {...stylex.props(styles.empty)}>{filter === "unread" ? "You're all caught up." : filter === "mentions" ? "No mentions yet." : "No recent activity."}</p> : null}
        {sources.some((source) => source.snapshot.truncated) ? <p {...stylex.props(styles.note)}>Older activity is available in conversation history.</p> : null}
      </section>
    </Modal>
  </>;
}
