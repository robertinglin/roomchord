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
  jumpToCursor: (cursor: string) => Promise<void>;
};
export type RoomHistoryScopeType = "channel" | "thread" | "direct.thread";

function recordsFromResponse(response: EncryptedEventResponse) {
  return (response.records || []).filter((record): record is Record<string, unknown> => Boolean(record) && typeof record === "object" && !Array.isArray(record));
}

export function useRoomHistory(live: Room<Mosh>, scopeId?: string, scopeType: RoomHistoryScopeType = "channel"): RoomHistoryState {
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [hasMore, setHasMore] = useState(true);
  const request = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    request.current?.abort();
    setRecords([]);
    setCursor(undefined);
    setLoading(false);
    setError(undefined);
    setHasMore(true);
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
      if (response.events.length && !nextRecords.length) setError("The history was found but its authorized message records are not available yet. Reconnect and try again.");
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Encrypted room history failed.");
    }).finally(() => {
      if (request.current === controller) { request.current = undefined; setLoading(false); }
    });
  }

  function loadOlder() {
    return run((signal) => live.loadRoomHistory({
      scope: { scopeType, scopeId: scopeId! },
      ...(cursor ? { beforeHlc: cursor } : {}),
      limit: 50,
      timeoutMs: 10_000,
      signal
    }));
  }

  function jumpToCursor(nextCursor: string) {
    const value = nextCursor.trim();
    if (!value) return Promise.resolve();
    return run((signal) => live.jumpRoomHistory({
      scope: { scopeType, scopeId: scopeId! },
      beforeHlc: value,
      limit: 50,
      timeoutMs: 10_000,
      signal
    }), true);
  }

  return { cursor, error, hasMore, loading, records, loadOlder, jumpToCursor };
}
