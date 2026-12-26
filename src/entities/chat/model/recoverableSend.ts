import { applicationOperationIdFor } from "@mtngg/sdk/browser/applicationOperationId";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh } from "../../../../types";
import { deletePrivateDraft, deletePrivateDrafts, draftScopeKey, messageOperationId, readPrivateDraft, writePrivateDraft, type MessageSendOptions } from "@shared/lib/draftStorage";

type PreparedSend = { action: string; payload: Record<string, unknown>; accepted?: boolean };
const pending = new Map<string, PreparedSend>();
const inflight = new Map<string, Promise<unknown>>();
const MAX_RECEIPTS = 256;
const TERMINAL_REJECTIONS = new Set(["validation", "unauthorized", "guard", "attachment"]);

/** A terminal rejection will never succeed on retry, so its prepared payload must not be kept. */
export function isTerminalSendRejection(error: unknown): boolean {
  const code = (error as { code?: unknown } | undefined)?.code;
  return typeof code === "string" && TERMINAL_REJECTIONS.has(code);
}

function outboxScope(id: string): string {
  return `outbox:${id}`;
}

/**
 * Forget a prepared send that will not be retried, including one stored before a reload
 * whose room is no longer known to the caller.
 */
export async function discardRecoverableMessage(owner: string, clientOperationId: string): Promise<void> {
  const scope = outboxScope(clientOperationId);
  const matches = (key: string) => {
    try {
      const [keyOwner, , keyScope] = JSON.parse(key) as unknown[];
      return keyOwner === owner && keyScope === scope;
    } catch { return false; }
  };
  for (const key of [...pending.keys()]) if (matches(key) && !pending.get(key)?.accepted) pending.delete(key);
  await deletePrivateDrafts(matches).catch(() => undefined);
}

export function sendRejected(message: string, code = "validation"): Error & { code: string } {
  return Object.assign(new Error(message), { code });
}

/** Freeze the exact operation payload before dispatch. A retry cannot change its audience or attachments. */
export function dispatchRecoverableMessage(live: Room<Mosh>, action: string, payload: Record<string, unknown>, options: MessageSendOptions = {}): Promise<unknown> {
  const id = options.clientOperationId || messageOperationId();
  const key = draftScopeKey(live.actor.memberId, String(live.envelope?.room?.id || "unknown-room"), outboxScope(id));
  const running = inflight.get(key);
  if (running) return running;
  const task = (async () => {
    let prepared = pending.get(key);
    if (!prepared) {
      prepared = await readPrivateDraft<PreparedSend>(live.actor.memberId, key).catch(() => undefined);
      if (!prepared) {
        prepared = { action, payload: structuredClone(payload) };
        await writePrivateDraft(live.actor.memberId, key, prepared).catch(() => undefined);
      }
      pending.set(key, prepared);
    }
    if (prepared.accepted) {
      // Older builds persisted accepted receipts. Clean them up when encountered.
      await deletePrivateDraft(key).catch(() => undefined);
      return;
    }
    let result: unknown;
    try {
      result = await live.dispatch(prepared.action, prepared.payload, { clientOperationId: id, optimistic: false, requireCurrentAuthority: true });
    } catch (error) {
      if (isTerminalSendRejection(error)) {
        pending.delete(key);
        await deletePrivateDraft(key).catch(() => undefined);
      }
      throw error;
    }
    // A delivered operation needs only an in-memory receipt to collapse duplicate retries in this tab.
    // Its private body and the on-device outbox record are dropped.
    pending.set(key, { action: prepared.action, payload: {}, accepted: true });
    // Persistence errors after acceptance must never turn a delivered send into a failed send.
    await deletePrivateDraft(key).catch(() => undefined);
    if (pending.size > MAX_RECEIPTS) {
      for (const [receiptKey, receipt] of pending) {
        if (receiptKey !== key && receipt.accepted) pending.delete(receiptKey);
        if (pending.size <= MAX_RECEIPTS) break;
      }
    }
    return result;
  })();
  inflight.set(key, task);
  void task.finally(() => { inflight.delete(key); }).catch(() => undefined);
  return task;
}

/** Tells if the room already holds the message of a send whose confirmation this device did not see. */
export function isMessageDelivered(live: Pick<Room<Mosh>, "actor" | "state">, clientOperationId: string): boolean {
  const { memberId, deviceId } = live.actor;
  if (!memberId || !deviceId) return false;
  let operationId: string;
  try {
    operationId = applicationOperationIdFor(memberId, deviceId, clientOperationId);
  } catch {
    return false;
  }
  const { messages, directMessages, comments } = live.state;
  return `message_${operationId}` in (messages || {})
    || `direct_message_${operationId}` in (directMessages || {})
    || Object.values(comments || {}).some((comment) => comment.operationId === operationId);
}
