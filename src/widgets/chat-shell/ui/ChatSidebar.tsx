import React, { useEffect, useMemo, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { ActiveDirectCallPanel } from "@widgets/chat-shell/ui/ActiveDirectCallPanel";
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
import { Button, NavRow, Sidebar } from "@shared/ui/design";
import { CloseGlyph, GearGlyph, PeopleGlyph, UserPlusGlyph } from "@shared/ui/design/icons";
import { useIsMobile } from "@shared/ui/useIsMobile";
import { SearchResults, type SearchResultTarget } from "@features/search/ui/SearchResults";
import type { SearchFilters, SearchScope } from "@features/search/model/search";
import { useRoomSearch } from "@features/search/model/useRoomSearch";
import { PersonalProductivityPanel } from "@features/personal-productivity/ui/PersonalProductivityPanel";
import type { MediaRoom } from "@entities/chat/model/types";
import { InviteDialog, type InviteTarget } from "@features/management/ui/InviteDialog";
import { Modal } from "@shared/ui/Modal";
import { QuickSwitcher, type QuickSwitchItem } from "@features/quick-switcher/ui/QuickSwitcher";
import { threadTitle, visibleUserIds } from "@entities/chat/model/directThreads";
import { ContactsPanel } from "@features/contacts/ui/ContactsPanel";
import { CallHistoryPanel } from "@features/voice-room/ui/CallHistoryPanel";
import { ActivityInbox } from "@features/notifications/ui/ActivityInbox";
import { messageHref } from "@entities/chat/model/messageLinks";
import { resolveConversationMessage } from "@entities/chat/model/conversationNavigation";
import { openSearchAsset } from "@features/search/model/openSearchAsset";
import { markChannelRead as markChannelReadCursor } from "@entities/chat/model/channelRead";

const styles = stylex.create({
  tools: {
    display: "grid",
    gap: "1px",
    padding: "6px 0 10px",
    marginBottom: "8px",
    borderBottom: "1px solid var(--border-soft)",
  },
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
  // An action failure used to leave "error" here. The SDK now keeps the connection status, so only
  // a real relay loss turns the pill red.
  if (status === "reconnecting" || status === "connecting" || status === "joining" || status === "saving") return "warn";
  return "off";
}

function directCallPresenceByThreadId(
  threads: ReturnType<typeof useChatRuntime>["view"]["threads"],
  currentUserId: string,
  memberIds: string[],
  held: boolean,
  status: ReturnType<typeof useChatRuntime>["directCalls"]["state"]["status"],
  activeThreadId?: string
) {
  const label = directCallPresenceLabel(status, held);
  if (!label) return {};
  return Object.fromEntries(threads
    .filter((thread) => directCallMatchesThread(thread, currentUserId, memberIds, activeThreadId))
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
  const { actions, directCalls, live, media, mediaDevices, notificationPreferences, productivity, social, voiceListeners, roomName, view } = useChatRuntime();
  const ui = useChatUiActions();
  const activeView = useChatUiStore((value) => value.activeView);
  const heldDirectCallRoomId = useChatUiStore((value) => value.heldDirectCallRoomId);
  const heldMediaRoomIds = useChatUiStore((value) => value.heldMediaRoomIds);
  const localMediaSettings = useChatUiStore((value) => value.localMediaSettings);
  const { mutedVoiceParticipantIds } = voiceListeners;
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const [searchFilters, setSearchFilters] = useState<SearchFilters>({ query: "", scope: "messages", limit: 25, offset: 0 });
  const [memberDetailsOpen, setMemberDetailsOpen] = useState(false);
  const [invite, setInvite] = useState<{ target?: InviteTarget }>();
  const [contactsOpen, setContactsOpen] = useState(live.appContext?.view === "contacts");
  const [navigationError, setNavigationError] = useState("");
  const linkedNavigationError = useChatUiStore(value => value.navigationError);
  const conversation = view.showingDm && view.currentThreadId ? { scopeType: "direct.thread" as const, scopeId: view.currentThreadId } : view.currentChannelId ? { scopeType: "channel" as const, scopeId: view.currentChannelId } : undefined;
  const searchState = useRoomSearch(live, { ...searchFilters, conversation }, view.currentChannelId);
  const isMobile = useIsMobile();
  const sidebarOpen = useChatUiStore((value) => value.sidebarOpen);
  const directCallPresence = directCallPresenceByThreadId(
    view.threads,
    live.actor.memberId,
    directCalls.memberIds,
    Boolean(directCalls.state.directRoomId && heldDirectCallRoomId === directCalls.state.directRoomId),
    directCalls.state.status,
    directCalls.threadId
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
  const [switcherOpen, setSwitcherOpen] = useState(false);
  useEffect(() => {
    function openSwitcher(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSwitcherOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", openSwitcher);
    return () => window.removeEventListener("keydown", openSwitcher);
  }, []);
  const switchItems = useMemo<QuickSwitchItem[]>(() => {
    const items: QuickSwitchItem[] = sidebarChannels
      .filter((channel) => !channel.archivedAt)
      .map((channel) => ({ id: channel.id, kind: "channel", label: channel.name || channel.id, hint: channel.kind === "voice-text" || channel.kind === "stage" ? "Voice channel" : undefined, unread: view.unreadCounts?.[channel.id] || 0 }));
    const directPartners = new Set<string>();
    if (view.actorCanReceiveDirectMessages) {
      for (const thread of view.threads) {
        const others = visibleUserIds(thread, live.actor.memberId);
        if (others.length === 1) directPartners.add(others[0]);
        items.push({ id: thread.id, kind: "dm", label: threadTitle(thread, view.memberNamesById, live.actor.memberId), unread: view.unreadCounts?.[thread.id] || 0 });
      }
      for (const option of authoritativeMemberOptions(live.state, view.memberNamesById)) {
        if (option.id === live.actor.memberId || directPartners.has(option.id)) continue;
        items.push({ id: option.id, kind: "member", label: option.name || option.id });
      }
    }
    return items;
  }, [sidebarChannels, view.threads, view.unreadCounts, view.memberNamesById, view.actorCanReceiveDirectMessages, live.state, live.actor.memberId]);

  function quickSwitch(item: QuickSwitchItem) {
    if (item.kind === "channel") { ui.selectChannel(item.id); handleNavigate(); return; }
    if (item.kind === "dm") { ui.showDirectThread(item.id); ui.selectDirectThread(item.id); handleNavigate(); return; }
    void Promise.resolve(actions.openDirectThreadForMember(item.id)).then(handleNavigate).catch(failNavigation);
  }

  function closeSidebar() {
    onClose?.();
  }

  function failNavigation(cause: unknown) {
    console.warn("Opening conversation failed:", cause);
    setNavigationError("That couldn't be opened. Try again.");
  }

  function handleNavigate() {
    onNavigate?.();
  }

  function markChannelRead(channelId: string) {
    void Promise.resolve(markChannelReadCursor(live, Object.values(live.state.messages || {}), channelId)).catch((cause: unknown) => console.warn("Marking channel read failed:", cause));
  }

  function openResult(target: SearchResultTarget) {
    setNavigationError(""); ui.setNavigationError(undefined);
    void (async () => {
      if (target.kind === "file" || target.kind === "attachment" || target.record?.fileId || target.record?.assetId) {
        if (!target.record) throw new Error("This search result has no file identity.");
        await openSearchAsset(live, target.record); return;
      }
      if (target.kind === "member" || target.record && !target.messageId && live.state.members?.[String(target.record.id)]) {
        ui.openMemberProfileDialog(String(target.record?.id)); return;
      }
      if (target.messageId) {
        const location = await resolveConversationMessage(live, target);
        const hash = messageHref(location.messageId, location.view === "channel" ? { channelId: location.channelId, threadId: location.commentThreadId }
          : { directThreadId: location.threadId, threadId: location.commentThreadId });
        window.history.pushState(window.history.state, "", hash);
        ui.openLinkedMessage(location, `result:${Date.now()}:${hash}`); handleNavigate(); return;
      }
      const scope = target.scope;
      if (scope?.scopeType === "direct.thread" && view.threads.some(thread => thread.id === scope.scopeId)) { ui.showDirectThread(scope.scopeId); ui.selectDirectThread(scope.scopeId); }
      else if (scope?.scopeType === "channel" && view.channels.some(channel => channel.id === scope.scopeId)) ui.selectChannel(scope.scopeId);
      else if (scope?.scopeType === "thread") {
        const thread = Object.values(live.state.commentThreads || {}).find(thread => thread.id === scope.scopeId);
        if (thread?.scopeType === "channel" && view.channels.some(channel => channel.id === thread.scopeId)) ui.selectChannel(thread.scopeId);
        else if (thread?.scopeType === "direct.thread" && view.threads.some(item => item.id === thread.scopeId)) { ui.showDirectThread(thread.scopeId); ui.selectDirectThread(thread.scopeId); }
        else throw new Error("This thread is no longer available to you.");
        ui.setPendingCommentThreadId(scope.scopeId);
      } else if (target.record && view.channels.some(channel => channel.id === target.record?.id)) ui.selectChannel(String(target.record.id));
      else throw new Error("This result is no longer available to you. Refresh the search after reconnecting.");
      handleNavigate();
    })().catch(reason => setNavigationError(reason instanceof Error ? reason.message : "The search result could not be opened."));
  }

  async function openVoiceChat(room: MediaRoom, categoryId?: string) {
    if (!view.actorCanCreateChannels || !live.can("channelVoiceTextBind")) return;
    const channelId = await actions.createVoiceTextChannel({ roomId: room.id, name: `${room.name} Chat`, categoryId });
    ui.selectChannel(channelId);
    handleNavigate();
  }


  return (
    <>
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
            onFiltersChange={(patch) => setSearchFilters((current) => ({ ...current, ...patch, offset: patch.offset ?? 0 }))}
            onOpenResult={openResult}
          />
          {navigationError || linkedNavigationError ? <p role="alert">{navigationError || linkedNavigationError}</p> : null}
          <nav aria-label="Personal" {...stylex.props(styles.tools)}>
          <ActivityInbox onOpen={openResult} />
          <NavRow icon={<PeopleGlyph size={18} />} label="Friends" aria-haspopup="dialog" onClick={() => setContactsOpen(true)} />
          <CallHistoryPanel history={directCalls.history} error={directCalls.historyError} currentUserId={live.actor.memberId} memberName={(id) => view.memberNamesById[id] || id}
            onRedial={(record) => { void actions.startGroupDirectCall(record.memberIds, record.mode, record.threadId); }}
            onOpenConversation={(record) => {
              setNavigationError("");
              if (record.threadId) {
                if (!view.threads.some(thread => thread.id === record.threadId && !thread.archivedAt)) { setNavigationError("This call's conversation is no longer available to you."); return; }
                ui.showDirectThread(record.threadId); ui.selectDirectThread(record.threadId); handleNavigate(); return;
              }
              const others = record.memberIds.filter(id => id !== live.actor.memberId);
              if (others.length !== 1) { setNavigationError("This group call has no saved conversation identity."); return; }
              void actions.openDirectThreadForMember(others[0]).then(handleNavigate).catch(reason => setNavigationError(reason instanceof Error ? reason.message : "The conversation could not be opened."));
            }}
            onRemove={(id) => { void directCalls.removeHistory(id); }} onRefresh={directCalls.refreshHistory} onRetry={directCalls.retryHistory} />
          <PersonalProductivityPanel productivity={productivity} onOpen={target => {
            if (!["channel", "direct.thread", "thread"].includes(target.scopeType)) { setNavigationError("This saved item has an unsupported conversation."); return; }
            if (target.roomId !== social.roomId) {
              const appContext: Record<string, string> = target.scopeType === "channel" ? { view: "channel", channelId: target.scopeId, messageId: target.messageId }
                : { view: target.scopeType === "thread" ? "thread" : "dm", threadId: target.scopeId, messageId: target.messageId };
              void live.social.openRoom(target.roomId, appContext).catch(reason => setNavigationError(reason instanceof Error ? reason.message : "The saved room is unavailable.")); return;
            }
            openResult({ messageId: target.messageId, scope: { scopeType: target.scopeType as "channel" | "thread" | "direct.thread", scopeId: target.scopeId } });
          }} />
          <NavRow icon={<UserPlusGlyph size={18} />} label="Invite people" aria-haspopup="dialog" onClick={() => setInvite({})} />
          </nav>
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
              onCreate: async (input) => { await actions.createMediaRoom({ name: input.name, categoryId: input.categoryId, position: input.position, allowsVideo: true }); },
              onArchive: actions.archiveMediaRoom,
              onDirectMessage: view.actorCanDirectMessage ? (memberId) => {
                void Promise.resolve(actions.openDirectThreadForMember(memberId)).catch(failNavigation);
                handleNavigate();
              } : undefined,
              onJoin: async (room, media) => {
                await actions.selectMediaRoom(room, media);
                handleNavigate();
              },
              onOpenSettings: (roomId) => ui.openManageDialog("voice", roomId),
              onReorder: actions.reorderMediaRoom,
              onToggleVoiceParticipantMute: voiceListeners.toggleParticipantMute
            }}
            onOpenInvites={(target) => setInvite({ target })}
            onDuplicateChannel={view.actorCanCreateChannels ? actions.duplicateTextChannel : undefined}
            onDuplicateRoom={view.actorCanManageRooms ? actions.duplicateMediaRoom : undefined}
            onCreateCategory={async (input) => { await actions.createCategory(input); }}
            onCreateChannel={async (input) => { await actions.createTextChannel(input); }}
            onArchiveChannel={actions.archiveTextChannel}
            onOpenChannelSettings={(channelId) => ui.openManageDialog("channels", channelId)}
            onMarkRead={markChannelRead}
            onTogglePin={(kind, channelId, pinned) => actions.setChannelPinned(kind, channelId, pinned)}
            onOpenVoiceChat={live.can("channelVoiceTextBind") && view.actorCanCreateChannels ? (room, categoryId) => { void openVoiceChat(room, categoryId).catch(failNavigation); } : undefined}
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
          notice={media.notice}
          quality={media.quality}
          held={Boolean(view.joinedRoomId && heldMediaRoomIds?.[view.joinedRoomId])}
          directCallPanel={isMobile ? undefined : <ActiveDirectCallPanel />}
          voicePreferences={voicePreferences}
          voicePreferencesManagedByRuntime={true}
          mediaDeviceController={mediaDevices}
          reconnectRoom={view.reconnectRoom}
          screenShares={view.activeScreenShares}
          onUpdateMedia={actions.updateMediaRoom}
          onLeave={(roomId) => { void actions.leaveMediaRoom(roomId); }}
          onReconnect={actions.reconnectVoiceRoom}
          onRetryCall={media.retry}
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
    {invite ? <InviteDialog target={invite.target} onClose={() => setInvite(undefined)} /> : null}
    {switcherOpen ? <QuickSwitcher items={switchItems} onSelect={quickSwitch} onClose={() => setSwitcherOpen(false)} /> : null}
    {contactsOpen ? <Modal open title="Friends and contacts" description="Manage account contacts and private conversations." icon={<span aria-hidden="true">@</span>} onClose={() => setContactsOpen(false)} footer={<Button onClick={() => setContactsOpen(false)}>Close</Button>}>
      <ContactsPanel social={social} onMessage={(memberId) => { void Promise.resolve(actions.openDirectThreadForMember(memberId)).catch(failNavigation); setContactsOpen(false); handleNavigate(); }}
        onOpenRoom={(id) => { void social.openRoom(id).catch(failNavigation); }}
        onOpenConversation={(conversation) => {
          if (conversation.roomId !== roomName) { void social.openConversation(conversation.id).catch(failNavigation); return; }
          if (conversation.independent) { if (conversation.scopeType === "channel" && conversation.scopeId) ui.selectChannel(conversation.scopeId); }
          else ui.selectDirectThread(conversation.threadId);
          setContactsOpen(false); handleNavigate();
        }} />
    </Modal> : null}
    </>
  );
}
