import React from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { DirectCallPanel } from "@features/voice-room/ui/DirectCallPanel";

/** The direct call controls. A computer shows them above the account row, a phone above the chat because its sidebar is closed. */
export function ActiveDirectCallPanel({ mobile = false }: { mobile?: boolean }) {
  const { actions, directCalls, view } = useChatRuntime();
  const ui = useChatUiActions();
  const heldRoomId = useChatUiStore((value) => value.heldDirectCallRoomId);
  const viewRoomId = useChatUiStore((value) => value.directCallViewRoomId);
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const roomId = directCalls.state.directRoomId;
  const viewOpen = Boolean(roomId) && viewRoomId === roomId;
  const { threadId } = directCalls;
  return (
    <DirectCallPanel
      directCalls={directCalls}
      voicePreferences={view.effectiveVoicePreferences}
      held={Boolean(roomId) && heldRoomId === roomId}
      viewOpen={viewOpen}
      showScreenShare={!mobile}
      peopleBelow={mobile}
      invitees={Object.entries(view.memberNamesById).map(([id, name]) => ({ id, name }))}
      onOpenChat={threadId ? () => ui.selectDirectThread(threadId) : undefined}
      onResume={actions.resumeActiveDirectCall}
      onToggleDeafen={mobile ? () => ui.updateVoicePreferences({ ...voicePreferences, deafened: !voicePreferences.deafened }) : undefined}
      onToggleMute={mobile ? () => ui.updateVoicePreferences({ ...voicePreferences, muted: !voicePreferences.muted }) : undefined}
      onToggleView={() => ui.showDirectCallView(viewOpen ? undefined : roomId)}
    />
  );
}
