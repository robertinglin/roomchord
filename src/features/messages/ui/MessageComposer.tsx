import React, { useEffect, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { friendlyError } from "@shared/lib/friendlyError";
import type { Message } from "@entities/chat/model/types";
import { InlineEmojiPicker } from "@features/messages/ui/InlineEmojiPicker";
import { GifPicker } from "@features/messages/ui/GifPicker";
import { runSlashCommand, slashSuggestions } from "@features/messages/model/slashCommands";
import { OPEN_CONVERSATION_COMMANDS_EVENT } from "@shared/model/conversationCommands";
import { CustomMediaPicker } from "@features/messages/ui/CustomMediaPicker";
import { customMediaRef } from "@entities/chat/model/customMedia";
import { authorName, previewText } from "@features/messages/model/messageDisplay";
import { ambiguousMentionNames, canonicalMentions, memberNameIndex, mentionToken, renderMentionNames, roleMentionToken } from "@entities/chat/model/mentions";
import type { PendingComposerText } from "@entities/chat/model/chatUiStore";
import { Button, ExternalLinkGlyph, SendGlyph, SmileGlyph } from "@shared/ui/design";
import { AtGlyph, HashGlyph } from "@shared/ui/design/icons";
import { tokens } from "../../../shared/ui/theme.stylex";
import { AttachmentPicker } from "@shared/ui/AttachmentPicker";
import type { AttachmentTransferState, PendingAttachmentPreview } from "@shared/model/attachments";
import type { AttachmentPickerConfig } from "@shared/model/attachmentPicker";
import type { ForumTag } from "@entities/community/model/forum";
import { BotBadge } from "@shared/ui/BotBadge";
import { discardRecoverableMessage, isTerminalSendRejection } from "@entities/chat/model/recoverableSend";
import { messageOperationId, readPrivateDraft, writePrivateDraft, type MessageSendOptions } from "@shared/lib/draftStorage";

type SavedComposerDraft = { body: string; tagIds: string[]; replyToId?: string; notifyReply: boolean; pending?: MessageSendOptions & { body: string; tagIds: string[] } };

const ZWSP = "\u200B"; // zero-width space used as a caret anchor around pills
const MENTION_QUERY_RE = /(?:^|[\s\u200B])@([^\n@]*)$/u;

/** A member, or a group audience (`token` set: @everyone, @here, a role). */
type MentionCandidate = { id: string; name: string; username?: string; token?: string; hint?: string };

function groupMentionCandidates(roles: Record<string, string>): MentionCandidate[] {
  return [
    { id: "@everyone", name: "everyone", token: "@everyone", hint: "Everyone in the room" },
    { id: "@here", name: "here", token: "@here", hint: "Members online now" },
    ...Object.entries(roles).map(([id, name]) => ({ id: `role:${id}`, name, token: roleMentionToken(id), hint: "Role" }))
  ];
}

const styles = stylex.create({
  wrap: {
    position: "relative",
    flex: "0 0 auto",
    minWidth: 0,
    padding: "0 16px max(18px, env(safe-area-inset-bottom))",
    "@media (max-width: 767px)": {
      padding: "0 10px max(10px, env(safe-area-inset-bottom))",
    },
  },
  reply: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    gap: "10px",
    margin: "0 0 8px",
    padding: "8px 10px",
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.surface,
    boxShadow: tokens.elevCtrl,
  },
  replyCopy: { minWidth: 0, display: "grid", gap: "2px" },
  replyTitle: {
    minWidth: 0,
    overflow: "hidden",
    color: tokens.fg,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "12px",
  },
  replyText: {
    minWidth: 0,
    overflow: "hidden",
    color: tokens.quiet,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "12px",
  },
  box: {
    position: "relative",
    overflow: "visible",
    borderRadius: tokens.radiusPanel,
    backgroundColor: tokens.surface,
    boxShadow: tokens.elevPanel,
  },
  input: {
    width: "100%",
    minWidth: 0,
    minHeight: "46px",
    maxHeight: "min(160px, calc(var(--mosh-viewport-height, 100dvh) * .24))",
    overflowY: "auto",
    padding: "12px 14px 8px",
    border: 0,
    outline: "none",
    backgroundColor: "transparent",
    color: tokens.fg,
    fontSize: "15px",
    lineHeight: 1.4,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    "@media (pointer: coarse)": { fontSize: "16px" },
    ":empty::before": {
      content: "attr(data-placeholder)",
      color: tokens.quiet,
      display: "block",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      pointerEvents: "none",
    },
  },
  mentionMenu: {
    position: "absolute",
    left: "10px",
    right: "10px",
    bottom: "calc(100% + 8px)",
    zIndex: 12,
    display: "grid",
    maxHeight: "min(280px, calc(var(--mosh-viewport-height, 100dvh) * .4))",
    overflowY: "auto",
    gap: "4px",
    padding: "6px",
    border: `1px solid ${tokens.borderSoft}`,
    borderRadius: tokens.radiusPanel,
    backgroundColor: tokens.surfaceDeep,
    boxShadow: tokens.elevPanel,
  },
  mentionOption: {
    minHeight: "32px",
    padding: "0 10px",
    border: 0,
    borderRadius: tokens.radiusItem,
    backgroundColor: "transparent",
    color: tokens.muted,
    textAlign: "left",
    cursor: "pointer",
    overflowWrap: "anywhere",
    "@media (pointer: coarse)": { minHeight: "44px" },
    ":hover": { backgroundColor: tokens.panelHover, color: tokens.fg },
  },
  mentionSelected: { backgroundColor: tokens.panelActive, color: tokens.fg },
  mentionUsername: { color: tokens.muted, fontSize: "12px" },
  bottom: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "8px",
    padding: "6px 10px 9px",
  },
  left: {
    flex: "1 1 auto",
    minWidth: 0,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "4px",
  },
  length: {
    marginLeft: "auto",
    whiteSpace: "nowrap",
    color: tokens.quiet,
    fontFamily: tokens.fontMono,
    fontSize: "11px",
    "@media (max-width: 479px)": {
      position: "absolute",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
    },
  },
});

