import React from "react";
import type { ManagementSnapshot } from "@mtngg/sdk/browser/management";
import type { Mosh } from "../../../../types";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { ManageOverviewDialog } from "@features/management/ui/ManageOverviewDialog";
import type { CommunityEvent } from "@features/community/model/communityCapabilities";
import type { CommunityChannel, CommunityChannelKind, CommunityNotification, CommunityPoll } from "@features/community/ui/CommunityCapabilityPanel";
import { botChannelAccessOverrides } from "@features/management/model/botChannelAccess";

type CommunityProjection = {
  events: CommunityEvent[];
  polls: CommunityPoll[];
  notifications: CommunityNotification[];
  channels: CommunityChannel[];
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function records(value: unknown): unknown[] {
  return Array.isArray(value) ? value : Object.values(record(value));
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function number(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function normalizeEvent(value: unknown): CommunityEvent | undefined {
  const item = record(value);
  const id = text(item.id);
  if (!id) return undefined;
  return { id, title: text(item.title) || text(item.name) || "Event", startsAt: number(item.startsAt), endsAt: number(item.endsAt), location: text(item.location) || null, description: text(item.description) || null, cancelledAt: number(item.cancelledAt) ?? (item.cancelledAt === null ? null : undefined) };
}

function normalizeNotification(value: unknown): CommunityNotification | undefined {
  const item = record(value);
  const id = text(item.id);
  return id ? { id, eventId: text(item.eventId) || undefined, status: text(item.status) || undefined, readAt: number(item.readAt) ?? (item.readAt === null ? null : undefined) } : undefined;
}

function channelKind(value: string): CommunityChannelKind | undefined {
  const kinds: readonly CommunityChannelKind[] = ["text", "forum", "announcement", "onboarding", "rules", "voice-text", "stage"];
  return kinds.find((kind) => kind === value);
}

function channelPolicy(value: string): "members" | "moderators" | "none" | undefined {
  const policies: readonly ["members", "moderators", "none"] = ["members", "moderators", "none"];
  return policies.find((policy) => policy === value);
}

function projectPoll(poll: Mosh.Poll): CommunityPoll {
  return {
    id: poll.id,
    question: poll.question,
    options: poll.options,
    kind: poll.kind,
    maxSelections: poll.maxSelections,
    expiresAt: poll.expiresAt,
    closedAt: poll.closedAt,
    counts: poll.counts
  };
}

function projectChannel(channel: Mosh.ChannelKind): CommunityChannel {
  const kind = channelKind(channel.kind);
  return {
    id: channel.id,
    name: channel.name,
    ...(kind ? { kind } : {}),
    mediaRoomId: channel.mediaRoomId || undefined,
    postingPolicy: channelPolicy(channel.postingPolicy),
    threadPolicy: channelPolicy(channel.threadPolicy),
    speakerPolicy: channelPolicy(channel.speakerPolicy),
    forumLayout: channel.forumLayout === "gallery" ? "gallery" : "list",
    forumTags: channel.forumTags
  };
}

export function ChatManageDialog() {
  const { actions, live, mediaDevices, social, view, roomName } = useChatRuntime();
  const ui = useChatUiActions();
  const manageDialog = useChatUiStore((value) => value.manageDialog);
  const localPreferences = useChatUiStore((value) => value.memberPreferences);
  const memberPreferences = { ...localPreferences, ...social.memberPreferences };
  const contactChange = (id: string, patch: Parameters<typeof social.setContact>[1]) => { void social.setContact(id, patch).catch(() => undefined); };
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const [managementSnapshot, setManagementSnapshot] = React.useState<ManagementSnapshot>();
  const [communityProjection, setCommunityProjection] = React.useState<CommunityProjection>({ events: [], polls: [], notifications: [], channels: [] });
  const communityProjectionRequest = React.useRef(0);
  const audioSettingsOpen = manageDialog?.tab === "audio";
  const integrations = live.integrations;

  const loadCommunityProjection = React.useCallback(async () => {
    const requestId = ++communityProjectionRequest.current;
    const scopeId = view.currentChannelId || "general";
    try {
      const [events, polls, notifications, channels] = await Promise.all([
        live.queries.eventsForScope({ scopeType: "channel", scopeId }),
        live.queries.pollsForScope({ scopeType: "channel", scopeId }),
        live.queries.calendarNotificationsForMember(),
        live.queries.channelsForScope({ scopeType: "room", scopeId: roomName })
      ]);
      if (requestId !== communityProjectionRequest.current) return;
      setCommunityProjection({
        channels: channels.map(projectChannel),
        events: records(events).map(normalizeEvent).filter((value): value is CommunityEvent => Boolean(value)),
        notifications: records(notifications).map(normalizeNotification).filter((value): value is CommunityNotification => Boolean(value)),
        polls: polls.map(projectPoll)
      });
    } catch {
      if (requestId !== communityProjectionRequest.current) return;
      setCommunityProjection({ events: [], polls: [], notifications: [], channels: [] });
    }
  }, [live, roomName, view.currentChannelId]);

  React.useEffect(() => { if (manageDialog) void loadCommunityProjection(); }, [Boolean(manageDialog), loadCommunityProjection]);

  function refreshAfter(task: () => Promise<void>) {
    void task().catch((cause: unknown) => console.warn("Community action failed:", cause)).finally(() => { void loadCommunityProjection(); });
  }

  function updateVoicePreferences(preferences: VoicePreferences) {
    ui.updateVoicePreferences(preferences);
  }

  React.useEffect(() => live.management.subscribe(setManagementSnapshot), [live.management]);

  React.useEffect(() => {
    ui.setVoiceSettingsOpen(Boolean(audioSettingsOpen));
    return () => ui.setVoiceSettingsOpen(false);
  }, [audioSettingsOpen, ui]);

  if (!manageDialog) return null;
  return (
    <>
    {social.error ? <p role="alert">{social.error}</p> : null}
    <ManageOverviewDialog
      actor={live.actor}
      state={live.state}
      roomName={roomName}
      canCreateChannels={view.actorCanCreateChannels}
      canManageMembers={view.actorCanManageMembers}
      canReport={live.can("memberReport")}
      canModerateSafety={live.can("memberTimeout") || live.can("memberQuarantine") || live.can("channelSlowmode")}
      managementSnapshot={managementSnapshot}
      onUpdateAdmissionPolicy={managementSnapshot?.canManageMembers ? async policy => { const next = await live.management.relayPolicy.updateAdmissionControls(policy); setManagementSnapshot(next); return next; } : undefined}
      canManageRooms={view.actorCanManageRooms}
      canManageRoles={view.actorCanManageRoles}
      initialTab={manageDialog.tab}
      initialMemberId={manageDialog.memberId}
      initialChannelId={manageDialog.channelId}
      initialRoomId={manageDialog.roomId}
      memberPreferences={memberPreferences}
      profileOnly={manageDialog.profileOnly}
      voicePreferences={voicePreferences}
      mediaDeviceController={mediaDevices}
      onClose={ui.closeManageDialog}
      onCreateCategory={actions.createCategory}
      onUpdateCategory={actions.updateCategory}
      onReorderCategory={actions.reorderCategory}
      onArchiveCategory={actions.archiveCategory}
      onCreateChannel={actions.createTextChannel}
      onUpdateChannel={actions.updateTextChannel}
      onArchiveChannel={actions.archiveTextChannel}
      onCreateRoom={actions.createMediaRoom}
      onReorderRoom={actions.reorderMediaRoom}
      onUpdateRoom={actions.updateMediaRoomSettings}
      onArchiveRoom={actions.archiveMediaRoom}
      onCreateRole={actions.createRole}
      onUpdateRole={actions.updateRole}
      onArchiveRole={actions.archiveRole}
      onAssignMemberRoles={actions.assignMemberRoles}
      onApproveJoinRequest={actions.approveJoinRequest}
      onBanMember={actions.banMember}
      onKickMember={actions.kickMember}
      onDenyJoinRequest={actions.denyJoinRequest}
      onDisableInvite={actions.disableInvite}
      onModerateMember={actions.moderateMember}
      onRemoveInvite={actions.removeInvite}
      onCreateInvite={actions.createInvite}
      onCreateBotInvite={({ serviceId, displayName }) => live.management.invites.create({
        name: `${displayName} bot`,
        roleId: "member",
        maxUses: 1,
        expiresAt: Date.now() + 15 * 60 * 1000,
        principal: { kind: "bot", serviceId, displayName }
      })}
      onRemoveBot={(memberId) => live.management.members.remove(memberId, "Bot membership revoked")}
      onRotateBotDevice={(memberId, deviceId) => live.management.members.rotateDevice(memberId, deviceId)}
      onSetBotChannelAccess={async (memberId, channelIds) => {
        const overrides = botChannelAccessOverrides(memberId, live.state.channels || [], channelIds);
        await Promise.all(overrides.map((payload) => live.dispatch("scopeMemberOverrideSet", payload)));
      }}
      onSetMemberBlock={(id, blocked) => contactChange(id, { blocked })}
      onSetMemberIgnore={(id, ignored) => contactChange(id, { ignored })}
      onSetMemberNickname={(id, nickname) => contactChange(id, { nickname })}
      onSetMemberNote={(id, note) => contactChange(id, { note })}
      onReportMember={actions.reportMember}
      onGetStatus={actions.getMemberModerationStatus}
      onClearTimeout={live.can("memberTimeout") ? actions.clearMemberTimeout : undefined}
      onClearQuarantine={live.can("memberQuarantine") ? actions.clearMemberQuarantine : undefined}
      onActiveRules={actions.activeRules}
      onPublishRules={live.can("memberTimeout") ? actions.publishRules : undefined}
      onAcceptRules={actions.acceptRules}
      onReportInbox={live.can("memberTimeout") ? actions.moderationReportInbox : undefined}
      onOpenReportContext={(report, reference) => {
        if (reference?.startsWith("media-room:")) { ui.closeManageDialog(); ui.selectMediaRoom(reference.slice("media-room:".length)); }
        else ui.openMemberProfileDialog(report.targetMemberId);
      }}
      onResolveReport={live.can("memberTimeout") ? actions.resolveMemberReport : undefined}
      onAuditQuery={live.can("memberTimeout") ? actions.moderationAudit : undefined}
      onActiveAutoMod={live.can("memberTimeout") ? actions.activeAutoMod : undefined}
      onPublishAutoMod={live.can("memberTimeout") ? actions.publishAutoMod : undefined}
      onOverrideAutoMod={live.can("memberTimeout") ? actions.overrideAutoMod : undefined}
      onRedactAutoMod={live.can("memberTimeout") ? actions.redactAutoMod : undefined}
      onQuarantineAutoMod={live.can("memberTimeout") ? actions.quarantineAutoMod : undefined}
      onEvaluateAutoMod={live.can("memberTimeout") ? actions.evaluateAutoMod : undefined}
      onTimeoutMember={live.can("memberTimeout") ? actions.timeoutMember : undefined}
      onQuarantineMember={live.can("memberQuarantine") ? actions.quarantineMember : undefined}
      onSetSlowmode={live.can("channelSlowmode") ? actions.setChannelSlowmode : undefined}
      onUnbanMember={actions.unbanMember}
      onUpdateVoicePreferences={updateVoicePreferences}
      onScheduleEvent={(input) => refreshAfter(() => actions.scheduleEvent(input))}
      onCreatePoll={(input) => refreshAfter(() => actions.createPoll(input))}
      onVotePoll={(pollId, optionIds) => refreshAfter(() => actions.votePoll(pollId, optionIds))}
      onClosePoll={(pollId) => refreshAfter(() => actions.closePoll(pollId))}
      onRsvpEvent={(eventId, status) => refreshAfter(() => actions.rsvpEvent(eventId, status))}
      onReadCalendarNotification={(notificationId) => refreshAfter(() => actions.readCalendarNotification(notificationId))}
      communityPolls={communityProjection.polls}
      communityEvents={communityProjection.events}
      communityNotifications={communityProjection.notifications}
      communityChannels={communityProjection.channels}
      onSetChannelPolicy={(channelId, policyType, policy) => {
        if (policyType === "posting") refreshAfter(() => actions.setChannelPostingPolicy(channelId, policy));
        else if (policyType === "thread") refreshAfter(() => actions.setChannelThreadPolicy(channelId, policy));
        else refreshAfter(() => actions.setChannelSpeakerPolicy(channelId, policy));
      }}
      onSetForumLayout={live.can("channelForumLayout") ? (channelId, layout) => refreshAfter(() => actions.setForumLayout(channelId, layout)) : undefined}
      onCreateForumTag={live.can("channelForumTagCreate") ? (channelId, name, color) => refreshAfter(() => actions.createForumTag(channelId, name, color)) : undefined}
      onUpdateForumTag={live.can("channelForumTagUpdate") ? (channelId, tagId, name, color) => refreshAfter(() => actions.updateForumTag(channelId, tagId, name, color)) : undefined}
      onArchiveForumTag={live.can("channelForumTagArchive") ? (channelId, tagId) => refreshAfter(() => actions.archiveForumTag(channelId, tagId)) : undefined}
      roomScopeId={roomName}
      onCreateChannelKind={(input) => refreshAfter(() => actions.createChannelKind(input))}
      integrations={integrations}
    />
    </>
  );
}
