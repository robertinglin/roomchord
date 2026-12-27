import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChatContent } from "./ChatContent";
import { defaultVoicePreferences } from "@entities/chat/model/localVoicePreferences";

const device = vi.hoisted(() => ({ mobile: false }));
const store: any = { composerFocusKey: 0, heldMediaRoomIds: {}, localMediaSettings: { audio: true }, voicePreferences: defaultVoicePreferences() };
const ui: any = { clearDirectCallHold: vi.fn(), updateVoicePreferences: vi.fn(), selectDirectThread: vi.fn(), setSidebarOpen: vi.fn(), selectChannel: vi.fn(), showDirectCallView: vi.fn() };
const actions: any = { startThreadCall: vi.fn(), resumeActiveDirectCall: vi.fn(), sendDirectMessage: vi.fn(async () => {}), sendChannelMessage: vi.fn(async () => {}), openDirectThreadForMember: vi.fn() };
const runtime: any = {};
const attachments: any = { attachments: [], files: [], pendingAttachments: [], pendingAttachmentCount: 0, scope: {}, transfer: { phase: "idle" }, publishPendingAttachments: vi.fn(async () => []), clearPendingAttachments: vi.fn() };
vi.mock("@entities/chat/model/chatRuntime", () => ({ useChatRuntime: () => runtime }));
vi.mock("@entities/chat/model/chatUiStore", () => ({ useChatUiActions: () => ui, useChatUiStore: (selector: any) => selector(store) }));
vi.mock("@shared/ui/useIsMobile", () => ({ useIsMobile: () => device.mobile }));
vi.mock("@features/attachments/model/useAttachments", () => ({ useAttachments: () => attachments }));
vi.mock("@features/messages/model/useRoomHistory", () => ({ useRoomHistory: () => ({ records: [] }) }));
vi.mock("@entities/chat/model/usePersonalUnread", () => ({ usePersonalUnread: () => ({}) }));
vi.mock("@entities/chat/model/useTyping", () => ({ useTyping: () => ({ names: [], setTyping: vi.fn() }) }));
vi.mock("@features/community/ui/RoomRulesGate", () => ({ RoomRulesGate: () => null }));
vi.mock("@features/community/ui/CommunityParticipation", () => ({ CommunityParticipation: () => null }));
vi.mock("@features/management/ui/ReportMessageDialog", () => ({ ReportMessageDialog: () => null }));
vi.mock("@features/messages/ui/ThreadCreateDialog", () => ({ ThreadCreateDialog: () => null }));
vi.mock("@widgets/chat-shell/ui/ChatThreadConversation", () => ({ ChatThreadConversation: () => null }));
vi.mock("@features/messages/ui/MessageFeed", () => ({ MessageFeed: (props: any) => <section aria-label="Message feed"><h2>{props.title}</h2>{props.headerActions}<textarea aria-label="Message" /><button onClick={() => { void props.onSend("hello during call"); }}>Send message</button></section> }));
class TestStream {
  constructor(readonly tracks: any[] = []) {}
  getTracks() { return this.tracks; }
  getAudioTracks() { return this.tracks.filter((track) => track.kind === "audio"); }
  getVideoTracks() { return this.tracks.filter((track) => track.kind === "video"); }
}
beforeEach(() => {
  vi.clearAllMocks();
  device.mobile = false;
  vi.stubGlobal("MediaStream", TestStream);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const audio = new TestStream([{ kind: "audio", enabled: true, readyState: "live" }]);
  Object.assign(store, { heldDirectCallRoomId: undefined, directCallViewRoomId: undefined, heldMediaRoomIds: {}, voicePreferences: defaultVoicePreferences() });
  Object.assign(runtime, {
    actions, roomName: "room-1", social: { blockedMemberIds: [], ignoredMemberIds: [] },
    voiceListeners: { mutedVoiceParticipantIds: {}, participantVolumes: { bob: 0.5 }, toggleParticipantMute: vi.fn(), setParticipantVolume: vi.fn() },
    productivity: { bookmarks: [], reminders: [] }, notificationPreferences: {},
    live: { actor: { memberId: "alice", displayName: "Alice", role: "member" }, can: () => true, queries: {}, state: { members: {}, directThreads: { "group-1": { id: "group-1" } }, comments: {} } },
    media: { sfu: { status: "idle", remoteStreams: [] }, voiceTokens: [] },
    directCalls: { clientId: "alice-client", memberIds: ["alice", "bob", "carol"], threadId: "group-1", memberIdForClientId: (id: string) => id === "bob-client" ? "bob" : "alice", state: { status: "connected", sessionId: "session-1", directRoomId: "call-1", media: { audio: true, video: false }, room: { status: "connected", remoteStreams: [] }, remoteParticipants: [{ clientId: "bob-client", name: "Bob", avatar: "B", state: "streaming", streams: { audio, camera: null, screen: null } }] }, endCall: vi.fn(), updateMedia: vi.fn(), canCallMember: () => true, watchScreenShare: vi.fn(), stopWatchingScreenShare: vi.fn(), quality: { status: "good", message: "Connection quality is good." } },
    view: { actorName: "Alice", actorCanDirectMessage: true, actorCanSendMessages: true, actorChatDisabled: false, showingDm: true, showingMediaRoom: false, activeThread: { id: "group-1", userIds: ["alice", "bob", "carol"] }, currentThreadId: "group-1", currentChannelId: "general", channels: [], visibleRooms: [], activeScreenShares: [], effectiveVoicePreferences: defaultVoicePreferences(), feedMessages: [], feedTitle: "Project group", memberNamesById: { alice: "Alice", bob: "Bob", carol: "Carol" }, memberAvatarsById: {}, threadsForChannel: [] }
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.getElementById("mtn-mosh-audio-sink")?.remove(); });

it("keeps group DM text and call controls together, routes native audio across DM/channel/voice navigation, and wires group call starts", async () => {
  const { rerender } = render(<ChatContent />);
  const audio = document.querySelector<HTMLAudioElement>('[aria-label="Bob room audio"]')!;
  expect(audio).not.toBeNull();
  expect(audio.volume).toBe(0.5);
  expect(screen.getByRole("textbox", { name: "Message" })).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Send message" })); });
  expect(actions.sendDirectMessage).toHaveBeenCalledWith("hello during call", [], undefined);
  fireEvent.click(screen.getByRole("button", { name: "Start voice call" }));
  fireEvent.click(screen.getByRole("button", { name: "Start video call" }));
  expect(actions.startThreadCall).toHaveBeenNthCalledWith(1, "group-1", "voice");
  expect(actions.startThreadCall).toHaveBeenNthCalledWith(2, "group-1", "video");
  Object.assign(runtime.view, { currentThreadId: "other-dm", activeThread: { id: "other-dm", userIds: ["alice", "dana"] }, feedTitle: "Dana" });
  rerender(<ChatContent />);
  expect(screen.getByRole("heading", { name: "Dana" })).toBeInTheDocument();
  expect(document.querySelector('[aria-label="Bob room audio"]')).toBe(audio);
  Object.assign(runtime.view, { showingDm: false, feedTitle: "# general" });
  rerender(<ChatContent />);
  expect(screen.getByRole("heading", { name: "# general" })).toBeInTheDocument();
  expect(document.querySelector('[aria-label="Bob room audio"]')).toBe(audio);
  Object.assign(runtime.view, { showingMediaRoom: true, selectedMediaRoom: { id: "voice-1", name: "Lounge", participants: {} } });
  rerender(<ChatContent />);
  expect(screen.getByRole("heading", { name: "Lounge" })).toBeInTheDocument();
  expect(document.querySelector('[aria-label="Bob room audio"]')).toBe(audio);
  expect(document.querySelectorAll('[aria-label="Bob room audio"]')).toHaveLength(1);
  expect(runtime.directCalls.endCall).not.toHaveBeenCalled();
});

it("leaves the direct call controls to the sidebar on a computer", () => {
  render(<ChatContent />);
  expect(screen.queryByLabelText("Direct call controls")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Active direct call")).not.toBeInTheDocument();
});

it("opens only the view of the present call and closes it", () => {
  store.directCallViewRoomId = "call-before";
  const { rerender } = render(<ChatContent />);
  expect(screen.queryByLabelText("Active direct call")).not.toBeInTheDocument();
  store.directCallViewRoomId = "call-1";
  rerender(<ChatContent />);
  expect(screen.getByLabelText("Active direct call")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close call view" }));
  expect(ui.showDirectCallView).toHaveBeenCalledWith(undefined);
});

it("on a phone, wires mute with complete preferences and resumes a held direct call through the exclusive-call action", () => {
  device.mobile = true;
  const { rerender } = render(<ChatContent />);
  fireEvent.click(screen.getByRole("button", { name: "Mute microphone" }));
  expect(ui.updateVoicePreferences).toHaveBeenCalledWith({ ...defaultVoicePreferences(), muted: true });
  store.heldDirectCallRoomId = "call-1";
  rerender(<ChatContent />);
  fireEvent.click(screen.getByRole("button", { name: "Resume call" }));
  expect(actions.resumeActiveDirectCall).toHaveBeenCalledOnce();
});