function mentionCandidates(memberNamesById: Record<string, string>, memberUsernamesById: Record<string, string>, query: string, groups: MentionCandidate[] = [], excludeId?: string): MentionCandidate[] {
  const normalizedQuery = query.toLowerCase();
  const matches = (member: MentionCandidate, test: (value: string) => boolean) =>
    test(member.name.toLowerCase()) || test(member.id.toLowerCase()) || Boolean(member.username && test(member.username.toLowerCase()));
  const members: MentionCandidate[] = Object.entries(memberNamesById)
    .filter(([id]) => id !== excludeId)
    .map(([id, name]) => {
      const username = memberUsernamesById[id];
      return { id, name, ...(username && username !== name ? { username } : {}) };
    });
  return [...members, ...groups]
    .filter((member) => matches(member, (value) => value.includes(normalizedQuery)))
    .sort((left, right) => {
      const leftStarts = matches(left, (value) => value.startsWith(normalizedQuery));
      const rightStarts = matches(right, (value) => value.startsWith(normalizedQuery));
      if (leftStarts === rightStarts) return 0;
      return leftStarts ? -1 : 1;
    })
    .slice(0, 6);
}

function mentionPill(member: MentionCandidate) {
  const data = member.token ? `data-mention-token="${escapeHtml(member.token)}"` : `data-mention-id="${escapeHtml(member.id)}"`;
  return `<span class="composer-mention" ${data} contenteditable="false">@${escapeHtml(member.name)}</span>&nbsp;`;
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * The active "@query" immediately before the caret, or null.
 * Only fires when the caret is collapsed inside a text node of the editor.
 */
function queryAtCaret(editor: HTMLElement): { node: Text; offset: number; query: string } | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) return null;
  const node = range.startContainer as Text;
  const match = (node.textContent ?? "").slice(0, range.startOffset).match(MENTION_QUERY_RE);
  if (!match) return null;
  return { node, offset: range.startOffset, query: match[1] };
}

/** Serialize editor DOM to plain text. Mentions become stable member-id tokens; &nbsp; becomes a space; ZWSP anchors are dropped. */
function serialize(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? "").replace(/\u00A0/g, " ").replace(/\u200B/g, "");
  }
  if (!(node instanceof HTMLElement)) return "";
  if (node.classList.contains("composer-mention")) {
    if (node.dataset.mentionToken) return node.dataset.mentionToken;
    const memberId = node.dataset.mentionId;
    return memberId ? mentionToken(memberId) : node.textContent ?? "";
  }
  if (node.tagName === "BR") return "\n";
  const inner = Array.from(node.childNodes).map(serialize).join("");
  return node.tagName === "DIV" || node.tagName === "P" ? `\n${inner}` : inner;
}

/**
 * A contenteditable=false node at the very start/end of the editor (or two adjacent
 * ones) has no text position next to it, so the caret can't reach that side with
 * arrow keys. Keep a zero-width-space text node as a caret anchor at those spots.
 */
