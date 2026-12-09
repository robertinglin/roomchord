import { useEffect, useMemo, useState } from "react";
import { displayName } from "@mtngg/sdk/browser/displayName";
import { channelReadTopic, directThreadReadTopic, roleRank, unreadCountsByTopic, type ReadTopic, type TopicReadCursor, type TopicReadableItem } from "@mtngg/sdk/browser";
import type { MessageForwardTarget } from "@entities/chat/model/messageForwardingTypes";
import type { ActiveView } from "@entities/chat/model/chatUiStore";
import type { MemberPreference } from "@entities/chat/model/localMemberPreferences";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import type { RecentVoiceJoin } from "@entities/chat/model/localVoiceReconnect";
import { canEditRoom, canViewRoom, assignedRoleIds, delegatedAssignableRoleIds } from "@entities/chat/model/roles";
import { channelThreads, latestDirectMessageTime, memberChatDisabled } from "@entities/chat/model/state";
import { directCallMatchesThread, directCallThreadForMembers } from "@entities/chat/model/directCallThreads";
import type { ChatMediaRooms } from "@entities/chat/model/useChatMediaRooms";
import type { Channel, ChannelId, DirectThread, MediaRoom, ThreadId } from "@entities/chat/model/types";
import {
  forwardTargetsForState,
  hasDirectMessages,
  memberAvatarsForState,
  memberNamesForState
} from "@entities/chat/model/chatViewModel";
import { threadTitle } from "@entities/chat/model/directThreads";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh} from "../../../../types";

export type ChatViewDataInput = {
  activeChannelId?: string;
  activeDirectCallMemberIds?: string[];
  activeDirectCallThreadId?: string;
  activeThreadId?: string;
  activeView: ActiveView;
  closedDirectThreads: Record<string, number>;
  draftDirectThread?: DirectThread;
  joinedMediaRoomId?: string;
  live: Room<Mosh>;
  media: ChatMediaRooms;
  memberPreferences: Record<string, MemberPreference>;
  recentVoiceJoin?: RecentVoiceJoin;
  readAtByThread: Record<string, number>;
  selectedMediaRoomId?: string;
  voicePreferences: VoicePreferences;
  voiceSettingsOpen: boolean;
};

