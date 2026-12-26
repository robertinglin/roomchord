import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MessageSendOptions } from "@shared/lib/draftStorage";
import { renderMentionNames } from "@entities/chat/model/mentions";
import { previewText } from "@features/messages/model/messageDisplay";
import * as stylex from "@stylexjs/stylex";
import type { Message } from "@entities/chat/model/types";
import type { CommentThread, ThreadComment } from "@entities/chat/model/types";
import { MessageComposer } from "@features/messages/ui/MessageComposer";
import { MessageRow } from "@features/messages/ui/MessageRow";
import { loadRecentReactions, rememberReaction } from "@features/messages/model/recentReactions";
import type { MessageForwardTarget } from "@entities/chat/model/messageForwardingTypes";
import { useChatUiActions, useChatUiStore, type PendingComposerText } from "@entities/chat/model/chatUiStore";
import {
  Button,
  ChatHeader,
  EmptyState,
  MessageList,
  NewMessagesButton,
  ToolButton,
} from "@shared/ui/design";
import { sectionShell } from "@shared/ui/design/sectionShell";
import { CloseGlyph, DirectMessageGlyph, HashGlyph, MenuGlyph, PinGlyph } from "@shared/ui/design/icons";
import type { AttachmentPreviewLoader, AttachmentRecord, AttachmentTransferState, EncryptedFileRecord, PendingAttachmentPreview } from "@shared/model/attachments";
import type { AttachmentPickerConfig } from "@shared/model/attachmentPicker";
import { ThreadPanel } from "@shared/ui/ThreadPanel";
import { useIsMobile } from "@shared/ui/useIsMobile";
import type { RoomHistoryState } from "@features/messages/model/useRoomHistory";
import type { PersonalUnreadMarker } from "@mtngg/sdk/client";
import type { Bookmark, Reminder } from "@mtngg/sdk/browser";
import type { NotificationPreferencesController } from "@entities/chat/model/useNotificationPreferences";
import type { NotificationScope } from "@mtngg/sdk/browser";
import { filterForumPosts, normalizeForumTagIds, type ForumLayout, type ForumTag } from "@entities/community/model/forum";
import { ForumPostFilter } from "@entities/community/ui/ForumPostFilter";
import { messageAnchorId } from "@entities/chat/model/messageLinks";

export type { MessageForwardTarget };
export type MessageForwardStatus = { kind: "success" | "error"; message: string; actionLabel?: string; onAction?: () => void };