function ensureCaretAnchors(editor: HTMLElement) {
  for (const pill of Array.from(editor.querySelectorAll(".composer-mention"))) {
    const prev = pill.previousSibling;
    if (!prev || (prev instanceof HTMLElement && prev.classList.contains("composer-mention"))) {
      editor.insertBefore(document.createTextNode(ZWSP), pill);
    }
    const next = pill.nextSibling;
    if (!next) {
      editor.appendChild(document.createTextNode(ZWSP));
    }
  }
}

export function MessageComposer({
  disabled,
  focusKey,
  memberNamesById,
  memberUsernamesById = {},
  memberKindsById = {},
  mode,
  onCancelReply,
  onShareDrive,
  onUploadFile,
  advancedPicker,
  pendingAttachments = [],
  onRemovePendingAttachment,
  attachmentUnavailableReason,
  canSendWithoutText,
  pendingText,
  onSend,
  onEditLast,
  replyTo,
  title,
  transfer,
  forumTags = [],
  forumTagIds = [],
  onForumTagIdsChange,
  draftKey,
  draftOwner,
  onRestoreDraft,
  isDelivered,
  onDelivered,
  onTypingChange,
  onOpenCommands,
  mentionRoles = {},
  channelNamesById = {},
  currentUserId
}: {
  disabled?: boolean;
  focusKey?: number;
  memberNamesById: Record<string, string>;
  /** Names without personal nicknames; shown next to a nickname in the @ list when they differ. */
  memberUsernamesById?: Record<string, string>;
  memberKindsById?: Record<string, "bot" | undefined>;
  mode: "channel" | "dm";
  onCancelReply: () => void;
  onShareDrive?: (file: File) => void;
  onUploadFile?: (file: File) => void;
  advancedPicker?: AttachmentPickerConfig;
  pendingAttachments?: PendingAttachmentPreview[];
  onRemovePendingAttachment?: (id: string) => void;
  attachmentUnavailableReason?: string;
  canSendWithoutText?: boolean;
  pendingText?: PendingComposerText;
  onSend: (body: string, forumTagIds?: string[], options?: MessageSendOptions) => void | Promise<unknown>;
  /** Up arrow in an empty composer edits your latest message; returns false when there is none. */
  onEditLast?: () => boolean;
  replyTo?: Message;
  title: string;
  transfer?: AttachmentTransferState;
  forumTags?: ForumTag[];
  forumTagIds?: string[];
  onForumTagIdsChange?: (tagIds: string[]) => void;
  draftKey?: string;
  draftOwner?: string;
  onRestoreDraft?: (draft: { replyToId?: string; tagIds: string[] }) => void;
  /** Tells if the room already holds the message of an unconfirmed send. */
  isDelivered?: (clientOperationId: string) => boolean;
  /** Clears what the parent keeps for a message that the room already holds. */
  onDelivered?: () => void;
  onTypingChange?: (typing: boolean) => void;
  onOpenCommands?: () => void;
  mentionRoles?: Record<string, string>;
  channelNamesById?: Record<string, string>;
  /** Your own member id; you can't mention yourself. */
  currentUserId?: string;
}) {
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [gifQuery, setGifQuery] = useState("");
  const [slashText, setSlashText] = useState("");
  const [insertMenu, setInsertMenu] = useState<"channel" | "audience" | null>(null);
  const [hasContent, setHasContent] = useState(false);
  const [contentLength, setContentLength] = useState(0);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
  const editorRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [draftReady, setDraftReady] = useState(!draftKey);
  const [notifyReply, setNotifyReply] = useState(true);
  const [restoredReplyToId, setRestoredReplyToId] = useState<string>();
  const pendingRef = useRef<SavedComposerDraft["pending"]>(undefined);
  const sendingRef = useRef(false);
  const mountedRef = useRef(true);
  const draftRef = useRef<SavedComposerDraft>({ body: "", tagIds: [], notifyReply: true });
  const editorDisabled = disabled || sending || !draftReady || Boolean(pendingRef.current);

  async function saveDraft(value: SavedComposerDraft | undefined) {
    if (!draftKey || !draftOwner) return;
    try {
      await writePrivateDraft(draftOwner, draftKey, value);
      if (mountedRef.current) setStorageError("");
    } catch (error) {
      if (mountedRef.current) setStorageError(friendlyError(error, "Could not save the draft on this device."));
    }
  }

  async function clearSentMessage() {
    pendingRef.current = undefined;
    draftRef.current = { body: "", tagIds: [], notifyReply: true };
    if (mountedRef.current) {
      setRestoredReplyToId(undefined);
      if (editorRef.current) editorRef.current.textContent = "";
      setHasContent(false);
      setContentLength(0);
      setMentionQuery(null);
    }
    await saveDraft(undefined);
  }

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    if (draftKey && draftOwner) {
      void readPrivateDraft<SavedComposerDraft>(draftOwner, draftKey).then((saved) => {
        if (cancelled || !saved) return;
        draftRef.current = saved;
        pendingRef.current = saved.pending;
        if (editorRef.current) editorRef.current.textContent = saved.body;
        setHasContent(Boolean(saved.body.trim()));
        setContentLength(saved.body.length);
        setNotifyReply(saved.notifyReply !== false);
        setRestoredReplyToId(saved.replyToId);
        onRestoreDraft?.(saved);
        if (saved.pending) setSendError("Delivery was not confirmed. Retry sends the same message without creating a second operation.");
      }).catch((error: unknown) => {
        if (!cancelled) setStorageError(friendlyError(error, "Could not restore the draft."));
      }).finally(() => { if (!cancelled) setDraftReady(true); });
    } else setDraftReady(true);
    return () => { cancelled = true; mountedRef.current = false; onTypingChange?.(false); };
  }, [draftKey, draftOwner]);

  useEffect(() => {
    if (!draftReady || pendingRef.current) return;
    const next = { ...draftRef.current, tagIds: forumTagIds, replyToId: replyTo?.id || restoredReplyToId, notifyReply };
    draftRef.current = next;
    if (next.body || next.replyToId || next.tagIds.length) void saveDraft(next);
  }, [draftReady, forumTagIds, replyTo?.id, restoredReplyToId, notifyReply]);

  // The message can come into the room at any time, so each render does this check while a send is unconfirmed.
  useEffect(() => {
    const clientOperationId = pendingRef.current?.clientOperationId;
    if (!draftReady || sendingRef.current || !clientOperationId || !isDelivered?.(clientOperationId)) return;
    setSendError("");
    onDelivered?.();
    void clearSentMessage();
    if (draftOwner) void discardRecoverableMessage(draftOwner, clientOperationId).catch(() => undefined);
  });

  const groupMentions = mode === "channel" ? groupMentionCandidates(mentionRoles) : [];
  const mentionOptions = mentionQuery === null ? [] : mentionCandidates(memberNamesById, memberUsernamesById, mentionQuery, groupMentions, currentUserId);
  const mentionMenuOpen = mentionOptions.length > 0;
  const canSendEmpty = canSendWithoutText === true;

  useEffect(() => {
    if (!composerEmojiOpen && !insertMenu) return;
    function dismissOutside(event: PointerEvent) {
      if (!footerRef.current?.contains(event.target as Node)) { setComposerEmojiOpen(false); setInsertMenu(null); }
    }
    function dismissEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setComposerEmojiOpen(false);
      setInsertMenu(null);
      editorRef.current?.focus();
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissEscape);
    };
  }, [composerEmojiOpen, insertMenu]);

  useEffect(() => {
    if (focusKey === undefined) return;
    editorRef.current?.focus();
  }, [focusKey]);

  useEffect(() => {
    if (!pendingText) return;
    insertText(pendingText.text);
  }, [pendingText?.id]);

  useEffect(() => {
    setSelectedMentionIndex(0);
  }, [mentionQuery]);

  // The mention query depends on caret position, not just content, so track it on
  // every selection change (typing, arrows, clicks) while the editor is focused.
  useEffect(() => {
    function onSelectionChange() {
      const editor = editorRef.current;
      if (!editor || document.activeElement !== editor) return;
      const hit = queryAtCaret(editor);
      setMentionQuery(hit ? hit.query : null);
    }
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  function refreshContentState() {
    const editor = editorRef.current;
    if (!editor) return;
    ensureCaretAnchors(editor);
    const text = (editor.textContent ?? "").replace(/\u200B/g, "");
    const hasMentions = editor.querySelector(".composer-mention") !== null;
    // Leftover <br> or stray ZWSP anchors after deleting everything break the :empty placeholder.
    if (!hasMentions && text.length === 0 && editor.childNodes.length > 0) {
      editor.innerHTML = "";
    }
    setHasContent(hasMentions || text.trim().length > 0);
    setSlashText(!hasMentions && text.startsWith("/") ? text : "");
    setContentLength(Array.from(editor.childNodes).map(serialize).join("").trim().length);
    draftRef.current = { ...draftRef.current, body: Array.from(editor.childNodes).map(serialize).join("") };
    void saveDraft(draftRef.current);
    onTypingChange?.(hasMentions || text.trim().length > 0);
    const hit = queryAtCaret(editor);
    setMentionQuery(hit ? hit.query : null);
  }

  /** execCommand keeps the browser's native undo stack intact, which manual DOM edits would destroy. */
  function insertText(text: string) {
    if (editorDisabled) return;
    editorRef.current?.focus();
    document.execCommand("insertText", false, text);
    refreshContentState();
  }

  function insertLink() {
    if (editorDisabled) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const selected = selection && editor.contains(selection.anchorNode) ? selection.toString() : "";
    document.execCommand("insertText", false, `[${selected || "link"}](https://)`);
    // Place the caret just before the closing paren.
    selection?.modify?.("move", "backward", "character");
    refreshContentState();
  }

  function insertMention(member: MentionCandidate) {
    if (editorDisabled) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const hit = queryAtCaret(editor);
    if (!hit) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    // Select the "@query" text so insertHTML replaces it.
    const range = selection.getRangeAt(0);
    range.setStart(hit.node, hit.offset - hit.query.length - 1);
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand("insertHTML", false, mentionPill(member));
    setMentionQuery(null);
    refreshContentState();
  }

  /** Insert a mention pill at the caret (used by the @ menu, where nothing was typed). */
  function insertMentionAtCaret(member: MentionCandidate) {
    if (editorDisabled) return;
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, mentionPill(member));
    refreshContentState();
  }

  async function sendGif(url: string) {
    if (disabled || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSendError("");
    try {
      await onSend(url, forumTagIds.length ? [...forumTagIds] : undefined, { clientOperationId: messageOperationId(), replyToId: replyTo?.id || restoredReplyToId, notifyReply });
    } catch {
      if (mountedRef.current) setSendError("The GIF couldn't be sent. Try again.");
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) setSending(false);
    }
  }

  async function sendSticker(item: Parameters<typeof customMediaRef>[0]) {
    if (disabled || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSendError("");
    try {
      await onSend("", undefined, { clientOperationId: messageOperationId(), replyToId: replyTo?.id || restoredReplyToId, notifyReply, customMediaRefs: [customMediaRef(item)] });
    } catch {
      if (mountedRef.current) setSendError("The sticker didn't send. Try again.");
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) setSending(false);
    }
  }

  async function submitMessage() {
    const editor = editorRef.current;
    if (!editor || disabled || sendingRef.current || !draftReady) return;
    const nameIndex = memberNameIndex(memberNamesById, memberUsernamesById);
    const typed = Array.from(editor.childNodes).map(serialize).join("").trim();
    if (!pendingRef.current) {
      const names = ambiguousMentionNames(typed, nameIndex);
      if (names.length) {
        setSendError(`More than one member is called ${names.map((name) => `@${name}`).join(", ")}. Pick the right person from the @ list.`);
        return;
      }
    }
    // A name only one member has becomes a mention without picking it.
    if (!pendingRef.current) {
      const slash = runSlashCommand(typed);
      if (slash?.kind === "error") { setSendError(slash.message); return; }
      if (slash?.kind === "gif" || slash?.kind === "apps") {
        editor.textContent = "";
        refreshContentState();
        if (slash.kind === "gif") { setGifQuery(slash.query); setComposerEmojiOpen(false); setGifOpen(true); }
        else window.dispatchEvent(new CustomEvent(OPEN_CONVERSATION_COMMANDS_EVENT));
        return;
      }
      if (slash?.kind === "send") {
        editor.textContent = slash.body;
      }
    }
    const slashBody = !pendingRef.current ? runSlashCommand(typed) : undefined;
    const body = pendingRef.current?.body ?? (slashBody?.kind === "send" ? slashBody.body : canonicalMentions(typed, nameIndex));
    if (!body && !canSendEmpty) return;
    if (body.length > 4000) { setSendError("Messages can contain at most 4,000 characters."); return; }
    const pending = pendingRef.current || { body, tagIds: [...forumTagIds], clientOperationId: messageOperationId(), replyToId: replyTo?.id || restoredReplyToId, notifyReply };
    pendingRef.current = pending;
    sendingRef.current = true;
    setSending(true);
    setSendError("");
    onTypingChange?.(false);
    draftRef.current = { body, tagIds: pending.tagIds, replyToId: pending.replyToId, notifyReply: pending.notifyReply !== false, pending };
    await saveDraft(draftRef.current);
    try {
      await onSend(body, pending.tagIds.length ? pending.tagIds : undefined, pending);
      await clearSentMessage();
    } catch (error) {
      if (mountedRef.current) setSendError(friendlyError(error, "Delivery was not confirmed. Retry this message."));
      if (isTerminalSendRejection(error)) {
        // This exact operation will never be retried: drop its outbox record as well as the pending marker.
        pendingRef.current = undefined;
        draftRef.current = { ...draftRef.current, pending: undefined };
        await saveDraft(draftRef.current);
        if (draftOwner && pending.clientOperationId) await discardRecoverableMessage(draftOwner, pending.clientOperationId);
      }
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) setSending(false);
    }
  }

  // Wrap the selection (or place an empty pair at the caret) in a format marker.
  function wrapSelection(marker: string) {
    if (editorDisabled) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const selected = selection && editor.contains(selection.anchorNode) ? selection.toString() : "";
    document.execCommand("insertText", false, `${marker}${selected}${marker}`);
    if (!selected) for (let step = 0; step < marker.length; step += 1) selection?.modify?.("move", "backward", "character");
    refreshContentState();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const formatKey = (event.ctrlKey || event.metaKey) && !event.altKey ? event.key.toLowerCase() : "";
    const formatMarker = formatKey === "b" && !event.shiftKey ? "**"
      : formatKey === "i" && !event.shiftKey ? "*"
      : formatKey === "u" && !event.shiftKey ? "__"
      : formatKey === "e" && !event.shiftKey ? "`"
      : formatKey === "x" && event.shiftKey ? "~~"
      : formatKey === "s" && event.shiftKey ? "||"
      : "";
    if (formatMarker) {
      event.preventDefault();
      wrapSelection(formatMarker);
      return;
    }
    if (event.key === "ArrowUp" && !mentionMenuOpen && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey && !hasContent && onEditLast?.()) {
      event.preventDefault();
      return;
    }
    if (mentionMenuOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        setSelectedMentionIndex((current) => (current + direction + mentionOptions.length) % mentionOptions.length);
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        insertMention(mentionOptions[selectedMentionIndex % mentionOptions.length]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMentionQuery(null);
        return;
      }
    }

    if (event.key === "Escape" && composerEmojiOpen) {
      event.preventDefault();
      setComposerEmojiOpen(false);
      return;
    }

    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (event.shiftKey) {
        document.execCommand("insertLineBreak");
        refreshContentState();
      } else {
        submitMessage();
      }
    }
  }

  function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    if (editorDisabled) return;
    for (const file of Array.from(event.clipboardData.files || [])) onUploadFile?.(file);
    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
    refreshContentState();
  }

  return (
    <footer ref={footerRef} {...stylex.props(styles.wrap)} className={`composer ${stylex.props(styles.wrap).className}`}
      onDragOver={(event) => { if (onUploadFile && !editorDisabled && event.dataTransfer.types.includes("Files")) event.preventDefault(); }}
      onDrop={(event) => { if (!onUploadFile || editorDisabled) return; event.preventDefault(); for (const file of Array.from(event.dataTransfer.files)) onUploadFile(file); }}>
      {storageError ? <small role="status">{storageError}</small> : null}
      {sendError ? <div role="alert">{sendError}{pendingRef.current ? <><button type="button" disabled={sending || disabled} onClick={() => { void submitMessage(); }}>Retry send</button><button type="button" disabled={sending} onClick={() => { pendingRef.current = undefined; draftRef.current = { ...draftRef.current, pending: undefined }; void saveDraft(draftRef.current); setSendError("The retry was cancelled. A message whose delivery was uncertain may still arrive."); }}>Cancel retry</button></> : null}</div> : null}
      {sending ? <small role="status">Sending… Your draft stays here until delivery is confirmed.</small> : null}
      {replyTo || restoredReplyToId ? (
        <div {...stylex.props(styles.reply)}>
          <span {...stylex.props(styles.replyCopy)}>
            <strong {...stylex.props(styles.replyTitle)}>{replyTo ? `Replying to ${authorName(replyTo, memberNamesById)}` : "Replying to an earlier message"}</strong>
            <small {...stylex.props(styles.replyText)}>{replyTo ? previewText(renderMentionNames(replyTo.body, memberNamesById)) || "Attachment" : "Replying to an earlier message."}</small>
            <label><input type="checkbox" checked={notifyReply} disabled={editorDisabled} onChange={(event) => setNotifyReply(event.currentTarget.checked)} />Notify the author</label>
          </span>
          <Button variant="etched" tone="muted" disabled={editorDisabled} onClick={() => { setRestoredReplyToId(undefined); draftRef.current = { ...draftRef.current, replyToId: undefined }; onCancelReply(); }}>Cancel</Button>
        </div>
      ) : null}
      <div {...stylex.props(styles.box)}>
        <div
          ref={editorRef}
          {...stylex.props(styles.input)}
          className={`composer-input ${stylex.props(styles.input).className}`}
          contentEditable={!editorDisabled}
          aria-busy={sending}
          role="textbox"
          aria-multiline="true"
          aria-label={`Message ${title}`}
          data-placeholder={`Message ${title}`}
          onInput={refreshContentState}
          onBlur={() => onTypingChange?.(false)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        {pendingAttachments.length ? (
          <div className="composer-attachments" role="group" aria-label="Attached files">
            {pendingAttachments.map((attachment) => (
              <span className="composer-attachment" key={attachment.id}>
                <span><strong>{attachment.name}</strong><small>{attachment.destination === "relay" ? "Relay" : "Google Drive"} · {attachment.mimeType}</small>
                  {attachment.status === "uploading" ? <small role="status">Uploading{attachment.destination === "relay" && attachment.progress !== undefined ? ` ${Math.round(attachment.progress * 100)}%` : "…"}</small> : null}
                  {attachment.status === "uploaded" ? <small>Uploaded · ready to attach</small> : null}
                  {attachment.error ? <small role="alert">{attachment.error}</small> : null}
                </span>
                <button type="button" disabled={editorDisabled && !attachment.canCancel} aria-label={attachment.canCancel ? `Cancel upload ${attachment.name}` : `Remove ${attachment.name}`} onClick={() => onRemovePendingAttachment?.(attachment.id)}>×</button>
              </span>
            ))}
          </div>
        ) : null}
        {mentionMenuOpen ? (
          <div {...stylex.props(styles.mentionMenu)} role="listbox" aria-label="Mention suggestions">
            {mentionOptions.map((member, index) => (
              <button
                aria-selected={index === selectedMentionIndex}
                {...stylex.props(styles.mentionOption, index === selectedMentionIndex && styles.mentionSelected)}
                key={member.id}
                type="button"
                role="option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => insertMention(member)}
              >
                {member.token ? "@" : ""}{member.name}{member.username || member.hint ? <span {...stylex.props(styles.mentionUsername)}> {member.username || member.hint}</span> : null} {memberKindsById[member.id] === "bot" ? <BotBadge /> : null}
              </button>
            ))}
          </div>
        ) : null}
        {forumTags.length && onForumTagIdsChange ? (
          <fieldset aria-label="Forum tags" style={{ display: "flex", flexWrap: "wrap", gap: 6, border: 0, padding: "6px 10px", margin: 0 }}>
            <legend style={{ fontSize: 12, opacity: .7 }}>Tags</legend>
            {forumTags.map((tag) => {
              const selected = forumTagIds.includes(tag.id);
              return <label key={tag.id} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><input type="checkbox" disabled={editorDisabled} checked={selected} onChange={() => onForumTagIdsChange(selected ? forumTagIds.filter((id) => id !== tag.id) : [...forumTagIds, tag.id])} />{tag.name}</label>;
            })}
          </fieldset>
        ) : null}
        <div {...stylex.props(styles.bottom)} className={`composer-bottom ${stylex.props(styles.bottom).className}`}>
          <span {...stylex.props(styles.left)}>
            {Object.keys(channelNamesById).length > 0 ? <Button aria-label="Insert channel reference" title="Link a channel" aria-haspopup="menu" aria-expanded={insertMenu === "channel"} disabled={editorDisabled} onClick={() => { setComposerEmojiOpen(false); setInsertMenu((open) => open === "channel" ? null : "channel"); }}>
              <HashGlyph size={16} />
            </Button> : null}
            {mode === "channel" ? <Button aria-label="Mention a role or group" title="Mention a role or group" aria-haspopup="menu" aria-expanded={insertMenu === "audience"} disabled={editorDisabled} onClick={() => { setComposerEmojiOpen(false); setInsertMenu((open) => open === "audience" ? null : "audience"); }}>
              <AtGlyph size={16} />
            </Button> : null}
            <Button aria-label="Insert link" title="Insert link" disabled={editorDisabled} onClick={insertLink}>
              <ExternalLinkGlyph size={16} />
            </Button>
            <Button aria-label="Add emoji" title="Add emoji" disabled={editorDisabled} onClick={() => { setInsertMenu(null); setGifOpen(false); setComposerEmojiOpen((open) => !open); }}>
              <SmileGlyph size={16} />
            </Button>
            <Button aria-label="Send a GIF" title="Send a GIF" aria-haspopup="dialog" aria-expanded={gifOpen} disabled={editorDisabled || sending} onClick={() => { setInsertMenu(null); setComposerEmojiOpen(false); setGifQuery(""); setGifOpen((open) => !open); }}>
              <span aria-hidden="true" style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.04em" }}>GIF</span>
            </Button>
            {(onUploadFile || attachmentUnavailableReason || advancedPicker) && transfer ? <AttachmentPicker advancedPicker={advancedPicker} disabled={editorDisabled} onShareDrive={onShareDrive} onUpload={onUploadFile} transfer={transfer} unavailableReason={attachmentUnavailableReason} /> : null}
          </span>
          <span {...stylex.props(styles.length)} aria-live="polite">{contentLength} / 4000</span>
          <Button
            variant="solid"
            tone="accent"
            aria-label={mode === "dm" ? "Send DM" : "Send message"}
            title={mode === "dm" ? "Send DM" : "Send message"}
            disabled={disabled || sending || !draftReady || contentLength > 4000 || (!hasContent && !canSendEmpty)}
            onClick={submitMessage}
          >
            <SendGlyph size={15} />
            Send
          </Button>
        </div>
      </div>
      {slashSuggestions(slashText).length && !insertMenu && !gifOpen ? (
        <div className="composer-emoji-popover composer-insert-menu" role="menu" aria-label="Commands">
          <div className="composer-popover-head"><strong>Commands</strong></div>
          {slashSuggestions(slashText).map((command) => <button key={command.name} type="button" role="menuitem" onMouseDown={(event) => event.preventDefault()} onClick={() => {
            const editor = editorRef.current;
            if (!editor) return;
            editor.textContent = "";
            editor.focus();
            document.execCommand("insertText", false, `/${command.name} `);
            refreshContentState();
          }}>
            <span>{command.usage}</span><small>{command.description}</small>
          </button>)}
        </div>
      ) : null}
      {insertMenu ? (
        <div className="composer-emoji-popover composer-insert-menu" role="menu" aria-label={insertMenu === "channel" ? "Link a channel" : "Mention a role or group"}>
          <div className="composer-popover-head"><strong>{insertMenu === "channel" ? "Link a channel" : "Mention"}</strong></div>
          {(insertMenu === "channel"
            ? Object.entries(channelNamesById).map(([id, name]) => ({ key: id, label: `#${name}`, hint: "", insert: () => insertText(`#[${id}] `) }))
            : groupMentions.map((group) => ({ key: group.id, label: `@${group.name}`, hint: group.hint || "", insert: () => insertMentionAtCaret(group) }))
            ).map((item) => <button key={item.key} type="button" role="menuitem" onMouseDown={(event) => event.preventDefault()} onClick={() => { item.insert(); setInsertMenu(null); }}>
              <span>{item.label}</span>{item.hint ? <small>{item.hint}</small> : null}
            </button>)}
        </div>
      ) : null}
      {gifOpen ? (
        <GifPicker
          initialQuery={gifQuery}
          onClose={() => { setGifOpen(false); editorRef.current?.focus(); }}
          onSelect={(gif) => { setGifOpen(false); void sendGif(gif.url); }}
        />
      ) : null}
      {composerEmojiOpen ? (
        <div className="composer-emoji-popover">
          <div className="composer-popover-head">
            <strong>Emoji</strong>
            <button type="button" aria-label="Close emoji picker" onClick={() => { setComposerEmojiOpen(false); editorRef.current?.focus(); }}>×</button>
          </div>
          <CustomMediaPicker
            onEmoji={(item) => { insertText(`:${item.name}: `); setComposerEmojiOpen(false); }}
            onSticker={(item) => { setComposerEmojiOpen(false); void sendSticker(item); }}
          />
          <InlineEmojiPicker
            ariaLabel="Message emoji picker"
            searchPlaceholder="Search emoji"
            onSelect={(emoji) => {
              insertText(emoji);
              setComposerEmojiOpen(false);
            }}
          />
        </div>
      ) : null}
    </footer>
  );
}
