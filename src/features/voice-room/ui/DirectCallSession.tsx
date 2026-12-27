import React, { useRef } from "react";
import * as stylex from "@stylexjs/stylex";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import type { ChatDirectCalls } from "@entities/chat/model/useChatDirectCalls";
import type { MediaRoom, RoomId } from "@entities/chat/model/types";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { VoiceControlPanel } from "@shared/ui/VoiceControlPanel";
import { tokens } from "../../../shared/ui/theme.stylex";
import { JoinedRoomAudio } from "./JoinedRoomAudio";
import { VoiceRoomView } from "./VoiceRoomView";
import { directCallMediaState, type DirectStreamCache } from "../model/directCallMedia";
import { shownDirectCall } from "../model/shownDirectCall";

const styles = stylex.create({
  view: {
    display: "flex",
    flex: "0 0 auto",
    flexDirection: "column",
    minHeight: 0,
    maxHeight: "60vh",
    overflow: "auto",
    borderBottom: `1px solid ${tokens.borderSoft}`,
  },
});

type Props = {
  directCalls: ChatDirectCalls;
  actorName: string;
  actorAvatar?: string;
  voicePreferences: VoicePreferences;
  mediaDeviceController?: MediaDeviceController;
  held?: boolean;
  title?: string;
  showScreenShare?: boolean;
  viewOpen?: boolean;
  onCloseView?: () => void;
  onResume?: () => void;
  onToggleMute?: () => void;
  onToggleDeafen?: () => void;
  onDirectMessage?: (memberId: string) => void;
  onReportMember?: (memberId: string, context: import("../model/types").VoiceReportContext) => void;
  mutedVoiceParticipantIds?: Record<string, boolean>;
  participantVolumes?: Record<string, number>;
  onToggleVoiceParticipantMute?: (memberId: string) => void;
  onParticipantVolumeChange?: (memberId: string, volume: number) => void;
};

/** Mount once alongside the message feed. Its audio sink follows neither the selected chat nor the call view. */
export function DirectCallSession(props: Props) {
  const streamCache = useRef<DirectStreamCache>(new Map());
  const { directCalls: calls } = props;
  const call = calls.state;
  const shown = shownDirectCall(props);
  if (!shown) return null;
  const { changeMedia, ended, media, roomId, title } = shown;
  const room: MediaRoom = { id: roomId as RoomId, name: title, allowsVideo: true, archivedAt: null, group: null, locked: false, participantCount: calls.memberIds.length, participants: {}, roleAccess: {} };
  const preferences = props.held ? { ...props.voicePreferences, muted: true, deafened: true } : props.voicePreferences;
  const viewProps = {
    actorId: calls.clientId, actorName: props.actorName, actorAvatar: props.actorAvatar,
    joinedRoomId: ended ? undefined : room.id, localMedia: media, room, sfu: directCallMediaState(call, streamCache.current),
    voiceTokens: [], voicePreferences: preferences, mediaDeviceController: props.mediaDeviceController,
    memberIdForClientId: calls.memberIdForClientId,
    mutedVoiceParticipantIds: props.mutedVoiceParticipantIds, participantVolumes: props.participantVolumes,
    onToggleVoiceParticipantMute: props.onToggleVoiceParticipantMute, onParticipantVolumeChange: props.onParticipantVolumeChange,
    onDirectMessage: props.onDirectMessage,
    onReportMember: props.onReportMember,
    reportReference: `call:${call.sessionId || roomId}`,
    reportScopeId: call.conversationId || roomId
  };
  // A shared screen can cover the whole window. The person must reach the controls there.
  const focusedControls = <VoiceControlPanel variant="bar" label="Direct call controls" roomName={title} sfuActive={call.status === "connected"} sfuStatus={call.status} canUseVideo={!props.held} videoOn={Boolean(media.video)} shareActive={Boolean(media.screen)} holdActive={props.held} onResumeHold={props.onResume} showScreenShare={props.showScreenShare ?? true} onToggleVideo={() => changeMedia({ video: !media.video })} onToggleScreenShare={() => changeMedia({ screen: !media.screen })} onLeave={calls.endCall} canSwapCamera={calls.canSwapCamera} onToggleCameraSwap={calls.toggleCameraFacing} muted={preferences.muted || preferences.deafened} deafened={preferences.deafened} onToggleMute={props.held ? undefined : props.onToggleMute} onToggleDeafen={props.held ? undefined : props.onToggleDeafen} />;
  return <>
    <JoinedRoomAudio {...viewProps} />
    {props.viewOpen && !ended ? (
      <section {...stylex.props(styles.view)} aria-label="Active direct call">
        <VoiceRoomView {...viewProps} disableAudio={true} hideControls={true} focusedCallControls={focusedControls} onCloseView={props.onCloseView} onStopWatchingScreenShare={calls.stopWatchingScreenShare} onWatchScreenShare={calls.watchScreenShare} />
      </section>
    ) : null}
  </>;
}
