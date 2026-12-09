import { describe, expect, it, vi } from "vitest";
import { messageTargetFromHash, resolveConversationMessage } from "./conversationNavigation";
import { consumeNotificationTarget } from "./messageLinks";

const room = (state: any, loadRoomHistory = vi.fn()) => ({ state, loadRoomHistory }) as any;

describe("authorized conversation message navigation", () => {
  it("preserves the exact named direct group and comment scope in canonical links", () => {
    expect(messageTargetFromHash("#/room/r?messageId=old&notifyDirectThread=group-2")).toEqual({ messageId: "old", scope: { scopeType: "direct.thread", scopeId: "group-2" } });
    expect(messageTargetFromHash("#/room/r?messageId=reply&notifyDirectThread=group-2&notifyThread=discussion")).toEqual({ messageId: "reply", scope: { scopeType: "thread", scopeId: "discussion" } });
    window.history.replaceState({}, "", "#/room/r?messageId=old&notifyChannel=general");
    consumeNotificationTarget(); expect(window.location.hash).toContain("notifyChannel=general");
    window.history.replaceState({}, "", "/");
  });
  it("recovers an evicted direct message before routing and never chooses another group with the same members", async () => {
    const record = { id: "older", operationId: "op-old", protocol: "mtn.direct.v1", threadId: "group-2", body: "restored", authorId: "bob", createdAt: 1 };
    const history = vi.fn().mockResolvedValue({ records: [record], events: [], total: 1 });
    const live = room({ messages: {}, directMessages: {}, comments: {}, directThreads: { first: { id: "group-1", userIds: ["alice", "bob"] }, second: { id: "group-2", userIds: ["alice", "bob"] } } }, history);
    await expect(resolveConversationMessage(live, { messageId: "op-old", scope: { scopeType: "direct.thread", scopeId: "group-2" } })).resolves.toEqual({ messageId: "older", view: "dm", threadId: "group-2" });
    expect(history).toHaveBeenCalledWith(expect.objectContaining({ messageId: "op-old", scope: { scopeType: "direct.thread", scopeId: "group-2" } }));
    await expect(resolveConversationMessage(live, { messageId: "op-old", scope: { scopeType: "direct.thread", scopeId: "group-1" } })).rejects.toThrow("no longer available");
  });
  it("opens a recovered comment under its direct parent and preserves unavailable failures", async () => {
    const comment = { id: "comment-1", threadId: "discussion", scopeType: "direct.thread", scopeId: "group-2", body: "reply" };
    const live = room({ messages: {}, directMessages: {}, comments: {} }, vi.fn().mockResolvedValue({ records: [comment], events: [], total: 1 }));
    await expect(resolveConversationMessage(live, { messageId: "comment-1", scope: { scopeType: "thread", scopeId: "discussion" } })).resolves.toEqual({ messageId: "comment-1", view: "dm", threadId: "group-2", commentThreadId: "discussion" });
    live.loadRoomHistory.mockRejectedValue(new Error("This message has been deleted."));
    await expect(resolveConversationMessage(live, { messageId: "removed", scope: { scopeType: "channel", scopeId: "general" } })).rejects.toThrow("deleted");
  });
});
