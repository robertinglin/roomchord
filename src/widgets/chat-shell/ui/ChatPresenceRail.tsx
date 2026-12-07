import React from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { PresencePanel } from "@features/presence/ui/PresencePanel";

export function ChatPresenceRail({ compact = false }: { compact?: boolean }) {
  const { actions, directCalls, live, media, view } = useChatRuntime();
  const ui = useChatUiActions();
  const memberPreferences = useChatUiStore((value) => value.memberPreferences);
  return (
    <PresencePanel
      compact={compact}
      actor={live.actor}
      roomMembers={live.state.members}
      presence={live.state.presence}
      embeds={view.embeds}
      threads={view.threadsForChannel}
      rooms={view.visibleRooms}
      screenShares={view.activeScreenShares}
      voiceTokens={media.voiceTokens}
      roleDefinitions={live.state.roleDefinitions}
      memberPreferences={memberPreferences}
      memberRoles={live.state}
      canManageRoles={view.actorCanManageRoles}
      canStartCall={directCalls.canCallMember}
      onDirectMessage={view.actorCanDirectMessage ? (memberId) => {
        actions.openDirectThreadForMember(memberId);
        if (compact) ui.closeSidebar();
      } : undefined}
      onMention={(text) => {
        ui.queueComposerText(text);
        if (compact) ui.closeSidebar();
      }}
      onOpenMemberProfile={(memberId) => {
        ui.openMemberProfileDialog(memberId);
        if (compact) ui.closeSidebar();
      }}
      onSetMemberBlock={ui.setMemberBlock}
      onSetMemberIgnore={ui.setMemberIgnore}
      onSetMemberRoles={(memberId) => {
        actions.openManageDialog("members", memberId);
        if (compact) ui.closeSidebar();
      }}
      onStartCall={view.actorCanDirectMessage ? (memberId) => {
        actions.startDirectCall(memberId);
        if (compact) ui.closeSidebar();
      } : undefined}
    />
  );
}