export function useChatViewData(input: ChatViewDataInput) {
  const { live, media } = input;
  const state = live.state;
  const actorCanDirectMessage = live.can("directMessageSend");
  // Receipt is controlled by participant-scoped DM projection, not the send capability.
  const actorCanReceiveDirectMessages = true;
  const channels = useMemo(() => ((live.select.channels?.() || state.channels) as Channel[]).filter((channel) => !channel.archivedAt), [live.select, state.channels]);
  const [directGroups, setDirectGroups] = useState<Awaited<ReturnType<Room<Mosh>["getDMs"]>>>([]);
  useEffect(() => {
    if (!actorCanReceiveDirectMessages) {
      setDirectGroups([]);
      return;
    }
    let cancelled = false;
    const unsubscribe = live.subscribeDMs((groups) => {
      if (!cancelled) setDirectGroups(groups);
    });
    void (async () => {
      // Direct-message groups include the local read cursor, which may finish
      // loading after the host's first subscription snapshot.
      try { await live.notifications?.ready?.(); } catch { /* Keep the host projection available if local read storage is offline. */ }
      if (!cancelled) setDirectGroups(await live.getDMs());
    })().catch(() => {
      if (!cancelled) console.warn("[mosh] direct-message refresh failed");
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [actorCanReceiveDirectMessages, live, state.directMessages, state.directThreads]);
  const directGroupsByThreadId = useMemo(() => new Map(directGroups.map((group) => [group.thread.id, group])), [directGroups]);
  const threads = useMemo(() => {
    if (!actorCanReceiveDirectMessages) return [];
    const visible = directGroups
      .filter((thread) => {
        if (thread.thread.archivedAt) return false;
        // Matterhorn retains named/owned group threads before their first
        // message. Empty one-to-one reservations remain drafts below.
        if (thread.messages.length === 0 && !thread.thread.name && !thread.thread.ownerId) return false;
        const closedAt = input.closedDirectThreads[thread.thread.id];
        return closedAt === undefined || latestDirectMessageTime(state, thread.thread.id) > closedAt;
      })
      .map((group) => group.thread);
    if (input.draftDirectThread && !visible.some((thread) => thread.id === input.draftDirectThread?.id)) {
      const draftUserIds = input.draftDirectThread.userIds;
      const hasRealThread = draftUserIds && visible.some((thread) =>
        !thread.topicKey &&
        thread.userIds?.length === draftUserIds.length &&
        thread.userIds?.every((id, i) => id === draftUserIds[i])
      );
      if (!hasRealThread) visible.push(input.draftDirectThread);
    }
    const activeCallThread = directCallThreadForMembers(live.actor.memberId, input.activeDirectCallMemberIds || []);
    if (activeCallThread && !visible.some((thread) => thread.id === input.activeDirectCallThreadId) && !visible.some((thread) => directCallMatchesThread(thread, live.actor.memberId, activeCallThread.userIds || []))) {
      visible.push(activeCallThread);
    }
    return visible;
  }, [actorCanReceiveDirectMessages, directGroups, input.activeDirectCallMemberIds, input.activeDirectCallThreadId, input.closedDirectThreads, input.draftDirectThread, live.actor.memberId, state]);
  const memberNamesById = useMemo(() => memberNamesForState(state, live.actor, input.memberPreferences), [input.memberPreferences, live.actor, state.members, state.presence]);
  const memberUsernamesById = useMemo(() => memberNamesForState(state, live.actor), [live.actor, state.members, state.presence]);
  const memberAvatarsById = useMemo(() => memberAvatarsForState(state, live.actor), [live.actor, state.members, state.presence]);
  const topicUnreadCounts = useMemo(() => {
    const readTags = state.members?.[live.actor.memberId]?.readTags || {};
    const items: TopicReadableItem<ReadTopic>[] = [
      ...Object.values(state.messages || {}).filter((message) => !message.deletedAt && message.channelId).map((message) => ({
        topic: channelReadTopic(String(message.channelId)),
        id: String(message.id),
        createdAt: Number(message.createdAt || 0),
        operationId: String(message.id),
        actorId: message.authorId
      })),
    ];
    return unreadCountsByTopic(items, (topic) => readTags[topic] || live.notifications?.getReadCursor(topic), { currentUserId: live.actor.memberId });
  }, [live.actor.memberId, live.notifications, state.members, state.messages]);
  const unreadCounts = useMemo(() => Object.fromEntries(directGroups.map((group) => {
    const topic = directThreadReadTopic(group.thread.id);
    const personalCursor = live.notifications?.getReadCursor(topic);
    const readTag = state.members?.[live.actor.memberId]?.readTags?.[topic];
    const readAt = Math.max(Number(input.readAtByThread[group.thread.id] || 0), Number(personalCursor?.createdAt || 0));
    const readId = readTag?.messageId || readTag?.operationId || personalCursor?.operationId;
    const readMessage = readId ? group.messages.find((message) => message.id === readId) : undefined;
    const cursorAt = Math.max(readAt, Number(readMessage?.createdAt || 0));
    if (cursorAt <= 0 && !group.messages.some((message) => input.memberPreferences[message.authorId]?.ignored || input.memberPreferences[message.authorId]?.blocked)) return [group.thread.id, group.unreadCount || 0];
    const unread = group.messages.filter((message) =>
      message.authorId !== live.actor.memberId
      && !message.deletedAt
      && !input.memberPreferences[message.authorId]?.ignored && !input.memberPreferences[message.authorId]?.blocked
      && (Number(message.createdAt || 0) > cursorAt || Number(message.createdAt || 0) === cursorAt && Boolean(readId) && String(message.id) > String(readId))
    ).length;
    return [group.thread.id, unread];
  })), [directGroups, input.memberPreferences, input.readAtByThread, live.actor.memberId, live.notifications, state.members]);
  const actorRoleIds = useMemo(() => assignedRoleIds(live.actor.memberId, live.actor.role, state), [live.actor.memberId, live.actor.role, state]);
  const actorRoleRank = Math.max(...actorRoleIds.map((roleId) => roleRank(roleId, state)), 0);
  const actorIsRoleAdministrator = live.actor.role === "admin" || live.actor.role === "owner";
  const actorCanManageRooms = live.can("mediaRoomCreateScoped") || actorRoleRank >= 2;
  const actorCanCreateChannels = live.can("channelCreate") || actorRoleRank >= 2;
  const actorCanCreateCategories = live.can("categoryCreate") || actorIsRoleAdministrator;
  // Role lifecycle and assignment are global authority operations. Scoped
  // custom roles must never make a member appear to be an administrator.
  const actorCanManageRoles = actorIsRoleAdministrator && (live.can("roleCreate") || live.can("memberRoleAssign") || live.can("scopeMemberOverrideSet"));
  const actorCanManageMembers = live.can("banMember") || live.can("moderateMember") || live.can("disableInvite") || live.can("approveJoinRequest") || actorRoleRank >= 3;
  const actorCanManageAnything = actorCanManageRooms || actorCanCreateChannels || actorCanCreateCategories || actorCanManageRoles || actorCanManageMembers || delegatedAssignableRoleIds(live.actor, state).length > 0 || live.can("memberTimeout") || live.can("memberQuarantine") || live.can("channelSlowmode");
  const actorCanSendMessages = live.can("messageSend");
  const actorChatDisabled = memberChatDisabled(state, live.actor.memberId);
  const effectiveVoicePreferences = useMemo(
    () => input.voiceSettingsOpen && !input.voicePreferences.deafened ? { ...input.voicePreferences, deafened: true } : input.voicePreferences,
    [input.voicePreferences, input.voiceSettingsOpen]
  );
  // Persisted navigation may still point at a channel that disappeared from
  // the actor projection (for example, a guest carrying a previous `general`
  // selection). Fall back to the first visible channel instead of rendering a
  // hidden scope by id.
  const currentChannelId = channels.find((channel) => channel.id === input.activeChannelId)?.id || channels[0]?.id;
  const currentThreadId = input.activeThreadId || threads[0]?.id;
  const activeChannel = channels.find((channel) => channel.id === currentChannelId);
  const activeThread = threads.find((thread) => thread.id === currentThreadId);
  const showingDm = input.activeView === "dm" && Boolean(activeThread);
  const feedTitle = showingDm ? threadTitle(activeThread!, memberNamesById, live.actor.memberId) : activeChannel ? `# ${activeChannel.name}` : "# channels";
  const feedSubtitle = showingDm ? activeThread?.topicKey || activeThread?.topic || "Direct message" : activeChannel?.topic || "Channel";
  const channel = useMemo(() => {
    if (!currentChannelId) return { embeds: [], messages: [], threads: [] };
    return {
      embeds: live.select.embedsByScope({ scopeType: "channel", scopeId: currentChannelId }),
      messages: live.select.messagesByChannel(currentChannelId as ChannelId),
      threads: channelThreads(state, currentChannelId)
    };
  }, [currentChannelId, live.select, state]);
  const feedMessages = showingDm ? directGroupsByThreadId.get((currentThreadId || "") as ThreadId)?.messages || [] : channel.messages;
  const embeds = showingDm ? [] : channel.embeds;
  const threadsForChannel = showingDm ? [] : channel.threads;
  const activeScreenShares = Object.values(state.screenShares || {}).filter((share) => !share.stoppedAt);
  const joinedRoomId = media.sfu.status === "connected" ? media.sfu.mediaRoomId : undefined;
  const visibleRooms = useMemo(() => live.select.records("rooms").filter((room) => {
    if (room.archivedAt) return false;
    const access = live.permissions.roomAccessLevel?.(room);
    return access ? access !== "hidden" : canViewRoom(room, actorRoleIds, actorCanManageRooms);
  }), [actorCanManageRooms, actorRoleIds, live.permissions, live.select, state.rooms]);
  const selectedMediaRoom = visibleRooms.find((room) => room.id === input.selectedMediaRoomId)
    || visibleRooms.find((room) => room.id === joinedRoomId);
  const showingMediaRoom = input.activeView === "media" && Boolean(selectedMediaRoom);
  const reconnectRoom = !joinedRoomId && input.recentVoiceJoin
    ? visibleRooms.find((room) => {
      const access = live.permissions.roomAccessLevel?.(room);
      return (access ? access === "editor" : canEditRoom(room, actorRoleIds, actorCanManageRooms)) && room.id === input.recentVoiceJoin?.roomId;
    })
    : undefined;
  const forwardTargets = useMemo<MessageForwardTarget[]>(() => forwardTargetsForState({
    activeChannelId: currentChannelId,
    activeThreadId: currentThreadId,
    activeView: input.activeView,
    actorId: live.actor.memberId,
    channels,
    memberNamesById,
    state
  }), [channels, currentChannelId, currentThreadId, input.activeView, live.actor.memberId, memberNamesById, state]);
  const actorName = displayName({ actor: live.actor, fallbackId: live.actor.memberId });
  const roomLabel = live.envelope.room?.name || live.envelope.room?.id || "mosh";
  const roomName = live.envelope.room?.id || live.envelope.room?.name || "mosh";

  return {
    activeChannel,
    activeScreenShares,
    activeThread,
    actorCanCreateChannels,
    actorCanCreateCategories,
    actorCanDirectMessage,
    actorCanReceiveDirectMessages,
    actorCanManageAnything,
    actorCanManageMembers,
    actorCanManageRoles,
    actorCanManageRooms,
    actorCanSendMessages,
    actorChatDisabled,
    actorName,
    actorRoleIds,
    channels,
    currentChannelId,
    currentThreadId,
    directGroups,
    effectiveVoicePreferences,
    embeds,
    feedMessages,
    feedSubtitle,
    feedTitle,
    forwardTargets,
    hasDraftDirectMessages: actorCanDirectMessage && input.draftDirectThread ? hasDirectMessages(state, input.draftDirectThread.id) : false,
    joinedRoomId,
    memberAvatarsById,
    memberNamesById,
    memberUsernamesById,
    reconnectRoom,
    roomLabel,
    roomName,
    selectedMediaRoom,
    showingDm,
    showingMediaRoom,
    threads,
    threadsForChannel,
    topicUnreadCounts,
    unreadCounts,
    visibleRooms
  };
}

export type ChatViewData = ReturnType<typeof useChatViewData>;
