import { useEffect, useRef, useState } from "react";
import type { EncryptedEventResponse, Room } from "@mtngg/sdk/client";
import type { Mosh } from "../../../../types";

export type RoomHistoryState = {
  error?: string;
  loading: boolean;
  records: Array<Record<string, unknown>>;
  cursor?: string;
  hasMore?: boolean;
  loadOlder: () => Promise<void>;
};
export type RoomHistoryScopeType = "channel" | "thread" | "direct.thread";

const PAGE_SIZE = 50;
// Sorts after every HLC ("<15 digits>:<6 digits>:<device>"), so a page before
// it is the newest page.
const LATEST_HLC = "~";

function recordsFromResponse(response: EncryptedEventResponse) {
  return (response.records || []).filter((record): record is Record<string, unknown> => Boolean(record) && typeof record === "object" && !Array.isArray(record));
}

export function useRoomHistory(live: Room<Mosh>, scopeId?: string, scopeType: RoomHistoryScopeType = "channel"): RoomHistoryState {
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  // Unknown until the first page answers, so the button never flashes for an
  // empty or short channel.
  const [hasMore, setHasMore] = useState(false);
  const request = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    request.current?.abort();
    setRecords([]);
    setCursor(undefined);
    setLoading(false);
    setError(undefined);
    setHasMore(false);
    // Ask the relay for the newest page right away: its cursor says whether
    // anything older exists, so "Load older" shows only when it can load more.
    if (scopeId) void run((signal) => live.loadRoomHistory({
      scope: { scopeType, scopeId },
      beforeHlc: LATEST_HLC,
      limit: PAGE_SIZE,
      timeoutMs: 10_000,
      signal
    }), true);
    return () => {
      request.current?.abort();
      request.current = undefined;
    };
  }, [scopeId, scopeType]);

  async function run(loader: (signal: AbortSignal) => Promise<EncryptedEventResponse>, replace = false) {
    if (!scopeId || !replace && request.current && !request.current.signal.aborted) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(undefined);
    await Promise.resolve().then(() => loader(controller.signal)).then((response) => {
      if (controller.signal.aborted) return;
      const nextRecords = recordsFromResponse(response);
      setRecords((current) => [...new Map([...(replace ? [] : current), ...nextRecords].map((record, index) => [String(record.id || record.operationId || index), record])).values()]);
      setCursor(response.nextBeforeHlc);
      setHasMore(Boolean(response.nextBeforeHlc));
      if (response.events.length && !nextRecords.length) setError("Couldn't load older messages.");
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      console.warn("Loading room history failed:", reason);
      setError("Couldn't load older messages.");
      // Keep the Retry button reachable after a failed request.
      setHasMore(true);
    }).finally(() => {
      if (request.current === controller) { request.current = undefined; setLoading(false); }
    });
  }

  function loadOlder() {
    return run((signal) => live.loadRoomHistory({
      scope: { scopeType, scopeId: scopeId! },
      beforeHlc: cursor || LATEST_HLC,
      limit: PAGE_SIZE,
      timeoutMs: 10_000,
      signal
    }));
  }

  return { cursor, error, hasMore, loading, records, loadOlder };
}
