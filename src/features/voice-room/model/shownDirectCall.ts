import type { ChatDirectCalls } from "@entities/chat/model/useChatDirectCalls";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";

type Input = {
  directCalls: ChatDirectCalls;
  voicePreferences: VoicePreferences;
  held?: boolean;
  title?: string;
  onResume?: () => void;
};

/** The direct call that the app shows, or nothing when no call has started. The panel and the call view use the same values. */
export function shownDirectCall({ directCalls: calls, voicePreferences, held, title, onResume }: Input) {
  const call = calls.state;
  if (call.status === "idle" || call.status === "incoming" || !call.directRoomId) return undefined;
  const media = call.media || { audio: true, video: false, screen: false };
  return {
    roomId: call.directRoomId,
    title: title || call.remoteName || (calls.memberIds.length > 2 ? "Group call" : "Direct call"),
    ended: call.status === "unavailable" || call.status === "no-answer",
    media,
    changeMedia(update: { video?: boolean; screen?: boolean }) {
      if (held) onResume?.();
      calls.updateMedia({ ...media, ...update, audio: !voicePreferences.muted && !voicePreferences.deafened });
    }
  };
}

export function directCallHeading(status: ChatDirectCalls["state"]["status"], held = false) {
  if (held) return "On hold";
  if (status === "connected") return "Voice connected";
  if (status === "no-answer") return "No answer";
  if (status === "unavailable") return "Call failed";
  if (status === "answering" || status === "connecting") return "Connecting…";
  return "Calling…";
}
