import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { friendlyError } from "@shared/lib/friendlyError";
import * as stylex from "@stylexjs/stylex";
import { messageAnchorId, messageHref } from "@entities/chat/model/messageLinks";
import type { Message } from "@entities/chat/model/types";
import { Avatar } from "@shared/ui/Avatar";
import { ForwardIcon, MoreIcon, PeopleIcon, ReplyIcon, SmileIcon } from "@shared/ui/Icons";
import { MarkdownMessage } from "@features/messages/ui/MarkdownMessage";
import { MemberContextMenu } from "@shared/ui/MemberContextMenu";
import { BotBadge } from "@shared/ui/BotBadge";
import { InlineEmojiPicker } from "@features/messages/ui/InlineEmojiPicker";
import { authorName, focusMessage, formatMessageTime, messageAvatar, previewText } from "@features/messages/model/messageDisplay";
import type { MessageForwardTarget } from "@entities/chat/model/messageForwardingTypes";
import { parseMentionedMemberIds, renderMentionNames, renderRoleMentionNames } from "@entities/chat/model/mentions";
import { tokens } from "../../../shared/ui/theme.stylex";
import { AttachmentList } from "@shared/ui/AttachmentList";
import { useCustomMediaContext } from "@entities/chat/model/customMedia";
import { CustomMediaImage } from "@entities/chat/ui/CustomMediaImage";

function stickerRefs(message: object): Array<{ mediaId: string; mediaType: string }> {
  const refs = (message as { customMediaRefs?: Array<{ mediaId: string; mediaType: string }> }).customMediaRefs;
  return Array.isArray(refs) ? refs : [];
}

function MessageStickers({ refs }: { refs: Array<{ mediaId: string; mediaType: string }> }) {
  const media = useCustomMediaContext();
  const items = refs.map((ref) => media?.byId.get(ref.mediaId)).filter((item): item is NonNullable<typeof item> => Boolean(item));
  if (!refs.length) return null;
  if (!items.length) return <p className="message-sticker-missing">Sticker unavailable</p>;
  return <div className="message-stickers">{items.map((item) => <CustomMediaImage key={item.id} item={item} size="sticker" />)}</div>;
}
import type { AttachmentPreviewLoader, AttachmentRecord, EncryptedFileRecord } from "@shared/model/attachments";
import type { Bookmark, Reminder } from "@mtngg/sdk/browser";

type MessageMenuPosition = { x: number; y: number };

type MessageMenuItem = {
  ariaLabel?: string;
  disabled?: boolean;
  icon?: string;
  id: string;
  label: string;
  onSelect?: () => void;
  sectionBefore?: boolean;
  section?: "message" | "personal" | "more" | "danger";
  unavailableReason?: string;
  variant?: "danger";
};

const styles = stylex.create({
  row: {
    display: "grid",
    gridTemplateColumns: "40px minmax(0, 1fr)",
    columnGap: "12px",
    rowGap: 0,
    padding: "8px 16px",
    position: "relative",
    minWidth: 0,
    "@media (max-width: 767px)": {
      gridTemplateColumns: "32px minmax(0, 1fr)",
      columnGap: "8px",
      padding: "8px 10px",
    },
  },
  content: {
    minWidth: 0,
    display: "grid",
    justifyItems: "start",
    width: "100%",
  },
  head: {
    display: "flex",
    alignItems: "baseline",
    gap: "8px",
    marginBottom: "2px",
    minWidth: 0,
    flexWrap: "wrap",
    maxWidth: "100%",
  },
  name: {
    color: tokens.fg,
    fontSize: "15px",
    fontWeight: 700,
    overflowWrap: "anywhere",
    minWidth: 0,
  },
  nameYou: {
    color: tokens.accent,
  },
  time: {
    color: tokens.quiet,
    fontSize: "11px",
  },
  role: {
    padding: "1px 5px",
    borderRadius: "4px",
    backgroundColor: tokens.accentSoft,
    color: tokens.mentionFg,
    fontSize: "10px",
    fontWeight: 700,
  },
  provenance: {
    color: tokens.quiet,
    fontSize: "11px",
    fontStyle: "italic",
  },
  actions: {
    position: "absolute",
    right: "16px",
    top: "4px",
    zIndex: 16,
    display: "flex",
    alignItems: "center",
    gap: "4px",
    marginTop: 0,
    padding: "2px",
    borderRadius: "999px",
    backgroundColor: tokens.surfaceDeep,
    boxShadow: tokens.elevPanel,
    "@media (max-width: 767px)": {
      right: "8px",
    },
    "@media (hover: none), (pointer: coarse)": {
      right: "8px",
      maxWidth: "44px",
      padding: 0,
      borderRadius: tokens.radiusItem,
      backgroundColor: "transparent",
      boxShadow: "none",
    },
  },
  actionsShroud: {
    position: "fixed",
    inset: 0,
    zIndex: 15,
    backgroundColor: "transparent",
  },
});

