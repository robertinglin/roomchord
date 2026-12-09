import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useChatSyncEffects } from "./useChatSyncEffects";

function uiActions() {
  return {
    ensureActiveChannel: vi.fn(),
    ensureActiveThread: vi.fn(),
    leaveEmptyDmView: vi.fn(),
    clearDraftDirectThread: vi.fn(),
    setActiveThreadId: vi.fn(),
    clearRoutedHash: vi.fn(),
    setNavigationError: vi.fn(),
    openLinkedMessage: vi.fn(),
    setPendingScrollMessageId: vi.fn(),
    refreshRecentVoiceJoin: vi.fn(),
    archiveJoinedMediaRoom: vi.fn(),
    markDirectThreadRead: vi.fn()
  } as any;
}

function syncInput(options: Record<string, unknown> = {}) {
  return {
    live: { actor: { memberId: "alice" }, dispatch: vi.fn().mockResolvedValue({ ok: true }) },
    channels: [{ id: "general" }],
    currentChannelId: "general",
    feedMessages: [{ id: "channel-message", channelId: "general", createdAt: 20 }],
    showingDm: false,
    state: { members: { alice: { readTags: {} } }, messages: {}, directMessages: {}, rooms: [] },
    threads: [],
    ui: uiActions(),
    ...options
  } as any;
}

describe("visible chat read cursors", () => {
  it("does not consume channel activity merely because the channel is selected", () => {
    const input = syncInput();
    renderHook(() => useChatSyncEffects(input));
    expect(input.live.dispatch).not.toHaveBeenCalled();
  });

  it("does not consume direct activity merely because the thread is selected", () => {
    const input = syncInput({
      currentChannelId: undefined,
      currentThreadId: "thread-1",
      showingDm: true,
      feedMessages: [],
      state: {
        members: { alice: { readTags: {} } },
        messages: {},
        directMessages: {
          "direct-message": { id: "direct-message", protocol: "mtn.direct.v1", threadId: "thread-1", createdAt: 30 }
        },
        rooms: []
      }
    });
    renderHook(() => useChatSyncEffects(input));
    expect(input.live.dispatch).not.toHaveBeenCalled();
  });
});


describe("old and repeated message links", () => {
  afterEach(() => window.history.replaceState({}, "", "/"));
  it("recovers before routing and handles another click on the identical canonical hash", async () => {
    const hash = "#/room/r?messageId=old&notifyChannel=general";
    window.history.replaceState({}, "", hash);
    const state = { messages: {}, directMessages: {}, comments: {}, channels: [{ id: "general" }], rooms: [] };
    const history = vi.fn().mockResolvedValue({ records: [{ id: "old", channelId: "general", body: "restored" }], events: [], total: 1 });
    const input = syncInput({ state, live: { state, loadRoomHistory: history, actor: { memberId: "alice" } } });
    const { unmount } = renderHook(() => useChatSyncEffects(input));
    await waitFor(() => expect(input.ui.openLinkedMessage).toHaveBeenCalledTimes(1));
    expect(history).toHaveBeenCalledWith(expect.objectContaining({ messageId: "old", scope: { scopeType: "channel", scopeId: "general" } }));
    act(() => window.dispatchEvent(new CustomEvent("mosh:message-navigation", { detail: { hash } })));
    await waitFor(() => expect(input.ui.openLinkedMessage).toHaveBeenCalledTimes(2));
    expect(window.location.hash).toContain("notifyChannel=general"); unmount();
  });
  it("reports deleted saved-room activity targets instead of leaving a permanent pending scroll", async () => {
    const state = { messages: {}, directMessages: {}, comments: {}, rooms: [] };
    const input = syncInput({ state, live: { state, appContext: { view: "dm", threadId: "group-2", messageId: "removed" },
      loadRoomHistory: vi.fn().mockRejectedValue(new Error("This message has been deleted.")), actor: { memberId: "alice" } } });
    renderHook(() => useChatSyncEffects(input));
    await waitFor(() => expect(input.ui.setNavigationError).toHaveBeenCalledWith("This message has been deleted."));
    expect(input.ui.openLinkedMessage).not.toHaveBeenCalled(); expect(input.ui.setPendingScrollMessageId).toHaveBeenCalledWith(undefined);
  });
});
