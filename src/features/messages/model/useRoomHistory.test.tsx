import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRoomHistory } from "@features/messages/model/useRoomHistory";

describe("useRoomHistory", () => {
  it("checks the newest page on open and shows Load older only when more exists", async () => {
    const loadRoomHistory = vi.fn().mockResolvedValueOnce({ records: [{ id: "new", body: "newest" }], events: [{ id: "e1" }], total: 51, nextBeforeHlc: "cursor-1" });
    const live = { loadRoomHistory } as any;
    const { result } = renderHook(() => useRoomHistory(live, "general"));
    expect(result.current.hasMore).toBe(false);
    await waitFor(() => expect(result.current.hasMore).toBe(true));
    expect(loadRoomHistory).toHaveBeenCalledWith(expect.objectContaining({
      scope: { scopeType: "channel", scopeId: "general" },
      beforeHlc: "~",
      limit: 50,
      timeoutMs: 10_000,
      signal: expect.any(AbortSignal)
    }));
    expect(result.current.cursor).toBe("cursor-1");
    loadRoomHistory.mockResolvedValueOnce({ records: [{ id: "old", body: "older" }], events: [{ id: "e0" }], total: 1 });
    await act(async () => { await result.current.loadOlder(); });
    expect(loadRoomHistory.mock.calls[1][0]).toEqual(expect.objectContaining({ beforeHlc: "cursor-1" }));
    await waitFor(() => expect(result.current.records).toHaveLength(2));
    expect(result.current.hasMore).toBe(false);
  });

  it("hides Load older when the channel has nothing older", async () => {
    const loadRoomHistory = vi.fn().mockResolvedValue({ records: [], events: [], total: 0 });
    const { result } = renderHook(() => useRoomHistory({ loadRoomHistory } as any, "general"));
    await waitFor(() => expect(loadRoomHistory).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.hasMore).toBe(false);
  });

  it("reports history errors and ignores empty or unavailable scopes", async () => {
    const loadRoomHistory = vi.fn().mockRejectedValue(new Error("history unavailable"));
    const live = { loadRoomHistory } as any;
    const { result, rerender } = renderHook(({ scopeId }) => useRoomHistory(live, scopeId), { initialProps: { scopeId: "general" } });
    await waitFor(() => expect(result.current.error).toBe("Couldn't load older messages."));
    // A failure keeps Retry available.
    expect(result.current.hasMore).toBe(true);
    rerender({ scopeId: undefined });
    await act(async () => { await result.current.loadOlder(); });
    expect(loadRoomHistory).toHaveBeenCalledTimes(1);
  });

  it("does not dispatch without a scope", () => {
    const live = { loadRoomHistory: vi.fn() } as any;
    const { result } = renderHook(() => useRoomHistory(live));
    act(() => { result.current.loadOlder(); });
    expect(live.loadRoomHistory).not.toHaveBeenCalled();
  });

  it("cancels an in-flight request and normalizes non-error failures", async () => {
    let resolveHistory!: (value: any) => void;
    const loadRoomHistory = vi.fn(() => new Promise((resolve) => { resolveHistory = resolve; }));
    const live = { loadRoomHistory } as any;
    const { result, unmount } = renderHook(() => useRoomHistory(live, "general"));
    await waitFor(() => expect(loadRoomHistory).toHaveBeenCalled());
    unmount();
    resolveHistory({ records: [], events: [], total: 0 });
    const failed = { loadRoomHistory: vi.fn().mockRejectedValue("failure") } as any;
    const second = renderHook(() => useRoomHistory(failed, "general"));
    await waitFor(() => expect(second.result.current.error).toBe("Couldn't load older messages."));
  });

});
