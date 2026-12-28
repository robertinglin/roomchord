import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installAppScope, resetForTests } from "@mtngg/sdk/client";
import { MeshRoomCallController } from "@mtngg/sdk/browser/meshRoomCalls";
import { SfuCallController } from "@mtngg/sdk/browser/sfuCalls";
import { loadCallIdentityForProfile, signBoundCallSignal } from "@mtngg/sdk/browser/callIdentity";
import { markMediaTrackRole } from "@mtngg/sdk/browser/mediaCapture";
import { getDirectMessageThreads, getResolvedDirectMessageThreads } from "@mtngg/sdk/browser/directMessages";
import { ChatApp } from "@pages/chat/ui/ChatPage";
import { MarkdownMessage } from "@features/messages/ui/MarkdownMessage";
import { UserControls } from "@features/user-controls/ui/UserControls";
import { VoiceRoomView } from "@features/voice-room/ui/VoiceRoomView";
import { mountChat } from "@app/matterhornChat";
import { defaultVoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { voiceReconnectStorageKey } from "@entities/chat/model/localVoiceReconnect";
import { channelMessages } from "@entities/chat/model/state";
import { directCallCanRenderRoom, directCallMatchesThread, directCallPresenceLabel, directCallThreadForMembers } from "@entities/chat/model/directCallThreads";
import type { ChatState } from "@entities/chat/model/types";
import type { ContactPatch, SocialState } from "@mtngg/sdk/browser/socialContacts";

const state: ChatState = {
  categories: [
    { id: "general", name: "General", position: 0 },
    { id: "voice-rooms", name: "Voice Rooms", position: 1 }
  ],
  channels: [{ id: "general", name: "general", topic: "Room coordination", categoryId: "general", position: 0 }],
  voiceRoomPlacements: [{ id: "media1", roomId: "media1", categoryId: "voice-rooms", position: 0 }],
  callRoutes: {},
  messages: { m1: { id: "m1", channelId: "general", authorName: "Mina", authorId: "mina", body: "Welcome to the live chat app", reactions: {}, pinnedAt: null, deletedAt: null, createdAt: 1 } },
  guests: {},
  publicInvites: [],
  joinRequests: {},
  directThreads: { dm_alice__lee: { id: "dm_alice__lee", userIds: ["alice", "lee"] } },
  directMessages: { dm_msg_1: { id: "dm_msg_1", threadId: "dm_alice__lee", body: "Private hello", authorName: "Lee", authorId: "lee", reactions: {}, createdAt: 2 } },
  rooms: [{ id: "media1", name: "Launch Room", allowsVideo: true, participants: {} }],
  screenShares: {},
  members: {
    alice: { id: "alice", memberId: "alice", displayName: "Alice", role: "admin" },
    lee: { id: "lee", memberId: "lee", displayName: "Lee", role: "member" }
  },
  presence: {
    alice: { memberId: "alice", name: "Alice", status: "online", activity: "testing", updatedAt: 1 },
    lee: { memberId: "lee", name: "Lee", status: "online", activity: "available", updatedAt: 1 }
  },
  activity: [],
  access: { version: 1, actorId: "alice", memberId: "alice", roleIds: ["admin"], scopes: {} },
  commentThreads: {},
  comments: {},
  embeds: {},
  reactions: {},
  roleDefinitions: {}
};

class FakeMediaStreamTrack {
  enabled = true;
  readyState = "live";
  contentHint = "";
  label: string;
  constructor(public kind: "audio" | "video", public id = `${kind}-${Math.random()}`) {
    this.label = id;
  }
  stop() {
    this.readyState = "ended";
  }
}

class FakeMediaStream {
  private tracks: FakeMediaStreamTrack[];
  constructor(tracks: FakeMediaStreamTrack[] = []) {
    this.tracks = [...tracks];
  }
  addTrack(track: FakeMediaStreamTrack) {
    this.tracks.push(track);
  }
  removeTrack(track: FakeMediaStreamTrack) {
    this.tracks = this.tracks.filter((item) => item !== track);
  }
  getTracks() {
    return [...this.tracks];
  }
  getAudioTracks() {
    return this.tracks.filter((track) => track.kind === "audio");
  }
  getVideoTracks() {
    return this.tracks.filter((track) => track.kind === "video");
  }
}

const sdkDefaultAudioConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  channelCount: 1,
  sampleRate: 48000
};

const sdkRawVoiceTestAudioConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1,
  sampleRate: 48000
};

const testAppMetadata = {
  composition: {
    actions: [
      { name: "channelCreate", type: "channel.create", authorize: { roles: ["admin"] } },
      { name: "channelRename", type: "channel.rename", authorize: { roles: ["moderator", "admin"] } },
      { name: "channelArchive", type: "channel.archive", authorize: { roles: ["moderator", "admin"] } },
      { name: "approveJoinRequest", type: "join.approve", authorize: { roles: ["admin"] } },
      { name: "banMember", type: "member.ban", authorize: { roles: ["admin"] } },
      { name: "denyJoinRequest", type: "join.deny", authorize: { roles: ["admin"] } },
      { name: "disableInvite", type: "invite.disable", authorize: { roles: ["admin"] } },
      { name: "mediaRoomCreateScoped", type: "media.room.create.v2", authorize: { roles: ["moderator"] } },
      { name: "mediaRoomUpdate", type: "media.room.update", authorize: { roles: ["moderator", "admin"] } },
      { name: "messagePin", type: "message.pin", authorize: { roles: ["moderator"] } },
      { name: "messageUnpin", type: "message.unpin", authorize: { roles: ["moderator"] } },
      { name: "messageReact", type: "message.react", authorize: { roles: ["guest", "member"] } },
      { name: "directMessageReact", type: "dm.react", authorize: { roles: ["member"] } },
      { name: "directMessageSend", type: "dm.message", authorize: { roles: ["member"] } },
      { name: "messageSend", type: "message.send", authorize: { roles: ["guest", "member"] } },
      { name: "messageReply", type: "message.reply", authorize: { roles: ["guest", "member"] } },
      { name: "moderateMember", type: "member.moderate", authorize: { roles: ["admin"] } },
      { name: "removeInvite", type: "invite.remove", authorize: { roles: ["admin"] } },
      { name: "updateMemberCall", type: "member.call.update", authorize: { roles: ["member"] } },
      { name: "unbanMember", type: "member.unban", authorize: { roles: ["admin"] } },
      { name: "roleCreate", type: "access.role.define", authorize: { roles: ["admin"] } },
      { name: "memberRoleAssign", type: "access.role.assign", authorize: { roles: ["admin"] } },
      { name: "memberRoleUnassign", type: "access.role.unassign", authorize: { roles: ["admin"] } },
      { name: "scopeMemberOverrideSet", type: "scope.member.override.set", authorize: { roles: ["admin"] } },
      { name: "scopeParentSet", type: "scope.parent.set", authorize: { roles: ["admin"] } },
      { name: "scopeParentRemove", type: "scope.parent.remove", authorize: { roles: ["admin"] } }
    ]
  }
};

let callSignalSequence = 0;

/** The room lists Alice for Bob. A call accepts a request only from the key that the room lists for the sender. */
function listAliceFor(bob: MeshRoomCallController, alice: MeshRoomCallController) {
  bob.setParticipants([{
    clientId: "alice",
    roomId: "media1",
    name: "Alice",
    avatar: "A",
    peerId: "peer-alice",
    peerAddress: "peerjs:peer-alice",
    callPubkey: alice.callPubkey(),
    media: { audio: true, video: false }
  }]);
}

function boundCallSignal(sourceClientId: string, targetClientId: string, signal: any) {
  const identity = loadCallIdentityForProfile({ roomId: "chat", profile: { id: sourceClientId } });
  const createdAt = Date.now();
  const sourceClaim = {
    kind: "mtn.member-key-claim",
    type: "mtn/member-key/v1",
    version: 1,
    scheme: "mtn.device-signing.v1",
    alg: "nostr-secp256k1",
    roomId: "chat",
    memberId: sourceClientId,
    deviceId: `device-${sourceClientId}`,
    keyId: `key-${sourceClientId}`,
    rootPublicKey: "1".repeat(64),
    publicKey: "2".repeat(64),
    callPublicKey: identity.pubkey,
    publicKeyFingerprint: `sha256:${"3".repeat(64)}`,
    encryptionAlg: "x25519",
    encryptionKeyId: `encryption-${sourceClientId}`,
    encryptionPublicKey: `encryption-public-${sourceClientId}`,
    createdAt,
    rootProof: { alg: "nostr-secp256k1", eventId: "4".repeat(64), sig: "5".repeat(128), createdAt: Math.floor(createdAt / 1000) },
    proof: { alg: "nostr-secp256k1", eventId: "6".repeat(64), sig: "7".repeat(128), createdAt: Math.floor(createdAt / 1000) }
  } as const;
  const envelope = {
    signalingVersion: 2 as const,
    signalId: (++callSignalSequence).toString(16).padStart(32, "0"),
    sourceDeviceId: sourceClaim.deviceId,
    targetClientId,
    createdAt,
    expiresAt: createdAt + 45_000
  };
  return {
    type: "client/peer-signal",
    protocol: 1,
    roomId: "chat",
    sourceClientId,
    ...envelope,
    signal,
    sourceClaim,
    auth: signBoundCallSignal({
      ...envelope,
      roomId: "chat",
      sourceClientId,
      sourceClaim,
      signal,
      identity
    })
  };
}

function installTestScope(
  initialState: ChatState = state,
  actor = { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" },
  sendOperation: ReturnType<typeof vi.fn> = vi.fn(async (operation) => ({ ok: true, state: initialState, operation })),
  hostOverrides: Record<string, unknown> = {}
) {
  resetForTests();
  let socialState: SocialState = { ownerId: actor.memberId, policy: "everyone", contacts: [], requests: [], conversations: [], syncPending: false };
  const socialListeners = new Set<(value: SocialState) => void>();
  const sendRoomOperation = vi.fn(async (operation) => {
    if (operation.type === "read.tag.set" || operation.schemaAction === "read.tag.set") {
      return { ok: true, operation };
    }
    return sendOperation(operation);
  });
  installAppScope({
    appId: "gg.mtn.mosh",
    appName: "Mosh",
    metadata: testAppMetadata,
    host: {
      mode: "injected",
      appMetadata: testAppMetadata,
      getAppMetadata: () => testAppMetadata,
      getState: vi.fn(async () => initialState),
      getSocialState: async () => socialState,
      subscribeSocialState(listener: (value: SocialState) => void) {
        socialListeners.add(listener);
        return () => socialListeners.delete(listener);
      },
      async updateSocialContact(memberId: string, patch: ContactPatch) {
        const existing = socialState.contacts.find(contact => contact.memberIds.chat === memberId);
        const publicKey = (memberId === "lee" ? "a" : "b").repeat(64);
        const next = {
          id: publicKey, rootPublicKey: publicKey, memberIds: { chat: memberId }, displayName: initialState.members?.[memberId]?.displayName || memberId,
          blocked: false, ignored: false, relationship: "none" as const, privacyAt: 1, privacyRevision: "1", relationshipAt: 1, relationshipRevision: "1", updatedAt: 1,
          ...existing, ...patch, nickname: patch.nickname === null ? undefined : patch.nickname ?? existing?.nickname, note: patch.note === null ? undefined : patch.note ?? existing?.note
        };
        socialState = { ...socialState, contacts: [...socialState.contacts.filter(contact => contact.id !== next.id), next] };
        socialListeners.forEach(listener => listener(socialState));
        return socialState;
      },
      sendOperation: sendRoomOperation,
      getCallPublicKey: () => loadCallIdentityForProfile({ roomId: "chat", profile: { id: actor.memberId } }).pubkey,
      reserveDirectThread: vi.fn(async ({ userIds, topicKey }: { userIds: string[]; topicKey?: string }) => ({
        threadId: `reserved-${userIds.join("-")}${topicKey ? `-${topicKey}` : ""}`,
        userIds,
        ...(topicKey ? { topicKey } : {})
      })),
      ...hostOverrides
    } as any,
    initialState,
    actor,
    envelope: { room: { id: "chat", name: "Chat" }, actor }
  });
  return sendRoomOperation;
}

const fakeMediaRecorders: FakeMediaRecorder[] = [];

class FakeMediaRecorder {
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;
  onstop: (() => void) | null = null;
  state: RecordingState = "inactive";
  mimeType = "audio/webm";

  constructor(public stream: MediaStream) {
    fakeMediaRecorders.push(this);
  }

  start() {
    this.state = "recording";
  }

  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["voice-test"], { type: this.mimeType }) });
    this.onstop?.();
  }
}

class FakeAudioNode {
  connect(_node: unknown) {
    return _node;
  }
  disconnect() {
    return undefined;
  }
}

class FakeAudioBufferSourceNode extends FakeAudioNode {
  buffer: unknown;
  loop = false;
  started = false;
  stopped = false;
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

class FakeMediaStreamAudioDestinationNode extends FakeAudioNode {
  stream = new FakeMediaStream([new FakeMediaStreamTrack("audio", "processed-playback")]);
}

class FakeAudioContext {
  currentTime = 0;
  state: AudioContextState = "running";
  decodeAudioData(data: ArrayBuffer, success?: DecodeSuccessCallback) {
    const buffer = { duration: Math.max(0.01, data.byteLength / 48000) } as AudioBuffer;
    if (success) {
      success(buffer);
      return undefined as unknown as Promise<AudioBuffer>;
    }
    return Promise.resolve(buffer);
  }
  createBufferSource() {
    return new FakeAudioBufferSourceNode();
  }
  createMediaStreamDestination() {
    return new FakeMediaStreamAudioDestinationNode();
  }
  createMediaStreamSource(stream: MediaStream) {
    const node = new FakeAudioNode() as FakeAudioNode & { stream: MediaStream };
    node.stream = stream;
    return node;
  }
  createGain() {
    const gain = {
      value: 1,
      cancelScheduledValues: vi.fn(),
      setTargetAtTime: vi.fn((value: number) => {
        gain.value = value;
        return value;
      })
    };
    return Object.assign(new FakeAudioNode(), { gain });
  }
  createAnalyser() {
    return Object.assign(new FakeAudioNode(), {
      fftSize: 0,
      smoothingTimeConstant: 0,
      frequencyBinCount: 32,
      getByteTimeDomainData: (samples: Uint8Array) => samples.fill(128)
    });
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
}

function installMediaCapture() {
  vi.stubGlobal("MediaStream", FakeMediaStream);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("webkitAudioContext", FakeAudioContext);
  fakeMediaRecorders.length = 0;
  vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
  Object.defineProperty(window.URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:voice-test") });
  Object.defineProperty(window.URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  vi.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(window.HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) => new FakeMediaStream(
    constraints.video ? [new FakeMediaStreamTrack("video")] : [new FakeMediaStreamTrack("audio")]
  ));
  const getDisplayMedia = vi.fn(async () => new FakeMediaStream([new FakeMediaStreamTrack("video", "screen")]));
  Object.defineProperty(window.navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia, getDisplayMedia }
  });
  return getUserMedia;
}

function renderChat(
  sendOperation?: ReturnType<typeof vi.fn>,
  initialState: ChatState = state,
  actor = { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" },
  hostOverrides: Record<string, unknown> = {}
) {
  window.localStorage.removeItem("mtn:notification-read-state");
  const sender = sendOperation || vi.fn(async (operation) => ({ ok: true, state: initialState, operation }));
  installTestScope(initialState, actor, sender, hostOverrides);
  return { ...render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor }} />), sendOperation: sender };
}

