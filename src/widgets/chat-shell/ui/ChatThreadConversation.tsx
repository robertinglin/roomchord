import React, { useEffect, useRef, useState } from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { useTyping } from "@entities/chat/model/useTyping";
import type { CommentThread, Message, ThreadComment } from "@entities/chat/model/types";
import { messageAnchorId } from "@entities/chat/model/messageLinks";
import { markReadTag } from "@entities/chat/model/channelRead";
import { isMessageDelivered } from "@entities/chat/model/recoverableSend";
import { MessageComposer } from "@features/messages/ui/MessageComposer";
import { MessageRow } from "@features/messages/ui/MessageRow";
import { useAttachments } from "@features/attachments/model/useAttachments";
import { ThreadPanel } from "@shared/ui/ThreadPanel";
import { draftScopeKey } from "@shared/lib/draftStorage";

function asMessage(comment: ThreadComment): Message {
  return { ...comment, id: String(comment.id), channelId: comment.scopeId, commentThreadId: String(comment.threadId), threadId: undefined,
    replyToId: comment.parentId || null, attachmentIds: (comment as ThreadComment & { attachmentIds?: string[] }).attachmentIds || [],
    pinnedAt: null, pinnedBy: null, deletedBy: null, embeds: [], tagIds: [], customMediaRefs: [] } as unknown as Message;
}

