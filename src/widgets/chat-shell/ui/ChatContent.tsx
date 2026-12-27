import React, { useEffect, useRef, useState } from "react";
import { channelReadTopic, directThreadReadTopic } from "@mtngg/sdk/browser";
import { avatarForActor, canDeleteMessage, isMessageAuthor } from "@entities/chat/model/chatViewModel";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { directCallChatId } from "@entities/chat/model/directCallThreads";
import { CustomMediaContext, useCustomMedia } from "@entities/chat/model/customMedia";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { AgeGate, ageGateConfirmed } from "@features/channel-navigation/ui/AgeGate";
import { MessageFeed, type MessageForwardStatus } from "@features/messages/ui/MessageFeed";
import { VoiceRoomView } from "@features/voice-room/ui/VoiceRoomView";
import type { VoiceReportContext } from "@features/voice-room/model/types";
import { JoinedRoomAudio } from "@features/voice-room/ui/JoinedRoomAudio";
import type { Message, ScreenShare, ThreadId } from "@entities/chat/model/types";
import { useIsMobile } from "@shared/ui/useIsMobile";
import { useAttachments } from "@features/attachments/model/useAttachments";
import { useRoomHistory } from "@features/messages/model/useRoomHistory";
import { usePersonalUnread } from "@entities/chat/model/usePersonalUnread";
import { bookmarkInput, reminderInput } from "@features/personal-productivity/model/usePersonalProductivity";
import type { Mosh } from "../../../../types";
import { activeForumTags } from "@entities/community/model/forum";
import { DirectCallSession } from "@features/voice-room/ui/DirectCallSession";
import { ActiveDirectCallPanel } from "@widgets/chat-shell/ui/ActiveDirectCallPanel";
import { RoomRulesGate } from "@features/community/ui/RoomRulesGate";
import { AnnouncementPanel } from "@features/community/ui/AnnouncementPanel";
import { CommunityParticipation } from "@features/community/ui/CommunityParticipation";
import { ConversationCommands } from "@features/community/ui/ConversationCommands";
import { ToolButton } from "@shared/ui/design";
import { AppsGlyph, PhoneGlyph, VideoGlyph } from "@shared/ui/design/icons";
import { ReportMessageDialog } from "@features/management/ui/ReportMessageDialog";
import { ThreadCreateDialog } from "@features/messages/ui/ThreadCreateDialog";
import { ChatThreadConversation } from "@widgets/chat-shell/ui/ChatThreadConversation";
import { useTyping } from "@entities/chat/model/useTyping";
import { markReadTag } from "@entities/chat/model/channelRead";
import { isMessageDelivered } from "@entities/chat/model/recoverableSend";
import { draftScopeKey } from "@shared/lib/draftStorage";
import { openConversationCommands } from "@shared/model/conversationCommands";

function activeScreenShareForRoom(screenShares: ScreenShare[], roomId?: string) {
  if (!roomId) return undefined;
  return screenShares.find((share) => !share.stoppedAt && (share.roomId === roomId || share.scopeId === roomId));
}