export type MessageFeedProps = {
  title: string;
  subtitle?: string;
  messages: Message[];
  memberNamesById?: Record<string, string>;
  memberUsernamesById?: Record<string, string>;
  mentionRoles?: Record<string, string>;
  hiddenAuthorIds?: string[];
  channelNamesById?: Record<string, string>;
  onOpenChannel?: (channelId: string) => void;
  memberKindsById?: Record<string, "bot" | undefined>;
  memberAvatarsById?: Record<string, string>;
  forwardTargets?: MessageForwardTarget[];
  focusKey?: number;
  pendingComposerText?: PendingComposerText;
  currentUserId?: string;
  mode: "channel" | "dm";
  channelKind?: string;
  forumLayout?: ForumLayout;
  forumTags?: ForumTag[];
  onForumLayoutChange?: (layout: ForumLayout) => void;
  onCreateForumTag?: (name: string, color?: string) => void;
  onUpdateForumTag?: (tagId: string, name: string, color?: string) => void;
  onArchiveForumTag?: (tagId: string) => void;
  disabled?: boolean;
  feedKey?: string;
  onSend: (body: string, forumTagIds?: string[], options?: MessageSendOptions) => void | Promise<unknown>;
  onReply?: (messageId: string, body: string, forumTagIds?: string[], options?: MessageSendOptions) => void | Promise<unknown>;
  draftKey?: string;
  draftOwner?: string;
  isDelivered?: (clientOperationId: string) => boolean;
  onDelivered?: () => void;
  onVisibleMessage?: (message: Message) => void;
  onTypingChange?: (typing: boolean) => void;
  onOpenCommands?: () => void;
  /** Conversation-scoped tools shown as icon buttons in the header. */
  headerActions?: React.ReactNode;
  typingNames?: string[];
  onReport?: (message: Message) => void;
  renderThread?: (thread: CommentThread, onClose: () => void, onOpenSource: () => void) => React.ReactNode;
  onReact?: (messageId: string, emoji: string) => void;
  onForward?: (message: Message, target: MessageForwardTarget) => void;
  forwardStatus?: MessageForwardStatus;
  onPin?: (messageId: string) => void;
  onUnpin?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
  onEdit?: (messageId: string, body: string) => void;
  onDirectMessage?: (memberId: string) => void;
  commentThreads?: CommentThread[];
  comments?: ThreadComment[];
  onCreateThread?: (message: Message) => Promise<string | undefined> | string | void;
  onAddThreadComment?: (threadId: string, body: string) => void;
  onResolveThread?: (threadId: string, resolved: boolean) => void;
  onArchiveThread?: (threadId: string) => void;
  onReopenThread?: (threadId: string) => void;
  onLockThread?: (threadId: string) => void;
  onUnlockThread?: (threadId: string) => void;
  notificationPreferences?: NotificationPreferencesController;
  notificationRoomId?: string;
  onAddThreadMember?: (threadId: string, memberId: string) => void;
  onRemoveThreadMember?: (threadId: string, memberId: string) => void;
  canDeleteMessage?: (message: Message) => boolean;
  canEditMessage?: (message: Message) => boolean;
  attachmentRecords?: AttachmentRecord[];
  fileRecords?: EncryptedFileRecord[];
  attachmentTransfer?: AttachmentTransferState;
  onDownloadFile?: (file: EncryptedFileRecord) => void;
  onPreviewFile?: AttachmentPreviewLoader;
  onOpenAttachment?: (attachment: AttachmentRecord) => void;
  history?: RoomHistoryState;
  personalUnreadMarker?: PersonalUnreadMarker;
  onMarkUnread?: (message: Message) => void;
  onClearUnread?: () => void;
  bookmarks?: Bookmark[];
  reminders?: Reminder[];
  onAddBookmark?: (message: Message) => void;
  onRemoveBookmark?: (bookmarkId: string) => void;
  onAddReminder?: (message: Message) => void;
  onRemoveReminder?: (reminderId: string) => void;
  onShareDrive?: (file: File) => void;
  onUploadFile?: (file: File) => void;
  advancedPicker?: AttachmentPickerConfig;
  attachmentUnavailableReason?: string;
  canSendWithoutText?: boolean;
  pendingAttachments?: PendingAttachmentPreview[];
  onRemovePendingAttachment?: (id: string) => void;
};

function historyRecordLabel(record: Record<string, unknown>, fallback: string) {
  for (const key of ["body", "text", "title"]) {
    if (typeof record[key] === "string" && record[key]) return record[key] as string;
  }
  return fallback;
}

