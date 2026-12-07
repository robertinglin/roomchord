import React, { useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { ChatPresenceRail } from "@widgets/chat-shell/ui/ChatPresenceRail";
import { authoritativeMemberOptions, avatarForActor } from "@entities/chat/model/chatViewModel";
import { directCallMatchesThread, directCallPresenceLabel, type DirectCallThreadPresence } from "@entities/chat/model/directCallThreads";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { ChannelSidebar } from "@features/channel-navigation/ui/ChannelSidebar";
import { canViewChannelCategory } from "@entities/chat/model/channelGroups";
import { DirectMessages } from "@features/direct-messages/ui/DirectMessages";
import { UserControls } from "@features/user-controls/ui/UserControls";
import { MtnHome } from "@mtngg/sdk/react";
import type { ChatProps } from "@entities/chat/model/types";
import chordIconSvg from "../../../../icon.svg?raw";
import { Button, Sidebar } from "@shared/ui/design";
import { CloseGlyph, GearGlyph } from "@shared/ui/design/icons";
import { useIsMobile } from "@shared/ui/useIsMobile";
import { SearchResults } from "@features/search/ui/SearchResults";
import type { SearchFilters, SearchScope } from "@features/search/model/search";
import { useRoomSearch } from "@features/search/model/useRoomSearch";
import { PersonalProductivityPanel } from "@features/personal-productivity/ui/PersonalProductivityPanel";
import type { MediaRoom } from "@entities/chat/model/types";
import { markChannelRead as markChannelReadCursor } from "@entities/chat/model/channelRead";

const styles = stylex.create({
  compactDetails: {
    display: "none",
    marginTop: "16px",
    "@media (max-width: 1199px)": { display: "block" },
  },
  detailsToggle: { minHeight: "44px", padding: "12px 8px", cursor: "pointer", fontWeight: 600 },
});

/** Map the live connection status to the design kit's dot tone. */
function statusTone(status: string): "on" | "warn" | "off" {
  if (status === "connected" || status === "online") return "on";
  if (status === "reconnecting" || status === "connecting" || status === "joining") return "warn";
  return "off";
}

function directCallPresenceByThreadId(
  threads: ReturnType<typeof useChatRuntime>["view"]["threads"],
  currentUserId: string,
  memberIds: string[],
  held: boolean,
  status: ReturnType<typeof useChatRuntime>["directCalls"]["state"]["status"]
) {
  const label = directCallPresenceLabel(status, held);
  if (!label) return {};
  return Object.fromEntries(threads
    .filter((thread) => directCallMatchesThread(thread, currentUserId, memberIds))
    .map((thread) => [thread.id, { held, label, status } satisfies DirectCallThreadPresence]));
}

export function ChatSidebar({
  launchHome,
  onClose,
  onNavigate,
  onOpenLaunchHomeRoom
}: {
  launchHome?: ChatProps["launchHome"];
  onClose?: () => void;
  onNavigate?: () => void;
  onOpenLaunchHomeRoom?: ChatProps["onOpenLaunchHomeRoom"];
}) {
  const { actions, directCalls, live, media, mediaDevices, notificationPreferences, productivity, roomName, view } = useChatRuntime();
  const ui = useChatUiActions();
  const activeView = useChatUiStore((value) => value.activeView);
  const heldDirectCallRoomId = useChatUiStore((value) => value.heldDirectCallRoomId);
  const localMediaSettings = useChatUiStore((value) => value.localMediaSettings);
  const mutedVoiceParticipantIds = useChatUiStore((value) => value.mutedVoiceParticipantIds);
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const [searchFilters, setSearchFilters] = useState<SearchFilters>({ query: "", scope: "messages", limit: 25, offset: 0 });
  const [memberDetailsOpen, setMemberDetailsOpen] = useState(false);
  const searchState = useRoomSearch(live, searchFilters, view.currentChannelId);
  const isMobile = useIsMobile();
  const sidebarOpen = useChatUiStore((value) => value.sidebarOpen);
  const directCallPresence = directCallPresenceByThreadId(
    view.threads,
    live.actor.memberId,
    directCalls.memberIds,
    Boolean(directCalls.state.directRoomId && heldDirectCallRoomId === directCalls.state.directRoomId),
    directCalls.state.status
  );
  const allCategories = live.state.categories || [];
  const sidebarCategories = allCategories.filter((category) =>
    !category.archivedAt && canViewChannelCategory(category, live.actor.memberId, view.actorRoleIds)
  );
  const knownCategoryIds = new Set(allCategories.map((category) => category.id));
  const visibleCategoryIds = new Set(sidebarCategories.map((category) => category.id));
  const sidebarChannels = view.channels.filter((channel) =>
    !channel.categoryId || !knownCategoryIds.has(channel.categoryId) || visibleCategoryIds.has(channel.categoryId)
  );
  function closeSidebar() {
    onClose?.();
  }

  function handleNavigate() {
    onNavigate?.();
  }

  function markChannelRead(channelId: string) {
    void markChannelReadCursor(live, Object.values(live.state.messages || {}), channelId);
  }

  async function openVoiceChat(room: MediaRoom, categoryId?: string) {
    if (!view.actorCanCreateChannels || !live.can("channelVoiceTextBind")) return;
    const channelId = await actions.createVoiceTextChannel({ roomId: room.id, name: `${room.name} Chat`, categoryId });
    ui.selectChannel(channelId);
    handleNavigate();
  }


  return (
    <Sidebar
      appName="Mosh"
      statusLabel={view.roomLabel}
      tone={statusTone(live.status)}
      searchPlaceholder="Find or start a conversation"
      searchValue={searchFilters.query}
      onSearchChange={(query) => setSearchFilters((current) => ({ ...current, query, offset: 0 }))}
      showSearch={true}
      showPill={true}
      open={sidebarOpen}
      onClose={closeSidebar}
      closeButton={isMobile ? (
        <Button tone="muted" title="Close navigation" onClick={closeSidebar} aria-label="Close navigation">
          <CloseGlyph size={16} />
        </Button>
      ) : null}
      homeButton={launchHome ? (
        <MtnHome
          home={launchHome}
          theme="dark"
          buttonVariant="plain"
          onOpenRoom={(detail) => {
            onOpenLaunchHomeRoom?.(detail);
            handleNavigate();
          }}
        >
          <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: chordIconSvg }} />
        </MtnHome>
      ) : undefined}
      manageButton={
        <span role="group" aria-label="Display settings">
          {view.actorCanManageAnything ? (
            <Button
              tone="quiet"
              title="Manage"
              aria-label="Manage"
              onClick={() => {
                actions.openManageDialog("overview");
                handleNavigate();
              }}
            >
              <GearGlyph size={16} />
            </Button>
          ) : null}
        </span>
      }
      groups={
        <>
          <SearchResults
            filters={searchFilters}
            state={searchState}
            memberNamesById={view.memberNamesById}
            onScopeChange={(scope: SearchScope) => setSearchFilters((current) => ({ ...current, scope, offset: 0 }))}
            onFiltersChange={(patch) => setSearchFilters((current) => ({ ...current, ...patch, offset: 0 }))}
          />
          <PersonalProductivityPanel productivity={productivity} />
          <ChannelSidebar
            channels={sidebarChannels}
            categories={sidebarCategories}
            activeChannelId={activeView === "channel" ? view.currentChannelId : undefined}
            canCreateChannels={view.actorCanCreateChannels}
            canManageChannels={live.can("channelRename") && live.can("channelArchive")}
            canManageCategories={view.actorCanCreateCategories}
            roleDefinitions={Object.values(live.state.roleDefinitions || {})}
            memberOptions={authoritativeMemberOptions(live.state, view.memberNamesById)}
            canManagePins={live.can("channelPin") && live.can("channelUnpin")}
            notificationPreferences={notificationPreferences}
            roomId={roomName}
            unreadCounts={view.topicUnreadCounts}
            voice={{
              state: live.state,
              activeRoomId: view.joinedRoomId,
              selectedRoomId: view.showingMediaRoom ? view.selectedMediaRoom?.id : undefined,
              voiceTokens: media.voiceTokens,
              canManageRooms: view.actorCanManageRooms,
              currentUserId: live.actor.memberId,
              currentRoleIds: view.actorRoleIds,
              mutedVoiceParticipantIds,
              onCreate: (input) => actions.createMediaRoom({ name: input.name, categoryId: input.categoryId, position: input.position, allowsVideo: true }),
              onArchive: actions.archiveMediaRoom,
              onDirectMessage: view.actorCanDirectMessage ? (memberId) => {
                actions.openDirectThreadForMember(memberId);
                handleNavigate();
              } : undefined,
              onJoin: async (room, media) => {
                await actions.selectMediaRoom(room, media);
                handleNavigate();
              },
              onOpenSettings: (roomId) => ui.openManageDialog("voice", roomId),
              onReorder: actions.reorderMediaRoom,
              onToggleVoiceParticipantMute: ui.toggleVoiceParticipantMute
            }}
            onCreateCategory={actions.createCategory}
            onCreateChannel={async (input) => { await actions.createTextChannel(input); }}
            onArchiveChannel={actions.archiveTextChannel}
            onOpenChannelSettings={(channelId) => ui.openManageDialog("channels", channelId)}
            onMarkRead={markChannelRead}
            onTogglePin={(kind, channelId, pinned) => actions.setChannelPinned(kind, channelId, pinned)}
            onOpenVoiceChat={live.can("channelVoiceTextBind") && view.actorCanCreateChannels ? (room, categoryId) => { void openVoiceChat(room, categoryId).catch(() => undefined); } : undefined}
            onReorderCategory={actions.reorderCategory}
            onReorderChannel={actions.reorderTextChannel}
            onSelect={(channelId) => {
              ui.selectChannel(channelId);
              handleNavigate();
            }}
          />

          {view.actorCanReceiveDirectMessages ? (
            <DirectMessages
              threads={view.threads}
              activeThreadId={view.showingDm ? view.currentThreadId : undefined}
              currentUserId={live.actor.memberId}
              memberNamesById={view.memberNamesById}
              memberOptions={authoritativeMemberOptions(live.state, view.memberNamesById)}
              memberAvatarsById={view.memberAvatarsById}
              unreadCounts={view.unreadCounts}
              callPresenceByThreadId={directCallPresence}
              onSelect={(threadId) => {
                actions.resumeDirectCallThread(threadId);
                handleNavigate();
              }}
              onClose={(threadId) => {
                actions.closeDirectThread(threadId);
                handleNavigate();
              }}
              onCreateGroup={async ({ memberIds, name }) => actions.createDirectThread({
                userIds: Array.from(new Set([live.actor.memberId, ...memberIds])),
                name
              })}
              onAddMembers={(threadId, memberIds) => actions.addDirectThreadMembers({ threadId, userIds: memberIds })}
              onRemoveMembers={(threadId, memberIds) => actions.removeDirectThreadMembers({ threadId, userIds: memberIds })}
              onLeaveThread={(threadId) => actions.leaveDirectThread(threadId)}
              onRenameThread={(threadId, name) => actions.renameDirectThread({ threadId, name })}
            />
          ) : null}
          <details {...stylex.props(styles.compactDetails)} onToggle={(event) => setMemberDetailsOpen(event.currentTarget.open)}>
            <summary {...stylex.props(styles.detailsToggle)}>Members &amp; activity</summary>
            {memberDetailsOpen ? <ChatPresenceRail compact /> : null}
          </details>
        </>
      }
      user={
        <UserControls
          actorName={view.actorName}
          actorAvatar={avatarForActor(live.actor)}
          actorRole={live.actor.role}
          rooms={view.visibleRooms}
          selectedRoomId={view.selectedMediaRoom?.id}
          joinedRoomId={view.joinedRoomId}
          localMedia={localMediaSettings}
          sfu={media.sfu}
          error={media.error}
          voicePreferences={voicePreferences}
          mediaDeviceController={mediaDevices}
          reconnectRoom={view.reconnectRoom}
          screenShares={view.activeScreenShares}
          onUpdateMedia={actions.updateMediaRoom}
          onLeave={(roomId) => { void actions.leaveMediaRoom(roomId); }}
          onReconnect={actions.reconnectVoiceRoom}
          onDismissReconnect={ui.dismissReconnect}
          onStopShare={(shareId) => { void actions.stopScreenShare(shareId); }}
          onUpdateVoicePreferences={ui.updateVoicePreferences}
          onOpenVoiceSettingsPanel={() => {
            actions.openManageDialog("audio");
            handleNavigate();
          }}
          onVoiceSettingsOpenChange={ui.setVoiceSettingsOpen}
          onUpdateStatus={actions.updatePresence}
        />
      }
    />
  );
}
