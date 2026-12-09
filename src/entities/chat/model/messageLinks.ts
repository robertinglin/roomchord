import { buildHashRoute, hashPath, hashSearchParams } from "@mtngg/sdk/browser/hashRoute";
import { roomSearchParamsWithoutConfig } from "@mtngg/sdk/browser/roomLink";

export const MESSAGE_NAVIGATION_EVENT = "mosh:message-navigation";

const MESSAGE_HASH_PREFIX = "message-";
const MESSAGE_QUERY_PARAM = "messageId";
const NOTIFY_CHANNEL_PARAM = "notifyChannel";
const NOTIFY_DM_PARAM = "notifyDm";
const NOTIFY_DIRECT_THREAD_PARAM = "notifyDirectThread";
const NOTIFY_THREAD_PARAM = "notifyThread";

const ROOM_DEEP_LINK_PREFIXES = ["/room/", "/matterhorn/launch/", "/matterhorn/invite/"];

function currentRoomDeepLinkPath() {
  const path = hashPath();
  return ROOM_DEEP_LINK_PREFIXES.some((prefix) => path.startsWith(prefix)) ? path : undefined;
}

function absoluteHashHref(hashRoute: string) {
  if (typeof window === "undefined") return hashRoute;
  const url = new URL(window.location.href);
  url.hash = hashRoute.startsWith("#") ? hashRoute.slice(1) : hashRoute;
  return url.toString();
}

export type NotificationTarget = ({ channelId: string } | { directThreadId: string } | { dmMemberId: string }) & { threadId?: string; messageId?: string };

export function messageAnchorId(messageId: string) {
  return `${MESSAGE_HASH_PREFIX}${messageId}`;
}

export function messageHref(messageId: string, location?: { channelId?: string; directThreadId?: string; threadId?: string }) {
  if (typeof window !== "undefined") {
    const path = hashPath();
    if (path.startsWith("/room/")) {
      const params = roomSearchParamsWithoutConfig(hashSearchParams());
      for (const key of [NOTIFY_CHANNEL_PARAM, NOTIFY_DM_PARAM, NOTIFY_DIRECT_THREAD_PARAM, NOTIFY_THREAD_PARAM]) params.delete(key);
      params.set(MESSAGE_QUERY_PARAM, messageId);
      if (location?.channelId) params.set(NOTIFY_CHANNEL_PARAM, location.channelId);
      if (location?.directThreadId) params.set(NOTIFY_DIRECT_THREAD_PARAM, location.directThreadId);
      if (location?.threadId) params.set(NOTIFY_THREAD_PARAM, location.threadId);
      return buildHashRoute(path, params);
    }
  }
  return `#${encodeURIComponent(messageAnchorId(messageId))}`;
}

// Builds the deep link baked into a push notification. Mirrors messageHref:
// we reuse the recipient-shared room route and strip room config so the link is
// safe to embed. Returns undefined when we are not on a room route (the SDK then
// falls back to its default hash link).
export function notificationHref(target: NotificationTarget): string | undefined {
  if (typeof window === "undefined") return undefined;
  const path = currentRoomDeepLinkPath();
  if (!path) return undefined;
  const params = roomSearchParamsWithoutConfig(hashSearchParams());
  for (const key of [NOTIFY_CHANNEL_PARAM, NOTIFY_DM_PARAM, NOTIFY_DIRECT_THREAD_PARAM, NOTIFY_THREAD_PARAM, MESSAGE_QUERY_PARAM]) params.delete(key);
  if ("channelId" in target) params.set(NOTIFY_CHANNEL_PARAM, target.channelId);
  else if ("directThreadId" in target) params.set(NOTIFY_DIRECT_THREAD_PARAM, target.directThreadId);
  else params.set(NOTIFY_DM_PARAM, target.dmMemberId);
  if (target.threadId) params.set(NOTIFY_THREAD_PARAM, target.threadId);
  if (target.messageId) params.set(MESSAGE_QUERY_PARAM, target.messageId);
  return absoluteHashHref(buildHashRoute(path, params));
}

export function notificationTargetFromHash(hash?: string): NotificationTarget | undefined {
  const params = hashSearchParams(hash);
  const messageId = params.get(MESSAGE_QUERY_PARAM);
  const threadId = params.get(NOTIFY_THREAD_PARAM);
  const extra = { ...(messageId ? { messageId } : {}), ...(threadId ? { threadId } : {}) };
  const channelId = params.get(NOTIFY_CHANNEL_PARAM);
  if (channelId) return { channelId, ...extra };
  const directThreadId = params.get(NOTIFY_DIRECT_THREAD_PARAM);
  if (directThreadId) return { directThreadId, ...extra };
  const dmMemberId = params.get(NOTIFY_DM_PARAM);
  if (dmMemberId) return { dmMemberId, ...extra };
  return undefined;
}

export function consumeNotificationTarget() {
  const params = hashSearchParams();
  if (params.has(MESSAGE_QUERY_PARAM)) return;
  for (const key of [NOTIFY_CHANNEL_PARAM, NOTIFY_DM_PARAM, NOTIFY_DIRECT_THREAD_PARAM, NOTIFY_THREAD_PARAM]) params.delete(key);
  const url = new URL(window.location.href);
  url.hash = buildHashRoute(hashPath(), params);
  window.history.replaceState(window.history.state, "", url);
}

export function messageIdFromHash(hash: string) {
  const params = hashSearchParams(hash);
  const linkedMessage = params.get(MESSAGE_QUERY_PARAM);
  if (linkedMessage) return linkedMessage;

  const value = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!value.startsWith(MESSAGE_HASH_PREFIX)) return undefined;
  try {
    return decodeURIComponent(value.slice(MESSAGE_HASH_PREFIX.length));
  } catch {
    return value.slice(MESSAGE_HASH_PREFIX.length);
  }
}

export function requestMessageNavigation(messageId: string, location?: { channelId?: string; directThreadId?: string; threadId?: string }) {
  const hash = messageHref(messageId, location);
  window.history.pushState(window.history.state, "", hash);
  window.dispatchEvent(new CustomEvent(MESSAGE_NAVIGATION_EVENT, { detail: { hash } }));
}