export function MessageFeed({
  title,
  subtitle,
  messages,
  memberNamesById = {},
  memberUsernamesById = {},
  mentionRoles = {},
  hiddenAuthorIds = [],
  channelNamesById = {},
  onOpenChannel,
  memberKindsById = {},
  memberAvatarsById = {},
  forwardTargets = [],
  focusKey,
  pendingComposerText,
  currentUserId,
  mode,
  channelKind,
  forumLayout = "list",
  forumTags = [],
  onForumLayoutChange,
  onCreateForumTag,
  onUpdateForumTag,
  onArchiveForumTag,
  disabled,
  feedKey,
  onSend,
  draftKey,
  draftOwner,
  isDelivered,
  onDelivered,
  onVisibleMessage,
  onTypingChange,
  onOpenCommands,
  headerActions,
  typingNames = [],
  onReport,
  renderThread,
  onReply,
  onReact,
  onForward,
  forwardStatus,
  onPin,
  onUnpin,
  onDelete,
  onEdit,
  onDirectMessage,
  commentThreads = [],
  comments = [],
  onCreateThread,
  onAddThreadComment,
  onResolveThread,
  onArchiveThread,
  onReopenThread,
  onLockThread,
  onUnlockThread,
  notificationPreferences,
  notificationRoomId,
  onAddThreadMember,
  onRemoveThreadMember,
  canDeleteMessage,
  canEditMessage,
  attachmentRecords = [],
  fileRecords = [],
  attachmentTransfer,
  onDownloadFile,
  onPreviewFile,
  onShareDrive,
  onUploadFile,
  advancedPicker,
  onOpenAttachment,
  attachmentUnavailableReason,
  canSendWithoutText,
  pendingAttachments = [],
  onRemovePendingAttachment,
  history,
  personalUnreadMarker,
  onMarkUnread,
  onClearUnread,
  bookmarks = [],
  reminders = [],
  onAddBookmark,
  onRemoveBookmark,
  onAddReminder,
  onRemoveReminder,
}: MessageFeedProps) {
  const [editRequest, setEditRequest] = useState<{ id: string; nonce: number }>();
  const [replyTo, setReplyTo] = useState<Message | undefined>();
  const [activeCommentThreadId, setActiveCommentThreadId] = useState<string | undefined>();
  const [recentReactions, setRecentReactions] = useState(loadRecentReactions);
  const [showNewMessages, setShowNewMessages] = useState(false);
  const [pinsOpen, setPinsOpen] = useState(false);
  const [pinsPage, setPinsPage] = useState(0);
  const [windowStart, setWindowStart] = useState<number | undefined>(undefined);
  const scrollAnchor = useRef<{ id: string; top: number } | undefined>(undefined);
  const listRef = useRef<HTMLDivElement>(null);
  const pendingSourceIdRef = useRef<string | undefined>(undefined);
  const atBottomRef = useRef(true);
  const lastFeedKeyRef = useRef<string | undefined>(undefined);
  const lastMessageIdRef = useRef<string | undefined>(undefined);
  const forceNextBottomRef = useRef(false);
  const isMobile = useIsMobile();
  const sidebarOpen = useChatUiStore((value) => value.sidebarOpen);
  const ui = useChatUiActions();
  const pendingScrollMessageId = useChatUiStore((value) => value.pendingScrollMessageId);
  const pendingCommentThreadId = useChatUiStore((value) => value.pendingCommentThreadId);
  const archivedMessages = (history?.records || []).filter((record) => typeof record.id === "string" && typeof record.body === "string" && typeof record.authorId === "string") as unknown as Message[];
  const mergedMessages = [...new Map([...archivedMessages, ...messages].map((message) => [message.id, message])).values()]
    .sort((left, right) => Number(left.createdAt || 0) - Number(right.createdAt || 0) || (String(left.id) < String(right.id) ? -1 : String(left.id) > String(right.id) ? 1 : 0));
  const messagesById = new Map<string, Message>(mergedMessages.map((message) => [message.id, message]));
  const [forumQuery, setForumQuery] = useState("");
  const [forumTagFilter, setForumTagFilter] = useState("");
  const [composerForumTagIds, setComposerForumTagIds] = useState<string[]>([]);
  const forumMode = mode === "channel" && channelKind === "forum";
  const visibleMessages = forumMode ? filterForumPosts(mergedMessages, forumQuery, forumTagFilter) : mergedMessages;
  const attachmentOnlySendEnabled = canSendWithoutText === true && (attachmentTransfer?.phase ?? "idle") === "idle";
  const activeFeedKey = feedKey ?? `${mode}:${title}`;
  const lastMessageId = visibleMessages.length > 0 ? visibleMessages[visibleMessages.length - 1].id : undefined;
  const start = windowStart === undefined ? Math.max(0, visibleMessages.length - 200) : Math.min(windowStart, Math.max(0, visibleMessages.length - 1));
  const displayMessages = visibleMessages.slice(start, start + 200).map((message) => ({ message, pinnedCopy: false, instanceKey: message.id }));
  const pins = mergedMessages.filter((message) => message.pinnedAt && !message.deletedAt).sort((left, right) => Number(right.pinnedAt) - Number(left.pinnedAt));
  const pinsStart = Math.min(pinsPage * 50, Math.max(0, Math.ceil(pins.length / 50) - 1) * 50);

  useEffect(() => {
    setReplyTo(undefined); setActiveCommentThreadId(undefined); setWindowStart(undefined); setPinsOpen(false); setPinsPage(0);
  }, [activeFeedKey]);

  useEffect(() => {
    if (pendingCommentThreadId && commentThreads.some((thread) => thread.id === pendingCommentThreadId)) {
      setActiveCommentThreadId(pendingCommentThreadId);
      ui.setPendingCommentThreadId(undefined);
    }
  }, [pendingCommentThreadId, commentThreads, ui]);

  useLayoutEffect(() => {
    if (!pendingScrollMessageId || activeCommentThreadId) return;
    const index = visibleMessages.findIndex((message) => message.id === pendingScrollMessageId);
    if (index < 0) return;
    if (index < start || index >= start + 200) { setWindowStart(Math.max(0, index - 40)); return; }
    const target = document.getElementById(messageAnchorId(pendingScrollMessageId));
    if (!target) return;
    atBottomRef.current = false;
    target.scrollIntoView?.({ block: "center" });
    target.focus({ preventScroll: true });
    ui.setPendingScrollMessageId(undefined);
  }, [pendingScrollMessageId, start, activeCommentThreadId, visibleMessages.length]);

  function rememberScrollAnchor() {
    const list = listRef.current;
    const first = list?.querySelector<HTMLElement>("[data-visible-message-id]");
    scrollAnchor.current = first ? { id: first.dataset.visibleMessageId!, top: first.getBoundingClientRect().top } : undefined;
    atBottomRef.current = false;
  }

  useLayoutEffect(() => {
    if (!scrollAnchor.current || !listRef.current) return;
    const anchor = scrollAnchor.current;
    const element = document.getElementById(messageAnchorId(anchor.id));
    if (element) listRef.current.scrollTop += element.getBoundingClientRect().top - anchor.top;
    scrollAnchor.current = undefined;
  }, [start, history?.records.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !onVisibleMessage) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const inspect = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus() || activeCommentThreadId || document.querySelector('[aria-modal="true"]')) return;
      const bounds = list.getBoundingClientRect();
      if (bounds.height <= 0) return;
      let latest: Message | undefined;
      for (const element of list.querySelectorAll<HTMLElement>("[data-visible-message-id]")) {
        const rect = element.getBoundingClientRect();
        if (rect.top < bounds.bottom && rect.bottom > bounds.top && rect.bottom <= bounds.bottom + 1) {
          const message = messagesById.get(element.dataset.visibleMessageId!);
          if (message && !message.deletedAt) latest = message;
        }
      }
      if (latest) onVisibleMessage(latest);
    };
    const schedule = () => { if (timer) clearTimeout(timer); timer = setTimeout(inspect, 180); };
    schedule();
    list.addEventListener("scroll", schedule);
    window.addEventListener("focus", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => { if (timer) clearTimeout(timer); list.removeEventListener("scroll", schedule); window.removeEventListener("focus", schedule); document.removeEventListener("visibilitychange", schedule); };
  }, [activeFeedKey, start, lastMessageId, activeCommentThreadId, onVisibleMessage]);

  function isAtBottom(element: HTMLElement) {
    return element.scrollHeight - element.scrollTop - element.clientHeight <= 40;
  }

  function scrollToBottom() {
    setWindowStart(undefined);
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
    atBottomRef.current = true;
    setShowNewMessages(false);
  }

  function updateScrollPosition() {
    const list = listRef.current;
    if (!list) return;
    const atBottom = isAtBottom(list);
    atBottomRef.current = atBottom;
    if (atBottom) setShowNewMessages(false);
  }

  useLayoutEffect(() => {
    const feedChanged = lastFeedKeyRef.current !== activeFeedKey;
    const messageChanged = lastMessageIdRef.current !== lastMessageId;

    if (!pendingScrollMessageId && (feedChanged || forceNextBottomRef.current || atBottomRef.current)) {
      scrollToBottom();
    } else if (messageChanged) {
      setShowNewMessages(true);
    }

    forceNextBottomRef.current = false;
    lastFeedKeyRef.current = activeFeedKey;
    lastMessageIdRef.current = lastMessageId;
  }, [activeFeedKey, lastMessageId, messages.length]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    // The viewport, keyboard and composer can settle after the initial render.
    // Follow the bottom only while the reader has not scrolled into history.
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) scrollToBottom();
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeFeedKey]);

  useLayoutEffect(() => {
    if (activeCommentThreadId !== undefined || !pendingSourceIdRef.current) return;
    const source = document.getElementById(pendingSourceIdRef.current);
    pendingSourceIdRef.current = undefined;
    source?.scrollIntoView({ behavior: "smooth", block: "center" });
    source?.focus({ preventScroll: true });
  }, [activeCommentThreadId]);

  async function submitMessage(body: string, forumTagIds?: string[], options?: MessageSendOptions) {
    forceNextBottomRef.current = true;
    scrollToBottom();
    const normalizedForumTagIds = forumMode ? normalizeForumTagIds(forumTagIds || composerForumTagIds, forumTags) : [];
    const replyId = options?.replyToId || replyTo?.id;
    if (replyId && onReply) {
      await onReply(replyId, body, normalizedForumTagIds.length ? normalizedForumTagIds : undefined, options);
      setReplyTo(undefined);
      return;
    }
    await onSend(body, normalizedForumTagIds.length ? normalizedForumTagIds : undefined, options);
    if (forumMode) setComposerForumTagIds([]);
  }

  const channelName = title.replace(/^#/, "");

  return (
    <section {...stylex.props(sectionShell.chat)} className={`message-feed${commentThreads.some((thread) => thread.id === activeCommentThreadId) ? " has-thread" : ""} ${stylex.props(sectionShell.chat).className}`}>
      <ChatHeader
        mobileToggle={
          <Button
            tone="muted"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-controls="mosh-navigation"
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? "Close navigation" : "Open navigation"}
            onClick={() => ui.setSidebarOpen(!sidebarOpen)}
          >
            <MenuGlyph size={16} />
          </Button>
        }
        icon={mode === "dm" ? <DirectMessageGlyph size={22} /> : <HashGlyph size={22} />}
        title={channelName}
        topic={subtitle}
        actions={<>
          {headerActions}
          <ToolButton icon={<PinGlyph size={19} />} label="Pinned messages" count={pins.length} title={`Pinned messages (${pins.length})`} aria-expanded={pinsOpen} active={pinsOpen} onClick={() => setPinsOpen((open) => !open)} />
        </>}
      />

      {forumMode ? <ForumPostFilter query={forumQuery} postCount={visibleMessages.length} onQueryChange={setForumQuery} tags={forumTags} selectedTagId={forumTagFilter} onTagChange={setForumTagFilter} layout={forumLayout} onLayoutChange={onForumLayoutChange} onCreateTag={onCreateForumTag} onUpdateTag={onUpdateForumTag} onArchiveTag={onArchiveForumTag} /> : null}

      {pinsOpen ? <aside aria-label="Pinned messages" className="pins-popover">
        <header className="pins-popover-head"><strong>Pinned messages</strong><Button size="sm" aria-label="Close pins" title="Close" onClick={() => setPinsOpen(false)}><CloseGlyph size={14} /></Button></header>
        {pins.length ? <>
          {pins.length > 50 ? <p className="pins-popover-range">{pinsStart + 1}–{Math.min(pinsStart + 50, pins.length)} of {pins.length} pinned messages</p> : null}
          <div className="pins-popover-list">{pins.slice(pinsStart, pinsStart + 50).map((message) => <article key={message.id}>
            <strong>{memberNamesById[message.authorId] || "Unavailable member"}</strong>
            <p>{hiddenAuthorIds.includes(message.authorId) ? "Hidden message" : previewText(renderMentionNames(message.body, memberNamesById)) || "File attachment"}</p>
            <div className="pins-popover-actions"><button type="button" onClick={() => { setPinsOpen(false); ui.setPendingScrollMessageId(message.id); }}>Jump to message</button>{onUnpin ? <button type="button" onClick={() => onUnpin(message.id)}>Unpin</button> : null}</div>
          </article>)}</div>
          {pins.length > 50 ? <div className="pins-popover-pager">
            <button type="button" disabled={pinsStart === 0} onClick={() => setPinsPage(Math.max(0, pinsStart / 50 - 1))}>Previous pins</button>
            <button type="button" disabled={pinsStart + 50 >= pins.length} onClick={() => setPinsPage(pinsStart / 50 + 1)}>Next pins</button>
          </div> : null}
        </> : <p className="pins-popover-empty">No pinned messages in this conversation.</p>}
      </aside> : null}

      <div className="conversation-tools">
        {mode === "channel" && commentThreads.length > 0 ? (
          <details className="channel-threads" aria-label="Channel threads" open={!isMobile}>
            <summary>
              <strong>Threads</strong>
              <span>{commentThreads.length}</span>
            </summary>
            <div>
              {commentThreads.map((thread) => {
                const replyCount = comments.filter((comment) => comment.threadId === thread.id && !comment.deletedAt).length;
                const threadTitle = thread.title || "Untitled thread";
                return (
                  <button
                    key={thread.id}
                    type="button"
                    aria-label={`Open thread ${threadTitle}`}
                    onClick={() => setActiveCommentThreadId(thread.id)}
                    style={{ display: "flex", justifyContent: "space-between", gap: 12, textAlign: "left" }}
                  >
                    <span>{threadTitle}</span>
                    <small>{thread.resolved ? "Resolved" : "Open"} · {replyCount} {replyCount === 1 ? "reply" : "replies"}</small>
                  </button>
                );
              })}
            </div>
          </details>
        ) : null}

      </div>
      {forwardStatus ? <div className="message-forward-status" role={forwardStatus.kind === "error" ? "alert" : "status"}>{forwardStatus.message}{forwardStatus.actionLabel && forwardStatus.onAction ? <button type="button" onClick={forwardStatus.onAction}>{forwardStatus.actionLabel}</button> : null}</div> : null}

      <MessageList listRef={listRef} onScroll={updateScrollPosition} aria-label={`${title} messages`}>
        <div className="message-history" role="group" aria-label="Message history controls">
            {history && history.hasMore !== false ? <button type="button" aria-label="Load older messages" disabled={history.loading} onClick={() => { rememberScrollAnchor(); void history.loadOlder(); }}>{history.loading ? "Loading…" : history.error ? "Retry" : "Load older messages"}</button> : null}
            {history?.error ? <span role="alert">{history.error}</span> : null}
          </div>
        {start > 0 ? <button type="button" onClick={() => { rememberScrollAnchor(); setWindowStart(Math.max(0, start - 100)); }}>Show earlier messages</button> : null}
        {visibleMessages.length === 0 ? (
          <EmptyState
            icon={<HashGlyph size={52} />}
            title={`Welcome to ${title}`}
            description={`This is the start of ${title}. Send the first message to break the ice.`}
          />
        ) : null}
        {displayMessages.map(({ message, pinnedCopy, instanceKey }) => (
          <div key={instanceKey} data-visible-message-id={message.id}>
          <MessageRow
            editRequest={editRequest?.id === message.id && !pinnedCopy ? editRequest.nonce : undefined}
            canDeleteMessage={canDeleteMessage}
            canEditMessage={canEditMessage}
            currentUserId={currentUserId}
            forwardTargets={forwardTargets}
            instanceKey={instanceKey}
            key={instanceKey}
            memberAvatarsById={memberAvatarsById}
            memberNamesById={memberNamesById}
            roleNamesById={mentionRoles}
            initiallyCollapsed={hiddenAuthorIds.includes(message.authorId)}
            memberKindsById={memberKindsById}
            message={message}
            messagesById={messagesById}
            onDelete={onDelete}
            onReport={onReport}
            onDirectMessage={onDirectMessage}
            onCreateThread={onCreateThread ? (message) => {
              const created = onCreateThread(message);
              if (created instanceof Promise) {
                void created.then((threadId) => { if (threadId) setActiveCommentThreadId(threadId); });
                return;
              }
              if (created) setActiveCommentThreadId(created);
            } : undefined}
            onEdit={onEdit}
            hiddenAuthorIds={hiddenAuthorIds}
            channelNamesById={channelNamesById}
            onOpenChannel={onOpenChannel}
            onForward={onForward}
            onPin={onPin}
            onReact={onReact}
            onRememberReaction={(emoji) => setRecentReactions((current) => rememberReaction(current, emoji))}
            onReply={onReply ? setReplyTo : undefined}
            onUnpin={onUnpin}
            pinnedCopy={pinnedCopy}
            recentReactions={recentReactions}
            fileRecords={fileRecords}
            attachmentRecords={attachmentRecords}
            onDownloadFile={onDownloadFile}
            onPreviewFile={onPreviewFile}
            onOpenAttachment={onOpenAttachment}
            onMarkUnread={onMarkUnread}
            onClearUnread={onClearUnread}
            unreadMarkerMessageId={personalUnreadMarker?.messageId}
            bookmarks={bookmarks}
            reminders={reminders}
            onAddBookmark={onAddBookmark}
            onRemoveBookmark={onRemoveBookmark}
            onAddReminder={onAddReminder}
            onRemoveReminder={onRemoveReminder}
          />
          </div>
        ))}
        {start + 200 < visibleMessages.length ? <><button type="button" onClick={() => setWindowStart(Math.min(visibleMessages.length - 200, start + 100))}>Show later messages</button><button type="button" onClick={scrollToBottom}>Jump to latest</button></> : null}
      </MessageList>

      {activeCommentThreadId ? (() => {
        const thread = commentThreads.find((item) => item.id === activeCommentThreadId);
        if (!thread) return null;
        if (renderThread) return renderThread(thread, () => setActiveCommentThreadId(undefined), () => { setActiveCommentThreadId(undefined); if (thread.source?.messageId) ui.setPendingScrollMessageId(String(thread.source.messageId)); });
        const notificationScope: NotificationScope | undefined = notificationRoomId
          ? { type: "scope", roomId: notificationRoomId, scopeType: "thread", scopeId: thread.id }
          : undefined;
        const preference = notificationScope ? notificationPreferences?.preference(notificationScope) : undefined;
        const resolution = notificationScope ? notificationPreferences?.resolve(notificationScope, { within: { scopeType: thread.scopeType, scopeId: thread.scopeId } }) : undefined;
        const notificationSummary = resolution?.muted
          ? "Muted"
          : resolution?.mode === "mentions"
            ? "Only @mentions"
            : resolution?.mode === "none" ? "Nothing" : "All Messages";
        return (
          <ThreadPanel
            thread={thread}
            comments={comments.filter((comment) => comment.threadId === thread.id)}
            memberNamesById={memberNamesById}
            currentUserId={currentUserId}
            followed={notificationPreferences?.followed(thread.id)}
            muted={preference?.mute?.kind === "indefinite" || preference?.mute?.kind === "until" && preference.mute.expiresAt > Date.now()}
            notificationMode={preference?.mode || "inherit"}
            notificationSummary={notificationSummary}
            onAddComment={(body) => onAddThreadComment?.(thread.id, body)}
            onResolve={(resolved) => onResolveThread?.(thread.id, resolved)}
            onArchive={onArchiveThread ? () => onArchiveThread(thread.id) : undefined}
            onReopen={onReopenThread ? () => onReopenThread(thread.id) : undefined}
            onLock={onLockThread ? () => onLockThread(thread.id) : undefined}
            onUnlock={onUnlockThread ? () => onUnlockThread(thread.id) : undefined}
            onFollow={notificationPreferences ? () => { void notificationPreferences.setFollowed(thread.id, true); } : undefined}
            onUnfollow={notificationPreferences ? () => { void notificationPreferences.setFollowed(thread.id, false); } : undefined}
            onMuteChange={notificationScope && notificationPreferences ? (mute) => notificationPreferences.setMute(notificationScope, mute) : undefined}
            onNotificationModeChange={notificationScope && notificationPreferences ? (notificationMode) => notificationPreferences.setMode(notificationScope, notificationMode) : undefined}
            onAddMember={onAddThreadMember ? (memberId) => onAddThreadMember(thread.id, memberId) : undefined}
            onRemoveMember={onRemoveThreadMember ? (memberId) => onRemoveThreadMember(thread.id, memberId) : undefined}
            onOpenSource={thread.source?.messageId ? () => {
              const sourceId = messageAnchorId(String(thread.source?.messageId));
              if (!document.getElementById(sourceId)) return;
              pendingSourceIdRef.current = sourceId;
              atBottomRef.current = false;
              forceNextBottomRef.current = false;
              setActiveCommentThreadId(undefined);
            } : undefined}
            onClose={() => setActiveCommentThreadId(undefined)}
          />
        );
      })() : null}

      {showNewMessages ? <NewMessagesButton onClick={scrollToBottom} /> : null}
      {typingNames.length ? <small role="status">{typingNames.slice(0, 3).join(", ")}{typingNames.length > 3 ? ` and ${typingNames.length - 3} others` : ""} {typingNames.length === 1 ? "is" : "are"} typing…</small> : null}

      <MessageComposer
        onEditLast={canEditMessage ? () => {
          const own = [...displayMessages].reverse().find(({ message, pinnedCopy }) => !pinnedCopy && message.authorId === currentUserId && !("deletedAt" in message && message.deletedAt) && canEditMessage(message));
          if (!own) return false;
          setEditRequest((current) => ({ id: own.message.id, nonce: (current?.nonce || 0) + 1 }));
          return true;
        } : undefined}
        key={draftKey || activeFeedKey}
        draftKey={draftKey}
        draftOwner={draftOwner}
        isDelivered={isDelivered}
        onDelivered={() => { setReplyTo(undefined); setComposerForumTagIds([]); onDelivered?.(); }}
        onRestoreDraft={(draft) => { if (draft.replyToId) setReplyTo(messagesById.get(draft.replyToId)); setComposerForumTagIds(draft.tagIds); }}
        onTypingChange={onTypingChange}
        onOpenCommands={onOpenCommands}
        disabled={disabled}
        focusKey={focusKey}
        memberNamesById={memberNamesById}
        memberUsernamesById={memberUsernamesById}
        memberKindsById={memberKindsById}
        mentionRoles={mentionRoles}
        channelNamesById={channelNamesById}
        currentUserId={currentUserId}
        mode={mode}
        onCancelReply={() => setReplyTo(undefined)}
        onShareDrive={onShareDrive}
        onUploadFile={onUploadFile}
        advancedPicker={advancedPicker}
        attachmentUnavailableReason={attachmentUnavailableReason}
        canSendWithoutText={attachmentOnlySendEnabled}
        pendingAttachments={pendingAttachments}
        onRemovePendingAttachment={onRemovePendingAttachment}
        forumTags={forumMode ? forumTags : []}
        forumTagIds={composerForumTagIds}
        onForumTagIdsChange={(tagIds) => setComposerForumTagIds(normalizeForumTagIds(tagIds, forumTags))}
        pendingText={pendingComposerText}
        onSend={submitMessage}
        replyTo={replyTo}
        title={title}
        transfer={attachmentTransfer}
      />
    </section>
  );
}
