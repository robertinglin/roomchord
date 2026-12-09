import { useCallback, useEffect, useRef, useState } from "react";
import type { CallHistoryRecord, PersonalProductivityClient } from "@mtngg/sdk/browser/personalProductivity";
import type { DirectCallState } from "@mtngg/sdk/browser/types";
import type { DirectCallEndReason } from "@mtngg/sdk/browser/directCalls";

type Session = { startedAt: number; answeredAt?: number; direction: "incoming" | "outgoing"; memberIds: string[]; threadId?: string };
type Input = { personal?: PersonalProductivityClient; roomId: string; connected: boolean };

export function useCallHistory(input: Input) {
  const latest = useRef(input);
  latest.current = input;
  const sessions = useRef(new Map<string, Session>());
  const pending = useRef(new Map<string, CallHistoryRecord>());
  const finished = useRef(new Set<string>());
  const [history, setHistory] = useState<CallHistoryRecord[]>([]);
  const [historyError, setError] = useState("");
  const inFlight = useRef<Promise<void> | undefined>(undefined);

  const refreshHistory = useCallback(async () => {
    try {
      if (!latest.current.personal?.callHistory) return;
      const records = await latest.current.personal.callHistory();
      setHistory([...new Map([...records, ...pending.current.values()].map((record) => [record.id, record])).values()].sort((a, b) => b.startedAt - a.startedAt));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load call history."); }
  }, []);
  const retryHistory = useCallback(async () => {
    if (inFlight.current) return inFlight.current;
    let failed = false;
    const run = async () => {
      try {
        if (pending.current.size && !latest.current.personal?.addCallHistory) throw new Error("Encrypted call history storage is unavailable. Records are kept for this session only.");
        for (const [id, record] of pending.current) {
          await latest.current.personal!.addCallHistory(record);
          pending.current.delete(id);
        }
        setError("");
        await refreshHistory();
      } catch (cause) { failed = true; setError(cause instanceof Error ? cause.message : "Call history could not be saved. Reconnect and retry."); }
    };
    inFlight.current = run().finally(() => { inFlight.current = undefined; if (!failed && pending.current.size) void retryHistory(); });
    return inFlight.current;
  }, [refreshHistory]);
  useEffect(() => { if (input.connected) void retryHistory(); }, [input.connected, input.personal, retryHistory]);

  const observeCall = useCallback((call: DirectCallState, memberIds: string[], threadId?: string) => {
    if (!call.sessionId || call.status === "idle") return;
    const previous = sessions.current.get(call.sessionId);
    sessions.current.set(call.sessionId, {
      startedAt: previous?.startedAt || Date.now(),
      direction: previous?.direction || (call.status === "incoming" ? "incoming" : "outgoing"),
      answeredAt: previous?.answeredAt || (call.status === "connected" ? Date.now() : undefined),
      memberIds: [...new Set([...(previous?.memberIds || []), ...memberIds])],
      threadId: threadId || previous?.threadId
    });
  }, []);
  const finishCall = useCallback((call: DirectCallState, reason?: DirectCallEndReason) => {
    if (!call.sessionId || finished.current.has(call.sessionId)) return;
    const session = sessions.current.get(call.sessionId);
    if (!session || !session.memberIds.length) return;
    finished.current.add(call.sessionId);
    sessions.current.delete(call.sessionId);
    const now = Date.now();
    const record: CallHistoryRecord = {
      id: call.sessionId, roomId: latest.current.roomId, ...session,
      mode: call.mode || "voice",
      outcome: reason || (session.answeredAt ? "completed" : session.direction === "incoming" ? "missed" : "cancelled"),
      endedAt: now, updatedAt: now
    };
    pending.current.set(record.id, record);
    setHistory((records) => [record, ...records.filter((item) => item.id !== record.id)]);
    void retryHistory();
  }, [retryHistory]);
  const removeHistory = useCallback(async (id: string) => {
    try {
      if (!latest.current.personal?.removeCallHistory) throw new Error("Encrypted call history storage is unavailable.");
      await latest.current.personal.removeCallHistory(id);
      pending.current.delete(id);
      setHistory((records) => records.filter((record) => record.id !== id));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not remove call history."); }
  }, []);
  return { history, historyError, observeCall, finishCall, refreshHistory, retryHistory, removeHistory };
}
