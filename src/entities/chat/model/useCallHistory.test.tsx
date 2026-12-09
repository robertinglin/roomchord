import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useCallHistory } from "./useCallHistory";

it("records one missed or completed session with group context and reports save errors without pretending persistence", async () => {
  const records: any[] = [];
  const addCallHistory = vi.fn(async (record) => { records.push(record); return record; });
  const personal = { callHistory: async () => records, addCallHistory, removeCallHistory: vi.fn() } as any;
  const hook = renderHook(() => useCallHistory({ personal, roomId: "room-1", connected: true }));
  await act(async () => { await hook.result.current.retryHistory(); });
  const incoming = { status: "incoming", sessionId: "call-1", mode: "voice" } as any;
  await act(async () => {
    hook.result.current.observeCall(incoming, ["alice", "bob"]);
    hook.result.current.finishCall(incoming);
    hook.result.current.finishCall(incoming);
    await hook.result.current.retryHistory();
  });
  expect(addCallHistory).toHaveBeenCalledTimes(1);
  expect(records[0]).toMatchObject({ id: "call-1", outcome: "missed", direction: "incoming", memberIds: ["alice", "bob"] });
  addCallHistory.mockRejectedValueOnce(new Error("Room offline"));
  const active = { status: "connected", sessionId: "call-2", mode: "video" } as any;
  await act(async () => {
    hook.result.current.observeCall(active, ["alice", "bob", "carol"], "group-1");
    hook.result.current.finishCall(active);
    await hook.result.current.retryHistory();
  });
  expect(hook.result.current.historyError).toBe("Room offline");
  expect(hook.result.current.history[0]).toMatchObject({ outcome: "completed", threadId: "group-1", mode: "video" });
  await act(async () => { await hook.result.current.retryHistory(); });
  expect(hook.result.current.historyError).toBe("");
  expect(records).toHaveLength(2);
});

it("does not label an answered-on-another-device invite as a missed call", async () => {
  const saved: any[] = [];
  const personal = { callHistory: async () => saved, addCallHistory: async (record: any) => { saved.push(record); return record; } } as any;
  const hook = renderHook(() => useCallHistory({ roomId: "room-1", connected: true, personal }));
  const call = { status: "incoming", sessionId: "call-1" } as any;
  await act(async () => { await hook.result.current.retryHistory(); hook.result.current.observeCall(call, ["alice", "bob"]); hook.result.current.finishCall(call, "answered-elsewhere"); await hook.result.current.retryHistory(); });
  expect(saved[0].outcome).toBe("answered-elsewhere");
});