function sidebarVoiceControls() {
  return within(screen.getByRole("complementary", { name: "Room navigation" })).getByLabelText("Voice controls");
}

async function memberRailAvatar(name: string, label: string) {
  const memberRow = await screen.findByRole("button", { name: label });
  return within(memberRow).queryByLabelText(`${name} avatar`)
    || within(memberRow).getByLabelText(`${label} avatar`);
}

function manageTab(dialog: HTMLElement, label: string) {
  const text = label === "Voice" ? "Voice channels" : label;
  return within(dialog).getByRole("button", { name: new RegExp(`^${text}(?:\\s*\\d+)?$`) });
}

function stateWithMessage(body: string): ChatState {
  return {
    ...state,
    messages: {
      ...state.messages,
      m1: { ...state.messages.m1, body }
    }
  };
}

describe("ChatApp", () => {
  beforeEach(() => {
    window.localStorage.clear();
    installTestScope();
  });

  afterEach(() => {
    resetForTests();
  });

  it("matches direct call presence to exact one-to-one and group DM threads", () => {
    const pairThread = directCallThreadForMembers("alice", ["alice", "lee"]);
    const groupThread = directCallThreadForMembers("alice", ["alice", "lee", "mina"]);

    expect(pairThread).toBeTruthy();
    expect(groupThread).toBeTruthy();
    expect(directCallMatchesThread(pairThread!, "alice", ["alice", "lee"])).toBe(true);
    expect(directCallMatchesThread(pairThread!, "alice", ["alice", "lee", "mina"])).toBe(false);
    expect(directCallMatchesThread(groupThread!, "alice", ["alice", "lee", "mina"])).toBe(true);
  });

  it("does not render the direct call room before the callee accepts", () => {
    expect(directCallCanRenderRoom("idle")).toBe(false);
    expect(directCallCanRenderRoom("incoming")).toBe(false);
    expect(directCallCanRenderRoom("outgoing")).toBe(true);
    expect(directCallCanRenderRoom("contacting")).toBe(true);
    expect(directCallCanRenderRoom("ringing")).toBe(true);
    expect(directCallCanRenderRoom("answering")).toBe(true);
    expect(directCallCanRenderRoom("connecting")).toBe(true);
    expect(directCallCanRenderRoom("connected")).toBe(true);
    expect(directCallPresenceLabel("contacting")).toBe("Calling");
    expect(directCallPresenceLabel("ringing")).toBe("Calling");
    expect(directCallPresenceLabel("answering")).toBe("Connecting");
    expect(directCallPresenceLabel("connected", true)).toBe("On hold");
  });

  it("filters direct messages by the default lane or a topic regex", () => {
    const dmState: ChatState = {
      ...state,
      directThreads: {
        ...state.directThreads,
        dm_groups_launch: { id: "dm_groups_launch", userIds: ["alice", "lee"], topicKey: "groups.launch" }
      },
      directMessages: {
        ...state.directMessages,
        dm_msg_group: { id: "dm_msg_group", threadId: "dm_groups_launch", body: "Group note", authorId: "lee", reactions: {}, createdAt: 3 }
      }
    };

    expect(getDirectMessageThreads(dmState).map((group) => group.thread.id)).toEqual(["dm_alice__lee"]);
    expect(getDirectMessageThreads(dmState, /^groups\./).map((group) => group.thread.id)).toEqual(["dm_groups_launch"]);
  });

  it("does not send metadata-only direct messages to the message renderer", async () => {
    const malformedState = {
      ...state,
      directMessages: {
        pending: { id: "pending", threadId: "dm_alice__lee", authorId: "lee", createdAt: 3 }
      }
    } as ChatState;
    expect(getResolvedDirectMessageThreads(malformedState as any)).toEqual([]);
    installTestScope(malformedState);

    expect(() => render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />)).not.toThrow();
    expect(await screen.findByRole("button", { name: "#general" })).toBeInTheDocument();
    expect(screen.queryByText("pending")).not.toBeInTheDocument();
  });

  it("renders a real backend-connected team chat surface", async () => {
    renderChat();
    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Mosh/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Channels" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Text Channels" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Voice Channels" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "#general" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join Launch Room" })).toBeInTheDocument();
    expect(screen.queryByText(/joined ·/)).not.toBeInTheDocument();
    expect(screen.queryByText("No one joined")).not.toBeInTheDocument();
    const dmRow = screen.getByRole("button", { name: "Lee, 1 unread DM" });
    expect(dmRow).toBeInTheDocument();
    expect(within(dmRow).getByLabelText("Lee avatar")).toBeInTheDocument();
    expect(screen.getByText("Online —")).toBeInTheDocument();
  });

  it("opens launch home rooms from SDK mount options without exposing room data in callbacks", async () => {
    const openRoom = vi.fn();
    installTestScope();
    const { container } = render(
      <ChatApp
        envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }}
        home={{
          apps: [{
            id: "gg.mtn.mosh",
            name: "Mosh",
            rooms: [{ id: "ops", name: "Ops Room", notificationCount: 7 }]
          }]
        }}
        openRoom={openRoom}
      />
    );

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    const launchHome = container.querySelector("mtn-home");
    const shadow = launchHome?.shadowRoot;
    if (!shadow) throw new Error("Expected mtn-home shadow root");
    expect(launchHome?.innerHTML).toContain("0 0 24 18");

    fireEvent.click(shadow.querySelector("button") as HTMLButtonElement);
    expect(shadow.textContent).toContain("Mosh");
    expect(shadow.textContent).toContain("Ops Room");
    expect(shadow.textContent).toContain("7");

    fireEvent.click(shadow.querySelector("[role='menuitem']") as HTMLButtonElement);
    expect(openRoom).toHaveBeenCalledWith({ appId: "gg.mtn.mosh", roomId: "ops" });
  });

  it("uses the installed Matterhorn app scope", async () => {
    const sender = vi.fn(async (operation) => ({ ok: true, state, operation }));
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, sender);

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect((window as any).MTN_CHORD_HOST).toBeUndefined();
    expect((window as any).MTN_HOST).toBeUndefined();
  });

  it("renders connected voice members without channel metadata", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const voiceTokens = [{
      id: "voice_tiret",
      kind: "media-room.join",
      scope: "media1",
      ownerId: "tiret",
      ownerName: "tiret_bas",
      clientId: "client_tiret",
      payload: { avatar: "T" },
      updatedAt: 1,
      expiresAt: Date.now() + 1000
    }];
    renderChat(undefined, state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, {
      getMediaPeer: vi.fn(() => undefined),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => () => undefined),
      getEphemeralTokens: vi.fn(() => voiceTokens),
      subscribeEphemeralTokens: vi.fn((listener: (tokens: typeof voiceTokens) => void) => {
        listener(voiceTokens);
        return () => undefined;
      })
    });

    expect(await screen.findByRole("button", { name: "Join Launch Room" })).toBeInTheDocument();
    expect(screen.queryByText(/camera allowed/)).not.toBeInTheDocument();
    expect(screen.queryByText(/can join/)).not.toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    const memberList = screen.getByRole("list", { name: "Connected users in Launch Room" });
    const voiceAvatar = within(memberList).getByLabelText("tiret_bas avatar");
    expect(voiceAvatar).toBeInTheDocument();
    expect(within(memberList).getByText("tiret_bas")).toBeInTheDocument();

    fireEvent.contextMenu(voiceAvatar, { clientX: 80, clientY: 90 });
    expect(await screen.findByRole("menuitem", { name: "Send DM" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Mute for me" }));

    fireEvent.contextMenu(voiceAvatar, { clientX: 80, clientY: 90 });
    expect(await screen.findByRole("menuitem", { name: "Unmute for me" })).toBeInTheDocument();
  });

  it("adds text and voice channels from their sidebar group plus buttons", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    await user.click(await screen.findByRole("button", { name: "Manage" }));
    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    await user.click(manageTab(manageDialog, "Channels"));
    await user.click(within(manageDialog).getByRole("button", { name: "New channel" }));
    await user.type(await screen.findByLabelText("Channel name"), "launch");
    await user.click(screen.getAllByRole("button", { name: "Create channel" }).at(-1)!);
    await user.click(manageTab(manageDialog, "Voice"));
    await user.click(within(manageDialog).getByRole("button", { name: "New voice channel" }));
    await user.type(await screen.findByLabelText("Voice channel name"), "Standup");
    await user.click(screen.getByRole("button", { name: "Create voice channel" }));

    await waitFor(() => expect(sent).toHaveLength(4));
    expect(sent[0]).toMatchObject({ type: "channelCreate", schemaAction: "channelCreate", payload: { name: "launch" } });
    expect(sent[0].payload).not.toHaveProperty("group");
    expect(sent[1]).toMatchObject({ schemaAction: "scopeParentSet", payload: { scopeType: "media-room", parentScopeType: "category", parentScopeId: "voice-rooms" } });
    expect(sent[2]).toMatchObject({ type: "mediaRoomCreateScoped", schemaAction: "mediaRoomCreateScoped", payload: { name: "Standup", allowsVideo: true, parentScopeType: "category", parentScopeId: "voice-rooms" } });
    expect(sent[3]).toMatchObject({ schemaAction: "voiceRoomPlacementCreate", payload: { categoryId: "voice-rooms", position: 1 } });
  });

  it("collapses text and voice channel groups", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const groupedState: ChatState = {
      ...state,
      channels: [{ id: "general", name: "general", topic: "Room coordination", categoryId: "general", position: 0 }],
      rooms: [{ id: "media1", name: "Launch Room", allowsVideo: true, participants: {} }]
    };
    renderChat(undefined, groupedState);

    expect(await screen.findByRole("button", { name: "#general" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join Launch Room" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "General" }));
    expect(screen.queryByRole("button", { name: "#general" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Voice Rooms" }));
    expect(screen.queryByRole("button", { name: "Join Launch Room" })).not.toBeInTheDocument();
  });

  it("renders provider embed URLs as inline players", () => {
    const { container } = render(
      <MarkdownMessage body={"Watch https://youtu.be/dQw4w9WgXcQ\n\nListen https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"} />
    );

    const frames = container.querySelectorAll("iframe.embed-frame");
    expect(frames).toHaveLength(2);
    expect(frames[0]).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(frames[1]).toHaveAttribute("src", "https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC");
    expect(container.querySelector(".embed-thumb")).not.toBeInTheDocument();
    expect(container.querySelector(".embed-caption")).not.toBeInTheDocument();
    expect(container.querySelector(".embed-provider-tab")).not.toBeInTheDocument();
    expect(Array.from(container.querySelectorAll(".embed-link-provider")).map((tab) => tab.textContent)).toEqual(["YouTube", "Spotify"]);
    expect(frames[1].closest(".message-embed")).toHaveClass("message-embed-spotify");
    expect(screen.getByRole("button", { name: "View YouTube video fullscreen" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Spotify .* fullscreen/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Open YouTube video/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "https://youtu.be/dQw4w9WgXcQ" })).toHaveAttribute("href", "https://youtu.be/dQw4w9WgXcQ");
  });

  it("opens eligible embeds in a shrouded fullscreen dialog", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      <MarkdownMessage
        body={[
          "Watch https://youtu.be/dQw4w9WgXcQ",
          "Spec https://drive.google.com/file/d/abc123/view",
          "Listen https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"
        ].join("\n\n")}
      />
    );

    const youtubeButton = screen.getByRole("button", { name: "View YouTube video fullscreen" });
    const driveButton = screen.getByRole("button", { name: "View Google Drive file fullscreen" });
    expect(screen.queryByRole("button", { name: /Spotify .* fullscreen/i })).not.toBeInTheDocument();

    await user.click(youtubeButton);
    const youtubeDialog = screen.getByRole("dialog", { name: "Fullscreen YouTube video" });
    expect(within(youtubeDialog).getByTitle("YouTube video")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(within(youtubeDialog).queryByRole("link", { name: "Open YouTube video" })).not.toBeInTheDocument();
    await user.click(within(youtubeDialog).getByRole("button", { name: "Close YouTube video fullscreen" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Fullscreen YouTube video" })).not.toBeInTheDocument());

    await user.click(driveButton);
    const driveDialog = screen.getByRole("dialog", { name: "Fullscreen Google Drive file" });
    expect(within(driveDialog).getByTitle("Google Drive file")).toHaveAttribute("src", "https://drive.google.com/file/d/abc123/preview");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Fullscreen Google Drive file" })).not.toBeInTheDocument());
  });

  it("renders direct media URLs with native inline controls", () => {
    const { container } = render(
      <MarkdownMessage body={"Image https://cdn.example.test/photo.webp\n\nMovie https://cdn.example.test/movie.mp4\n\nAudio https://cdn.example.test/audio.mp3"} />
    );

    expect(container.querySelectorAll(".message-embed-inline")).toHaveLength(3);
    expect(container.querySelector("img.embed-media")).toHaveAttribute("src", "https://cdn.example.test/photo.webp");
    expect(container.querySelector("video.embed-media")).toHaveAttribute("src", "https://cdn.example.test/movie.mp4");
    expect(container.querySelector("audio.embed-audio")).toHaveAttribute("src", "https://cdn.example.test/audio.mp3");
  });

  it("renders a single emoji-only message with large emoji styling", () => {
    const { rerender } = render(<MarkdownMessage body=" 😀 " />);

    expect(screen.getByText("😀")).toHaveClass("message-body-emoji");

    rerender(<MarkdownMessage body="😀 launch" />);
    expect(screen.getByText("😀 launch")).not.toHaveClass("message-body-emoji");
  });

  it("groups offline members outside the online count", async () => {
    renderChat(undefined, {
      ...state,
      presence: {
        ...state.presence,
        lee: { memberId: "lee", name: "Lee", status: "online", activity: "available", updatedAt: 1, visible: false }
      }
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByText("Online —")).toBeInTheDocument();
    expect(screen.getByText("Offline —")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lee, offline" })).toBeInTheDocument();
  });

  it("renders the current actor when runtime state omits room members", async () => {
    renderChat(undefined, {
      ...state,
      members: undefined as unknown as ChatState["members"],
      presence: {}
    }, {
      memberId: "guest_7418786f86302cc5630b166c",
      deviceId: "dev_guest",
      role: "guest",
      displayName: "Guest"
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByText("Online —")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guest (you)" })).toBeInTheDocument();
  });

  it("does not restart state loading when default launch metadata is used", async () => {
    const currentReadState: ChatState = {
      ...state,
      members: {
        ...state.members,
        alice: { ...state.members.alice, readTags: { "channel:general": { messageId: "m1", operationId: "m1" } } }
      }
    };
    const getState = vi.fn(async () => currentReadState);
    installTestScope(currentReadState, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state: currentReadState, operation })), { getState });

    render(<ChatApp />);

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(getState).toHaveBeenCalledTimes(1);
  });

  it("keeps the subscription snapshot when initial getState resolves later", async () => {
    const subscribedState: ChatState = {
      ...stateWithMessage("Subscription snapshot"),
      members: {
        ...state.members,
        alice: { ...state.members.alice, readTags: { "channel:general": { messageId: "m1", operationId: "m1" } } }
      }
    };
    const staleState = stateWithMessage("Stale getState snapshot");
    let resolveGetState: ((value: ChatState) => void) | undefined;
    const getState = vi.fn(() => new Promise<ChatState>((resolve) => {
      resolveGetState = resolve;
    }));
    installTestScope(subscribedState, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state: subscribedState, operation })), {
      getState,
      subscribe(listener: (next: ChatState) => void) {
        listener(subscribedState);
        return vi.fn();
      }
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);

    expect(await screen.findByText("Subscription snapshot")).toBeInTheDocument();
    await waitFor(() => expect(getState).toHaveBeenCalledTimes(1));
    await act(async () => {
      resolveGetState?.(staleState);
      await Promise.resolve();
    });

    expect(screen.getByText("Subscription snapshot")).toBeInTheDocument();
    expect(screen.queryByText("Stale getState snapshot")).not.toBeInTheDocument();
  });

  it("updates direct-message unread counts from room subscription pushes", async () => {
    const dmListeners: Array<(groups: any[]) => void> = [];
    const firstGroup = { thread: state.directThreads.dm_alice__lee, messages: [state.directMessages.dm_msg_1], unreadCount: 1, firstUnreadMessageId: "dm_msg_1" };
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state, operation })), {
      getDMs: () => [firstGroup],
      subscribeDMs(listener: (groups: any[]) => void) {
        dmListeners.push(listener);
        return vi.fn();
      }
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);

    expect(await screen.findByRole("button", { name: "Lee, 1 unread DM" })).toBeInTheDocument();

    await act(async () => {
      const secondMessage = { id: "dm_msg_2", threadId: "dm_alice__lee", body: "Second private hello", authorName: "Lee", authorId: "lee", reactions: {}, createdAt: 3 };
      for (const listener of dmListeners) listener([{ ...firstGroup, messages: [...firstGroup.messages, secondMessage], unreadCount: 2 }]);
    });

    expect(await screen.findByRole("button", { name: "Lee, 2 unread DMs" })).toBeInTheDocument();
  });

  it("reorders channels when a live pin state subscription pushes without remounting", async () => {
    const subscriptionListeners: Array<(next: ChatState) => void> = [];
    const initialState: ChatState = {
      ...state,
      categories: [...state.categories],
      channels: [
        ...state.channels,
        { id: "random", name: "random", topic: "Loose notes", categoryId: "general", position: 1 }
      ],
      pinnedChannels: [],
      members: {
        ...state.members,
        alice: { ...state.members.alice, readTags: { "channel:general": { messageId: "m1", operationId: "m1" } } }
      }
    };
    let latestState = initialState;
    installTestScope(initialState, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state: latestState, operation })), {
      getState: () => latestState,
      subscribe(listener: (next: ChatState) => void) {
        subscriptionListeners.push(listener);
        return vi.fn();
      }
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);

    const channelButtons = () => within(screen.getByRole("complementary", { name: "Room navigation" }))
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-label")?.startsWith("#"));
    await waitFor(() => expect(channelButtons().map((button) => button.getAttribute("aria-label"))).toEqual(["#general", "#random"]));
    const generalButton = channelButtons()[0];

    await act(async () => {
      const nextState = {
        ...initialState,
        pinnedChannels: [{ id: "channel:random", channelId: "random", channelKind: "channel", pinnedAt: 4, pinnedBy: "alice", archivedAt: null }]
      };
      latestState = nextState;
      for (const listener of subscriptionListeners) listener(nextState);
    });

    await waitFor(() => expect(channelButtons().map((button) => button.getAttribute("aria-label"))).toEqual(["#random", "#general"]));
    expect(channelButtons()[1]).toBe(generalButton);
  });

  it("uses launcher direct groups for persisted direct-message read cursors", async () => {
    const rawState = { ...state };
    const thread = state.directThreads.dm_alice__lee;
    const message = state.directMessages.dm_msg_1;
    const getDMs = vi.fn(() => [{ thread, messages: [message], unreadCount: 1, firstUnreadMessageId: message.id }]);
    let journal = {
      revision: 1,
      value: {
        kind: "mtn.notification-journal.v1",
        version: 1,
        roomId: "chat",
        ownerId: "alice",
        updatedAt: 2,
        deliveries: [],
        receipts: [],
        inbox: [],
        read: {
          "direct.thread:dm_alice__lee": {
            cursor: { createdAt: 2, operationId: "dm_msg_1" },
            readAt: 2,
            source: "manual"
          }
        },
        productions: []
      }
    };
    const getNotificationJournal = vi.fn(() => journal);
    const compareAndSwapNotificationJournal = vi.fn(async (revision: number, next: typeof journal.value) => {
      if (revision !== journal.revision) return { ok: false, revision: journal.revision };
      journal = { revision: revision + 1, value: next };
      return { ok: true, revision: journal.revision };
    });
    installTestScope(rawState, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state: rawState, operation })), {
      getDMs,
      getNotificationJournal,
      compareAndSwapNotificationJournal
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);

    await waitFor(() => expect(getDMs).toHaveBeenCalled());
    expect(await screen.findByRole("button", { name: "Lee" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument();
  });

  it("marks launcher-provided initial state as connected immediately", () => {
    render(<ChatApp
      envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }}
      initialState={state}
    />);

    expect(screen.getByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("injects styles through the launcher mount path", async () => {
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" });
    const target = document.createElement("div");
    document.body.appendChild(target);
    let unmount = () => {};
    await act(async () => {
      unmount = mountChat(target, { envelope: { room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } } });
    });

    try {
      expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: /Mosh/ })).toBeInTheDocument();
      const injectedStyles = document.getElementById("mtn-mosh-styles")?.textContent || "";
      expect(injectedStyles).toContain(":root");
      expect(injectedStyles).toContain(".message-body");
    } finally {
      await act(async () => unmount());
      target.remove();
    }
  });

  it("commits channel, message, and status operations without storing voice join in app state", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const { sendOperation } = renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    await user.click(await screen.findByRole("button", { name: "Manage" }));
    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    await user.click(manageTab(manageDialog, "Channels"));
    await user.click(within(manageDialog).getByRole("button", { name: "New channel" }));
    const createChannelDialog = screen.getByRole("dialog", { name: "Create channel" });
    await user.type(within(createChannelDialog).getByLabelText("Channel name"), "launch");
    await user.click(screen.getAllByRole("button", { name: "Create channel" }).at(-1)!);
    await user.click(within(manageDialog).getByRole("button", { name: "Close management" }));
    await user.type(screen.getByLabelText("Message # general"), "Ship it");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    await user.click(screen.getByRole("button", { name: "Join Launch Room" }));
    expect(screen.queryByLabelText("Voice controls")).not.toBeInTheDocument();
    expect(await screen.findByText("Voice media bridge is unavailable.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open status menu" }));
    await user.click(screen.getByRole("menuitem", { name: "Set busy" }));

    await waitFor(() => expect(sendOperation).toHaveBeenCalledTimes(3));
    expect(sent.map((op) => op.schemaAction)).toEqual(["channelCreate", "messageSend", "presenceUpdate"]);
  });

  it("drives the admin control panel through member, invite, and join actions", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const adminState = {
      ...state,
      guests: {
        banned: { memberId: "banned", bannedAt: 2, chatDisabled: true }
      },
      members: {
        ...state.members,
        banned: { id: "banned", memberId: "banned", displayName: "Banned User", role: "member" }
      },
      presence: {
        ...state.presence,
        guest: { memberId: "guest", name: "Presence Guest", status: "online", activity: "guest", updatedAt: 2 }
      },
      publicInvites: [
        { id: "invite_active", status: "active" },
        { id: "invite_disabled", status: "disabled" }
      ],
      joinRequests: {
        join_pending: { id: "join_pending", inviteId: "invite_active", profile: { name: "Pending User" }, status: "pending" }
      }
    } as ChatState;
    const banMember = vi.fn(async () => ({ ok: true }));
    const restoreMember = vi.fn(async () => ({ ok: true }));
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: adminState, operation }; }), adminState,
      { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, { management: { banMember, restoreMember } });

    await user.click(await screen.findByRole("button", { name: "Manage" }));
    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    await user.click(within(manageDialog).getByRole("button", { name: "Admin" }));

    const leeRow = within(manageDialog).getAllByTestId("admin-member-row").find((row) => within(row).queryByText("Lee"));
    const bannedRow = within(manageDialog).getAllByTestId("admin-member-row").find((row) => within(row).queryByText("Banned User"));
    expect(within(manageDialog).getByText("Presence Guest", { exact: true })).toBeInTheDocument();
    if (!leeRow || !bannedRow) throw new Error("Expected admin member rows");

    await user.click(within(leeRow).getByRole("button", { name: "Mute chat" }));
    await user.click(within(leeRow).getByRole("button", { name: "Lock profile" }));
    await user.click(within(leeRow).getByRole("button", { name: "Ban" }));
    await user.click(within(bannedRow).getByRole("button", { name: "Unban" }));
    await user.click(within(manageDialog).getByRole("button", { name: "Disable" }));
    await user.click(within(manageDialog).getByRole("button", { name: "Remove" }));
    await user.click(within(manageDialog).getByRole("button", { name: "Approve" }));
    await user.click(within(manageDialog).getByRole("button", { name: "Deny" }));

    await waitFor(() => expect(sent).toHaveLength(8));
    expect(banMember).toHaveBeenCalledWith("lee", undefined);
    expect(restoreMember).toHaveBeenCalledWith("banned", undefined);
    expect(sent.map((op) => op.schemaAction)).toEqual([
      "moderateMember",
      "moderateMember",
      "banMember",
      "unbanMember",
      "disableInvite",
      "removeInvite",
      "approveJoinRequest",
      "denyJoinRequest"
    ]);
    expect(sent[0]).toMatchObject({ payload: { memberId: "lee", chatDisabled: true } });
    expect(sent[1]).toMatchObject({ payload: { memberId: "lee", nameLocked: true } });
    expect(sent[2]).toMatchObject({ payload: { memberId: "lee" } });
    expect(sent[3]).toMatchObject({ payload: { memberId: "banned" } });
    expect(sent[4]).toMatchObject({ payload: { inviteId: "invite_active" } });
    expect(sent[5]).toMatchObject({ payload: { inviteId: "invite_disabled" } });
    expect(sent[6]).toMatchObject({ payload: { requestId: "join_pending" } });
    expect(sent[7]).toMatchObject({ payload: { requestId: "join_pending" } });
  });

  it("disables channel sending for an actor muted through admin controls", async () => {
    const sent: any[] = [];
    const mutedState = {
      ...state,
      guests: {
        alice: { memberId: "alice", chatDisabled: true }
      }
    } as ChatState;
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: mutedState, operation }; }), mutedState);

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(sent).toHaveLength(0);
  });

  it("submits channel messages with Enter and keeps Shift+Enter as a newline", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const originalScrollHeight = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, "scrollHeight");
    Object.defineProperty(window.HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get() {
        return (this as HTMLElement).textContent?.includes("Line two") ? 72 : 40;
      }
    });

    try {
      renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

      const composer = await screen.findByLabelText("Message # general");
      const sendButton = screen.getByRole("button", { name: "Send message" });
      expect(sendButton.textContent).toBe("Send");
      expect(screen.getByRole("button", { name: "Add emoji" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Insert link" }));
      await waitFor(() => expect(composer).toHaveTextContent("[link](https://)"));
      await user.clear(composer);

      await user.click(composer);
      await user.keyboard("Line one{Shift>}{Enter}{/Shift}Line two");

      expect(composer.textContent).toContain("Line one");
      expect(composer.textContent).toContain("Line two");
      expect(sent).toHaveLength(0);

      await user.keyboard("{Enter}");

      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]).toMatchObject({ type: "messageSend", schemaAction: "messageSend", payload: { channelId: "general", body: "Line one\nLine two" } });
      expect(composer).toHaveTextContent("");
    } finally {
      if (originalScrollHeight) {
        Object.defineProperty(window.HTMLElement.prototype, "scrollHeight", originalScrollHeight);
      } else {
        delete (window.HTMLElement.prototype as any).scrollHeight;
      }
    }
  });

  it("offers clickable mention suggestions and deletes a completed mention as one object", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    const composer = await screen.findByLabelText("Message # general");
    await user.type(composer, "@L");
    await user.click(await screen.findByRole("option", { name: "Lee" }));

    expect(document.querySelector(".composer-mention[data-mention-id='lee']")).toHaveTextContent("@Lee");
    expect(composer).toHaveTextContent("@Lee");

    await user.keyboard("{Backspace}");
    expect(document.querySelector(".composer-mention[data-mention-id='lee']")).toBeNull();
    expect(composer).toHaveTextContent("");

    await user.type(composer, "@L");
    await user.click(await screen.findByRole("option", { name: "Lee" }));
    await user.type(composer, "can you review this?");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      type: "messageSend",
      schemaAction: "messageSend",
      payload: {
        body: "@[lee] can you review this?"
      }
    });
    expect(sent[0].payload).not.toHaveProperty("mentionIds");
  });

  it("uses Enter and arrow keys to pick mention suggestions without submitting", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    const composer = await screen.findByLabelText("Message # general");
    await user.type(composer, "@L");
    expect(await screen.findByRole("option", { name: "Lee" })).toBeInTheDocument();
    fireEvent.keyDown(composer, { key: "Enter" });

    expect(sent).toHaveLength(0);
    expect(document.querySelector(".composer-mention[data-mention-id='lee']")).toHaveTextContent("@Lee");
    expect(composer).toHaveTextContent("@Lee");

    await user.keyboard("{Backspace}");
    await user.type(composer, "@");

    expect(await screen.findByRole("option", { name: "Lee" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("option", { name: "Alice" })).toBeNull();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "Lee" })).toHaveAttribute("aria-selected", "false");
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("option", { name: "Lee" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    expect(sent).toHaveLength(0);
    expect(document.querySelector(".composer-mention[data-mention-id='lee']")).toHaveTextContent("@Lee");
    expect(composer).toHaveTextContent("@Lee");
  });

  it("renders internal user mentions as nicknames and highlights messages mentioning the current actor", async () => {
    renderChat(undefined, {
      ...state,
      members: {
        ...state.members,
        guest_650: { id: "guest_650", memberId: "guest_650", displayName: "Guest 650", role: "member" }
      },
      messages: {
        ...state.messages,
        m1: { ...state.messages.m1, body: "Ping @[alice], @[lee], and @[guest_650]" }
      }
    });

    await screen.findByText("@Guest 650");
    const body = document.querySelector(".message-body");
    if (!body) throw new Error("Expected rendered message body");
    expect(body).toHaveTextContent("Ping @Alice, @Lee, and @Guest 650");
    expect(body.closest(".msg")).toHaveClass("mentioned");
    expect(screen.queryByText("Ping @[alice], @[lee], and @[guest_650]")).not.toBeInTheDocument();

    const leeMention = document.querySelector(".message-mention[data-member-id='lee']");
    expect(leeMention).toHaveTextContent("@Lee");
    const guestMention = document.querySelector(".message-mention[data-member-id='guest_650']");
    expect(guestMention).toHaveTextContent("@Guest 650");

    fireEvent.contextMenu(leeMention!);
    expect(await screen.findByRole("menuitem", { name: "Send DM" })).toBeInTheDocument();
    expect(within(screen.getByRole("menu")).getByText("Lee")).toBeInTheDocument();
  });

  it("keeps completed mention nicknames in the editable composer", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderChat();

    const composer = await screen.findByLabelText("Message # general");
    await user.type(composer, "@L");
    expect(await screen.findByRole("option", { name: "Lee" })).toBeInTheDocument();
    fireEvent.keyDown(composer, { key: "Enter" });

    expect(document.querySelector(".composer-mention[data-mention-id='lee']")).toHaveTextContent("@Lee");
    expect(composer).toHaveTextContent("@Lee");
  });

  it("supports mention suggestions for display names with spaces while storing the member id", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }), {
      ...state,
      members: {
        ...state.members,
        guest_650: { id: "guest_650", memberId: "guest_650", displayName: "Guest 650", role: "member" }
      }
    });

    const composer = await screen.findByLabelText("Message # general");
    await user.type(composer, "@Guest 65");
    await user.click(await screen.findByRole("option", { name: "Guest 650" }));
    await user.type(composer, "what's up");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      type: "messageSend",
      schemaAction: "messageSend",
      payload: {
        body: "@[guest_650] what's up"
      }
    });
  });

  it("resolves punctuated channel mentions before dispatch", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    const composer = await screen.findByLabelText("Message # general");
    await user.type(composer, "@Lee, can you review this?");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      type: "messageSend",
      schemaAction: "messageSend",
      payload: {
        channelId: "general",
        body: "@[lee], can you review this?"
      }
    });
  });

  it("claims an SDK ephemeral token for voice join when the injected bridge supports it", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const getUserMedia = installMediaCapture();
    const mediaPeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    const sendOperation = vi.fn(async (operation) => ({ ok: true, state, operation }));
    const claimEphemeralToken = vi.fn(() => ({
      id: "voice-token",
      update: vi.fn(),
      release: vi.fn(),
      token: vi.fn()
    }));
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, sendOperation, {
      getMediaPeer: vi.fn(() => mediaPeer),
      getMediaPeerAddress: vi.fn(() => "peerjs:peer-alice"),
      getRelaySfuInfo: vi.fn(() => ({ enabled: false })),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => vi.fn()),
      claimEphemeralToken,
      getEphemeralTokens: vi.fn(() => []),
      subscribeEphemeralTokens: vi.fn(() => vi.fn())
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));

    await waitFor(() => expect(claimEphemeralToken).toHaveBeenCalled());
    expect(getUserMedia).toHaveBeenCalledWith({ audio: sdkDefaultAudioConstraints, video: false });
    expect(within(sidebarVoiceControls()).getByText("Voice connected")).toBeInTheDocument();
    expect(window.localStorage.getItem(voiceReconnectStorageKey("chat", "alice"))).toBeTruthy();
    expect(screen.queryByText("Group calling is not available on this relay.")).not.toBeInTheDocument();
    expect(claimEphemeralToken).toHaveBeenCalledWith(expect.objectContaining({
      kind: "media-room.join",
      scope: "media1",
      payload: expect.objectContaining({
        roomId: "media1",
        media: expect.objectContaining({ audio: true, video: false }),
        transport: "mesh",
        clientId: "alice",
        peerId: "peer-alice",
        peerAddress: "peerjs:peer-alice",
        callPubkey: expect.any(String)
      })
    }));
    expect(sendOperation).not.toHaveBeenCalledWith(expect.objectContaining({ schemaAction: "mediaRoomJoin" }));
  });

  it("opens the voice room participant view without restarting the active stream", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const getUserMedia = installMediaCapture();
    const mediaPeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state, operation })), {
      getMediaPeer: vi.fn(() => mediaPeer),
      getMediaPeerAddress: vi.fn(() => "peerjs:peer-alice"),
      getRelaySfuInfo: vi.fn(() => ({ enabled: false })),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => vi.fn()),
      claimEphemeralToken: vi.fn(() => ({ id: "voice-token", update: vi.fn(), release: vi.fn(), token: vi.fn() })),
      getEphemeralTokens: vi.fn(() => []),
      subscribeEphemeralTokens: vi.fn(() => vi.fn())
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));

    expect(await screen.findByRole("heading", { name: "Launch Room" })).toBeInTheDocument();
    await waitFor(() => expect(within(sidebarVoiceControls()).getByText("Voice connected")).toBeInTheDocument());
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Join Launch Room" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByRole("heading", { name: "Launch Room" })).toBeInTheDocument();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("keeps sidebar voice controls visible while viewing the joined voice room", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    installMediaCapture();
    const mediaPeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state, operation })), {
      getMediaPeer: vi.fn(() => mediaPeer),
      getMediaPeerAddress: vi.fn(() => "peerjs:peer-alice"),
      getRelaySfuInfo: vi.fn(() => ({ enabled: false })),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => vi.fn()),
      claimEphemeralToken: vi.fn(() => ({ id: "voice-token", update: vi.fn(), release: vi.fn(), token: vi.fn() })),
      getEphemeralTokens: vi.fn(() => []),
      subscribeEphemeralTokens: vi.fn(() => vi.fn())
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));

    expect(await screen.findByRole("heading", { name: "Launch Room" })).toBeInTheDocument();
    expect(within(screen.getByRole("complementary", { name: "Room navigation" })).getByLabelText("Voice controls")).toBeInTheDocument();
  });

  it("renders camera video in the selected voice room grid", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    installMediaCapture();
    const mediaPeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state, operation })), {
      getMediaPeer: vi.fn(() => mediaPeer),
      getMediaPeerAddress: vi.fn(() => "peerjs:peer-alice"),
      getRelaySfuInfo: vi.fn(() => ({ enabled: false })),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => vi.fn()),
      claimEphemeralToken: vi.fn(() => ({ id: "voice-token", update: vi.fn(), release: vi.fn(), token: vi.fn() })),
      getEphemeralTokens: vi.fn(() => []),
      subscribeEphemeralTokens: vi.fn(() => vi.fn())
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));
    await user.click(within(sidebarVoiceControls()).getByRole("button", { name: "Turn camera on" }));

    expect(await screen.findByLabelText("Your room video")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Voice controls")).queryByLabelText("Your room video")).not.toBeInTheDocument();
  });

  it("keeps the local video stream when the local voice token is in the participant list", () => {
    installMediaCapture();
    const localStream = new FakeMediaStream([new FakeMediaStreamTrack("audio"), new FakeMediaStreamTrack("video")]) as unknown as MediaStream;

    render(
      <VoiceRoomView
        actorId="alice"
        actorName="Alice"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: true }}
        room={state.rooms[0]}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: true }, localStream, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        voiceTokens={[{
          id: "voice-token",
          kind: "media-room.join",
          scope: "media1",
          ownerId: "alice",
          ownerName: "Alice",
          clientId: "alice",
          payload: { roomId: "media1", media: { audio: true, video: true } },
          updatedAt: 1,
          expiresAt: 2
        }]}
      />
    );

    expect(screen.getByLabelText("Your room video")).toBeInTheDocument();
  });

  it("merges the local member token and session client into one voice participant", () => {
    installMediaCapture();
    const localStream = new FakeMediaStream([new FakeMediaStreamTrack("audio")]) as unknown as MediaStream;

    render(
      <VoiceRoomView
        actorId="alice"
        actorName="Alice"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: false }}
        room={state.rooms[0]}
        sfu={{
          status: "connected",
          mediaRoomId: "media1",
          media: { audio: true, video: false },
          localStream,
          remoteStreams: [],
          peers: [{ clientId: "session-alice", name: "Alice", phase: "streaming" }]
        }}
        voicePreferences={defaultVoicePreferences()}
        voiceTokens={[{
          id: "voice-token",
          kind: "media-room.join",
          scope: "media1",
          ownerId: "alice",
          ownerName: "Alice",
          clientId: "session-alice",
          payload: { roomId: "media1", media: { audio: true, video: false } },
          updatedAt: 1,
          expiresAt: 2
        }]}
      />
    );

    expect(screen.getAllByLabelText("Alice participant")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Launch Room" }).nextElementSibling).toHaveTextContent(/^1 participant/);
  });

  it("shows a local screen share beside the local participant tile", () => {
    installMediaCapture();
    const cameraTrack = new FakeMediaStreamTrack("video", "camera");
    const screenTrack = new FakeMediaStreamTrack("video", "screen");
    markMediaTrackRole(cameraTrack as unknown as MediaStreamTrack, "camera");
    markMediaTrackRole(screenTrack as unknown as MediaStreamTrack, "screen");
    const localStream = new FakeMediaStream([
      new FakeMediaStreamTrack("audio"),
      screenTrack,
      cameraTrack
    ]) as unknown as MediaStream;

    render(
      <VoiceRoomView
        actorId="alice"
        actorName="Alice"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: true, screen: true }}
        room={state.rooms[0]}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: true, screen: true }, localStream, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        voiceTokens={[]}
      />
    );

    expect(screen.getByLabelText("Alice participant")).toBeInTheDocument();
    expect(screen.getByLabelText("Your room video")).toBeInTheDocument();
    expect(screen.getByLabelText("Your screen share")).toBeInTheDocument();
    expect(screen.getByText("Sharing now")).toBeInTheDocument();
    expect(((screen.getByLabelText("Your room video") as HTMLVideoElement).srcObject as MediaStream).getVideoTracks().map((track) => track.id)).toEqual(["camera"]);
    expect(((screen.getByLabelText("Your screen share") as HTMLVideoElement).srcObject as MediaStream).getVideoTracks().map((track) => track.id)).toEqual(["screen"]);
  });

  it("shows camera swap button when supported and hides screen-share controls when disabled", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const onToggleCameraSwap = vi.fn();
    installMediaCapture();
    const localStream = new FakeMediaStream([new FakeMediaStreamTrack("audio"), new FakeMediaStreamTrack("video", "camera")]) as unknown as MediaStream;

    render(
      <VoiceRoomView
        actorId="alice"
        actorName="Alice"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: true }}
        room={state.rooms[0]}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: true }, localStream, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        voiceTokens={[]}
        voiceControlCanSwapCamera
        voiceControlShowScreenShare={false}
        onToggleVoiceCameraSwap={onToggleCameraSwap}
      />
    );

    expect(screen.queryByRole("button", { name: "Share screen" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Flip camera" }));
    expect(onToggleCameraSwap).toHaveBeenCalledTimes(1);
  });

  it("shows remote screen shares as blurred previews until the user watches them", async () => {
    installMediaCapture();
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const watchScreenShare = vi.fn();
    const stopWatchingScreenShare = vi.fn();
    const cameraTrack = new FakeMediaStreamTrack("video", "camera");
    const screenTrack = new FakeMediaStreamTrack("video", "screen");
    const remoteStream = new FakeMediaStream([
      new FakeMediaStreamTrack("audio"),
      cameraTrack
    ]) as unknown as MediaStream;
    const remoteScreenStream = new FakeMediaStream([
      screenTrack
    ]) as unknown as MediaStream;
    const previewDataUrl = "data:image/jpeg;base64,cHJldmlldw==";

    render(
      <VoiceRoomView
        actorId="alice"
        actorName="Alice"
        room={state.rooms[0]}
        sfu={{
          status: "connected",
          mediaRoomId: "media1",
          media: { audio: true, video: false },
          remoteStreams: [{
            clientId: "bob",
            name: "Bob",
            avatar: "B",
            media: { audio: true, video: true, screen: true },
            mediaTracks: [{ id: "camera", index: 0, kind: "video", role: "camera" }],
            stream: remoteStream
          }],
          remoteScreenStreams: [{
            clientId: "bob",
            name: "Bob",
            avatar: "B",
            media: { audio: false, video: false, screen: true },
            stream: remoteScreenStream
          }]
        }}
        voicePreferences={defaultVoicePreferences()}
        voiceTokens={[{
          id: "voice-token-bob",
          kind: "media-room.join",
          scope: "media1",
          ownerId: "bob",
          ownerName: "Bob",
          clientId: "bob",
          payload: {
            roomId: "media1",
            media: { audio: true, video: true, screen: true },
            screenPreview: { kind: "screen-preview", dataUrl: previewDataUrl, mimeType: "image/jpeg", width: 160, height: 90, capturedAt: 1 }
          },
          updatedAt: 1,
          expiresAt: 2
        }]}
        onStopWatchingScreenShare={stopWatchingScreenShare}
        onWatchScreenShare={watchScreenShare}
      />
    );

    expect(screen.getByLabelText("Bob participant")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob room audio")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob room video")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob screen share preview")).toHaveAttribute("src", previewDataUrl);
    expect(screen.queryByLabelText("Bob screen share")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Watch Bob screen share" }));

    expect(watchScreenShare).toHaveBeenCalledWith("bob");
    expect(screen.getByLabelText("Bob participant")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob screen share")).toBeInTheDocument();
    expect(screen.queryByLabelText("Bob screen share preview")).not.toBeInTheDocument();
    expect(((screen.getByLabelText("Bob room video") as HTMLVideoElement).srcObject as MediaStream).getVideoTracks().map((track) => track.id)).toEqual(["camera"]);
    expect(((screen.getByLabelText("Bob screen share") as HTMLVideoElement).srcObject as MediaStream).getVideoTracks().map((track) => track.id)).toEqual(["screen"]);

    await user.click(screen.getByRole("button", { name: "Stop watching Bob screen share" }));

    expect(stopWatchingScreenShare).toHaveBeenCalledWith("bob");
    expect(screen.getByLabelText("Bob participant")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob screen share preview")).toBeInTheDocument();
  });

  it("uses remote media state to clear stale video tracks from participant tiles", () => {
    installMediaCapture();
    const remoteStream = new FakeMediaStream([new FakeMediaStreamTrack("audio"), new FakeMediaStreamTrack("video")]) as unknown as MediaStream;

    render(
      <VoiceRoomView
        actorId="alice"
        actorName="Alice"
        room={state.rooms[0]}
        sfu={{
          status: "connected",
          mediaRoomId: "media1",
          media: { audio: true, video: false },
          remoteStreams: [{
            clientId: "bob",
            name: "Bob",
            avatar: "B",
            media: { audio: true, video: false },
            stream: remoteStream
          }]
        }}
        voicePreferences={defaultVoicePreferences()}
        voiceTokens={[{
          id: "voice-token-bob",
          kind: "media-room.join",
          scope: "media1",
          ownerId: "bob",
          ownerName: "Bob",
          clientId: "bob",
          payload: { roomId: "media1", media: { audio: true, video: true } },
          updatedAt: 1,
          expiresAt: 2
        }]}
      />
    );

    expect(screen.queryByLabelText("Bob room video")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Bob room audio")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob participant")).toBeInTheDocument();
  });

  it("keeps voice connected when selecting a text channel", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const getUserMedia = installMediaCapture();
    const mediaPeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state, operation })), {
      getMediaPeer: vi.fn(() => mediaPeer),
      getMediaPeerAddress: vi.fn(() => "peerjs:peer-alice"),
      getRelaySfuInfo: vi.fn(() => ({ enabled: false })),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => vi.fn()),
      claimEphemeralToken: vi.fn(() => ({ id: "voice-token", update: vi.fn(), release: vi.fn(), token: vi.fn() })),
      getEphemeralTokens: vi.fn(() => []),
      subscribeEphemeralTokens: vi.fn(() => vi.fn())
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));
    await waitFor(() => expect(within(sidebarVoiceControls()).getByText("Voice connected")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "#general" }));

    expect(screen.getByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByLabelText("Voice controls")).toBeInTheDocument();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("moves the active call when selecting a different voice room", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const getUserMedia = installMediaCapture();
    const mediaPeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    const releases: Array<ReturnType<typeof vi.fn>> = [];
    const twoRoomState = {
      ...state,
      rooms: [
        state.rooms[0],
        { id: "media2", name: "Standup", allowsVideo: false, participants: {} }
      ],
      voiceRoomPlacements: [
        ...state.voiceRoomPlacements,
        { id: "media2", roomId: "media2", categoryId: "voice-rooms", position: 1 }
      ]
    };
    installTestScope(twoRoomState, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, vi.fn(async (operation) => ({ ok: true, state: twoRoomState, operation })), {
      getMediaPeer: vi.fn(() => mediaPeer),
      getMediaPeerAddress: vi.fn(() => "peerjs:peer-alice"),
      getRelaySfuInfo: vi.fn(() => ({ enabled: false })),
      sendPeerSignal: vi.fn(() => true),
      subscribeRelayMessage: vi.fn(() => vi.fn()),
      claimEphemeralToken: vi.fn((input) => {
        const release = vi.fn();
        releases.push(release);
        return { id: `voice-token-${releases.length}`, update: vi.fn(), release, token: vi.fn(() => ({ ...input, id: `voice-token-${releases.length}` })) };
      }),
      getEphemeralTokens: vi.fn(() => []),
      subscribeEphemeralTokens: vi.fn(() => vi.fn())
    });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));
    await waitFor(() => expect(releases).toHaveLength(1));

    await user.click(screen.getByRole("button", { name: "Join Standup" }));

    expect(await screen.findByRole("heading", { name: "Standup" })).toBeInTheDocument();
    await waitFor(() => expect(releases).toHaveLength(2));
    expect(releases[0]).toHaveBeenCalledTimes(1);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(sidebarVoiceControls()).toHaveTextContent("Standup");
  });

  // it("keeps SFU room audio sender alive while settings suspend audio", async () => {
  //   installMediaCapture();
  //   const states: any[] = [];
  //   const mediaPeer = {
  //     id: "peer-alice",
  //     open: true,
  //     on: vi.fn(),
  //     call: vi.fn((_peerId: string, _stream: MediaStream) => ({
  //       peer: "relay-sfu",
  //       peerConnection: { getSenders: vi.fn(() => []) },
  //       on: vi.fn(),
  //       close: vi.fn()
  //     }))
  //   };
  //   const controller = new SfuCallController({
  //     roomName: "chat",
  //     profile: { id: "alice", name: "Alice", avatar: "A" },
  //     getPeer: () => mediaPeer as any,
  //     sendSignal(targetClientId, targetPeerId, signal, auth) {
  //       return true;
  //     },
  //     onState(state) {
  //       states.push(state);
  //     },
  //     onError: vi.fn()
  //   });

  //   controller.setRelaySfu({ enabled: true, peerId: "relay-sfu" });
  //   controller.start({ audio: true, video: false }, "media1");
  //   await waitFor(() => expect(mediaPeer.call).toHaveBeenCalledTimes(1));
  //   const stream = mediaPeer.call.mock.calls[0][1] as MediaStream;
  //   const track = stream.getAudioTracks()[0];
  //   expect(track.enabled).toBe(true);

  //   controller.updateMedia({ audio: false, video: false });
  //   await waitFor(() => expect(states[states.length - 1]?.media?.audio).toBe(false));
  //   expect(track.enabled).toBe(false);

  //   controller.updateMedia({ audio: true, video: false });
  //   await waitFor(() => expect(states[states.length - 1]?.media?.audio).toBe(true));

  //   expect(mediaPeer.call).toHaveBeenCalledTimes(1);
  //   expect(track.enabled).toBe(true);
  //   controller.destroy();
  // });

  it("answers a mesh room media request when the sender token becomes visible", async () => {
    installMediaCapture();
    const alicePeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn() };
    const bobPeer = { id: "peer-bob", open: true, on: vi.fn(), call: vi.fn() };
    const sentToBob: unknown[] = [];
    const sentFromBob: unknown[] = [];
    const alice = new MeshRoomCallController({
      roomId: "chat",
      profile: { id: "alice", name: "Alice", avatar: "A" },
      getPeer: () => alicePeer as any,
      getPeerAddress: () => "peerjs:peer-alice",
      sendSignal(targetClientId, targetPeerId, signal, auth) {
        sentToBob.push(boundCallSignal("alice", targetClientId, signal));
        return true;
      },
      onError: vi.fn()
    });
    const bobStates: string[] = [];
    const bob = new MeshRoomCallController({
      roomId: "chat",
      profile: { id: "bob", name: "Bob", avatar: "B" },
      getPeer: () => bobPeer as any,
      getPeerAddress: () => "peerjs:peer-bob",
      sendSignal(targetClientId, targetPeerId, signal, auth) {
        sentFromBob.push(boundCallSignal("bob", targetClientId, signal));
        return true;
      },
      onState(state) {
        bobStates.push(state.status);
      },
      onError: vi.fn()
    });

    bob.start({ audio: true, video: false }, "media1");
    await waitFor(() => expect(bobStates).toContain("connected"));
    alice.setParticipants([{
      clientId: "bob",
      roomId: "media1",
      name: "Bob",
      avatar: "B",
      peerId: "peer-bob",
      peerAddress: "peerjs:peer-bob",
      callPubkey: bob.callPubkey(),
      media: { audio: true, video: false }
    }]);
    alice.start({ audio: true, video: false }, "media1");

    await waitFor(() => expect(sentToBob.some((message: any) => message.signal?.type === "call.request")).toBe(true));
    const request = sentToBob.find((message: any) => message.signal?.type === "call.request");
    bob.handlePeerSignal(request);
    expect(sentFromBob).toEqual([]);
    listAliceFor(bob, alice);

    await waitFor(() => expect(sentFromBob.some((message: any) => message.signal?.type === "call.accept")).toBe(true));
    alice.destroy();
    bob.destroy();
  });

  // it("keeps mesh room audio sender alive while settings suspend audio", async () => {
  //   installMediaCapture();
  //   const aliceMediaCall = { peerConnection: { getSenders: vi.fn(() => []) }, on: vi.fn(), close: vi.fn() };
  //   const alicePeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn((_peerId: string, _stream: MediaStream) => aliceMediaCall) };
  //   const bobPeer = { id: "peer-bob", open: true, on: vi.fn(), call: vi.fn() };
  //   const sentToBob: any[] = [];
  //   const sentFromBob: any[] = [];
  //   const bobStates: string[] = [];
  //   const alice = new MeshRoomCallController({
  //     roomName: "chat",
  //     profile: { id: "alice", name: "Alice", avatar: "A" },
  //     getPeer: () => alicePeer as any,
  //     getPeerAddress: () => "peerjs:peer-alice",
  //     sendSignal(targetClientId, targetPeerId, signal, auth) {
  //       sentToBob.push({ type: "client/peer-signal", roomName: "chat", targetClientId, targetPeerId, sourceClientId: "alice", sourcePeerId: "peer-alice", signal, auth });
  //       return true;
  //     },
  //     onError: vi.fn()
  //   });
  //   const bob = new MeshRoomCallController({
  //     roomName: "chat",
  //     profile: { id: "bob", name: "Bob", avatar: "B" },
  //     getPeer: () => bobPeer as any,
  //     getPeerAddress: () => "peerjs:peer-bob",
  //     sendSignal(targetClientId, targetPeerId, signal, auth) {
  //       sentFromBob.push({ type: "client/peer-signal", roomName: "chat", targetClientId, targetPeerId, sourceClientId: "bob", sourcePeerId: "peer-bob", signal, auth });
  //       return true;
  //     },
  //     onState(state) {
  //       bobStates.push(state.status);
  //     },
  //     onError: vi.fn()
  //   });

  //   bob.start({ audio: true, video: false }, "media1");
  //   await waitFor(() => expect(bobStates).toContain("connected"));
  //   alice.setParticipants([{
  //     clientId: "bob",
  //     roomId: "media1",
  //     name: "Bob",
  //     avatar: "B",
  //     peerId: "peer-bob",
  //     peerAddress: "peerjs:peer-bob",
  //     callPubkey: bob.callPubkey(),
  //     media: { audio: true, video: false }
  //   }]);
  //   alice.start({ audio: true, video: false }, "media1");

  //   await waitFor(() => expect(sentToBob.some((message) => message.signal?.type === "call.request")).toBe(true));
  //   bob.handlePeerSignal(sentToBob.find((message) => message.signal?.type === "call.request"));
  //   await waitFor(() => expect(sentFromBob.some((message) => message.signal?.type === "call.accept")).toBe(true));
  //   alice.handlePeerSignal(sentFromBob.find((message) => message.signal?.type === "call.accept"));
  //   await waitFor(() => expect(alicePeer.call).toHaveBeenCalledTimes(1));
  //   const stream = alicePeer.call.mock.calls[0][1] as MediaStream;
  //   const track = stream.getAudioTracks()[0];
  //   expect(track.enabled).toBe(true);

  //   alice.updateMedia({ audio: false, video: false });
  //   await waitFor(() => expect(sentToBob.some((message) => message.signal?.type === "call.media" && message.signal.media.audio === false)).toBe(true));
  //   expect(track.enabled).toBe(false);

  //   const requestCount = sentToBob.filter((message) => message.signal?.type === "call.request").length;
  //   alice.updateMedia({ audio: true, video: false });
  //   await waitFor(() => expect(sentToBob.some((message) => message.signal?.type === "call.media" && message.signal.media.audio === true)).toBe(true));

  //   expect(sentToBob.filter((message) => message.signal?.type === "call.request")).toHaveLength(requestCount);
  //   expect(sentToBob.some((message) => message.signal?.type === "call.end")).toBe(false);
  //   expect(alicePeer.call).toHaveBeenCalledTimes(1);
  //   expect(track.enabled).toBe(true);
  //   alice.destroy();
  //   bob.destroy();
  // });

  it("keeps mesh screen sharing out of the participant media stream", async () => {
    installMediaCapture();
    const aliceMediaCall = { peerConnection: { getSenders: vi.fn(() => []) }, on: vi.fn(), close: vi.fn() };
    const alicePeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn((_peerId: string, _stream: MediaStream) => aliceMediaCall) };
    const bobPeer = { id: "peer-bob", open: true, on: vi.fn(), call: vi.fn() };
    const sentToBob: unknown[] = [];
    const sentFromBob: unknown[] = [];
    const bobStates: string[] = [];
    const alice = new MeshRoomCallController({
      roomId: "chat",
      profile: { id: "alice", name: "Alice", avatar: "A" },
      getPeer: () => alicePeer as any,
      getPeerAddress: () => "peerjs:peer-alice",
      sendSignal(targetClientId, targetPeerId, signal, auth) {
        sentToBob.push(boundCallSignal("alice", targetClientId, signal));
        return true;
      },
      onError: vi.fn()
    });
    const bob = new MeshRoomCallController({
      roomId: "chat",
      profile: { id: "bob", name: "Bob", avatar: "B" },
      getPeer: () => bobPeer as any,
      getPeerAddress: () => "peerjs:peer-bob",
      sendSignal(targetClientId, targetPeerId, signal, auth) {
        sentFromBob.push(boundCallSignal("bob", targetClientId, signal));
        return true;
      },
      onState(state) {
        bobStates.push(state.status);
      },
      onError: vi.fn()
    });

    bob.start({ audio: true, video: false }, "media1");
    await waitFor(() => expect(bobStates).toContain("connected"));
    alice.setParticipants([{
      clientId: "bob",
      roomId: "media1",
      name: "Bob",
      avatar: "B",
      peerId: "peer-bob",
      peerAddress: "peerjs:peer-bob",
      callPubkey: bob.callPubkey(),
      media: { audio: true, video: false }
    }]);
    alice.start({ audio: true, video: true, screen: true }, "media1");

    await waitFor(() => expect(sentToBob.some((message: any) => message.signal?.type === "call.request")).toBe(true));
    listAliceFor(bob, alice);
    bob.handlePeerSignal(sentToBob.find((message: any) => message.signal?.type === "call.request"));
    await waitFor(() => expect(sentFromBob.some((message: any) => message.signal?.type === "call.accept")).toBe(true));
    alice.handlePeerSignal(sentFromBob.find((message: any) => message.signal?.type === "call.accept"));
    await waitFor(() => expect(alicePeer.call).toHaveBeenCalled());

    const stream = alicePeer.call.mock.calls[0][1];
    expect(stream.getVideoTracks().map((track) => track.id)).not.toContain("screen");
    expect(stream.getVideoTracks()).toHaveLength(1);
    alice.destroy();
    bob.destroy();
  });

  it("starts mesh screen watching from the latest participant token metadata", async () => {
    installMediaCapture();
    const aliceMediaCall = { peerConnection: { getSenders: vi.fn(() => []) }, on: vi.fn(), close: vi.fn() };
    const alicePeer = { id: "peer-alice", open: true, on: vi.fn(), call: vi.fn(() => aliceMediaCall) };
    const bobPeer = { id: "peer-bob", open: true, on: vi.fn(), call: vi.fn() };
    const sentToBob: unknown[] = [];
    const sentFromBob: unknown[] = [];
    const alice = new MeshRoomCallController({
      roomId: "chat",
      profile: { id: "alice", name: "Alice", avatar: "A" },
      getPeer: () => alicePeer as any,
      getPeerAddress: () => "peerjs:peer-alice",
      sendSignal(targetClientId, targetPeerId, signal, auth) {
        sentToBob.push(boundCallSignal("alice", targetClientId, signal));
        return true;
      },
      onError: vi.fn()
    });
    const bob = new MeshRoomCallController({
      roomId: "chat",
      profile: { id: "bob", name: "Bob", avatar: "B" },
      getPeer: () => bobPeer as any,
      getPeerAddress: () => "peerjs:peer-bob",
      sendSignal(targetClientId, targetPeerId, signal, auth) {
        sentFromBob.push(boundCallSignal("bob", targetClientId, signal));
        return true;
      },
      onError: vi.fn()
    });

    bob.start({ audio: true, video: false }, "media1");
    alice.setParticipants([{
      clientId: "bob",
      roomId: "media1",
      name: "Bob",
      avatar: "B",
      peerId: "peer-bob",
      peerAddress: "peerjs:peer-bob",
      callPubkey: bob.callPubkey(),
      media: { audio: true, video: false }
    }]);
    alice.start({ audio: true, video: false }, "media1");

    await waitFor(() => expect(sentToBob.some((message: any) => message.signal?.type === "call.request")).toBe(true));
    listAliceFor(bob, alice);
    bob.handlePeerSignal(sentToBob.find((message: any) => message.signal?.type === "call.request"));
    await waitFor(() => expect(sentFromBob.some((message: any) => message.signal?.type === "call.accept")).toBe(true));
    alice.handlePeerSignal(sentFromBob.find((message: any) => message.signal?.type === "call.accept"));
    await waitFor(() => expect(alicePeer.call).toHaveBeenCalledTimes(1));

    alice.setParticipants([{
      clientId: "bob",
      roomId: "media1",
      name: "Bob",
      avatar: "B",
      peerId: "peer-bob",
      peerAddress: "peerjs:peer-bob",
      callPubkey: bob.callPubkey(),
      media: { audio: true, video: false, screen: true }
    }]);
    alice.watchScreen("bob");

    await waitFor(() => expect(alicePeer.call).toHaveBeenCalledTimes(2));
    const screenCall = alicePeer.call.mock.calls[1] as unknown as [string, MediaStream, { metadata: { MtnMeshScreen: unknown } }];
    expect(screenCall[2].metadata.MtnMeshScreen).toMatchObject({
      roomId: "chat",
      mediaRoomId: "media1",
      sourceClientId: "alice",
      targetClientId: "bob"
    });
    alice.destroy();
    bob.destroy();
  });

  it("uses member display names for message authors without stored author names", async () => {
    renderChat(undefined, {
      ...state,
      messages: {
        m1: { ...state.messages.m1, authorName: undefined, authorId: "lee" }
      }
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByLabelText("Actions for Lee")).toBeInTheDocument();
    expect(screen.queryByText("lee")).not.toBeInTheDocument();
  });

  it("uses member display names before stale stored author names", async () => {
    renderChat(undefined, {
      ...state,
      messages: {
        m1: { ...state.messages.m1, authorName: "user_0e691c2ca2d2854286f53594", authorId: "lee" }
      }
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getByLabelText("Actions for Lee")).toBeInTheDocument();
    expect(screen.queryByText("user_0e691c2ca2d2854286f53594")).not.toBeInTheDocument();
  });

  it("uses emoji avatars when members do not have profile images", async () => {
    renderChat(undefined, {
      ...state,
      messages: {
        m1: { ...state.messages.m1, authorName: undefined, authorId: "lee" }
      },
      members: {
        ...state.members,
        lee: { ...state.members.lee, avatar: "🚀" }
      }
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Lee avatar").some((avatar) => avatar.textContent === "🚀")).toBe(true);
  });

  it("preserves channel tombstones selected by Matterhorn", () => {
    const projected = channelMessages({
      ...state,
      messages: {
        old_deleted: { ...state.messages.m1, id: "old_deleted", body: "", deletedAt: 4, createdAt: 1 },
        current: { ...state.messages.m1, id: "current", body: "Still visible", deletedAt: null, createdAt: 2 },
        trailing_deleted: { ...state.messages.m1, id: "trailing_deleted", body: "", deletedAt: 5, createdAt: 3 }
      }
    }, "general");

    expect(projected.map((message) => message.id)).toEqual(["old_deleted", "current", "trailing_deleted"]);
    expect(projected[0].deletedAt).toBe(4);
  });

  it("renders channel tombstones without exposing deleted message content", async () => {
    renderChat(undefined, {
      ...state,
      messages: {
        old_deleted: { ...state.messages.m1, id: "old_deleted", body: "", deletedAt: 4, createdAt: 1 },
        current: { ...state.messages.m1, id: "current", body: "Still visible", deletedAt: null, createdAt: 2 }
      }
    });

    expect(await screen.findByText("Message deleted")).toBeInTheDocument();
    expect(screen.getByText("Still visible")).toBeInTheDocument();
  });

  it("shows message edit only to the author and delete to authors or admins", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderChat();

    await user.click(await screen.findByRole("button", { name: "More actions for message from Mina" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Edit" })).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Delete Message" })).toBeInTheDocument();
  });

  it("lets member authors edit and delete their own messages in the menu", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderChat(undefined, {
      ...state,
      messages: {
        m1: { ...state.messages.m1, authorName: "Alice", authorId: "alice" }
      }
    }, { memberId: "alice", deviceId: "dev", role: "member", displayName: "Alice" });

    await user.click(await screen.findByRole("button", { name: "More actions for message from Alice" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Delete Message" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: /^Pin Message/ })).toBeDisabled();
  });

  it("shows pinned messages once in the feed and lets moderators unpin from the pins browser", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const pinnedState: ChatState = {
      ...state,
      messages: {
        m1: { ...state.messages.m1, body: "Pinned update", pinnedAt: 10, pinnedBy: "alice", createdAt: 1 },
        m2: { id: "m2", channelId: "general", authorName: "Lee", authorId: "lee", body: "Later update", reactions: {}, pinnedAt: null, deletedAt: null, createdAt: 2 }
      }
    };
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: pinnedState, operation }; }), pinnedState);

    expect(await screen.findAllByText("Pinned update")).toHaveLength(1);
    const rows = Array.from(document.querySelectorAll<HTMLElement>(".msgs .msg"));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Pinned update");
    expect(rows[0]).toHaveClass("pinned");
    expect(rows[0]).toHaveAttribute("id", "message-m1");
    expect(rows[1]).toHaveTextContent("Later update");

    await user.click(screen.getByRole("button", { name: "Pinned messages (1)" }));
    await user.click(within(screen.getByLabelText("Pinned messages")).getByRole("button", { name: "Unpin" }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ type: "messageUnpin", schemaAction: "messageUnpin", payload: { messageId: "m1" } });
  });

  it("previews the target message while composing a reply", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    await user.click(await screen.findByRole("button", { name: "Reply to message from Mina" }));
    const replyBar = screen.getByText("Replying to Mina").closest("div");
    expect(replyBar).toBeTruthy();
    expect(within(replyBar as HTMLElement).getByText("Welcome to the live chat app")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Message # general"), "Agreed");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ type: "messageReply", schemaAction: "messageReply", payload: { channelId: "general", replyToId: "m1", body: "Agreed" } });
  });

  it("renders reply previews as hard links to the source message", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    window.location.hash = "#/room/mtn-mosh-6?secret=invite-secret";
    try {
      renderChat(undefined, {
        ...state,
        messages: {
          ...state.messages,
          m2: {
            id: "m2",
            channelId: "general",
            authorName: "Alice",
            authorId: "alice",
            body: "Agreed",
            replyToId: "m1",
            reactions: {},
            pinnedAt: null,
            deletedAt: null,
            createdAt: 2
          }
        }
      });

      const preview = await screen.findByRole("link", { name: "Replying to Mina: Welcome to the live chat app" });
      expect(preview).toHaveAttribute("href", "#/room/mtn-mosh-6?messageId=m1&notifyChannel=general");
      expect(screen.getByRole("link", { name: "Link to message from Mina" })).toHaveAttribute("href", "#/room/mtn-mosh-6?messageId=m1&notifyChannel=general");

      await user.click(preview);
      expect(window.location.hash).toBe("#/room/mtn-mosh-6?messageId=m1&notifyChannel=general");
      expect(document.getElementById("message-m1")).toBeInTheDocument();
    } finally {
      window.location.hash = "";
    }
  });

  it("opens a channel message from its hard link hash", async () => {
    window.location.hash = "#/room/mtn-mosh-6?messageId=r1";
    try {
      renderChat(undefined, {
        ...state,
        channels: [
          ...state.channels,
          { id: "random", name: "random", topic: "Overflow" }
        ],
        messages: {
          ...state.messages,
          r1: {
            id: "r1",
            channelId: "random",
            authorName: "Lee",
            authorId: "lee",
            body: "Random update",
            reactions: {},
            pinnedAt: null,
            deletedAt: null,
            createdAt: 2
          }
        }
      });

      expect(await screen.findByText("Random update")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "random" })).toBeInTheDocument();
    } finally {
      window.location.hash = "";
    }
  });

  it("does not replay the same hard link after manual channel navigation", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const linkedState = {
      ...state,
      channels: [
        ...state.channels,
        { id: "random", name: "random", topic: "Overflow" }
      ],
      messages: {
        ...state.messages,
        r1: {
          id: "r1",
          channelId: "random",
          authorName: "Lee",
          authorId: "lee",
          body: "Random update",
          reactions: {},
          pinnedAt: null,
          deletedAt: null,
          createdAt: 2
        }
      }
    };
    const sent: any[] = [];
    window.location.hash = "#/room/mtn-mosh-6?messageId=r1";
    try {
      renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: linkedState, operation }; }), linkedState);

      expect(await screen.findByText("Random update")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "#general" }));
      expect(screen.getByRole("heading", { name: "general" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "React with 😂" }));
      await waitFor(() => expect(sent.some((op) => op.schemaAction === "messageReact")).toBe(true));
      expect(screen.getByRole("heading", { name: "general" })).toBeInTheDocument();
    } finally {
      window.location.hash = "";
    }
  });

  it("opens the SDK emoji picker for reactions and stores recent reactions", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    await user.click(await screen.findByRole("button", { name: "Choose reaction for message from Mina" }));
    await user.type(screen.getByLabelText("Search emoji"), "grinning face");
    await user.click(await screen.findByRole("button", { name: "grinning face" }));

    await waitFor(() => expect(sent.some((op) => op.schemaAction === "messageReact" && op.payload.emoji === "😀")).toBe(true));
    expect(JSON.parse(window.localStorage.getItem("matterhorn:mosh:recent-reactions:v1") || "[]").slice(0, 3)).toEqual(["😀", "👍", "😂"]);
    expect(screen.getByRole("button", { name: "React with 😀" })).toBeInTheDocument();
  });

  it("keeps quick reaction order stable when using an already visible emoji", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    await user.click(await screen.findByRole("button", { name: "React with 😂" }));

    await waitFor(() => expect(sent.some((op) => op.schemaAction === "messageReact" && op.payload.emoji === "😂")).toBe(true));
    expect(JSON.parse(window.localStorage.getItem("matterhorn:mosh:recent-reactions:v1") || "[]")).toEqual(["👍", "😂", "❤️"]);
    expect(screen.getByRole("button", { name: "Reply to message from Mina" }).closest(".msg-actions")).toHaveStyle({ opacity: "1", pointerEvents: "auto" });
  });

  it("uses Matterhorn's authoritative forwarding bridge for channel targets", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const twoChannelState = {
      ...state,
      channels: [
        ...state.channels,
        { id: "random", name: "random", topic: "Overflow" }
      ]
    };
    const forwardMessage = vi.fn(async () => ({ ok: true, state: twoChannelState, operation: {} }));
    renderChat(
      vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: twoChannelState, operation }; }),
      twoChannelState,
      undefined,
      {
        forwardMessage,
        getPersonalUnreadMarker: vi.fn(async () => undefined),
        clearPersonalUnread: vi.fn(async () => undefined),
        subscribePersonalUnread: vi.fn(() => () => undefined)
      }
    );

    await user.click(await screen.findByRole("button", { name: "Forward message from Mina" }));
    await user.click(screen.getByRole("button", { name: "Forward to # random" }));
    await waitFor(() => expect(forwardMessage).toHaveBeenCalledWith({
      source: { kind: "channel", scopeId: "general", messageId: "m1" },
      target: { kind: "channel", channelId: "random" }
    }));
    expect(sent).toHaveLength(0);
  });

  it("sends status changes as transient presence when the injected bridge supports it", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sendPresence = vi.fn(async () => true);
    const sendOperation = vi.fn(async (operation) => ({ ok: true, state, operation }));
    installTestScope(state, { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" }, sendOperation, { sendPresence });

    render(<ChatApp envelope={{ room: { id: "chat", name: "Chat" }, actor: { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" } }} />);
    await user.click(await screen.findByRole("button", { name: "Open status menu" }));
    await user.click(screen.getByRole("menuitem", { name: "Set busy" }));

    await waitFor(() => expect(sendPresence).toHaveBeenCalledWith({ status: "busy", activity: "busy", at: expect.any(Number) }));
    expect(sendOperation).not.toHaveBeenCalledWith(expect.objectContaining({ schemaAction: "presenceUpdate" }));
  });

  it("lets admins add and remove camera-capable voice channels", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    await user.click(await screen.findByRole("button", { name: "Manage" }));
    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    await user.click(manageTab(manageDialog, "Voice"));
    await user.click(within(manageDialog).getByRole("button", { name: "New voice channel" }));
    const createVoiceDialog = screen.getByRole("dialog", { name: "Create voice channel" });
    await user.type(within(createVoiceDialog).getByLabelText("Voice channel name"), "Design review");
    expect(within(createVoiceDialog).getByLabelText("Allow camera")).toBeChecked();
    await user.click(within(createVoiceDialog).getByRole("button", { name: "Create voice channel" }));
    await user.click(within(manageDialog).getByRole("button", { name: "Manage" }));
    const editVoiceDialog = screen.getByRole("dialog", { name: "Manage Launch Room" });
    await user.click(within(editVoiceDialog).getByRole("button", { name: "Archive voice channel" }));
    await user.click(within(await screen.findByRole("dialog", { name: /^Archive Launch Room/ })).getByRole("button", { name: "Archive" }));

    await waitFor(() => expect(sent.map((op) => op.schemaAction)).toEqual(["scopeParentSet", "mediaRoomCreateScoped", "voiceRoomPlacementCreate", "mediaRoomArchive"]));
    expect(sent[1]).toMatchObject({ type: "mediaRoomCreateScoped", schemaAction: "mediaRoomCreateScoped", payload: { name: "Design review", allowsVideo: true, parentScopeType: "category", parentScopeId: "voice-rooms" } });
    expect(sent[1].payload).not.toHaveProperty("mode");
    expect(sent[3]).toMatchObject({ type: "mediaRoomArchive", schemaAction: "mediaRoomArchive", payload: { roomId: "media1" } });
  });

  it("filters role-gated rooms and marks read-only rooms as unavailable to join", async () => {
    renderChat(undefined, {
      ...state,
      rooms: [
        { id: "open", name: "Open Room", allowsVideo: true, participants: {} },
        { id: "readonly", name: "Readonly Room", allowsVideo: true, participants: {}, roleAccess: { member: "readonly" } },
        { id: "staff", name: "Staff Room", allowsVideo: true, participants: {}, roleAccess: { moderator: "editor" } }
      ],
      voiceRoomPlacements: [
        { id: "open", roomId: "open", categoryId: "voice-rooms", position: 0 },
        { id: "readonly", roomId: "readonly", categoryId: "voice-rooms", position: 1 },
        { id: "staff", roomId: "staff", categoryId: "voice-rooms", position: 2 }
      ]
    }, { memberId: "lee", deviceId: "dev_lee", role: "member", displayName: "Lee" });

    expect(await screen.findByRole("button", { name: "Join Open Room" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Readonly Room is read only" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Join Staff Room" })).not.toBeInTheDocument();
  });

  it("commits direct messages from the active DM view", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(
      vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }),
      state
    );

    await user.click(await screen.findByRole("button", { name: "Lee, 1 unread DM" }));
    await user.type(screen.getByLabelText("Message Lee"), "Private update");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ type: "directMessageSend", schemaAction: "directMessageSend", payload: { userIds: ["alice", "lee"], body: "Private update" } });
  });

  it("toggles camera, local mute, and sharing from the bottom-left controls", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const updateMedia = vi.fn();
    const updateVoicePreferences = vi.fn();
    render(
      <UserControls
        actorName="Alice"
        actorRole="admin"
        rooms={state.rooms}
        selectedRoomId="media1"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: false }}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: false }, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        screenShares={[]}
        onUpdateMedia={updateMedia}
        onLeave={vi.fn()}
        onReconnect={vi.fn()}
        onDismissReconnect={vi.fn()}
        onStopShare={vi.fn()}
        onUpdateVoicePreferences={updateVoicePreferences}
        onUpdateStatus={vi.fn()}
      />
    );

    expect(screen.queryByRole("button", { name: "Join with camera" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Turn camera on" }));
    await user.click(screen.getByRole("button", { name: "Mute mic" }));
    await user.click(screen.getByRole("button", { name: "Share screen" }));

    expect(updateMedia).toHaveBeenNthCalledWith(1, state.rooms[0], { audio: true, video: true, screen: false });
    expect(updateMedia).toHaveBeenNthCalledWith(2, state.rooms[0], { audio: false, video: false, screen: false });
    expect(updateMedia).toHaveBeenNthCalledWith(3, state.rooms[0], { audio: true, video: false, screen: true });
    expect(updateVoicePreferences).toHaveBeenCalledWith(expect.objectContaining({ muted: true, deafened: false }));
  });

  it("configures SDK voice processing from the bottom-left settings cog", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const updateMedia = vi.fn();
    const updateVoicePreferences = vi.fn();
    const voiceSettingsOpenChange = vi.fn();
    const expectedInputGain = Math.sqrt(3);
    render(
      <UserControls
        actorName="Alice"
        actorRole="admin"
        rooms={state.rooms}
        selectedRoomId="media1"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: false }}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: false }, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        screenShares={[]}
        onUpdateMedia={updateMedia}
        onLeave={vi.fn()}
        onReconnect={vi.fn()}
        onDismissReconnect={vi.fn()}
        onStopShare={vi.fn()}
        onUpdateVoicePreferences={updateVoicePreferences}
        onVoiceSettingsOpenChange={voiceSettingsOpenChange}
        onUpdateStatus={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "Open voice settings" }));
    const dialog = screen.getByRole("dialog", { name: "Voice settings" });
    expect(screen.getByText("Voice connected")).toBeInTheDocument();
    expect(screen.getByText("Launch Room")).toBeInTheDocument();
    expect(updateMedia).toHaveBeenNthCalledWith(1, state.rooms[0], { audio: false, video: false, screen: false });
    expect(voiceSettingsOpenChange).toHaveBeenLastCalledWith(true);
    await user.click(within(dialog).getByLabelText(/Dynamic gain control/));
    fireEvent.change(within(dialog).getByLabelText("Input gain"), { target: { value: "150" } });
    await user.click(within(dialog).getByLabelText(/Silero VAD/));
    await user.click(within(dialog).getByRole("radio", { name: /Push to Talk/ }));
    await user.click(within(dialog).getByRole("button", { name: "Change" }));
    fireEvent.keyDown(window, { code: "F24", key: "F24" });
    await user.click(within(dialog).getByRole("tab", { name: "Advanced" }));
    await user.click(within(dialog).getByLabelText(/DTLN noise suppression/));

    expect(updateVoicePreferences).toHaveBeenLastCalledWith(expect.objectContaining({
      dynamicGainControl: true,
      inputGain: expectedInputGain,
      sileroVad: true,
      dtlnNoiseSuppression: true,
      pushToTalk: true,
      pttKey: "F24"
    }));
    expect(updateMedia.mock.calls.some(([, media]) => media.voice?.vad?.engine === "silero")).toBe(true);
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], expect.objectContaining({
      audio: false,
      video: false,
      screen: false,
      voice: expect.objectContaining({
        autoGainControl: true,
        inputGain: expectedInputGain,
        inputMode: "ptt",
        pttKey: "F24",
        dtlnNoiseSuppression: true,
        dtlnWorkletUrl: expect.stringMatching(/\/audio-worklet\.js$/)
      })
    }));

    await user.click(within(dialog).getByRole("button", { name: "Close voice settings" }));

    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], expect.objectContaining({
      audio: true,
      video: false,
      screen: false,
      voice: expect.objectContaining({
        autoGainControl: true,
        inputGain: expectedInputGain,
        inputMode: "ptt",
        pttKey: "F24",
        dtlnNoiseSuppression: true
      })
    }));
    expect(voiceSettingsOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("disconnects room audio when settings open while testing raw mic through processed playback", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const getUserMedia = installMediaCapture();
    const playMock = vi.mocked(window.HTMLMediaElement.prototype.play);
    playMock.mockClear();
    const updateMedia = vi.fn();
    const outboundTrack = new FakeMediaStreamTrack("audio", "outbound-audio");
    const cameraTrack = new FakeMediaStreamTrack("video", "camera");
    const outboundStream = new FakeMediaStream([outboundTrack, cameraTrack]) as unknown as MediaStream;
    render(
      <UserControls
        actorName="Alice"
        actorRole="admin"
        rooms={state.rooms}
        selectedRoomId="media1"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: false }}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: true, screen: true }, localStream: outboundStream, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        screenShares={[]}
        onUpdateMedia={updateMedia}
        onLeave={vi.fn()}
        onReconnect={vi.fn()}
        onDismissReconnect={vi.fn()}
        onStopShare={vi.fn()}
        onUpdateVoicePreferences={vi.fn()}
        onUpdateStatus={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "Open voice settings" }));

    const dialog = screen.getByRole("dialog", { name: "Voice settings" });
    expect(screen.getByText("Voice connected")).toBeInTheDocument();
    expect(screen.getByText("Launch Room")).toBeInTheDocument();
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: true, screen: true });

    await user.click(within(dialog).getByRole("button", { name: "Start recording" }));

    await waitFor(() => expect(within(dialog).getByText("Listening…")).toBeInTheDocument());
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: sdkRawVoiceTestAudioConstraints, video: false });
    expect(fakeMediaRecorders).toHaveLength(1);
    expect(fakeMediaRecorders[0].stream).not.toBe(outboundStream);
    expect(fakeMediaRecorders[0].stream.getAudioTracks()).toHaveLength(1);
    expect(fakeMediaRecorders[0].stream.getAudioTracks()[0]).not.toBe(outboundTrack);
    expect(fakeMediaRecorders[0].stream.getVideoTracks()).toEqual([]);
    expect(outboundTrack.readyState).toBe("live");
    expect(cameraTrack.readyState).toBe("live");
    expect(playMock).not.toHaveBeenCalled();
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: true, screen: true });

    await user.click(within(dialog).getByRole("button", { name: "Stop recording" }));

    await waitFor(() => expect(within(dialog).getByText("Playing your test…")).toBeInTheDocument());
    expect(playMock).toHaveBeenCalledTimes(1);
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: true, screen: true });

    await user.click(within(dialog).getByRole("button", { name: "Stop playback" }));

    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: true, screen: true });

    await user.click(within(dialog).getByRole("button", { name: "Close voice settings" }));

    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: true, video: true, screen: true });
    expect(outboundTrack.readyState).toBe("live");
    expect(cameraTrack.readyState).toBe("live");
  });

  it("uses raw no-DSP capture for the voice settings recording even without an active outbound stream", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const getUserMedia = installMediaCapture();
    const playMock = vi.mocked(window.HTMLMediaElement.prototype.play);
    playMock.mockClear();
    const updateMedia = vi.fn();
    render(
      <UserControls
        actorName="Alice"
        actorRole="admin"
        rooms={state.rooms}
        selectedRoomId="media1"
        joinedRoomId="media1"
        localMedia={{ audio: true, video: false }}
        sfu={{ status: "connected", mediaRoomId: "media1", media: { audio: true, video: false }, remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        screenShares={[]}
        onUpdateMedia={updateMedia}
        onLeave={vi.fn()}
        onReconnect={vi.fn()}
        onDismissReconnect={vi.fn()}
        onStopShare={vi.fn()}
        onUpdateVoicePreferences={vi.fn()}
        onUpdateStatus={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "Open voice settings" }));
    const dialog = screen.getByRole("dialog", { name: "Voice settings" });
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: false, screen: false });

    await user.click(within(dialog).getByRole("button", { name: "Start recording" }));

    await waitFor(() => expect(within(dialog).getByText("Listening…")).toBeInTheDocument());
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: sdkRawVoiceTestAudioConstraints, video: false });
    expect(fakeMediaRecorders).toHaveLength(1);
    expect(fakeMediaRecorders[0].stream.getAudioTracks()).toHaveLength(1);
    expect(fakeMediaRecorders[0].stream.getVideoTracks()).toEqual([]);
    expect(playMock).not.toHaveBeenCalled();
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: false, screen: false });

    await user.click(within(dialog).getByRole("button", { name: "Stop recording" }));

    await waitFor(() => expect(within(dialog).getByText("Playing your test…")).toBeInTheDocument());
    expect(playMock).toHaveBeenCalledTimes(1);
    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: false, video: false, screen: false });

    await user.click(within(dialog).getByRole("button", { name: "Close voice settings" }));

    expect(updateMedia).toHaveBeenLastCalledWith(state.rooms[0], { audio: true, video: false, screen: false });
  });

  it("hides room controls until the user is in a voice room while keeping mute and deafen available", async () => {
    render(
      <UserControls
        actorName="Alice"
        actorRole="admin"
        rooms={state.rooms}
        selectedRoomId="media1"
        sfu={{ status: "idle", remoteStreams: [] }}
        voicePreferences={defaultVoicePreferences()}
        screenShares={[]}
        onUpdateMedia={vi.fn()}
        onLeave={vi.fn()}
        onReconnect={vi.fn()}
        onDismissReconnect={vi.fn()}
        onStopShare={vi.fn()}
        onUpdateVoicePreferences={vi.fn()}
        onUpdateStatus={vi.fn()}
      />
    );

    expect(screen.queryByLabelText("Voice controls")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mute mic" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deafen" })).toBeInTheDocument();
    expect(screen.queryByText(/messages/)).not.toBeInTheDocument();
  });

  it("does not treat persisted room participants as local voice join state", async () => {
    renderChat(undefined, {
      ...state,
      rooms: [{
        ...state.rooms[0],
        participants: {
          alice: { memberId: "alice", name: "Alice", media: { audio: true, video: false }, joinedAt: 1 }
        }
      }]
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.queryByLabelText("Voice controls")).not.toBeInTheDocument();
  });

  it("keeps local mute and deafen preferences after an app restart", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const first = renderChat();

    await user.click(await screen.findByRole("button", { name: "Mute mic" }));
    await user.click(screen.getByRole("button", { name: "Deafen" }));
    first.unmount();

    renderChat();

    expect(await screen.findByRole("button", { name: "Unmute mic" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undeafen" })).toBeInTheDocument();
  });

  it("does not save a reconnect prompt when voice signaling is unavailable", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const first = renderChat();

    await user.click(await screen.findByRole("button", { name: "Join Launch Room" }));
    expect(screen.queryByLabelText("Voice controls")).not.toBeInTheDocument();
    expect(await screen.findByText("Voice media bridge is unavailable.")).toBeInTheDocument();
    first.unmount();

    renderChat();

    expect(screen.queryByLabelText("Voice reconnect prompt")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Voice controls")).not.toBeInTheDocument();
  });

  it("clears a visible DM alert without a separate inbox or a manual read", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
    const scopeKey = "direct.thread:dm_alice__lee";
    const cursor = { createdAt: 2, operationId: "dm_msg_1" };
    const intent = {
      roomId: "chat", definition: "directMessage", audience: { userIds: ["alice"] },
      operation: { id: cursor.operationId, type: "dm.message", scope: { scopeType: "direct.thread", scopeId: "dm_alice__lee" } },
      read: { scopeKey, cursor, policy: "route-visible" }
    };
    let value = {
      kind: "mtn.notification-journal.v1", version: 1, roomId: "chat", ownerId: "alice", updatedAt: 2,
      deliveries: [], receipts: [], productions: [], read: {},
      inbox: [{ id: "notice:dm", operationId: cursor.operationId, definitionId: "directMessage", scopeKey, cursor, createdAt: 2, intent }]
    };
    let revision = 1;
    const clearNotificationAlerts = vi.fn(async () => undefined);
    renderChat(undefined, state, undefined, {
      getNotificationJournal: () => ({ revision, value, managedDelivery: true }),
      compareAndSwapNotificationJournal: async (expected: number, next: typeof value) => {
        if (expected !== revision) return { ok: false, revision };
        value = next;
        return { ok: true, revision: ++revision };
      },
      clearNotificationAlerts
    });
    const dm = await screen.findByRole("button", { name: "Lee, 1 unread DM" });
    expect(screen.queryByRole("button", { name: /^Inbox/ })).not.toBeInTheDocument();
    expect(clearNotificationAlerts).not.toHaveBeenCalled();
    await user.click(dm);
    await waitFor(() => expect(clearNotificationAlerts).toHaveBeenCalledWith({
      ownerId: "alice", roomId: "chat", scopeKey, cursor, notificationIds: ["notice:dm"]
    }));
    expect(value.read).toMatchObject({ [scopeKey]: { cursor, source: "route-visible" } });
    expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument();
  });

  it("keeps read direct-message notifications read after an app restart", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 0, bottom: 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: 0, toJSON() {} });
    const first = renderChat();

    await user.click(await screen.findByRole("button", { name: "Lee, 1 unread DM" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument());
    first.unmount();

    renderChat();

    expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument();
  });

  it("closes direct-message rows without deleting the stored thread data", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const first = renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    expect(await screen.findByRole("button", { name: "Lee, 1 unread DM" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close Lee DM" }));

    expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lee" })).not.toBeInTheDocument();
    expect(sent).toHaveLength(0);
    first.unmount();

    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));
    expect(await screen.findByRole("button", { name: "Lee, online" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument();

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));

    expect(await screen.findByText("Private hello")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lee" })).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it("opens a local direct-message draft from a room member without notifying the target", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const initialState = { ...state, directThreads: {}, directMessages: {} };
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: initialState, operation }; }), initialState);

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));

    expect(sent).toHaveLength(0);
    expect(await screen.findByRole("button", { name: "Lee" })).toBeInTheDocument();
    expect(screen.getByLabelText("Message Lee")).toHaveFocus();
  });

  it("opens a focused direct-message draft from the member context menu", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const initialState = { ...state, directThreads: {}, directMessages: {} };
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: initialState, operation }; }), initialState);

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));

    expect(sent).toHaveLength(0);
    expect(screen.getByLabelText("Message Lee")).toHaveFocus();
  });

  it("opens member profile settings for nickname edits instead of a browser prompt", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const promptSpy = vi.spyOn(window, "prompt");
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Add Friend Nickname" }));

    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    expect(promptSpy).not.toHaveBeenCalled();
    expect(within(manageDialog).getByRole("heading", { name: "Profile for Lee" })).toBeInTheDocument();
    const nickname = within(manageDialog).getByLabelText("Friend nickname");
    await user.type(nickname, "Launch Lee");
    await user.click(within(manageDialog).getByRole("button", { name: "Save profile" }));
    await user.click(within(manageDialog).getByRole("button", { name: "Close management" }));

    expect(sent).toHaveLength(0);
    expect(await screen.findByRole("button", { name: "Launch Lee, online" })).toBeInTheDocument();
    promptSpy.mockRestore();
  });

  it("opens only the personal member profile editor for regular members", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderChat(undefined, state, { memberId: "lee", deviceId: "dev", role: "member", displayName: "Lee" });

    fireEvent.contextMenu(await memberRailAvatar("Alice", "Alice, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Add Friend Nickname" }));

    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    expect(within(manageDialog).getByRole("heading", { name: "Member profile" })).toBeInTheDocument();
    expect(within(manageDialog).getByRole("heading", { name: "Profile for Alice" })).toBeInTheDocument();
    expect(within(manageDialog).queryByText("Room settings")).not.toBeInTheDocument();
    expect(within(manageDialog).queryByRole("button", { name: "Channels" })).not.toBeInTheDocument();
    expect(within(manageDialog).queryByRole("heading", { name: "Role tags for Alice" })).not.toBeInTheDocument();
  });

  it("updates account-owned member blocking from the context menu", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }));

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Block" }));

    expect(sent).toHaveLength(0);
    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    expect(await screen.findByRole("menuitem", { name: "Unblock" })).toBeInTheDocument();
  });

  it("lets members start a direct call to admins", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const mediaPeer = { id: "peer-lee", open: true, on: vi.fn(), call: vi.fn() };
    const sendPeerSignal = vi.fn(() => true);
    const callState: ChatState = {
      ...state,
      guests: {},
      callRoutes: {
        alice: {
          memberId: "alice",
          callClientId: "client-alice",
          peerId: "peer-alice",
          peerAddress: "peerjs:peer-alice",
          callPubkey: "admin-call-key",
          name: "Alice"
        }
      }
    };
    renderChat(
      vi.fn(async (operation) => ({ ok: true, state: callState, operation })),
      callState,
      { memberId: "lee", deviceId: "dev", role: "member", displayName: "Lee" },
      {
        clientId: "client-lee",
        getMediaPeer: vi.fn(() => mediaPeer),
        getMediaPeerAddress: vi.fn(() => "peerjs:peer-lee"),
        sendPeerSignal,
        subscribeRelayMessage: vi.fn(() => vi.fn())
      }
    );
    await waitFor(() => expect(mediaPeer.on).toHaveBeenCalledWith("call", expect.any(Function)));

    fireEvent.contextMenu(await memberRailAvatar("Alice", "Alice, online"), { clientX: 80, clientY: 90 });
    const startCall = await screen.findByRole("menuitem", { name: "Start a Call" });
    expect(startCall).not.toBeDisabled();
    await user.click(startCall);

    const navigation = screen.getByRole("complementary", { name: "Room navigation" });
    await waitFor(() => expect(within(navigation).getByRole("button", { name: "Alice" })).toHaveTextContent("Calling"));
    expect(screen.queryByRole("complementary", { name: "Direct call" })).not.toBeInTheDocument();
    await user.click(within(navigation).getByRole("button", { name: "Alice" }));
    expect(await screen.findByRole("heading", { name: "Alice" })).toBeInTheDocument();
    const callControls = within(navigation).getByLabelText("Direct call controls");
    expect(callControls).toHaveTextContent("Alice");
    expect(screen.queryByLabelText("Active direct call")).not.toBeInTheDocument();
    await user.click(within(callControls).getByRole("button", { name: "Show call view" }));
    expect(within(screen.getByLabelText("Active direct call")).getByRole("heading", { name: "Alice" })).toBeInTheDocument();
    expect(screen.getByLabelText("Message Alice")).toBeInTheDocument();
    await waitFor(() => expect(sendPeerSignal.mock.calls.some((call) => call[2]?.type === "direct-call.invite")).toBe(true));
    const invite = sendPeerSignal.mock.calls.find((call) => call[2]?.type === "direct-call.invite");
    expect(invite?.[0]).toBe("client-alice");
    expect(invite?.[1]).toBe("peer-alice");
    expect(invite?.[2]).toMatchObject({
      directRoomId: expect.stringMatching(/^direct_room_/),
      mode: "voice",
      sourceClientId: "client-lee",
      targetClientId: "client-alice",
      type: "direct-call.invite"
    });
  });

  it("does not offer direct messages from your own avatar context menu", async () => {
    renderChat();

    fireEvent.contextMenu(await memberRailAvatar("Alice", "Alice (you)"), { clientX: 80, clientY: 90 });

    expect(await screen.findByRole("menuitem", { name: "Set roles" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Send DM" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Message Alice")).not.toBeInTheDocument();
  });

  it("opens a focused direct-message draft from a message author avatar", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const initialState = {
      ...state,
      messages: { m1: { ...state.messages.m1, authorId: "lee", authorName: "Lee" } },
      directThreads: {},
      directMessages: {}
    };
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: initialState, operation }; }), initialState);

    const messageLog = await screen.findByRole("log", { name: "# general messages" });
    fireEvent.contextMenu(within(messageLog).getByLabelText("Lee avatar"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));

    expect(sent).toHaveLength(0);
    expect(screen.getByLabelText("Message Lee")).toHaveFocus();
  });

  it("opens role-tag assignment from the member context menu and saves multiple roles", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    const roleState: ChatState = {
      ...state,
      memberRoles: { lee: { memberId: "lee", roleIds: [] } },
      roleDefinitions: {
        launch: { id: "launch", name: "Launch Lead", description: "Launch coordination", color: "#38bdf8", rank: 1, grants: [{ scopeType: "*", scopeId: "*", role: "viewer" }] }
      },
      scopedRoles: {
        roles: {
          launch: {
            roleId: "launch",
            generation: 1,
            revision: 1,
            definitionHash: "sha256:launch",
            name: "Launch Lead",
            description: "Launch coordination",
            color: "#38bdf8",
            rules: []
          }
        },
        assignments: {},
        memberOverrides: {}
      }
    };
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: roleState, operation }; }), roleState);

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Set roles" }));
    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });

    expect(within(manageDialog).getByRole("heading", { name: "Role tags for Lee" })).toBeInTheDocument();
    await user.click(within(manageDialog).getAllByRole("checkbox", { name: "Launch Lead role tag" })[0]);
    await user.click(within(manageDialog).getByRole("button", { name: "Save roles" }));

    await waitFor(() => expect(sent.some((operation) => operation.schemaAction === "memberRoleAssign" && operation.payload.roleId === "launch")).toBe(true));
    expect(sent.find((operation) => operation.schemaAction === "memberRoleAssign" && operation.payload.roleId === "launch")).toMatchObject({ payload: { memberId: "lee", roleId: "launch", generation: 1 } });
  });

  it("assigns system roles through the signed room authority API", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const roleState: ChatState = {
      ...state,
      roleDefinitions: {
        moderator: {
          id: "moderator",
          name: "Moderator",
          description: "Room moderator",
          color: "#f59e0b",
          rank: 2,
          systemRole: true,
          grants: []
        }
      }
    };
    const setMemberRoles = vi.fn(async (memberId: string, roleIds: string[]) => ({
      memberId,
      roleIds
    }));
    const sent: any[] = [];
    renderChat(
      vi.fn(async (operation) => {
        sent.push(operation);
        return { ok: true, state: roleState, operation };
      }),
      roleState,
      { memberId: "alice", deviceId: "dev", role: "admin", displayName: "Alice" },
      { management: { setMemberRoles } }
    );

    await user.click(await screen.findByRole("button", { name: "Manage" }));
    const manageDialog = await screen.findByRole("dialog", { name: "Manage" });
    await user.click(within(manageDialog).getByRole("button", { name: /^Members/ }));
    const leeRow = within(manageDialog).getAllByTestId("manage-member-row")
      .find((row) => row.textContent?.includes("Lee"));
    expect(leeRow).toBeTruthy();
    await user.click(leeRow!);
    await user.click(within(manageDialog).getAllByRole("checkbox", { name: "Moderator role tag" })[0]);
    await user.click(within(manageDialog).getByRole("button", { name: "Save roles" }));

    await waitFor(() => expect(setMemberRoles).toHaveBeenCalledWith("lee", ["moderator"]));
    expect(sent).toHaveLength(0);
  });

  it("renders presence when member role ids arrive as unresolved expression wrappers", async () => {
    renderChat(undefined, {
      ...state,
      memberRoles: {
        alice: {
          memberId: "alice",
          roleIds: { $expr: ["admin"], fallback: [] }
        } as any
      }
    });

    expect(await screen.findByRole("button", { name: "Alice (you)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lee, online" })).toBeInTheDocument();
  });

  it("stays in the first DM while the DM list catches up with the send", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const thread = { id: "reserved-alice-lee", userIds: ["alice", "lee"] };
    const message = { id: "first", threadId: thread.id, body: "Test", authorId: "alice", reactions: {}, createdAt: 2 };
    const committed = { ...state, directThreads: { [thread.id]: thread }, directMessages: { first: message } };
    let publishDMs!: (groups: unknown[]) => void;
    const { sendOperation } = renderChat(
      vi.fn(async (operation) => ({ ok: true, state: committed, operation })),
      { ...state, directThreads: {}, directMessages: {} },
      undefined,
      {
        getDMs: async () => [],
        subscribeDMs(listener: typeof publishDMs) {
          publishDMs = listener;
          return () => {};
        }
      }
    );

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"));
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));
    await user.type(await screen.findByLabelText("Message Lee"), "Test{Enter}");
    await waitFor(() => expect(sendOperation).toHaveBeenCalledWith(expect.objectContaining({
      schemaAction: "directMessageSend", payload: expect.objectContaining({ body: "Test" })
    })));
    expect(screen.queryByLabelText("Message # general")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Message Lee")).toBeInTheDocument();
    act(() => publishDMs([{ thread, messages: [message] }]));
    expect(await screen.findByText("Test")).toBeInTheDocument();
    expect(screen.getByLabelText("Message Lee")).toBeInTheDocument();
  });

  it("creates the direct-message thread only when the first message is sent", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const initialState = { ...state, directThreads: {}, directMessages: {} };
    const sent: any[] = [];
    renderChat(
      vi.fn(async (operation) => { sent.push(operation); return { ok: true, state: initialState, operation }; }),
      initialState
    );

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));
    await user.type(screen.getByLabelText("Message Lee"), "Private update");
    const composer = screen.getByLabelText("Message Lee").closest("footer");
    if (!composer) throw new Error("Expected direct-message composer");
    await user.click(within(composer).getByRole("button", { name: "Send DM" }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ type: "directMessageSend", schemaAction: "directMessageSend", payload: { userIds: ["alice", "lee"], body: "Private update" } });
  });

  it("hides direct message threads that are not core NIP-17 threads", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const sent: any[] = [];
    renderChat(vi.fn(async (operation) => { sent.push(operation); return { ok: true, state, operation }; }), {
      ...state,
      directThreads: {
        dm_alice__lee: { id: "dm_alice__lee", protocol: "legacy.plaintext", userIds: ["alice", "lee"], topic: "Wrong app" }
      },
      directMessages: {
        dm_msg_1: { id: "dm_msg_1", protocol: "legacy.plaintext", threadId: "dm_alice__lee", body: "Wrong app message", authorId: "lee", reactions: {}, createdAt: 2 }
      }
    });

    expect(await screen.findByText("Welcome to the live chat app")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lee, 1 unread DM" })).not.toBeInTheDocument();
    expect(screen.queryByText("Wrong app message")).not.toBeInTheDocument();

    fireEvent.contextMenu(await memberRailAvatar("Lee", "Lee, online"), { clientX: 80, clientY: 90 });
    await user.click(await screen.findByRole("menuitem", { name: "Send DM" }));
    expect(sent).toHaveLength(0);
    expect(screen.getByLabelText("Message Lee")).toHaveFocus();
  });
});
