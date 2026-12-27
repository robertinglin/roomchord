import React from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { directCallChatId } from "@entities/chat/model/directCallThreads";
import { DirectCallPanel } from "@features/voice-room/ui/DirectCallPanel";

/** The direct call controls. A computer shows them above the account row, a phone above the chat because its sidebar is closed. */
export function ActiveDirectCallPanel({ mobile = false }: { mobile?: boolean }) {
  const { actions, directCalls, live, view } = useChatRuntime();
  const ui = useChatUiActions();
  const heldRoomId = useChatUiStore((value) => value.heldDirectCallRoomId);
  const viewRoomId = useChatUiStore((value) => value.directCallViewRoomId);
  const voicePreferences = useChatUiStore((value) => value.voicePreferences);
  const roomId = directCalls.state.directRoomId;
  const threadId = directCallChatId(live.actor.memberId, directCalls.memberIds, directCalls.threadId);
  const showingCallChat = view.showingDm && Boolean(threadId) && view.currentThreadId === threadId;
  const viewOpen = showingCallChat && Boolean(roomId) && viewRoomId === roomId;

  function toggleView() {
    if (viewOpen || !threadId) {
      ui.showDirectCallView(undefined);
      return;
    }
    ui.selectDirectThread(threadId);
    ui.showDirectCallView(roomId);
  }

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
      onToggleView={threadId ? toggleView : undefined}
    />
  );
}
