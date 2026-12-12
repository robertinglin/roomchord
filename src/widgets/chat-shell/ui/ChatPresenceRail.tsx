import React from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { PresencePanel } from "@features/presence/ui/PresencePanel";

export function ChatPresenceRail({ compact = false }: { compact?: boolean }) {
  const { actions, directCalls, live, media, social, view } = useChatRuntime();
  const ui = useChatUiActions();
  const localPreferences = useChatUiStore((value) => value.memberPreferences);
  const memberPreferences = { ...localPreferences, ...social.memberPreferences };
  const act = (work: Promise<unknown>) => { void work.catch((cause: unknown) => console.warn("Member action failed:", cause)); };
  return (
    <>
    {social.error ? <p role="alert">{social.error}</p> : null}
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
        act(Promise.resolve(actions.openDirectThreadForMember(memberId)));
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
      onSetMemberBlock={(id, blocked) => act(social.setContact(id, { blocked }))}
      onSetMemberIgnore={(id, ignored) => act(social.setContact(id, { ignored }))}
      onRequestFriend={(id) => act(social.requestFriend(id))}
      onSetMemberRoles={(memberId) => {
        actions.openManageDialog("members", memberId);
        if (compact) ui.closeSidebar();
      }}
      onStartCall={view.actorCanDirectMessage ? (memberId) => {
        act(Promise.resolve(actions.startDirectCall(memberId)));
        if (compact) ui.closeSidebar();
      } : undefined}
    />
    </>
  );
}
