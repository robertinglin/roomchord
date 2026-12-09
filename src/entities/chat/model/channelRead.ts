export type ChatReadCursor = { createdAt: number; operationId: string };
export type CurrentReadTag = { messageId?: string; operationId?: string; createdAt?: number };

type ReadTagDispatcher = {
  state?: unknown;
  dispatch: (action: string, payload: Record<string, unknown>) => Promise<unknown>;
};

type ReadableChannelMessage = {
  id?: string;
  channelId?: string;
  createdAt?: number;
  deletedAt?: number | null;
};

const acceptedReadTags = new WeakMap<ReadTagDispatcher, Map<string, ChatReadCursor>>();
const compareCursor = (a: ChatReadCursor, b: ChatReadCursor) => a.createdAt - b.createdAt || (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0);
const inflightReadCursors = new WeakMap<ReadTagDispatcher, Map<string, Map<string, ChatReadCursor>>>();
const pendingReadTags = new WeakMap<ReadTagDispatcher, Set<string>>();

export function latestChannelReadCursor(messages: ReadableChannelMessage[], channelId: string): ChatReadCursor | undefined {
  const latest = messages
    .filter((message) => message.channelId === channelId && !message.deletedAt)
    .reduce<ReadableChannelMessage | undefined>((current, message) => {
      if (!current) return message;
      const currentAt = Number(current.createdAt || 0);
      const messageAt = Number(message.createdAt || 0);
      return messageAt > currentAt || messageAt === currentAt && String(message.id || "") > String(current.id || "")
        ? message
        : current;
    }, undefined);
  if (!latest?.id) return undefined;
  return { createdAt: Number(latest.createdAt || 0), operationId: String(latest.id) };
}

export function markReadTag(
  dispatcher: ReadTagDispatcher | undefined,
  scopeType: string,
  scopeId: string,
  cursor: ChatReadCursor | undefined,
  currentReadTag?: CurrentReadTag
): Promise<unknown> | undefined {
  if (!dispatcher || !cursor) return undefined;
  if (currentReadTag?.messageId === cursor.operationId || currentReadTag?.operationId === cursor.operationId) return undefined;

  const scopeKey = JSON.stringify([scopeType, scopeId]);
  const accepted = acceptedReadTags.get(dispatcher) || new Map<string, ChatReadCursor>();
  acceptedReadTags.set(dispatcher, accepted);
  const previous = accepted.get(scopeKey);
  const knownId = currentReadTag?.messageId || currentReadTag?.operationId;
  const state = dispatcher.state as Record<string, Record<string, { id?: string; operationId?: string; createdAt?: number }>> | undefined;
  const knownMessage = knownId ? [state?.messages, state?.directMessages, state?.comments].flatMap((values) => Object.values(values || {})).find((message) => message.id === knownId || message.operationId === knownId) : undefined;
  const knownAt = currentReadTag?.createdAt ?? knownMessage?.createdAt;
  const known = knownId && knownAt !== undefined ? { createdAt: knownAt, operationId: knownId } : undefined;
  const scopes = inflightReadCursors.get(dispatcher) || new Map<string, Map<string, ChatReadCursor>>();
  const inScope = scopes.get(scopeKey) || new Map<string, ChatReadCursor>();
  if ([...inScope.values()].some((value) => compareCursor(cursor, value) <= 0)) return undefined;
  if (previous && compareCursor(cursor, previous) <= 0 || known && compareCursor(cursor, known) <= 0) return undefined;
  const pendingForDispatch = pendingReadTags.get(dispatcher) || new Set<string>();
  const cursorKey = JSON.stringify([scopeType, scopeId, cursor.operationId]);
  if (pendingForDispatch.has(cursorKey)) return undefined;

  inScope.set(cursor.operationId, cursor); scopes.set(scopeKey, inScope); inflightReadCursors.set(dispatcher, scopes);
  pendingForDispatch.add(cursorKey);
  pendingReadTags.set(dispatcher, pendingForDispatch);
  const release = () => {
    inScope.delete(cursor.operationId); if (!inScope.size) scopes.delete(scopeKey);
    pendingForDispatch.delete(cursorKey);
    if (pendingForDispatch.size === 0) pendingReadTags.delete(dispatcher);
  };
  let request: Promise<unknown>;
  try {
    request = dispatcher.dispatch("read.tag.set", {
      scopeType,
      scopeId,
      operationId: cursor.operationId,
      messageId: cursor.operationId,
      readAt: Date.now()
    });
  } catch (error) {
    release();
    throw error;
  }
  return request.then((result) => {
    const latest = accepted.get(scopeKey);
    if (!latest || compareCursor(cursor, latest) > 0) accepted.set(scopeKey, cursor);
    acceptedReadTags.set(dispatcher, accepted);
    return result;
  }).finally(release);
}

export function markChannelRead(
  dispatcher: ReadTagDispatcher | undefined,
  messages: ReadableChannelMessage[],
  channelId: string,
  currentReadTag?: CurrentReadTag
): Promise<unknown> | undefined {
  return markReadTag(dispatcher, "channel", channelId, latestChannelReadCursor(messages, channelId), currentReadTag);
}
