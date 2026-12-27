import React, { useState } from "react";
import * as stylex from "@stylexjs/stylex";
import type { CallMediaSettings, SfuCallState } from "@mtngg/sdk/browser/types";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import { mediaWithVoicePreferences, type VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import type { CallQuality } from "@entities/chat/model/callQuality";
import { callProblem, callQualityDetail } from "@entities/chat/model/callProblem";
import type { MediaRoom, ScreenShare } from "@entities/chat/model/types";
import { VoiceSettingsDialog } from "@features/user-controls/ui/VoiceSettingsDialog";
import { ReconnectPrompt } from "@features/user-controls/ui/userControls/ReconnectPrompt";
import { SelfAccountRow } from "@features/user-controls/ui/userControls/SelfAccountRow";
import { StatusMenu } from "@features/user-controls/ui/userControls/StatusMenu";
import { tokens } from "../../../shared/ui/theme.stylex";
import { VoiceControlPanel } from "@shared/ui/VoiceControlPanel";

export type UserControlsProps = {
  actorName: string;
  actorAvatar?: string;
  actorRole: string;
  rooms: MediaRoom[];
  selectedRoomId?: string;
  joinedRoomId?: string;
  localMedia?: CallMediaSettings;
  sfu: SfuCallState;
  error?: string;
  notice?: string;
  quality?: CallQuality;
  held?: boolean;
  directCallPanel?: React.ReactNode;
  voicePreferences: VoicePreferences;
  mediaDeviceController?: MediaDeviceController;
  reconnectRoom?: MediaRoom;
  screenShares: ScreenShare[];
  onUpdateMedia: (room: MediaRoom, media: CallMediaSettings) => void | Promise<void>;
  onLeave: (roomId: string) => void;
  onReconnect: (room: MediaRoom) => void;
  onRetryCall?: () => void;
  onDismissReconnect: () => void;
  onStopShare: (shareId: string) => void;
  onUpdateVoicePreferences: (preferences: VoicePreferences) => void;
  onOpenVoiceSettingsPanel?: () => void;
  onVoiceSettingsOpenChange?: (open: boolean) => void;
  onUpdateStatus: (status: string, activity: string) => void;
  hideVoicePanel?: boolean;
  voicePreferencesManagedByRuntime?: boolean;
};

const styles = stylex.create({
  controls: {
    flex: "0 0 auto",
    backgroundColor: tokens.surface,
    borderTop: "1px solid oklch(0.11 0.006 250 / 0.72)",
  },
  statusShroud: {
    position: "fixed",
    inset: 0,
    zIndex: 70,
    backgroundColor: "transparent",
  },
});

function activeScreenShare(screenShares: ScreenShare[], roomId?: string) {
  if (!roomId) return undefined;
  return screenShares.find((share) => !share.stoppedAt && (share.roomId === roomId || share.scopeId === roomId));
}

function roomForControls(rooms: MediaRoom[], selectedRoomId: string | undefined, joinedRoomId: string | undefined, activeRoomId: string | undefined) {
  const available = rooms.filter((room) => !room.archivedAt);
  return available.find((room) => room.id === activeRoomId)
    || available.find((room) => room.id === joinedRoomId)
    || available.find((room) => room.id === selectedRoomId)
    || available[0];
}

export function UserControls({
  actorName,
  actorAvatar,
  actorRole,
  rooms,
  selectedRoomId,
  joinedRoomId,
  localMedia,
  sfu,
  error,
  notice,
  quality,
  held,
  directCallPanel,
  voicePreferences,
  mediaDeviceController,
  reconnectRoom,
  screenShares,
  onUpdateMedia,
  onLeave,
  onReconnect,
  onRetryCall,
  onDismissReconnect,
  onStopShare,
  onUpdateVoicePreferences,
  onOpenVoiceSettingsPanel,
  onVoiceSettingsOpenChange,
  onUpdateStatus,
  hideVoicePanel = false,
  voicePreferencesManagedByRuntime = false
}: UserControlsProps) {
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceTestActive, setVoiceTestActive] = useState(false);
  const latestVoicePreferences = React.useRef(voicePreferences);
  const room = roomForControls(rooms, selectedRoomId, joinedRoomId, sfu.mediaRoomId);
  const sfuActive = Boolean(room && sfu.mediaRoomId === room.id && (sfu.status === "connected" || sfu.status === "connecting"));
  const joined = Boolean(room && joinedRoomId === room.id);
  const activeMedia = sfuActive ? sfu.media : localMedia;
  const audioOn = !voiceTestActive && !voicePreferences.muted && !voicePreferences.deafened;
  const videoOn = Boolean(activeMedia?.video);
  const screenOn = Boolean(activeMedia?.screen);
  const currentShare = joined ? activeScreenShare(screenShares, room?.id) : undefined;
  const shareActive = screenOn || Boolean(currentShare);
  const canUseVideo = joined && room?.allowsVideo !== false;

  function updateRoomMedia(media: CallMediaSettings) {
    if (room && joined) void onUpdateMedia(room, media);
  }

  const mediaBeforeSettings = React.useRef<CallMediaSettings | undefined>(undefined);

  React.useEffect(() => {
    latestVoicePreferences.current = voicePreferences;
  }, [voicePreferences]);

  React.useEffect(() => {
    if (onOpenVoiceSettingsPanel) return;
    onVoiceSettingsOpenChange?.(settingsOpen);
    return () => onVoiceSettingsOpenChange?.(false);
  }, [onOpenVoiceSettingsPanel, onVoiceSettingsOpenChange, settingsOpen]);

  function audioSuspendedVoiceSettingsMedia(preferences: VoicePreferences): CallMediaSettings {
    const restore = mediaBeforeSettings.current || activeMedia;
    return mediaWithVoicePreferences({
      audio: false,
      video: restore ? Boolean(restore.video) : videoOn,
      screen: restore ? Boolean(restore.screen) : screenOn
    }, preferences);
  }

  function mediaForVoicePreferences(preferences: VoicePreferences, suspended = voiceTestActive || settingsOpen): CallMediaSettings {
    if (suspended) return audioSuspendedVoiceSettingsMedia(preferences);
    const restore = mediaBeforeSettings.current;
    return mediaWithVoicePreferences({
      audio: (restore ? restore.audio !== false : true) && !preferences.muted && !preferences.deafened,
      video: restore ? Boolean(restore.video) : videoOn,
      screen: restore ? Boolean(restore.screen) : screenOn
    }, preferences);
  }

  function updateVoicePreferences(preferences: VoicePreferences) {
    latestVoicePreferences.current = preferences;
    onUpdateVoicePreferences(preferences);
    if (!voicePreferencesManagedByRuntime) updateRoomMedia(mediaForVoicePreferences(preferences));
  }

  function suspendVoiceSettingsMedia(preferences: VoicePreferences) {
    setVoiceTestActive(true);
    if (!voicePreferencesManagedByRuntime) updateRoomMedia(audioSuspendedVoiceSettingsMedia(preferences));
  }

  function restoreVoiceSettingsMedia(preferences: VoicePreferences) {
    setVoiceTestActive(false);
    if (!voicePreferencesManagedByRuntime) updateRoomMedia(mediaForVoicePreferences(preferences, false));
    mediaBeforeSettings.current = undefined;
  }

  function openVoiceSettings() {
    if (onOpenVoiceSettingsPanel) {
      onOpenVoiceSettingsPanel();
      return;
    }
    if (!settingsOpen) {
      const preferences = latestVoicePreferences.current;
      mediaBeforeSettings.current = activeMedia ? { ...activeMedia } : mediaForVoicePreferences(preferences, false);
      suspendVoiceSettingsMedia(preferences);
    }
    setSettingsOpen(true);
  }

  function closeVoiceSettings() {
    setSettingsOpen(false);
    restoreVoiceSettingsMedia(latestVoicePreferences.current);
  }

  function toggleMute() {
    const preferences = latestVoicePreferences.current;
    updateVoicePreferences({ ...preferences, muted: !preferences.muted });
  }

  function toggleDeafen() {
    const preferences = latestVoicePreferences.current;
    updateVoicePreferences({ ...preferences, deafened: !preferences.deafened });
  }

  function setStatus(status: string, activity: string) {
    setStatusMenuOpen(false);
    onUpdateStatus(status, activity);
  }

  function toggleScreenShare() {
    if (!room || !joined) return;
    if (!screenOn && currentShare) {
      onStopShare(currentShare.id);
      return;
    }
    updateRoomMedia({ audio: audioOn, video: videoOn, screen: !screenOn });
  }

  return (
    <footer {...stylex.props(styles.controls)} aria-label="User controls">
      {statusMenuOpen ? (
        <>
          <span {...stylex.props(styles.statusShroud)} role="presentation" onMouseDown={() => setStatusMenuOpen(false)} />
          <StatusMenu onSetStatus={setStatus} onClose={() => setStatusMenuOpen(false)} />
        </>
      ) : null}

      {!hideVoicePanel && joined && room ? (
        <VoiceControlPanel
          canUseVideo={canUseVideo}
          detail={callQualityDetail(quality)}
          error={callProblem(quality, error)}
          weak={!error && (quality?.status === "poor" || quality?.status === "reconnecting")}
          notice={notice}
          holdActive={held}
          onResumeHold={() => updateRoomMedia({ audio: audioOn, video: videoOn, screen: screenOn })}
          onRetry={onRetryCall}
          roomName={room.name}
          sfuActive={sfuActive}
          sfuStatus={sfu.status}
          shareActive={shareActive}
          videoOn={videoOn}
          onLeave={() => onLeave(room.id)}
          onToggleScreenShare={toggleScreenShare}
          onToggleVideo={() => updateRoomMedia({ audio: audioOn, video: !videoOn, screen: screenOn })}
        />
      ) : null}

      {!joined && reconnectRoom ? (
        <ReconnectPrompt error={error} room={reconnectRoom} onDismiss={onDismissReconnect} onReconnect={onReconnect} />
      ) : null}

      {directCallPanel}

      <SelfAccountRow
        actorAvatar={actorAvatar}
        actorName={actorName}
        actorRole={actorRole}
        statusMenuOpen={statusMenuOpen}
        voicePreferences={voicePreferences}
        onOpenVoiceSettings={openVoiceSettings}
        onToggleDeafen={toggleDeafen}
        onToggleMute={toggleMute}
        onToggleStatusMenu={() => setStatusMenuOpen((open) => !open)}
      />

      {settingsOpen ? (
        <VoiceSettingsDialog
          mediaDeviceController={mediaDeviceController}
          preferences={voicePreferences}
          onChange={updateVoicePreferences}
          onClose={closeVoiceSettings}
        />
      ) : null}
    </footer>
  );
}
