import React from "react";
import { RemoteAudioSink } from "@features/voice-room/ui/RemoteAudioSink";
import type { VoiceRoomViewProps } from "@features/voice-room/model/types";
import { remoteRoomAudioStreams } from "@features/voice-room/model/voiceParticipants";

type Props = Pick<VoiceRoomViewProps,
  "actorAvatar" | "actorId" | "actorName" | "joinedRoomId" | "localMedia" | "mediaDeviceController"
  | "mutedVoiceParticipantIds" | "participantVolumes" | "memberIdForClientId" | "room" | "sfu" | "voicePreferences" | "voiceTokens">;

/**
 * Plays a joined voice room's audio while its room view is not on screen, so
 * leaving the voice view for a text channel does not silence the call.
 */
export function JoinedRoomAudio(props: Props) {
  const streams = remoteRoomAudioStreams(props as VoiceRoomViewProps);
  return <RemoteAudioSink mediaDeviceController={props.mediaDeviceController} muted={props.voicePreferences.deafened} streams={streams} />;
}
