import { useEffect, useRef } from "react";
import { playSound } from "@shared/lib/sound";
import { parseMentionedMemberIds } from "@entities/chat/model/mentions";
import type { ChatState } from "@entities/chat/model/types";

type Input = {
  actorId: string;
  state: ChatState;
  joinedMediaRoomId?: string;
  joinedRoomParticipantIds: string[];
  muted: boolean;
  deafened: boolean;
  callStatus: string;
  blockedMemberIds: string[];
  /** True while the person is looking at the app; message chimes stay quiet for the open conversation. */
  visibleMessageScope?: string;
};

type SoundMessage = { id: string; authorId?: string; body?: string; createdAt?: number; channelId?: string; threadId?: string };

const GROUP_MENTION_RE = /@(everyone|here)\b/;

function messagesOf(state: ChatState): SoundMessage[] {
  return [...Object.values(state.messages || {}), ...Object.values(state.directMessages || {})] as SoundMessage[];
}

// Maps chat state transitions to interaction sounds. The first observation
// of each source only primes the refs, so history loading never plays.
export function useChatSounds(input: Input) {
  const seenMessages = useRef<Set<string> | undefined>(undefined);
  const sessionStart = useRef(Date.now());
  useEffect(() => {
    const messages = messagesOf(input.state);
    if (!seenMessages.current) { seenMessages.current = new Set(messages.map((message) => message.id)); return; }
    let cue: "message" | "mention" | undefined;
    for (const message of messages) {
      if (seenMessages.current.has(message.id)) continue;
      seenMessages.current.add(message.id);
      // Old messages arriving late (history pages, bundles) stay silent.
      if (Number(message.createdAt || 0) < sessionStart.current - 60_000) continue;
      if (message.authorId === input.actorId || (message.authorId && input.blockedMemberIds.includes(message.authorId))) continue;
      // Like Discord, nothing plays for the conversation you're already looking at.
      const onScreen = (message.channelId || message.threadId) === input.visibleMessageScope && !(typeof document !== "undefined" && document.hidden);
      if (onScreen) continue;
      const body = message.body || "";
      if (parseMentionedMemberIds(body).includes(input.actorId) || GROUP_MENTION_RE.test(body)) cue = "mention";
      else if (!cue) cue = "message";
    }
    if (cue) playSound(cue);
  }, [input.state, input.actorId, input.blockedMemberIds, input.visibleMessageScope]);

  const room = useRef(input.joinedMediaRoomId);
  useEffect(() => {
    if (room.current === input.joinedMediaRoomId) return;
    playSound(input.joinedMediaRoomId ? "voiceJoin" : "voiceLeave");
    room.current = input.joinedMediaRoomId;
  }, [input.joinedMediaRoomId]);

  const peers = useRef<{ roomId?: string; ids: Set<string> }>({ roomId: input.joinedMediaRoomId, ids: new Set(input.joinedRoomParticipantIds) });
  useEffect(() => {
    const next = new Set(input.joinedRoomParticipantIds.filter((id) => id !== input.actorId));
    const previous = peers.current;
    peers.current = { roomId: input.joinedMediaRoomId, ids: next };
    if (!input.joinedMediaRoomId || previous.roomId !== input.joinedMediaRoomId) return;
    if ([...next].some((id) => !previous.ids.has(id))) playSound("peerJoin");
    else if ([...previous.ids].some((id) => !next.has(id))) playSound("peerLeave");
  }, [input.joinedRoomParticipantIds, input.joinedMediaRoomId, input.actorId]);

  const voice = useRef({ muted: input.muted, deafened: input.deafened });
  useEffect(() => {
    const previous = voice.current;
    voice.current = { muted: input.muted, deafened: input.deafened };
    if (previous.deafened !== input.deafened) playSound(input.deafened ? "deafen" : "undeafen");
    else if (previous.muted !== input.muted) playSound(input.muted ? "mute" : "unmute");
  }, [input.muted, input.deafened]);

  const call = useRef(input.callStatus);
  useEffect(() => {
    const previous = call.current;
    call.current = input.callStatus;
    if (previous === input.callStatus) return;
    if (input.callStatus === "incoming") playSound("ring");
    else if (input.callStatus === "connected") playSound("callConnected");
    else if (previous === "connected" && input.callStatus !== "connecting") playSound("callEnded");
  }, [input.callStatus]);

  // An unanswered incoming call keeps ringing every few seconds.
  useEffect(() => {
    if (input.callStatus !== "incoming") return;
    const timer = window.setInterval(() => playSound("ring"), 3500);
    return () => window.clearInterval(timer);
  }, [input.callStatus]);
}
