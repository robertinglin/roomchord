import { expect, it, vi } from "vitest";
import { mediaActions } from "./mediaActions";
import { defaultVoicePreferences } from "../localVoicePreferences";
it("never invents a joined room when the media controller rejects a join or update", async () => {
  const room = { id: "voice-1", name: "Lounge", locked: false, roleAccess: {} } as any;
  const setJoinedMediaRoomId = vi.fn();
  const input = {
    live: { actor: { memberId: "alice" } }, localVoicePreferences: defaultVoicePreferences(),
    localMediaSettings: { audio: true, video: false }, heldMediaRoomIds: {},
    view: { actorRoleIds: [], actorCanManageRooms: true, visibleRooms: [room], joinedRoomId: undefined, threads: [] },
    media: { joinRoom: vi.fn(() => false), updateRoomMedia: vi.fn(() => false) },
    directCalls: { state: { status: "idle" }, memberIds: [] },
    ui: { setLocalMediaSettings: vi.fn(), setJoinedMediaRoomId, selectMediaRoom: vi.fn(), clearMediaRoomHold: vi.fn(), setSelectedMediaRoomId: vi.fn() }
  } as any;
  await mediaActions(input).joinMediaRoom(room);
  await mediaActions(input).updateMediaRoom(room, { audio: true });
  input.view.joinedRoomId = room.id;
  await mediaActions(input).selectMediaRoom(room);
  expect(setJoinedMediaRoomId).not.toHaveBeenCalled();
});
it("holds the listed room before resuming direct media and requires End/Cancel when replacing another direct call", async () => {
  const room = { id: "voice-1", name: "Lounge" } as any;
  const order: string[] = [];
  const input = {
    live: { actor: { memberId: "alice" } }, localVoicePreferences: defaultVoicePreferences(), localMediaSettings: {}, heldMediaRoomIds: {}, heldDirectCallRoomId: "direct-1",
    view: { joinedRoomId: room.id, visibleRooms: [room], threads: [] },
    media: { updateRoomMedia: vi.fn(() => order.push("hold listed capture")) },
    directCalls: { state: { status: "connected", directRoomId: "direct-1", media: { audio: false } }, memberIds: ["alice", "bob"], updateMedia: vi.fn(() => order.push("resume direct capture")), endCall: vi.fn(), callMember: vi.fn(() => true) },
    requestCallSwitch: vi.fn(async () => "cancel"),
    ui: { holdMediaRoom: vi.fn(() => order.push("record listed hold")), clearDirectCallHold: vi.fn(() => order.push("clear direct hold")) }
  } as any;
  mediaActions(input).resumeActiveDirectCall();
  expect(order).toEqual(["hold listed capture", "record listed hold", "clear direct hold", "resume direct capture"]);
  expect(await mediaActions(input).startDirectCall("carol")).toBe(false);
  expect(input.requestCallSwitch).toHaveBeenCalledWith(expect.objectContaining({ allowHold: false }));
  expect(input.directCalls.endCall).not.toHaveBeenCalled();
  input.requestCallSwitch.mockResolvedValueOnce("end");
  expect(await mediaActions(input).startDirectCall("carol")).toBe(true);
  expect(input.directCalls.endCall).toHaveBeenCalledOnce();
  expect(input.directCalls.callMember).toHaveBeenCalledWith("carol", "voice");
});
it("does not resume a different group's scoped call just because its members match", async () => {
  const input = {
    live: { actor: { memberId: "alice" } }, localVoicePreferences: defaultVoicePreferences(), heldMediaRoomIds: {},
    view: { visibleRooms: [], threads: [{ id: "group-two", userIds: ["alice", "bob", "carol"] }] },
    media: {},
    directCalls: { state: { status: "connected", directRoomId: "direct-one" }, threadId: "group-one", memberIds: ["alice", "bob", "carol"], updateMedia: vi.fn(), endCall: vi.fn(), callThread: vi.fn(async () => true) },
    requestCallSwitch: vi.fn(async () => "cancel"),
    ui: { clearDirectCallHold: vi.fn() }
  } as any;
  expect(await mediaActions(input).startThreadCall("group-two")).toBe(false);
  expect(input.requestCallSwitch).toHaveBeenCalledWith(expect.objectContaining({ allowHold: false }));
  expect(input.directCalls.updateMedia).not.toHaveBeenCalled();
  expect(input.directCalls.callThread).not.toHaveBeenCalled();
  input.requestCallSwitch.mockResolvedValueOnce("end");
  expect(await mediaActions(input).startThreadCall("group-two")).toBe(true);
  expect(input.directCalls.callThread).toHaveBeenCalledWith(["alice", "bob", "carol"], "voice", "group-two");
});
