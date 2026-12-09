import React, { useRef, useState } from "react";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import type { ChatDirectCalls } from "@entities/chat/model/useChatDirectCalls";
import type { MediaRoom, RoomId } from "@entities/chat/model/types";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { directCallPresenceLabel } from "@entities/chat/model/directCallThreads";
import { VoiceControlPanel } from "@shared/ui/VoiceControlPanel";
import { Button } from "@shared/ui/design";
import { JoinedRoomAudio } from "./JoinedRoomAudio";
import { VoiceRoomView } from "./VoiceRoomView";
import { CallQualityStatus } from "./CallQualityStatus";
import { directCallMediaState, type DirectStreamCache } from "../model/directCallMedia";

type Props = {
  directCalls: ChatDirectCalls;
  actorName: string;
  actorAvatar?: string;
  voicePreferences: VoicePreferences;
  mediaDeviceController?: MediaDeviceController;
  held?: boolean;
  title?: string;
  showScreenShare?: boolean;
  onResume?: () => void;
  onToggleMute?: () => void;
  onToggleDeafen?: () => void;
  onOpenChat?: () => void;
  onDirectMessage?: (memberId: string) => void;
  onReportMember?: (memberId: string, context: import("../model/types").VoiceReportContext) => void;
  mutedVoiceParticipantIds?: Record<string, boolean>;
  participantVolumes?: Record<string, number>;
  onToggleVoiceParticipantMute?: (memberId: string) => void;
  onParticipantVolumeChange?: (memberId: string, volume: number) => void;
  invitees?: Array<{ id: string; name: string }>;
};

/** Mount once alongside the message feed. Its audio sink does not follow the selected chat. */
export function DirectCallSession(props: Props) {
  const [expanded, setExpanded] = useState(false);
  const [inviteId, setInviteId] = useState("");
  const streamCache = useRef<DirectStreamCache>(new Map());
  const { directCalls: calls } = props;
  const call = calls.state;
  if (call.status === "idle" || call.status === "incoming" || !call.directRoomId) return null;
  const title = props.title || call.remoteName || (calls.memberIds.length > 2 ? "Group call" : "Direct call");
  const room: MediaRoom = { id: call.directRoomId as RoomId, name: title, allowsVideo: true, archivedAt: null, group: null, locked: false, participantCount: calls.memberIds.length, participants: {}, roleAccess: {} };
  const preferences = props.held ? { ...props.voicePreferences, muted: true, deafened: true } : props.voicePreferences;
  const media = call.media || { audio: true, video: false, screen: false };
  const available = !["unavailable", "no-answer"].includes(call.status);
  const eligibleInvitees = calls.canInviteMembers ? (props.invitees || []).filter(item => !calls.memberIds.includes(item.id)
    && (calls.canInviteMember ? calls.canInviteMember(item.id) : calls.canCallMember(item.id))) : [];
  const sfu = directCallMediaState(call, streamCache.current);
  const changeMedia = (update: { video?: boolean; screen?: boolean }) => { if (props.held) props.onResume?.(); calls.updateMedia({ ...media, ...update, audio: !props.voicePreferences.muted && !props.voicePreferences.deafened }); };
  const callControls = <VoiceControlPanel variant="bar" label="Direct call controls" roomName={title} sfuActive={call.status === "connected"} sfuStatus={call.status} canUseVideo={!props.held} videoOn={Boolean(media.video)} shareActive={Boolean(media.screen)} holdActive={props.held} onResumeHold={props.onResume} showScreenShare={props.showScreenShare ?? true} onToggleVideo={() => changeMedia({ video: !media.video })} onToggleScreenShare={() => changeMedia({ screen: !media.screen })} onLeave={calls.endCall} canSwapCamera={calls.canSwapCamera} onToggleCameraSwap={calls.toggleCameraFacing} muted={preferences.muted || preferences.deafened} deafened={preferences.deafened} onToggleMute={props.held ? undefined : props.onToggleMute} onToggleDeafen={props.held ? undefined : props.onToggleDeafen} />;
  const viewProps = {
    actorId: calls.clientId, actorName: props.actorName, actorAvatar: props.actorAvatar,
    joinedRoomId: available ? room.id : undefined, localMedia: media, room, sfu,
    voiceTokens: [], voicePreferences: preferences, mediaDeviceController: props.mediaDeviceController,
    memberIdForClientId: calls.memberIdForClientId,
    mutedVoiceParticipantIds: props.mutedVoiceParticipantIds, participantVolumes: props.participantVolumes,
    onToggleVoiceParticipantMute: props.onToggleVoiceParticipantMute, onParticipantVolumeChange: props.onParticipantVolumeChange,
    onDirectMessage: props.onDirectMessage,
    onReportMember: props.onReportMember,
    reportReference: `call:${call.sessionId || call.directRoomId}`,
    reportScopeId: call.conversationId || call.directRoomId
  };
  return <section aria-label="Active direct call" style={{ flex: "0 0 auto", minHeight: 0, maxHeight: expanded ? "60vh" : undefined, display: "flex", flexDirection: "column", borderBottom: "1px solid #555", overflow: "auto" }}>
    <JoinedRoomAudio {...viewProps} />
    <header style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, padding: 10 }}>
      <strong>{title}</strong>
      <span role="status">{directCallPresenceLabel(call.status, props.held) || (call.status === "no-answer" ? "No answer" : call.status === "unavailable" ? "Unavailable" : call.status)}</span>
      <Button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Hide call view" : "Show call view"}</Button>
      {props.onOpenChat ? <Button onClick={props.onOpenChat}>Open call chat</Button> : null}
      {available ? callControls : <><Button onClick={() => { void calls.retry(); }}>Call again</Button><Button onClick={calls.endCall}>Dismiss call</Button></>}
      {calls.canInviteMembers && eligibleInvitees.length ? <label>Add to call <select aria-label="Add member to call" value={inviteId} onChange={(event) => setInviteId(event.target.value)}><option value="">Choose member</option>{eligibleInvitees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><Button disabled={!inviteId || !eligibleInvitees.some(item => item.id === inviteId)} onClick={() => { if (calls.inviteMember(inviteId)) setInviteId(""); }}>Invite</Button></label> : null}
    </header>
    {calls.notice ? <p role="status" style={{ margin: "0 12px 8px" }}>{calls.notice}</p> : null}
    <CallQualityStatus quality={available ? calls.quality : undefined} error={calls.error} onRetry={() => { void calls.retry(); }} onDisableVideo={media.video ? () => changeMedia({ video: false }) : undefined} />
    {expanded && available ? <VoiceRoomView {...viewProps} disableAudio={true} hideControls={true} focusedCallControls={callControls} onStopWatchingScreenShare={calls.stopWatchingScreenShare} onWatchScreenShare={calls.watchScreenShare} /> : null}
  </section>;
}