export function ChatThreadConversation({ thread, onClose, onOpenSource, onReport }: { thread: CommentThread; onClose: () => void; onOpenSource: () => void; onReport?: (message: Message) => void }) {
  const { live, actions, roomName, view, social, notificationPreferences } = useChatRuntime();
  const ui = useChatUiActions();
  const pendingMessageId = useChatUiStore((state) => state.pendingScrollMessageId);
  const [reply, setReply] = useState<Message>();
  const [start, setStart] = useState<number | undefined>();
  const [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const attachments = useAttachments(live, { showingDm: false, commentThreadId: thread.id, roomName });
  const typing = useTyping(live, `thread:${thread.id}`, [...social.blockedMemberIds, ...social.ignoredMemberIds]);
  const allComments = Object.values(live.state.comments || {}).filter((comment) => comment.threadId === thread.id)
    .sort((left, right) => left.createdAt - right.createdAt || (String(left.id) < String(right.id) ? -1 : String(left.id) > String(right.id) ? 1 : 0));
  const first = start ?? Math.max(0, allComments.length - 100);
  const comments = allComments.slice(first, first + 100);
  const messages = new Map(allComments.map((comment) => [String(comment.id), asMessage(comment)]));
  const channelNamesById = Object.fromEntries(view.channels.map((channel) => [channel.id, channel.name]));
  // A thread's notifications sit inside the scope the thread belongs to.
  const scope = { type: "scope" as const, roomId: roomName, scopeType: "thread", scopeId: thread.id };
  const preference = notificationPreferences.preference(scope);
  const resolution = notificationPreferences.resolve(scope, { within: { scopeType: thread.scopeType, scopeId: thread.scopeId } });
  const mutate = (work: () => Promise<unknown>) => { setError(""); void work().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "The thread action failed.")); };
  useEffect(() => {
    if (!pendingMessageId) return;
    const index = allComments.findIndex((comment) => comment.id === pendingMessageId || (comment as { operationId?: string }).operationId === pendingMessageId);
    if (index < 0) return;
    if (index < first || index >= first + 100) { setStart(Math.max(0, index - 20)); return; }
    const target = document.getElementById(messageAnchorId(String(allComments[index].id)));
    target?.scrollIntoView?.({ block: "center" }); target?.focus({ preventScroll: true });
    if (target) ui.setPendingScrollMessageId(undefined);
  }, [pendingMessageId, first, allComments.length, ui]);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const inspect = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus() || document.querySelector('[aria-modal="true"]')) return;
      const panel = element.querySelector<HTMLElement>(".thread-panel-comments");
      if (!panel) return;
      const bounds = panel.getBoundingClientRect();
      if (bounds.height <= 0) return;
      let last: ThreadComment | undefined;
      for (const comment of comments) {
        const rect = document.getElementById(messageAnchorId(String(comment.id)))?.getBoundingClientRect();
        if (rect && rect.bottom > bounds.top && rect.bottom <= bounds.bottom + 1) last = comment;
      }
      if (last) void markReadTag(live, "thread", thread.id, { createdAt: last.createdAt, operationId: String(last.id) }, live.state.members[live.actor.memberId]?.readTags?.[`thread:${thread.id}`])?.catch(() => undefined);
    };
    const schedule = () => { if (timer) clearTimeout(timer); timer = setTimeout(inspect, 200); };
    element.addEventListener("scroll", schedule, true); document.addEventListener("visibilitychange", schedule); window.addEventListener("focus", schedule); schedule();
    return () => { if (timer) clearTimeout(timer); element.removeEventListener("scroll", schedule, true); document.removeEventListener("visibilitychange", schedule); window.removeEventListener("focus", schedule); };
  }, [thread.id, first, allComments.length, live]);
  return <div ref={container} style={{ minHeight: 0, display: "contents" }}>
    {error ? <p role="alert">{error}</p> : null}
    <ThreadPanel thread={thread} comments={comments} memberNamesById={view.memberNamesById} currentUserId={live.actor.memberId}
      followed={notificationPreferences.followed(thread.id)} muted={resolution.muted} notificationMode={preference?.mode || "inherit"}
      notificationSummary={resolution.muted ? "Muted" : resolution.mode} onClose={onClose} onOpenSource={onOpenSource}
      onAddComment={(body) => mutate(() => actions.addThreadComment(thread.id, body))}
      onResolve={live.can("commentsResolve") ? (resolved) => mutate(() => actions.resolveCommentThread(thread.id, resolved)) : undefined}
      onArchive={live.can("commentsThreadArchive") ? () => mutate(() => actions.archiveCommentThread(thread.id)) : undefined}
      onReopen={live.can("commentsThreadReopen") ? () => mutate(() => actions.reopenCommentThread(thread.id)) : undefined}
      onLock={live.can("commentsThreadLock") ? () => mutate(() => actions.lockCommentThread(thread.id)) : undefined}
      onUnlock={live.can("commentsThreadUnlock") ? () => mutate(() => actions.unlockCommentThread(thread.id)) : undefined}
      onFollow={() => mutate(() => notificationPreferences.setFollowed(thread.id, true))} onUnfollow={() => mutate(() => notificationPreferences.setFollowed(thread.id, false))}
      onMuteChange={(mute) => notificationPreferences.setMute(scope, mute)} onNotificationModeChange={(mode) => notificationPreferences.setMode(scope, mode)}
      onAddMember={live.can("commentsThreadMemberAdd") ? (id) => mutate(() => actions.addCommentThreadMember(thread.id, id)) : undefined}
      onRemoveMember={live.can("commentsThreadMemberRemove") ? (id) => mutate(() => actions.removeCommentThreadMember(thread.id, id)) : undefined}
      renderComment={(comment) => <MessageRow message={asMessage(comment)} messagesById={messages} instanceKey={comment.id} currentUserId={live.actor.memberId} memberNamesById={view.memberNamesById} memberAvatarsById={view.memberAvatarsById} forwardTargets={[]} pinnedCopy={false} recentReactions={["👍", "❤️", "🎉"]} onRememberReaction={() => undefined}
        channelNamesById={channelNamesById} onOpenChannel={(id) => { if (channelNamesById[id]) ui.selectChannel(id); }}
        initiallyCollapsed={social.blockedMemberIds.includes(comment.authorId) || social.ignoredMemberIds.includes(comment.authorId)} hiddenAuthorIds={[...social.blockedMemberIds, ...social.ignoredMemberIds]} roleNamesById={Object.fromEntries(Object.values(live.state.roleDefinitions || {}).filter((role) => !role.archivedAt).map((role) => [role.id, role.name]))}
        onReply={live.can("commentsAdd") ? setReply : undefined} onReport={onReport}
        onEdit={live.can("commentsEdit") ? actions.editThreadComment : undefined} canEditMessage={(message) => message.authorId === live.actor.memberId}
        onDelete={live.can("commentsDelete") ? (id) => mutate(() => actions.deleteThreadComment(id)) : undefined} canDeleteMessage={(message) => message.authorId === live.actor.memberId || live.can("commentsResolve")}
        onReact={live.can("commentsReact") ? actions.reactToThreadComment : undefined}
        onDirectMessage={actions.openDirectThreadForMember} fileRecords={attachments.files} attachmentRecords={attachments.attachments} onPreviewFile={attachments.previewFile} onDownloadFile={attachments.downloadFile} onOpenAttachment={attachments.openAttachment} />}
      renderNavigation={() => <>
        {first > 0 ? <button type="button" onClick={() => setStart(Math.max(0, first - 50))}>Earlier thread replies</button> : null}
        {first + 100 < allComments.length ? <button type="button" onClick={() => setStart(undefined)}>Latest thread replies</button> : null}
      </>}
      renderComposer={() => <>
        {attachments.draftStorageError ? <small role="status">{attachments.draftStorageError}</small> : null}
        {typing.names.length ? <small role="status">{typing.names.join(", ")} typing…</small> : null}
        <MessageComposer mentionRoles={Object.fromEntries(Object.values(live.state.roleDefinitions || {}).map((role) => [role.id, role.name]))} key={thread.id} title={thread.title || "Thread"} mode="channel" memberNamesById={view.memberNamesById} memberUsernamesById={view.memberUsernamesById} disabled={!live.can("commentsAdd") || attachments.draftsLoading}
          channelNamesById={channelNamesById}
          draftOwner={live.actor.memberId} draftKey={draftScopeKey(live.actor.memberId, roomName, `thread:${thread.id}`)} onRestoreDraft={(draft) => setReply(draft.replyToId ? messages.get(draft.replyToId) : undefined)}
          isDelivered={attachments.draftsLoading ? undefined : (clientOperationId) => isMessageDelivered(live, clientOperationId)}
          onDelivered={() => { attachments.clearPendingAttachments(); setReply(undefined); }}
          replyTo={reply} onCancelReply={() => setReply(undefined)} onTypingChange={typing.setTyping} transfer={attachments.transfer} onUploadFile={attachments.uploadFile} onShareDrive={attachments.shareToGoogleDrive} advancedPicker={attachments.advancedPicker}
          pendingAttachments={attachments.pendingAttachments} onRemovePendingAttachment={attachments.removePendingAttachment} canSendWithoutText={attachments.pendingAttachmentCount > 0}
          onSend={async (body, _tags, options) => { const ids = await attachments.publishPendingAttachments(); await actions.addThreadComment(thread.id, body, options?.replyToId || reply?.id, ids, options); attachments.clearPendingAttachments(); setReply(undefined); }} />
      </>} />
  </div>;
}
