import React from "react";
import { callProblem, callQualityDetail } from "@entities/chat/model/callProblem";
import type { ChatDirectCalls } from "@entities/chat/model/useChatDirectCalls";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { VoiceControlPanel } from "@shared/ui/VoiceControlPanel";
import { directCallHeading, shownDirectCall } from "../model/shownDirectCall";

type Props = {
  directCalls: ChatDirectCalls;
  voicePreferences: VoicePreferences;
  held?: boolean;
  title?: string;
  viewOpen?: boolean;
  showScreenShare?: boolean;
  peopleBelow?: boolean;
  invitees?: Array<{ id: string; name: string }>;
  onOpenChat?: () => void;
  onResume?: () => void;
  onToggleDeafen?: () => void;
  onToggleMute?: () => void;
  onToggleView?: () => void;
};

/** The state and the controls of the direct call. */
export function DirectCallPanel(props: Props) {
  const { directCalls: calls, held = false, voicePreferences } = props;
  const shown = shownDirectCall(props);
  if (!shown) return null;
  const { ended, media, changeMedia } = shown;
  const { status } = calls.state;
  const quality = ended ? undefined : calls.quality;
  const people = calls.canInviteMembers
    ? (props.invitees || []).filter(({ id }) => !calls.memberIds.includes(id) && (calls.canInviteMember ? calls.canInviteMember(id) : calls.canCallMember(id)))
    : [];
  return (
    <VoiceControlPanel
      label="Direct call controls"
      title={directCallHeading(status, held)}
      roomName={shown.title}
      sfuActive={status === "connected"}
      sfuStatus={status}
      ended={ended}
      detail={callQualityDetail(quality)}
      weak={!calls.error && (quality?.status === "poor" || quality?.status === "reconnecting")}
      error={callProblem(quality, calls.error)}
      notice={calls.notice}
      holdActive={held}
      canUseVideo={!held}
      videoOn={Boolean(media.video)}
      shareActive={Boolean(media.screen)}
      showScreenShare={props.showScreenShare ?? true}
      canSwapCamera={calls.canSwapCamera}
      muted={voicePreferences.muted || voicePreferences.deafened}
      deafened={voicePreferences.deafened}
      people={people}
      peopleBelow={props.peopleBelow}
      viewOpen={props.viewOpen}
      openLabel="Open call chat"
      onAddPerson={(id) => { calls.inviteMember(id); }}
      onDismiss={calls.endCall}
      onLeave={calls.endCall}
      onOpen={props.onOpenChat}
      onResumeHold={props.onResume}
      onRetry={() => { void calls.retry(); }}
      onToggleCameraSwap={calls.toggleCameraFacing}
      onToggleDeafen={props.onToggleDeafen}
      onToggleMute={props.onToggleMute}
      onToggleScreenShare={() => changeMedia({ screen: !media.screen })}
      onToggleVideo={() => changeMedia({ video: !media.video })}
      onToggleView={props.onToggleView}
    />
  );
}