function ReplyPreview({
  message,
  messageId,
  memberNamesById,
  hidden = false,
  onFollow
}: {
  message?: Message;
  messageId: string;
  memberNamesById: Record<string, string>;
  hidden?: boolean;
  onFollow: (messageId: string) => void;
}) {
  if (!message) {
    return (
      <span className="reply-preview missing">
        <span>Original message unavailable</span><button type="button" onClick={() => onFollow(messageId)}>Open original message</button>
      </span>
    );
  }
  if (message.deletedAt) {
    return (
      <span className="reply-preview missing">
        <span>Original message was deleted</span>
      </span>
    );
  }
  const name = authorName(message, memberNamesById);
  if (hidden) return <a className="reply-preview" href={messageHref(message.id, { channelId: "channelId" in message ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId })} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onFollow(message.id); }}>Replying to a hidden message from {name}</a>;
  const preview = previewText(renderMentionNames(message.body, memberNamesById)) || (message.attachmentIds?.length ? "File attachment" : stickerRefs(message).length ? "Sticker" : "Message");
  return (
    <a className="reply-preview" href={messageHref(message.id, { channelId: "channelId" in message ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId })} aria-label={`Replying to ${name}: ${preview}`} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onFollow(message.id); }}>
      <span>Replying to {name}</span>
      <strong>{preview}</strong>
    </a>
  );
}

function MessageActionDialog({ title, onClose, children }: React.PropsWithChildren<{ title: string; onClose: () => void }>) {
  const panelRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.querySelector<HTMLElement>("button:not(:disabled), input:not(:disabled)")?.focus();
    }
    return () => { if (previousFocus?.isConnected) previousFocus.focus(); };
  }, []);

  function trapFocus(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab") return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]'));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || !event.currentTarget.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div className="message-action-backdrop" role="presentation" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={panelRef} className="message-action-panel" role="dialog" aria-modal="true" aria-label={title} onKeyDown={trapFocus}>
        <header className="composer-popover-head">
          <strong>{title}</strong>
          <button type="button" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>×</button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  );
}

