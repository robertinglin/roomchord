import type { RoomDataScope } from "@mtngg/sdk/browser";

export type ConversationNavigationTarget = { record?: Record<string, unknown>; messageId?: string; scope?: RoomDataScope; cursor?: string; kind?: "message" | "file" | "attachment" | "member" | "channel" | "thread" };