export function ChatContent() {
  const { actions, directCalls, live, media, mediaDevices, notificationPreferences, productivity, social, voiceListeners, roomName, view } = useChatRuntime();
  const ui = useChatUiActions();
  const [ageGateTick, setAgeGateTick] = useState(0);
  const ageGateChannel = !view.showingDm && view.activeChannel && (view.activeChannel as { ageRestricted?: boolean }).ageRestricted
    && !ageGateConfirmed(String(roomName), String(view.activeChannel.id)) ? view.activeChannel : undefined;
  void ageGateTick;
  const composerFocusKey = useChatUiStore((value) => value.composerFocusKey);
  const heldDirectCallRoomId = useChatUiStore((value) => value.heldDirectCallRoomId);
  const directCallViewRoomId = useChatUiStore((value) => value.directCallViewRoomId);
  const heldMediaRoomIds = useChatUiStore((value) => value.heldMediaRoomIds);
  const localMediaSettings = useChatUiStore((value) => value.localMediaSettings);
  const { mutedVoiceParticipantIds, participantVolumes } = voiceListeners;
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const pendingComposerText = useChatUiStore((value) => value.pendingComposerText);
  const [forwardStatus, setForwardStatus] = useState<MessageForwardStatus>();
  const [reportedMessage, setReportedMessage] = useState<Message>();
  const [reportedVoice, setReportedVoice] = useState<VoiceReportContext & { targetMemberId: string }>();
  const [threadCreation, setThreadCreation] = useState<{ message: Message; channelId: string; resolve: (id: string | undefined) => void }>();
  const conversationScope = view.showingDm ? `direct.thread:${view.currentThreadId || ""}` : `channel:${view.currentChannelId || ""}`;
  const typing = useTyping(live, conversationScope, [...social.blockedMemberIds, ...social.ignoredMemberIds]);
  const [forumChannel, setForumChannel] = useState<Mosh.ChannelKind | undefined>();
  const isMobile = useIsMobile();
  // Keep the joined voice room audible when its view is not on screen (text
  // channel open, or browsing a different voice room).
  const joinedMediaRoom = view.joinedRoomId ? (view.visibleRooms || []).find((item) => item.id === view.joinedRoomId) : undefined;
  const joinedRoomAudio = joinedMediaRoom ? (
    <JoinedRoomAudio
      actorId={live.actor.memberId}
      actorName={view.actorName}
      actorAvatar={avatarForActor(live.actor)}
      joinedRoomId={view.joinedRoomId}
      localMedia={localMediaSettings}
      mediaDeviceController={mediaDevices}
      mutedVoiceParticipantIds={mutedVoiceParticipantIds}
      participantVolumes={participantVolumes}
      room={joinedMediaRoom}
      sfu={media.sfu}
      voicePreferences={heldMediaRoomIds[joinedMediaRoom.id] ? { ...view.effectiveVoicePreferences, muted: true, deafened: true } : view.effectiveVoicePreferences}
      voiceTokens={media.voiceTokens}
    />
  ) : null;
  const history = useRoomHistory(live, view.showingDm ? view.currentThreadId : view.currentChannelId, view.showingDm ? "direct.thread" : "channel");
  const unreadTopic = view.showingDm && view.currentThreadId
    ? directThreadReadTopic(view.currentThreadId)
    : view.currentChannelId
      ? channelReadTopic(view.currentChannelId)
      : undefined;
  const personalUnread = usePersonalUnread(live, unreadTopic);
  useEffect(() => {
    let cancelled = false;
    const channelId = view.currentChannelId;
    if (view.showingDm || !channelId) {
      setForumChannel(undefined);
      return () => { cancelled = true; };
    }
    const queries = live.queries as unknown as {
      channelForId?: (input: { channelId: string }) => Promise<Mosh.ChannelKind | null>;
      channelsForScope?: (input: { scopeType: string; scopeId: string }) => Promise<Mosh.ChannelKind[]>;
    };
    void (async () => {
      try {
        const direct = await queries.channelForId?.({ channelId });
        if (direct) {
          if (!cancelled) setForumChannel(direct);
          return;
        }
        const scoped = await queries.channelsForScope?.({ scopeType: "room", scopeId: roomName });
        const match = scoped?.find((channel) => String(channel.id) === channelId || channel.scopeId === channelId || channel.name === view.activeChannel?.name);
        if (!cancelled) setForumChannel(match);
      } catch {
        if (!cancelled) setForumChannel(undefined);
      }
    })();
    return () => { cancelled = true; };
  }, [live, roomName, view.activeChannel?.name, view.currentChannelId, view.showingDm]);
  const latestVisibleMessageId = view.feedMessages[view.feedMessages.length - 1]?.id;
  const justMarkedUnread = useRef<{ messageId: string; feedMessageId: string; topic?: string } | undefined>(undefined);
  const customMedia = useCustomMedia(live);
  const attachments = useAttachments(live, {
    channelId: view.currentChannelId,
    committedDm: !view.showingDm || Boolean(view.currentThreadId && (live.state.directThreads?.[view.currentThreadId as ThreadId] || view.activeThread?.id === view.currentThreadId)),
    showingDm: view.showingDm,
    threadId: view.currentThreadId,
    roomName
  });
  // The pictures of a call stay in the chat of that call. They must not cover another channel.
  const directCallChat = directCallChatId(live.actor.memberId, directCalls.memberIds, directCalls.threadId);
  const showingDirectCallChat = view.showingDm && Boolean(directCallChat) && view.currentThreadId === directCallChat;
  const directSession = <DirectCallSession directCalls={directCalls} actorName={view.actorName} actorAvatar={avatarForActor(live.actor)}
    voicePreferences={view.effectiveVoicePreferences} mediaDeviceController={mediaDevices} held={heldDirectCallRoomId === directCalls.state.directRoomId} showScreenShare={!isMobile}
    onToggleMute={() => ui.updateVoicePreferences({ ...voicePreferences, muted: !voicePreferences.muted })}
    onToggleDeafen={() => ui.updateVoicePreferences({ ...voicePreferences, deafened: !voicePreferences.deafened })}
    onResume={actions.resumeActiveDirectCall}
    viewOpen={showingDirectCallChat && Boolean(directCallViewRoomId) && directCallViewRoomId === directCalls.state.directRoomId}
    onCloseView={() => ui.showDirectCallView(undefined)}
    onDirectMessage={view.actorCanDirectMessage ? actions.openDirectThreadForMember : undefined}
    onReportMember={live.moderation ? (memberId, context) => setReportedVoice({ targetMemberId: memberId, ...context }) : undefined}
    mutedVoiceParticipantIds={mutedVoiceParticipantIds} participantVolumes={participantVolumes}
    onToggleVoiceParticipantMute={voiceListeners.toggleParticipantMute} onParticipantVolumeChange={voiceListeners.setParticipantVolume} />;
  let mediaContent: React.ReactNode;

  if (view.showingMediaRoom && view.selectedMediaRoom) {
    const room = view.selectedMediaRoom;
    const voiceTextChannel = view.channels.find((channel) => channel.kind === "voice-text" && channel.mediaRoomId === room.id);
    const roomHeld = Boolean(heldMediaRoomIds[room.id]);
    const roomVoicePreferences = roomHeld
      ? { ...view.effectiveVoicePreferences, muted: true, deafened: true }
      : view.effectiveVoicePreferences;
    const joined = view.joinedRoomId === room.id;
    // On a computer the sidebar shows the problems of the joined room.
    const showCallProblem = isMobile || !joined;
    const roomSfuActive = media.sfu.mediaRoomId === room.id;
    const sfuActive = roomSfuActive && (media.sfu.status === "connected" || media.sfu.status === "connecting");
    const activeMedia = sfuActive ? media.sfu.media : localMediaSettings;
    const videoOn = Boolean(activeMedia?.video);
    const audioOn = !view.effectiveVoicePreferences.muted && !view.effectiveVoicePreferences.deafened;
    const screenOn = Boolean(activeMedia?.screen);
    const share = activeScreenShareForRoom(view.activeScreenShares, room.id);
    const shareActive = screenOn || Boolean(share);

    function toggleScreenShare() {
      if (!joined) return;
      ui.clearMediaRoomHold(room.id);
      if (!screenOn && share) {
        void actions.stopScreenShare(share.id);
        return;
      }
      void media.updateRoomMedia(room, { audio: audioOn, video: videoOn, screen: !screenOn });
    }

    function toggleVideo() {
      if (!joined) return;
      ui.clearMediaRoomHold(room.id);
      void media.updateRoomMedia(room, { audio: audioOn, video: !videoOn, screen: screenOn });
    }

    function resumeMediaRoom() {
      void actions.updateMediaRoom(room, { audio: audioOn, video: videoOn, screen: screenOn });
    }

    mediaContent = (
      <>
      {joinedMediaRoom && joinedMediaRoom.id !== room.id ? joinedRoomAudio : null}
      <VoiceRoomView
        actorId={live.actor.memberId}
        actorName={view.actorName}
        actorAvatar={avatarForActor(live.actor)}
        joinedRoomId={view.joinedRoomId}
        localMedia={localMediaSettings}
        mediaDeviceController={mediaDevices}
        room={view.selectedMediaRoom}
        sfu={media.sfu}
        voicePreferences={roomVoicePreferences}
        voiceTokens={media.voiceTokens}
        mutedVoiceParticipantIds={mutedVoiceParticipantIds}
        participantVolumes={participantVolumes}
        onParticipantVolumeChange={voiceListeners.setParticipantVolume}
        onToggleVoiceParticipantMute={voiceListeners.toggleParticipantMute}
        quality={showCallProblem ? media.quality : undefined}
        onRetry={media.retry}
        onToggleMute={() => ui.updateVoicePreferences({ ...voicePreferences, muted: !voicePreferences.muted })}
        onToggleDeafen={() => ui.updateVoicePreferences({ ...voicePreferences, deafened: !voicePreferences.deafened })}
        showSidebarMenu={true}
        onOpenMenu={() => ui.setSidebarOpen(true)}
        onLeaveVoiceRoom={() => actions.leaveMediaRoom(room.id)}
        onResumeVoiceRoom={roomHeld ? resumeMediaRoom : undefined}
        onToggleVoiceCameraSwap={media.canSwapCamera ? () => media.toggleCameraFacing() : undefined}
        onToggleVoiceScreenShare={toggleScreenShare}
        voiceControlShowScreenShare={!isMobile}
        onToggleVoiceVideo={toggleVideo}
        voiceControlCanUseVideo={joined && room.allowsVideo !== false}
        voiceControlCanSwapCamera={media.canSwapCamera}
        voiceControlHoldActive={roomHeld}
        voiceControlSfuActive={sfuActive}
        voiceControlSfuStatus={media.sfu.status}
        voiceControlShareActive={shareActive}
        voiceControlVideoOn={videoOn}
        voiceControlError={showCallProblem ? media.error : undefined}
        voiceControlNotice={showCallProblem ? media.notice : undefined}
        onDirectMessage={view.actorCanDirectMessage ? actions.openDirectThreadForMember : undefined}
        onReportMember={live.moderation ? (memberId, context) => setReportedVoice({ targetMemberId: memberId, ...context }) : undefined}
        voiceTextChannel={voiceTextChannel ? { id: voiceTextChannel.id, name: voiceTextChannel.name } : null}
        onOpenVoiceText={(channelId) => ui.selectChannel(channelId)}
        voiceModeration={actions.voiceModeration}
        onStopWatchingScreenShare={media.stopWatchingScreenShare}
        onWatchScreenShare={media.watchScreenShare}
      />
      </>
    );
  }

  async function attachmentIdsForSend() {
    if (attachments.draftsLoading) throw new Error("Attachments are still being restored. Try again in a moment.");
    return attachments.publishPendingAttachments();
  }

  function deleteMessageWithStatus(messageId: string) {
    setForwardStatus({ kind: "success", message: "Deleting the message and its exclusively attached files…" });
    void actions.deleteMessage(messageId).then((result) => {
      if (result === true) {
        setForwardStatus({ kind: "success", message: "Message and exclusively attached files deleted." });
        return;
      }
      setForwardStatus({
        kind: "error",
        message: typeof result === "string" ? result : "Deletion was not confirmed. The message and its attached files may still exist.",
        actionLabel: "Retry deletion and cleanup",
        onAction: () => deleteMessageWithStatus(messageId)
      });
    }).catch(() => {
      setForwardStatus({
        kind: "error",
        message: "Deletion was not confirmed. The message and its attached files may still exist. Reconnect and retry.",
        actionLabel: "Retry deletion and cleanup",
        onAction: () => deleteMessageWithStatus(messageId)
      });
    });
  }

  return (
    <CustomMediaContext.Provider value={customMedia}>
    <div style={{ position: "relative", display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, overflow: "hidden", height: "100%" }}>
      {isMobile ? <ActiveDirectCallPanel mobile /> : null}
      {directSession}
      <RoomRulesGate />
      {mediaContent || <>
      {joinedRoomAudio}
      <ConversationCommands />
      {attachments.draftStorageError ? <small role="status">{attachments.draftStorageError}</small> : null}
      {ageGateChannel ? <AgeGate roomId={String(roomName)} channelId={String(ageGateChannel.id)} channelName={String(ageGateChannel.name || ageGateChannel.id)} onConfirm={() => setAgeGateTick((tick) => tick + 1)} /> : <MessageFeed
      title={view.feedTitle}
      subtitle={view.feedSubtitle}
      messages={view.feedMessages}
      channelNamesById={Object.fromEntries(view.channels.map((channel) => [channel.id, channel.name]))}
      onOpenChannel={(channelId) => { if (view.channels.some((channel) => channel.id === channelId)) ui.selectChannel(channelId); }}
      mentionRoles={Object.fromEntries(Object.values(live.state.roleDefinitions || {}).filter((role) => !role.archivedAt).map((role) => [role.id, role.name]))}
      hiddenAuthorIds={[...social.blockedMemberIds, ...social.ignoredMemberIds]}
      commentThreads={view.showingDm ? [] : view.threadsForChannel}
      comments={view.showingDm ? [] : Object.values(live.state.comments || {}).filter((comment) => comment.scopeType === "channel" && comment.scopeId === view.currentChannelId)}
      attachmentRecords={attachments.attachments}
      attachmentTransfer={attachments.transfer}
      fileRecords={attachments.files}
      memberNamesById={view.memberNamesById}
      memberUsernamesById={view.memberUsernamesById}
      memberKindsById={Object.fromEntries(Object.entries(live.state.members || {}).map(([memberId, member]) => [memberId, member.kind]))}
      memberAvatarsById={view.memberAvatarsById}
      forwardTargets={view.forwardTargets}
      focusKey={composerFocusKey > 0 ? composerFocusKey : undefined}
      pendingComposerText={pendingComposerText}
      currentUserId={live.actor.memberId}
      mode={view.showingDm ? "dm" : "channel"}
      channelKind={view.showingDm ? undefined : forumChannel?.kind || view.activeChannel?.kind}
      forumLayout={forumChannel?.forumLayout}
      forumTags={forumChannel?.forumTags ? activeForumTags(forumChannel.forumTags) : []}
      onForumLayoutChange={forumChannel && live.can("channelForumLayout") ? (layout) => { void actions.setForumLayout(String(forumChannel.id), layout as "list" | "gallery"); } : undefined}
      onCreateForumTag={forumChannel && live.can("channelForumTagCreate") ? (name, color) => { void actions.createForumTag(String(forumChannel.id), name, color); } : undefined}
      onUpdateForumTag={forumChannel && live.can("channelForumTagUpdate") ? (tagId, name, color) => { void actions.updateForumTag(String(forumChannel.id), tagId, name, color); } : undefined}
      onArchiveForumTag={forumChannel && live.can("channelForumTagArchive") ? (tagId) => { void actions.archiveForumTag(String(forumChannel.id), tagId); } : undefined}
      feedKey={view.showingDm ? `direct.thread:${view.currentThreadId || ""}` : `channel:${view.currentChannelId || ""}`}
      disabled={attachments.draftsLoading || view.actorChatDisabled || (view.showingDm
        ? !view.actorCanDirectMessage || !view.currentThreadId
        : !view.actorCanSendMessages || !view.currentChannelId)}
      draftKey={draftScopeKey(live.actor.memberId, roomName, conversationScope)}
      draftOwner={live.actor.memberId}
      isDelivered={attachments.draftsLoading ? undefined : (clientOperationId) => isMessageDelivered(live, clientOperationId)}
      onDelivered={attachments.clearPendingAttachments}
      onTypingChange={typing.setTyping}
      headerActions={view.showingDm
        ? view.currentThreadId && view.actorCanDirectMessage ? <span role="group" aria-label="Conversation calls" style={{ display: "contents" }}>
          <ToolButton icon={<PhoneGlyph size={18} />} label="Start voice call" onClick={() => { void actions.startThreadCall(view.currentThreadId!, "voice"); }} />
          <ToolButton icon={<VideoGlyph size={19} />} label="Start video call" onClick={() => { void actions.startThreadCall(view.currentThreadId!, "video"); }} />
        </span> : null
        : <>
          <CommunityParticipation />
          {view.activeChannel ? <AnnouncementPanel client={live.announcements} channelId={String(view.activeChannel.id)} channelName={String(view.activeChannel.name || view.activeChannel.id)} onOpenSource={(roomId) => live.social.openRoom(roomId)} /> : null}
          {view.currentChannelId ? <ToolButton icon={<AppsGlyph size={18} />} label="App commands" onClick={openConversationCommands} /> : null}
        </>}
      typingNames={typing.names}
      onVisibleMessage={(message) => {
        const scopeType = view.showingDm ? "direct.thread" : "channel";
        const scopeId = view.showingDm ? view.currentThreadId : view.currentChannelId;
        if (!scopeId) return;
        if (justMarkedUnread.current?.topic === unreadTopic && justMarkedUnread.current?.feedMessageId === latestVisibleMessageId) return;
        const cursor = { createdAt: Number(message.createdAt || 0), operationId: String(message.id) };
        void Promise.resolve(markReadTag(live, scopeType, scopeId, cursor, live.state.members[live.actor.memberId]?.readTags?.[`${scopeType}:${scopeId}`])).then(() => {
          if (view.showingDm) ui.markDirectThreadRead(scopeId, cursor.createdAt);
          if (personalUnread.marker && Number(message.createdAt || 0) >= personalUnread.marker.createdAt) { justMarkedUnread.current = undefined; personalUnread.clear(); }
        }).catch(() => undefined);
      }}
      onReport={live.moderation ? setReportedMessage : undefined}
      renderThread={(thread, onClose, onOpenSource) => <ChatThreadConversation key={thread.id} thread={thread} onClose={onClose} onOpenSource={onOpenSource} onReport={setReportedMessage} />}
      onSend={async (body, tagIds, options) => {
        const attachmentIds = await attachmentIdsForSend();
        if (view.showingDm) await actions.sendDirectMessage(body, attachmentIds, options);
        else await actions.sendChannelMessage(body, attachmentIds, tagIds || [], options);
        attachments.clearPendingAttachments();
      }}
      onDownloadFile={attachments.downloadFile}
      onPreviewFile={attachments.previewFile}
      onOpenAttachment={attachments.openAttachment}
      onShareDrive={live.driveManagement && attachments.scope ? attachments.shareToGoogleDrive : undefined}
      onUploadFile={attachments.scope ? attachments.uploadFile : undefined}
      advancedPicker={!view.showingDm && attachments.scope ? attachments.advancedPicker : undefined}
      attachmentUnavailableReason={view.showingDm && !attachments.scope
        ? "Files can't be shared in this conversation yet."
        : undefined}
      canSendWithoutText={attachments.pendingAttachmentCount > 0 && attachments.transfer.phase === "idle"}
      pendingAttachments={attachments.pendingAttachments}
      onRemovePendingAttachment={attachments.removePendingAttachment}
      history={history}
      bookmarks={productivity.bookmarks}
      reminders={productivity.reminders}
      onAddBookmark={(message) => {
        const scopeId = view.showingDm ? view.currentThreadId : ("channelId" in message ? message.channelId : undefined) || view.currentChannelId;
        if (!scopeId) return;
        void productivity.addBookmark(bookmarkInput({
          roomId: roomName,
          scopeType: view.showingDm ? "direct.thread" : "channel",
          scopeId,
          messageId: String(message.id)
        }));
      }}
      onRemoveBookmark={(bookmarkId) => { void productivity.removeBookmark(bookmarkId); }}
      onAddReminder={(message) => {
        const scopeId = view.showingDm ? view.currentThreadId : ("channelId" in message ? message.channelId : undefined) || view.currentChannelId;
        if (!scopeId) return;
        void productivity.scheduleReminder(reminderInput({
          roomId: roomName,
          scopeType: view.showingDm ? "direct.thread" : "channel",
          scopeId,
          messageId: String(message.id)
        }));
      }}
      onRemoveReminder={(reminderId) => { void productivity.removeReminder(reminderId); }}
      personalUnreadMarker={personalUnread.marker}
      onMarkUnread={(message) => {
        justMarkedUnread.current = { messageId: String(message.id), feedMessageId: String(latestVisibleMessageId || ""), topic: unreadTopic };
        personalUnread.mark(String(message.id), Number(message.createdAt || Date.now()), view.feedTitle);
      }}
      onClearUnread={personalUnread.clear}
      onReply={!view.showingDm || live.can("directMessageReply") ? async (messageId, body, tagIds, options) => {
        const attachmentIds = await attachmentIdsForSend();
        await actions.replyToMessage(messageId, body, attachmentIds, tagIds || [], options);
        attachments.clearPendingAttachments();
      } : undefined}
      onReact={live.can(view.showingDm ? "directMessageReact" : "messageReact") ? actions.reactToMessage : undefined}
      onForward={(message, target) => {
        if (target.type === "dm" && !live.can("directMessageForward")) return;
        setForwardStatus(undefined);
        void actions.forwardMessage(message, target).then((result) => {
          const nestedForward = result && typeof result === "object" && "forward" in result
            ? result.forward
            : undefined;
          const nestedRejected = nestedForward && typeof nestedForward === "object" && "ok" in nestedForward && nestedForward.ok !== true;
          if (result === true || (result !== false && typeof result === "object" && !nestedRejected)) {
            setForwardStatus({ kind: "success", message: "Message forwarded." });
            return;
          }
          if (typeof result === "string" && result.length > 0) console.warn("Forward rejected:", result);
          setForwardStatus({ kind: "error", message: "Couldn't forward the message." });
        }, (cause: unknown) => {
          console.warn("Forward failed:", cause);
          setForwardStatus({ kind: "error", message: "Couldn't forward the message." });
        });
      }}
      forwardStatus={forwardStatus}
      onPin={view.showingDm ? (live.can("directMessagePin") ? actions.pinMessage : undefined) : (!live.can("messagePin") ? undefined : actions.pinMessage)}
      onUnpin={view.showingDm ? (live.can("directMessageUnpin") ? actions.unpinMessage : undefined) : (!live.can("messageUnpin") ? undefined : actions.unpinMessage)}
      onDelete={view.showingDm ? (live.can("directMessageDelete") ? deleteMessageWithStatus : undefined) : deleteMessageWithStatus}
      onEdit={view.showingDm ? (live.can("directMessageEdit") ? actions.editMessage : undefined) : actions.editMessage}
      onDirectMessage={view.actorCanDirectMessage ? actions.openDirectThreadForMember : undefined}
      onCreateThread={view.showingDm || !view.currentChannelId || !live.can("commentsThreadCreate") ? undefined : (message) => new Promise<string | undefined>((resolve) => setThreadCreation({ message, channelId: view.currentChannelId!, resolve }))}
      onAddThreadComment={live.can("commentsAdd") ? (threadId, body) => { void actions.addThreadComment(threadId, body); } : undefined}
      onResolveThread={live.can("commentsResolve") ? (threadId, resolved) => { void actions.resolveCommentThread(threadId, resolved); } : undefined}
      onArchiveThread={live.can("commentsThreadArchive") ? (threadId) => { void actions.archiveCommentThread(threadId); } : undefined}
      onReopenThread={live.can("commentsThreadReopen") ? (threadId) => { void actions.reopenCommentThread(threadId); } : undefined}
      onLockThread={live.can("commentsThreadLock") ? (threadId) => { void actions.lockCommentThread(threadId); } : undefined}
      onUnlockThread={live.can("commentsThreadUnlock") ? (threadId) => { void actions.unlockCommentThread(threadId); } : undefined}
      notificationPreferences={notificationPreferences}
      notificationRoomId={roomName}
      onAddThreadMember={live.can("commentsThreadMemberAdd") ? (threadId, memberId) => { void actions.addCommentThreadMember(threadId, memberId); } : undefined}
      onRemoveThreadMember={live.can("commentsThreadMemberRemove") ? (threadId, memberId) => { void actions.removeCommentThreadMember(threadId, memberId); } : undefined}
      canDeleteMessage={(message) => view.showingDm
        ? Boolean(message.userIds?.includes(live.actor.memberId))
        : canDeleteMessage(live.actor, message, live.can("messagePin"))}
      canEditMessage={(message) => isMessageAuthor(live.actor, message)}
      />}
      </>}
      {reportedMessage ? <ReportMessageDialog targetMemberId={reportedMessage.authorId} scopeId={reportedMessage.commentThreadId || reportedMessage.threadId || ("channelId" in reportedMessage ? reportedMessage.channelId : view.currentChannelId)} references={[String(reportedMessage.id)]} onClose={() => setReportedMessage(undefined)} /> : null}
      {reportedVoice ? <ReportMessageDialog {...reportedVoice} onClose={() => setReportedVoice(undefined)} /> : null}
      {threadCreation ? <ThreadCreateDialog initialTitle={threadCreation.message.body.trim().slice(0, 72) || "Message thread"} members={view.memberNamesById} currentUserId={live.actor.memberId}
        onClose={() => { threadCreation.resolve(undefined); setThreadCreation(undefined); }}
        onCreate={async (title, options) => {
          const id = await actions.createCommentThread("channel", threadCreation.channelId, title, { ...options, source: { kind: "channel", scopeId: threadCreation.channelId, messageId: threadCreation.message.id } });
          threadCreation.resolve(id); setThreadCreation(undefined);
        }} /> : null}
    </div>
    </CustomMediaContext.Provider>
  );
}