export function MessageRow({
  canDeleteMessage,
  canEditMessage,
  editRequest,
  currentUserId,
  forwardTargets,
  instanceKey,
  memberAvatarsById,
  memberNamesById,
  roleNamesById = {},
  initiallyCollapsed = false,
  hiddenAuthorIds = [],
  channelNamesById = {},
  onOpenChannel,
  memberKindsById = {},
  message,
  messagesById,
  onDelete,
  onReport,
  onDirectMessage,
  onCreateThread,
  onEdit,
  onForward,
  onPin,
  onReact,
  onRememberReaction,
  onReply,
  onUnpin,
  pinnedCopy,
  recentReactions,
  fileRecords = [],
  attachmentRecords = [],
  onDownloadFile,
  onPreviewFile,
  onOpenAttachment,
  onMarkUnread,
  onClearUnread,
  unreadMarkerMessageId,
  bookmarks = [],
  reminders = [],
  onAddBookmark,
  onRemoveBookmark,
  onAddReminder,
  onRemoveReminder
}: {
  canDeleteMessage?: (message: Message) => boolean;
  canEditMessage?: (message: Message) => boolean;
  /** Changes each time the feed asks this row to open its editor (Up arrow in an empty composer). */
  editRequest?: number;
  currentUserId?: string;
  forwardTargets: MessageForwardTarget[];
  instanceKey: string;
  memberAvatarsById: Record<string, string>;
  memberNamesById: Record<string, string>;
  roleNamesById?: Record<string, string>;
  initiallyCollapsed?: boolean;
  hiddenAuthorIds?: string[];
  channelNamesById?: Record<string, string>;
  onOpenChannel?: (channelId: string) => void;
  memberKindsById?: Record<string, "bot" | undefined>;
  message: Message;
  messagesById: Map<string, Message>;
  onDelete?: (messageId: string) => void;
  onReport?: (message: Message) => void;
  onDirectMessage?: (memberId: string) => void;
  onCreateThread?: (message: Message) => Promise<string | undefined> | string | void;
  onEdit?: (messageId: string, body: string) => void;
  onForward?: (message: Message, target: MessageForwardTarget) => void;
  onPin?: (messageId: string) => void;
  onReact?: (messageId: string, emoji: string) => void;
  onRememberReaction: (emoji: string) => void;
  onReply?: (message: Message) => void;
  onUnpin?: (messageId: string) => void;
  pinnedCopy: boolean;
  recentReactions: string[];
  fileRecords?: EncryptedFileRecord[];
  attachmentRecords?: AttachmentRecord[];
  onDownloadFile?: (file: EncryptedFileRecord) => void;
  onPreviewFile?: AttachmentPreviewLoader;
  onOpenAttachment?: (attachment: AttachmentRecord) => void;
  onMarkUnread?: (message: Message) => void;
  onClearUnread?: () => void;
  unreadMarkerMessageId?: string;
  bookmarks?: Bookmark[];
  reminders?: Reminder[];
  onAddBookmark?: (message: Message) => void;
  onRemoveBookmark?: (bookmarkId: string) => void;
  onAddReminder?: (message: Message) => void;
  onRemoveReminder?: (reminderId: string) => void;
}) {
  const [editing, setEditing] = useState<{ id: string; body: string } | undefined>();
  useEffect(() => {
    if (editRequest) setEditing({ id: message.id, body: message.body });
  }, [editRequest]); // eslint-disable-line react-hooks/exhaustive-deps
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [forwardMenuOpen, setForwardMenuOpen] = useState(false);
  const [messageMenuPosition, setMessageMenuPosition] = useState<MessageMenuPosition | undefined>();
  const messageMenuRef = useRef<HTMLSpanElement>(null);
  const [actionsActive, setActionsActive] = useState(false);
  const [optimisticReactions, setOptimisticReactions] = useState<Record<string, boolean>>({});
  const [reactionRoster, setReactionRoster] = useState(false);
  const [actionError, setActionError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const reactionRequests = useRef(new Set<string>());
  const [revealed, setRevealed] = useState(false);
  useEffect(() => { setRevealed(false); }, [message.id, initiallyCollapsed]);
  const name = authorName(message, memberNamesById);
  const isDeleted = Boolean(message.deletedAt);
  const displayedReactions = { ...(message.reactions || {}) };
  if (currentUserId) {
    for (const [emoji, included] of Object.entries(optimisticReactions)) {
      const members = displayedReactions[emoji] || [];
      const optimisticMemberId = currentUserId as typeof message.authorId;
      displayedReactions[emoji] = included
        ? [...new Set([...members, optimisticMemberId])]
        : members.filter((memberId) => String(memberId) !== currentUserId);
    }
  }
  const reactions = Object.entries(displayedReactions).filter(([, members]) => members.length > 0);
  const reactorName = (memberId: string) => memberNamesById[memberId] || (memberId === currentUserId ? "You" : "Unavailable member");
  const canPin = Boolean((message.pinnedAt ? onUnpin : onPin) && !isDeleted);
  const canEdit = Boolean(!pinnedCopy && onEdit && !isDeleted && (!canEditMessage || canEditMessage(message)));
  const canDelete = Boolean(onDelete && !isDeleted && (!canDeleteMessage || canDeleteMessage(message)));
  const canReact = Boolean(onReact);
  const forwardable = Boolean(message.threadId || ("channelId" in message
    && message.channelId
    && !/^message_ui_[1-9]\d*_[1-9]\d*$/.test(message.id)));
  const availableForwardTargets = forwardable ? forwardTargets : [];
  const showMore = !isDeleted;
  const replyMessage = message.replyToId ? messagesById.get(message.replyToId) : undefined;
  const avatar = <Avatar className="msg-av" name={name} avatar={messageAvatar(message, memberAvatarsById)} />;
  const authoredByCurrentUser = Boolean(currentUserId && message.authorId === currentUserId);
  const isUnreadMarker = unreadMarkerMessageId === message.id;
  const bookmark = bookmarks.find((item) => item.messageId === message.id && !item.removedAt);
  const reminder = reminders.find((item) => item.messageId === message.id && !item.removedAt);
  const mentionedCurrentUser = Boolean(
    currentUserId &&
    !isDeleted &&
    parseMentionedMemberIds(message.body).includes(currentUserId)
  );
  const rowClassName =
    `msg${message.pinnedAt ? " pinned" : ""}${isDeleted ? " deleted" : ""}${mentionedCurrentUser ? " mentioned" : ""}`;
  const showActions = actionsActive || reactionPickerOpen || forwardMenuOpen || Boolean(messageMenuPosition);
  const actionsStyle = stylex.props(styles.actions).style;

  useLayoutEffect(() => {
    if (!messageMenuPosition) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    function positionMenu() {
      const menu = messageMenuRef.current;
      if (!menu || !messageMenuPosition) return;
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft || 0;
      const top = viewport?.offsetTop || 0;
      const width = viewport?.width || window.innerWidth;
      const height = viewport?.height || window.innerHeight;
      const bounds = menu.getBoundingClientRect();
      menu.style.left = `${Math.max(left + 8, Math.min(messageMenuPosition.x, left + width - bounds.width - 8))}px`;
      menu.style.top = `${Math.max(top + 8, Math.min(messageMenuPosition.y, top + height - bounds.height - 8))}px`;
    }
    positionMenu();
    messageMenuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    window.addEventListener("resize", positionMenu);
    window.visualViewport?.addEventListener("resize", positionMenu);
    window.visualViewport?.addEventListener("scroll", positionMenu);
    return () => {
      window.removeEventListener("resize", positionMenu);
      window.visualViewport?.removeEventListener("resize", positionMenu);
      window.visualViewport?.removeEventListener("scroll", positionMenu);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [messageMenuPosition]);

  useEffect(() => {
    if (!messageMenuPosition && !reactionPickerOpen && !forwardMenuOpen && !reactionRoster) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setReactionRoster(false);
        setReactionPickerOpen(false);
        setForwardMenuOpen(false);
        setMessageMenuPosition(undefined);
        setActionsActive(false);
      }
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [messageMenuPosition, reactionPickerOpen, forwardMenuOpen, reactionRoster]);

  useEffect(() => {
    if (!currentUserId) return;
    setOptimisticReactions((current) => {
      const pending = Object.entries(current).filter(([emoji, included]) => (
        (message.reactions?.[emoji] || []).some((memberId) => String(memberId) === currentUserId) !== included
      ));
      return pending.length === Object.keys(current).length ? current : Object.fromEntries(pending);
    });
  }, [currentUserId, message.reactions]);

  function closeMenus() {
    setReactionPickerOpen(false);
    setForwardMenuOpen(false);
    setMessageMenuPosition(undefined);
  }

  function openMessageMenuAt(x: number, y: number) {
    setMessageMenuPosition({ x, y });
  }

  function copyText(value: string) {
    void navigator.clipboard?.writeText(value);
  }

  function messageLink() {
    if (typeof window === "undefined") return messageHref(message.id, { channelId: "channelId" in message ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId });
    return new URL(messageHref(message.id, { channelId: "channelId" in message ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId }), window.location.href).toString();
  }

  async function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !editing.body.trim() || !onEdit || savingEdit) return;
    setSavingEdit(true); setActionError("");
    try { await onEdit(editing.id, editing.body.trim()); setEditing(undefined); }
    catch (error) { setActionError(friendlyError(error, "The edit was not saved. Retry your change.")); }
    finally { setSavingEdit(false); }
  }

  function reactWith(messageId: string, emoji: string) {
    if (!onReact || reactionRequests.current.has(emoji)) return;
    reactionRequests.current.add(emoji);
    setActionError("");
    onRememberReaction(emoji);
    if (currentUserId) {
      setOptimisticReactions((current) => {
        const authoritative = (message.reactions?.[emoji] || []).some((memberId) => String(memberId) === currentUserId);
        return { ...current, [emoji]: !(current[emoji] ?? authoritative) };
      });
    }
    let result: unknown;
    try { result = onReact(messageId, emoji); } catch (error) { result = Promise.reject(error); }
    void Promise.resolve(result).catch((error: unknown) => {
      setOptimisticReactions((current) => { const next = { ...current }; delete next[emoji]; return next; });
      setActionError(friendlyError(error, "The reaction was not saved."));
    }).finally(() => reactionRequests.current.delete(emoji));
  }

  function forwardTo(target: MessageForwardTarget) {
    setForwardMenuOpen(false);
    onForward?.(message, target);
  }

  const messageMenuItems: MessageMenuItem[] = [
    {
      disabled: !canReact,
      icon: "›",
      id: "add-reaction",
      label: "Add Reaction",
      onSelect: () => {
        setMessageMenuPosition(undefined);
        setReactionPickerOpen(true);
      }
    },
    {
      ariaLabel: canEdit ? "Edit" : undefined,
      disabled: !canEdit,
      icon: "✎",
      id: "edit",
      label: "Edit Message",
      onSelect: () => setEditing({ id: message.id, body: message.body }),
      sectionBefore: true
    },
    {
      disabled: !onReply,
      icon: "↩",
      id: "reply",
      label: "Reply",
      onSelect: () => onReply?.(message)
    },
    {
      disabled: !onForward || !forwardable,
      icon: "↪",
      id: "forward",
      label: "Forward",
      onSelect: () => setForwardMenuOpen(true)
    },
    { disabled: !onCreateThread, icon: "▥", id: "create-thread", label: "Create Thread", onSelect: () => onCreateThread?.(message), section: "message", unavailableReason: "You can't start threads here." },
    { icon: "⧉", id: "copy-text", label: "Copy Text", onSelect: () => copyText(message.body), sectionBefore: true, section: "more" },
    {
      ariaLabel: canPin ? (message.pinnedAt ? "Unpin Message" : "Pin Message") : undefined,
      disabled: !canPin,
      icon: "⌖",
      id: "pin",
      label: message.pinnedAt ? "Unpin Message" : "Pin Message",
      onSelect: () => message.pinnedAt ? onUnpin?.(message.id) : onPin?.(message.id),
      section: "more"
    },
    {
      disabled: bookmark ? !onRemoveBookmark : !onAddBookmark,
      icon: "🔖",
      id: "bookmark",
      label: bookmark ? "Remove Bookmark" : "Bookmark Message",
      ariaLabel: bookmark ? "Remove Bookmark" : "Bookmark Message",
      onSelect: () => bookmark ? onRemoveBookmark?.(bookmark.id) : onAddBookmark?.(message),
      section: "personal"
    },
    {
      disabled: reminder ? !onRemoveReminder : !onAddReminder,
      icon: "⏰",
      id: "reminder",
      label: reminder ? "Remove Reminder" : "Set Reminder",
      ariaLabel: reminder ? "Remove Reminder" : "Set Reminder",
      onSelect: () => reminder ? onRemoveReminder?.(reminder.id) : onAddReminder?.(message),
      section: "personal"
    },
    {
      disabled: isUnreadMarker ? !onClearUnread : !onMarkUnread,
      icon: "◔",
      id: "mark-unread",
      label: isUnreadMarker ? "Clear Unread" : "Mark Unread",
      onSelect: () => isUnreadMarker ? onClearUnread?.() : onMarkUnread?.(message),
      section: "personal"
    },
    { icon: "🔗", id: "copy-link", label: "Copy Message Link", onSelect: () => copyText(messageLink()), section: "more" },
    { disabled: !onReport, icon: "⚑", id: "report", label: "Report Message", onSelect: () => onReport?.(message), section: "more" },
    {
      ariaLabel: canDelete ? "Delete Message" : undefined,
      disabled: !canDelete,
      icon: "⌫",
      id: "delete",
      label: "Delete Message",
      onSelect: () => onDelete?.(message.id),
      sectionBefore: true,
      variant: "danger",
      section: "danger"
    }
  ];

  function selectMessageMenuItem(item: MessageMenuItem) {
    if (item.disabled || !item.onSelect) return;
    setMessageMenuPosition(undefined);
    item.onSelect();
    if (item.id !== "add-reaction" && item.id !== "forward") {
      setActionsActive(false);
    }
  }

  if (initiallyCollapsed && !revealed) return <article id={messageAnchorId(message.id)} tabIndex={-1} className="message-collapsed"><span>Hidden message from {name}</span><button type="button" onClick={() => setRevealed(true)}>Show message</button></article>;

  return (
    <article
      className={`${rowClassName} ${stylex.props(styles.row).className}`}
      style={stylex.props(styles.row).style}
      id={pinnedCopy ? undefined : messageAnchorId(message.id)}
      tabIndex={-1}
      key={instanceKey}
      onMouseEnter={() => setActionsActive(true)}
      onMouseLeave={() => setActionsActive(false)}
      onFocusCapture={() => setActionsActive(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActionsActive(false);
      }}
      onContextMenu={(event) => {
        if (!showMore) return;
        event.preventDefault();
        closeMenus();
        openMessageMenuAt(event.clientX, event.clientY);
      }}
    >
      {message.authorId ? (
        <MemberContextMenu currentUserId={currentUserId} memberId={message.authorId} memberName={name} onDirectMessage={onDirectMessage}>
          {avatar}
        </MemberContextMenu>
      ) : avatar}
      <div className={`msg-content ${stylex.props(styles.content).className}`} style={stylex.props(styles.content).style}>
        {actionError ? <small role="alert">{actionError}</small> : null}
        <div className={`msg-head ${stylex.props(styles.head).className}`} style={stylex.props(styles.head).style}>
          <span
            className={`msg-name${authoredByCurrentUser ? " you" : ""} ${stylex.props(styles.name, authoredByCurrentUser && styles.nameYou).className}`}
            style={stylex.props(styles.name, authoredByCurrentUser && styles.nameYou).style}
          >
            {name}
          </span>
          {message.authorId && memberKindsById[message.authorId] === "bot" ? <BotBadge /> : null}
          {message.pinnedAt ? (
            <span className={`msg-role ${stylex.props(styles.role).className}`} style={stylex.props(styles.role).style}>Pinned</span>
          ) : authoredByCurrentUser ? (
            <span className={`msg-role ${stylex.props(styles.role).className}`} style={stylex.props(styles.role).style}>You</span>
          ) : null}
          {message.createdAt ? (
            <time className={`msg-time ${stylex.props(styles.time).className}`} style={stylex.props(styles.time).style} dateTime={new Date(message.createdAt).toISOString()}>
              {formatMessageTime(message.createdAt)}
            </time>
          ) : null}
          {message.editedAt && !message.deletedAt ? (
            <span className="msg-edited" title={`Edited ${new Date(message.editedAt).toLocaleString()}`}>(edited)</span>
          ) : null}
          <a className="message-permalink" href={messageHref(message.id, { channelId: "channelId" in message ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId })} aria-label={`Link to message from ${name}`} title="Message link" onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); focusMessage(message.id, { channelId: "channelId" in message && typeof message.channelId === "string" ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId }); }}>#</a>
        </div>
        {message.replyToId ? <ReplyPreview messageId={message.replyToId} message={replyMessage} memberNamesById={memberNamesById} hidden={Boolean(replyMessage && hiddenAuthorIds.includes(replyMessage.authorId))} onFollow={(id) => focusMessage(id, { channelId: "channelId" in message && typeof message.channelId === "string" ? message.channelId : undefined, directThreadId: message.threadId, threadId: message.commentThreadId })} /> : null}
        {message.forwardedFrom ? (
          <small
            className={stylex.props(styles.provenance).className}
            style={stylex.props(styles.provenance).style}
            data-forwarded-kind={message.forwardedFrom.kind}
            data-forwarded-scope-id={message.forwardedFrom.scopeId}
            data-forwarded-message-id={message.forwardedFrom.messageId}
          >
            Forwarded from {message.forwardedFrom.kind === "channel" ? `#${channelNamesById[message.forwardedFrom.scopeId] || "a channel"}` : "a direct message"}
          </small>
        ) : null}
        {isDeleted ? (
          <p className="msg-body message-tombstone">Message deleted</p>
        ) : !pinnedCopy && editing?.id === message.id ? (
          <form className="edit-form" onSubmit={submitEdit}>
            <textarea
              aria-label={`Edit message from ${name}`}
              value={editing.body}
              onChange={(event) => setEditing({ id: message.id, body: event.target.value })}
            />
            <button className="primary-action" type="submit" disabled={savingEdit}>{savingEdit ? "Saving…" : "Save"}</button>
            <button className="ghost-action" type="button" onClick={() => setEditing(undefined)}>Cancel</button>
          </form>
        ) : (
          <MarkdownMessage
            channelNamesById={channelNamesById}
            onOpenChannel={onOpenChannel}
            body={renderRoleMentionNames(message.body, roleNamesById)}
            currentUserId={currentUserId}
            memberNamesById={memberNamesById}
            memberKindsById={memberKindsById}
            onDirectMessage={onDirectMessage}
          />
        )}
        {!isDeleted && stickerRefs(message).length ? <MessageStickers refs={stickerRefs(message)} /> : null}
        {!isDeleted && message.attachmentIds?.length ? (
          <AttachmentList
            attachments={attachmentRecords.filter((attachment) => message.attachmentIds?.includes(attachment.id) || message.attachmentIds?.includes(attachment.assetId || ""))}
            files={fileRecords.filter((file) => message.attachmentIds?.includes(file.fileId))}
            onDownload={onDownloadFile || (() => undefined)}
            onOpenAttachment={onOpenAttachment || (() => undefined)}
            onPreview={onPreviewFile}
          />
        ) : null}
        {!isDeleted && reactions.length > 0 ? (
          <div className="reactions">
            {reactions.map(([emoji, members]) => (
              <button key={emoji} className={`react${currentUserId && members.some((memberId) => String(memberId) === currentUserId) ? " mine" : ""}`} type="button" disabled={!canReact} aria-label={`${emoji} ${members.length}`} title={members.map(reactorName).join(", ")} onClick={() => reactWith(message.id, emoji)}>
                <span className="react-emoji">{emoji}</span><span className="react-count">{members.length}</span>
              </button>
            ))}
            <button className="react react-roster" type="button" aria-label="Show who reacted" title="Who reacted" onClick={() => setReactionRoster(true)}>
              <PeopleIcon className="ico" />
            </button>
          </div>
        ) : null}
        {!isDeleted ? (
          <div
            className={`msg-actions${showActions ? " is-active" : ""} ${stylex.props(styles.actions).className}`}
            style={actionsStyle}
            aria-label={`Actions for ${name}`}
          >
            {canReact ? recentReactions.map((emoji) => (
              <button className="message-action-emoji" key={emoji} type="button" aria-label={`React with ${emoji}`} onClick={() => reactWith(message.id, emoji)}>
                {emoji}
              </button>
            )) : null}
            {canReact ? (
              <button className="message-action-icon" type="button" aria-label={`Choose reaction for message from ${name}`} title="Choose reaction" onClick={() => { closeMenus(); setReactionPickerOpen((open) => !open); }}>
                <SmileIcon className="ico" />
              </button>
            ) : null}
            {onReply ? (
              <button className="message-action-icon" type="button" aria-label={`Reply to message from ${name}`} title="Reply" onClick={() => { closeMenus(); onReply(message); }}>
                <ReplyIcon className="ico" />
              </button>
            ) : null}
            {onForward && forwardable ? (
              <button className="message-action-icon" type="button" aria-label={`Forward message from ${name}`} title="Forward" onClick={() => { closeMenus(); setForwardMenuOpen((open) => !open); }}>
                <ForwardIcon className="ico" />
              </button>
            ) : null}
            {showMore ? (
              <span className="message-more-wrap">
                <button
                  className="message-action-icon"
                  type="button"
                  aria-label={`More actions for message from ${name}`}
                  aria-expanded={Boolean(messageMenuPosition)}
                  aria-haspopup="menu"
                  title="More"
                  onClick={(event) => {
                    const open = Boolean(messageMenuPosition);
                    closeMenus();
                    if (!open) {
                      const bounds = event.currentTarget.getBoundingClientRect();
                      openMessageMenuAt(bounds.right - 244, bounds.bottom + 4);
                    }
                  }}
                >
                  <MoreIcon className="ico" />
                </button>
                {messageMenuPosition ? createPortal(
                  <>
                    <span className="context-menu-shroud message-menu-shroud" role="presentation" onPointerDown={closeMenus} onMouseDown={closeMenus} />
                    <span
                      ref={messageMenuRef}
                      className="message-more-menu rich-context-menu fixed"
                      role="menu"
                      aria-label={`Message actions for ${name}`}
                      style={{ left: messageMenuPosition.x, top: messageMenuPosition.y }}
                      onMouseDown={(event) => event.stopPropagation()}
                    >
                      {canReact ? (
                        <span className="message-menu-reaction-row">
                          {(recentReactions.length ? recentReactions : ["👍", "😆", "😂", "🤘"]).slice(0, 4).map((emoji) => (
                            <button key={emoji} type="button" aria-label={`React with ${emoji}`} onClick={() => reactWith(message.id, emoji)}>
                              {emoji}
                            </button>
                          ))}
                        </span>
                      ) : null}
                      {messageMenuItems.map((item, index) => (
                        <React.Fragment key={item.id}>
                        {item.section && (index === 0 || messageMenuItems[index - 1].section !== item.section) ? <span className="message-menu-section" aria-hidden="true">{item.section === "message" ? "Conversation" : item.section === "personal" ? "For you" : item.section === "more" ? "More" : "Danger zone"}</span> : null}
                        <button
                          aria-label={item.ariaLabel}
                          className={`${item.sectionBefore ? "sectioned" : ""}${item.variant === "danger" ? " danger" : ""}`}
                          disabled={item.disabled}
                          title={item.disabled ? item.unavailableReason : undefined}
                          type="button"
                          role="menuitem"
                          onClick={() => selectMessageMenuItem(item)}
                        >
                          <span>
                            <strong>{item.label}</strong>
                          </span>
                          {item.icon ? <span className="context-menu-icon">{item.icon}</span> : null}
                        </button>
                        </React.Fragment>
                      ))}
                    </span>
                  </>, document.body
                ) : null}
              </span>
            ) : null}
          </div>
        ) : null}
        {!isDeleted && canReact && reactionPickerOpen ? (
          <MessageActionDialog title="Choose reaction" onClose={closeMenus}>
              <InlineEmojiPicker
                ariaLabel="Reaction emoji picker"
                searchPlaceholder="Search reactions"
                onSelect={(emoji) => {
                  reactWith(message.id, emoji);
                  setReactionPickerOpen(false);
                }}
              />
          </MessageActionDialog>
        ) : null}
        {reactionRoster ? (
          <MessageActionDialog title="Reactions" onClose={() => setReactionRoster(false)}>
            <div className="reaction-roster">
              {reactions.map(([emoji, members]) => (
                <section key={emoji} aria-label={`Reacted ${emoji}`}>
                  <h3><span>{emoji}</span><span className="react-count">{members.length}</span></h3>
                  <ul>{members.map((memberId) => <li key={memberId}>{reactorName(memberId)}{String(memberId) === currentUserId ? " (you)" : ""}</li>)}</ul>
                </section>
              ))}
            </div>
          </MessageActionDialog>
        ) : null}
        {!isDeleted && forwardMenuOpen ? (
          <MessageActionDialog title="Forward message" onClose={closeMenus}>
              <div className="message-forward-list">
                {availableForwardTargets.length === 0 ? <span>No other chats available</span> : null}
                {availableForwardTargets.map((target) => (
                  <button key={target.id} type="button" aria-label={`Forward to ${target.label}`} onClick={() => forwardTo(target)}>
                    {target.type === "channel" ? "Channel" : "DM"}
                    <span>{target.label}</span>
                  </button>
                ))}
              </div>
          </MessageActionDialog>
        ) : null}
      </div>
    </article>
  );
}
