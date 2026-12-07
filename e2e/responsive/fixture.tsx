import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import * as stylex from "@stylexjs/stylex";
import appStyles from "@app/styles.css?inline";
import { ChatUiStoreProvider, useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { emptyChatState } from "@entities/chat/model/state";
import { defaultVoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { MessageFeed } from "@features/messages/ui/MessageFeed";
import { ManageOverviewDialog } from "@features/management/ui/ManageOverviewDialog";
import { VoiceSettingsDialog } from "@features/user-controls/ui/VoiceSettingsDialog";
import { ChannelCreateDialog } from "@features/channel-navigation/ui/ChannelCreateDialog";
import { TextChannelContextMenu } from "@features/channel-navigation/ui/ChannelContextMenus";
import { VoiceRoomView } from "@features/voice-room/ui/VoiceRoomView";
import { PresencePanel } from "@features/presence/ui/PresencePanel";
import { Sidebar, ChannelGroup, ChannelRow, UserFoot, Button, HashGlyph, GearGlyph, CloseGlyph } from "@shared/ui/design";
import { sectionShell } from "@shared/ui/design/sectionShell";
import { useIsMobile } from "@shared/ui/useIsMobile";
import { useVisualViewport } from "@shared/ui/useVisualViewport";

const noop = () => undefined;
const asyncNoop = async () => undefined;
const notificationPreferences = {
  ready: true,
  preference: () => undefined,
  resolve: (scope: unknown) => ({ scope, mode: "all", muted: false, inherited: false }),
  followed: () => false,
  setMode: asyncNoop,
  setMute: asyncNoop,
  setFollowed: asyncNoop,
} as any;
const driveAdapter = {
  listConnections: async () => [{ connectionId: "fixture-drive", brokerIdentity: "fixture@example.test", accountLabel: "Design project files" }],
  listFiles: async () => [{ id: "notes", name: "Responsive-layout-review-notes-with-a-very-long-file-name.pdf", mimeType: "application/pdf", size: 2048, isFolder: false }],
  download: async () => new Blob(["fixture document"], { type: "application/pdf" }),
  shareToRoom: async (_connectionId: string, file: any, scope: any) => ({ assetId: "fixture-asset", fileId: file.id, title: file.name, mimeType: file.mimeType, ...scope }),
  uploadLocalFile: async () => ({ file: { id: "fixture-upload", name: "notes.txt", mimeType: "text/plain" }, url: "https://example.test/fixture-upload" }),
  remove: async () => ({ removed: true }),
};
const actor = { memberId: "avery", role: "admin", name: "Avery Chen" };
const names = ["Avery Chen", "Mira Okafor", "Dev Lindqvist", "Priya Raman", "Alexandria A Very Long Member Name WithNoSpacesForOverflowChecks"];
const state: any = {
  ...emptyChatState(),
  categories: [{ id: "general", name: "General", position: 0 }],
  channels: ["general", "design", "engineering", "long-channel-name-without-any-spaces-for-overflow"].map((name) => ({ id: name, name, categoryId: "general", topic: "Shared workspace discussions and updates", position: 0 })),
  members: Object.fromEntries(names.map((name, index) => [index ? `member-${index}` : "avery", { id: index ? `member-${index}` : "avery", memberId: index ? `member-${index}` : "avery", displayName: name, role: index ? "member" : "admin", status: "online" }])),
  presence: Object.fromEntries(names.map((name, index) => [index ? `member-${index}` : "avery", { memberId: index ? `member-${index}` : "avery", name, status: "online", activity: index ? "Available" : "Reviewing responsive layouts" }])),
  rooms: [{ id: "lounge", name: "Design review and collaboration lounge", allowsVideo: true, participants: {} }],
};
const memberNames = Object.fromEntries(Object.entries(state.members).map(([id, member]: [string, any]) => [id, member.displayName]));
const initialMessages: any[] = [
  { id: "welcome", authorId: "member-1", body: "The mobile layout review is ready. Please check navigation, message actions and the composer at narrow widths." },
  { id: "code", authorId: "member-2", body: "A wide code sample must scroll within the message:\n```typescript\nconst supportedScreens = ['small-phone', 'phone', 'tablet', 'laptop', 'desktop', 'wide-desktop'];\n```" },
  { id: "long", authorId: "member-4", body: "LongUnbrokenContent".repeat(25) },
  { id: "link", authorId: "member-1", body: "See https://example.com/" + "long-path-segment/".repeat(18) },
  { id: "latest", authorId: "member-3", body: "Try sending a message, opening settings, or switching to the voice room." },
].map((message, index) => ({ ...message, channelId: "general", authorName: memberNames[message.authorId], createdAt: 1780000000000 + index * 60000, reactions: index === 4 ? { "👀": ["avery", "member-1"], "✅": ["member-2"] } : {}, pinnedAt: null, deletedAt: null }));
const thread: any = { id: "thread-1", title: "Responsive layout review with a long discussion title", scopeType: "channel", scopeId: "general", resolved: false, lifecycle: "open", source: { messageId: "welcome" } };
const callbacks = Object.fromEntries([
  "onCreateCategory", "onUpdateCategory", "onReorderCategory", "onArchiveCategory", "onCreateChannel", "onUpdateChannel", "onArchiveChannel", "onCreateRoom", "onReorderRoom", "onUpdateRoom", "onArchiveRoom", "onCreateRole", "onUpdateRole", "onArchiveRole", "onApproveJoinRequest", "onBanMember", "onDenyJoinRequest", "onDisableInvite", "onModerateMember", "onRemoveInvite", "onSetMemberBlock", "onSetMemberIgnore", "onSetMemberNickname", "onSetMemberNote", "onUnbanMember", "onUpdateVoicePreferences",
].map((key) => [key, noop]));

function Fixture() {
  useVisualViewport();
  const params = new URLSearchParams(location.search);
  const [surface, setSurface] = useState(params.get("surface") || "chat");
  const [dialog, setDialog] = useState(params.get("dialog") || "");
  const [messages, setMessages] = useState(initialMessages);
  const [preferences, setPreferences] = useState(defaultVoicePreferences());
  const sidebarOpen = useChatUiStore((value) => value.sidebarOpen);
  const ui = useChatUiActions();
  const isMobile = useIsMobile();
  const navigate = (next: string) => { setSurface(next); ui.closeSidebar(); };
  const openDialog = (next: string) => { setDialog(next); ui.closeSidebar(); };
  return (
    <main {...stylex.props(sectionShell.shell)} data-testid="responsive-shell">
      <Sidebar
        appName="Mosh"
        statusLabel="Connected · 4 rooms"
        tone="on"
        open={sidebarOpen}
        onClose={() => ui.closeSidebar()}
        showPill={false}
        searchPlaceholder="Find a conversation"
        closeButton={isMobile ? <Button aria-label="Close navigation" onClick={() => ui.closeSidebar()}><CloseGlyph /></Button> : undefined}
        manageButton={<Button aria-label="Manage room" onClick={() => openDialog("settings")}><GearGlyph /></Button>}
        groups={<>
          <ChannelGroup label="General" onAdd={() => openDialog("create")}>
            {state.channels.map((channel: any) => <TextChannelContextMenu key={channel.id} channel={channel} roomId="fixture-room" canManage notificationPreferences={notificationPreferences} onMarkRead={noop} onCreate={() => openDialog("create")} onDuplicate={noop} onOpenSettings={() => openDialog("settings")} onArchive={noop}>
              <ChannelRow icon={<HashGlyph />} name={channel.name} topic={channel.topic} active={surface === "chat" && channel.id === "general"} onClick={() => navigate("chat")} />
            </TextChannelContextMenu>)}
          </ChannelGroup>
          <ChannelGroup label="Voice rooms"><ChannelRow icon={<HashGlyph />} name="Design review lounge" active={surface === "voice"} onClick={() => navigate("voice")} /></ChannelGroup>
          <ChannelGroup label="Explore"><ChannelRow icon={<HashGlyph />} name="Forum discussions" onClick={() => navigate("forum")} /></ChannelGroup>
        </>}
        user={<UserFoot name="Avery Chen" sub="Online" onSettings={() => openDialog("voice-settings")} onToggleMute={noop} onToggleDeafen={noop} />}
      />
      {surface === "voice" ? <VoiceRoomView
        actorId="avery" actorName="Avery Chen" joinedRoomId="lounge" room={state.rooms[0]}
        sfu={{ status: "idle", remoteStreams: [], media: { audio: true, video: false, screen: false } } as any}
        voicePreferences={preferences} voiceTokens={names.slice(1).map((name, index) => ({ id: `token-${index}`, ownerId: `member-${index + 1}`, ownerName: name, scope: "lounge", clientId: `client-${index}`, payload: { name, media: { audio: true, video: false, screen: false } } })) as any}
        showSidebarMenu onOpenMenu={() => ui.setSidebarOpen(true)} onLeaveVoiceRoom={() => navigate("chat")} onToggleVoiceVideo={noop} onToggleVoiceScreenShare={noop} onToggleVoiceCameraSwap={noop} voiceControlCanUseVideo voiceControlCanSwapCamera voiceControlShowScreenShare
      /> : <MessageFeed
        title={params.get("longTitle") ? "#" + "long-channel-name-".repeat(7) : "#general"}
        subtitle="Room coordination, product decisions and release updates"
        mode="channel" channelKind={surface === "forum" ? "forum" : undefined}
        forumTags={[{ id: "design", name: "Design feedback with a longer label", color: "#e99b63" }]}
        messages={messages} memberNamesById={memberNames} currentUserId="avery"
        onSend={(body) => setMessages((current) => [...current, { ...current[current.length - 1], id: `sent-${Date.now()}`, authorId: "avery", authorName: "Avery Chen", body, reactions: {} }])}
        onReact={noop} onPin={noop} onReply={noop} onEdit={noop} onDelete={noop} onForward={noop}
        onCreateThread={() => "thread-1"} commentThreads={[thread]} comments={[{ id: "comment-1", threadId: "thread-1", authorId: "member-4", body: "Review notes. " + "LongWord".repeat(30) } as any]}
        onAddThreadComment={noop} onResolveThread={noop} onArchiveThread={noop} onLockThread={noop}
        history={{ records: [], loading: false, loadOlder: noop, jumpToCursor: noop }}
        onUploadFile={noop} onShareDrive={noop}
        attachmentTransfer={{ phase: "idle" }}
        advancedPicker={{ adapter: driveAdapter, roomName: "Mosh", scopeType: "channel", scopeId: "general", onSelect: noop }}
        forwardTargets={[{ id: "general", label: "General project updates", kind: "channel", channelId: "general" } as any]}
      />}
      <PresencePanel actor={actor as any} roomMembers={state.members} presence={state.presence} embeds={[]} threads={[]} rooms={state.rooms} screenShares={[]} voiceTokens={[]} canManageRoles onMention={noop} onOpenMemberProfile={() => openDialog("settings")} onSetMemberBlock={noop} onSetMemberIgnore={noop} onSetMemberRoles={noop} />
      {dialog === "settings" && <ManageOverviewDialog {...callbacks as any} actor={actor} state={state} roomName="Mosh design workspace" canCreateChannels canManageRooms canManageRoles canManageMembers initialTab={(params.get("tab") || "overview") as any} memberPreferences={{}} voicePreferences={preferences} onClose={() => setDialog("")} onCreateInvite={asyncNoop} onAssignMemberRoles={asyncNoop} />}
      {dialog === "voice-settings" && <VoiceSettingsDialog preferences={preferences} onChange={setPreferences} onClose={() => setDialog("")} />}
      {dialog === "create" && <ChannelCreateDialog kind="channel" open categories={state.categories} roles={[]} members={Object.entries(memberNames).map(([id, name]) => ({ id, name }))} onClose={() => setDialog("")} onCreateChannel={noop} />}
    </main>
  );
}

const storageKeys = Object.fromEntries(["closedDirectThreads", "memberPreferences", "readAtByThread", "voicePreferences", "voiceReconnect"].map((key) => [key, `responsive-fixture:${key}`])) as any;
// Match mountChat's cascade: global CSS is inserted after StyleX module setup.
const stylesheet = document.createElement("style");
stylesheet.id = "mtn-mosh-styles";
stylesheet.textContent = appStyles;
document.head.appendChild(stylesheet);
createRoot(document.getElementById("root")!).render(<ChatUiStoreProvider storageKeys={storageKeys}><Fixture /></ChatUiStoreProvider>);
