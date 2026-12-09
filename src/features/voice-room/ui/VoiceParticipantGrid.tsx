import React from "react";
import * as stylex from "@stylexjs/stylex";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { VideoStream } from "@shared/ui/CallMedia";
import { MemberContextMenu, type MemberContextMenuAction } from "@shared/ui/MemberContextMenu";
import type { VoiceParticipant } from "@features/voice-room/model/types";
import type { VoiceMemberModerationAction, VoiceModerationHandlers } from "@features/voice-room/model/voiceModeration";
import { audioOn, cameraStream, isVoiceParticipantMuted } from "@features/voice-room/model/voiceParticipants";
import type { ScreenPreviewSnapshot } from "@mtngg/sdk/browser/types";
import { Avatar, Button, HeadphonesGlyph, MicOffGlyph } from "@shared/ui/design";
import { tokens } from "../../../shared/ui/theme.stylex";

const spinAnim = stylex.keyframes({
  to: { transform: "rotate(360deg)" },
});

const styles = stylex.create({
  grid: {
    flex: "1 0 auto",
    minWidth: 0,
    minHeight: 0,
    padding: "18px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
    gap: "14px",
    alignContent: "start",
    "@media (max-width: 767px)": {
      gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
      padding: "10px",
      gap: "10px",
    },
  },
  empty: {
    gridColumn: "1 / -1",
    maxWidth: "430px",
    margin: "56px auto",
    padding: "0 20px",
    textAlign: "center",
    color: tokens.muted,
  },
  emptyTitle: {
    margin: "0 0 7px",
    fontFamily: tokens.fontDisplay,
    fontSize: "19px",
    letterSpacing: 0,
    color: tokens.fg,
  },
  emptyText: { margin: 0, lineHeight: 1.5 },
  tile: {
    position: "relative",
    minWidth: 0,
    minHeight: 0,
    aspectRatio: "4 / 3",
    display: "grid",
    placeItems: "center",
    overflow: "hidden",
    border: "1px solid oklch(0.30 0.01 250 / 0.62)",
    borderRadius: tokens.radiusPanel,
    backgroundColor: "oklch(0.235 0.009 250)",
    backgroundImage: "linear-gradient(150deg, oklch(0.255 0.010 250), oklch(0.185 0.009 250))",
    boxShadow: "inset 0 1px 0 oklch(1 0 0 / 0.035), 0 1px 2px oklch(0 0 0 / 0.24)",
    transition: "box-shadow 160ms ease, border-color 160ms ease",
  },
  speaking: {
    borderColor: "oklch(0.74 0.13 155 / 0.8)",
    boxShadow: `0 0 0 2px ${tokens.success}, 0 0 22px oklch(0.74 0.13 155 / 0.3)`,
  },
  video: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  avatarPlaceholder: {
    display: "grid",
    placeItems: "center",
  },
  overlay: {
    position: "absolute",
    left: "10px",
    bottom: "10px",
    display: "inline-flex",
    alignItems: "center",
    gap: "7px",
    maxWidth: "calc(100% - 20px)",
    padding: "3px 9px 3px 4px",
    borderRadius: "999px",
    backgroundColor: "rgb(0 0 0 / 0.45)",
    backdropFilter: "blur(4px)",
  },
  name: {
    minWidth: 0,
    overflow: "hidden",
    color: tokens.fg,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "12.5px",
    fontWeight: 600,
  },
  stateIcon: {
    display: "inline-flex",
    color: tokens.danger,
  },
  connectingIcon: {
    display: "inline-flex",
    width: "13px",
    height: "13px",
    border: "2px solid oklch(0.88 0.04 250 / 0.35)",
    borderTopColor: tokens.fg,
    borderRadius: "999px",
    animationName: spinAnim,
    animationDuration: "0.8s",
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  },
  previewImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  previewPlaceholder: {
    width: "100%",
    height: "100%",
    background:
      "linear-gradient(135deg, oklch(0.24 0.012 250), oklch(0.18 0.012 250))",
  },
  shareOverlay: {
    position: "absolute",
    inset: "auto 10px 10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    padding: "8px",
    borderRadius: tokens.radiusItem,
    backgroundColor: "rgb(0 0 0 / 0.48)",
    backdropFilter: "blur(4px)",
    flexWrap: "wrap",
  },
  shareCopy: { minWidth: 0, display: "grid", gap: "2px" },
  shareTitle: {
    minWidth: 0,
    overflow: "hidden",
    color: tokens.fg,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "13px",
  },
  shareSub: { color: tokens.quiet, fontSize: "12px" },
});

export function VoiceParticipantGrid({
  actorId,
  mutedVoiceParticipantIds,
  onDirectMessage,
  onReportMember,
  reportReference,
  reportScopeId,
  onToggleVoiceParticipantMute,
  participantVolumes,
  onParticipantVolumeChange,
  roomId,
  voiceModeration,
  participants,
  roomName,
  voicePreferences,
  emptyDescription,
  inlinedShares,
  onWatchScreenShare
}: {
  actorId: string;
  mutedVoiceParticipantIds?: Record<string, boolean>;
  onDirectMessage?: (memberId: string) => void;
  onReportMember?: (memberId: string, context: import("../model/types").VoiceReportContext) => void;
  reportReference?: string;
  reportScopeId?: string;
  onToggleVoiceParticipantMute?: (participantId: string) => void;
  participantVolumes?: Record<string, number>;
  onParticipantVolumeChange?: (memberId: string, volume: number) => void;
  roomId: string;
  voiceModeration?: VoiceModerationHandlers;
  participants: VoiceParticipant[];
  roomName: string;
  voicePreferences: VoicePreferences;
  emptyDescription?: string;
  inlinedShares?: Array<{ participant: VoiceParticipant; preview: ScreenPreviewSnapshot | undefined; stream?: MediaStream }>;
  onWatchScreenShare?: (participantId: string) => void;
}) {
  function voiceParticipantActions(participant: VoiceParticipant): MemberContextMenuAction[] {
    if (participant.isLocal || !participant.memberId) return [];
    const actions: MemberContextMenuAction[] = [];
    const memberActions: Array<{ action: VoiceMemberModerationAction; id: string; label: string }> = [
      { action: "mute", id: "voice-moderate-mute", label: participant.muted ? "Clear server mute" : "Server mute" },
      { action: "deafen", id: "voice-moderate-deafen", label: participant.deafened ? "Clear deafen" : "Deafen" },
      { action: "suppress", id: "voice-moderate-suppress", label: participant.moderationSuppressed ? "Allow speaker" : "Suppress speaker" },
      { action: "kick", id: "voice-moderate-kick", label: "Kick from voice" }
    ];
    if (voiceModeration?.available) {
      for (const item of memberActions) {
        if (!voiceModeration.canMemberAction(roomId, participant.memberId, item.action)) continue;
        actions.push({ id: item.id, label: item.label, onSelect: () => { void voiceModeration.memberAction(roomId, participant.memberId!, item.action, item.action === "kick" ? true : !((item.action === "mute" && participant.muted) || (item.action === "deafen" && participant.deafened) || (item.action === "suppress" && participant.moderationSuppressed))); } });
      }
      if (voiceModeration.canStageAction(roomId, "approveSpeaker", participant.memberId)) {
        actions.push({ id: "voice-stage-approve", label: "Approve speaker", onSelect: () => { void voiceModeration.stageAction(roomId, "approveSpeaker", participant.memberId); } });
      }
      if (voiceModeration.canStageAction(roomId, "removeSpeaker", participant.memberId)) {
        actions.push({ id: "voice-stage-remove", label: "Remove speaker", onSelect: () => { void voiceModeration.stageAction(roomId, "removeSpeaker", participant.memberId); } });
      }
    }
    if (onToggleVoiceParticipantMute) {
      const key = participant.memberId || participant.id;
      const muted = mutedVoiceParticipantIds?.[key] || mutedVoiceParticipantIds?.[participant.id];
      actions.push({ id: "voice-mute", label: muted ? "Unmute for me" : "Mute for me", onSelect: () => onToggleVoiceParticipantMute(key) });
    }
    if (onReportMember) actions.push({ id: "voice-report", label: "Report participant", onSelect: () => onReportMember(participant.memberId!, {
      scopeId: reportScopeId || roomId, references: [reportReference || `media-room:${roomId}`]
    }) });
    return actions;
  }

  const totalTilesCount = participants.length + (inlinedShares?.length || 0);

  function stateBadge(participant: VoiceParticipant) {
    const muted = isVoiceParticipantMuted(participant, mutedVoiceParticipantIds);
    if (!muted && !participant.deafened && !participant.connecting) return null;
    return (
      <>
        {participant.connecting ? <span {...stylex.props(styles.connectingIcon)} aria-label="Connecting" /> : null}
        {muted ? <span {...stylex.props(styles.stateIcon)} aria-label="Muted"><MicOffGlyph size={14} /></span> : null}
        {participant.deafened ? <span {...stylex.props(styles.stateIcon)} aria-label="Deafened"><HeadphonesGlyph size={14} /></span> : null}
      </>
    );
  }

  function renderInlineShare({ participant, preview, stream }: { participant: VoiceParticipant; preview: ScreenPreviewSnapshot | undefined; stream?: MediaStream }) {
    const isLocalShare = participant.isLocal;
    const key = `${participant.id}-screen`;

    if (isLocalShare) {
      return (
        <article {...stylex.props(styles.tile)} key={key}>
          {stream ? (
            <VideoStream {...stylex.props(styles.video)} label="Your screen share" muted={true} stream={stream} />
          ) : (
            <div {...stylex.props(styles.previewPlaceholder)} aria-label="Your screen share preview" />
          )}
          <div {...stylex.props(styles.shareOverlay)}>
            <span {...stylex.props(styles.shareCopy)}>
              <strong {...stylex.props(styles.shareTitle)}>Your screen</strong>
              <small {...stylex.props(styles.shareSub)}>Sharing now</small>
            </span>
          </div>
        </article>
      );
    }

    return (
      <article {...stylex.props(styles.tile)} key={key}>
        {preview?.dataUrl ? (
          <img alt="" aria-label={`${participant.name} screen share preview`} {...stylex.props(styles.previewImage)} src={preview.dataUrl} />
        ) : (
          <div {...stylex.props(styles.previewPlaceholder)} aria-label={`${participant.name} screen share preview`} />
        )}
        <div {...stylex.props(styles.shareOverlay)}>
          <span {...stylex.props(styles.shareCopy)}>
            <strong {...stylex.props(styles.shareTitle)}>{participant.name}</strong>
            <small {...stylex.props(styles.shareSub)}>Screen share</small>
          </span>
          <Button
            variant="etched"
            tone="muted"
            aria-label={`Watch ${participant.name} screen share`}
            onClick={() => onWatchScreenShare?.(participant.id)}
          >
            Watch
          </Button>
        </div>
      </article>
    );
  }

  return (
    <div {...stylex.props(styles.grid)} aria-label={`${roomName} participants`}>
      {totalTilesCount === 0 ? (
        <div {...stylex.props(styles.empty)}>
          <h3 {...stylex.props(styles.emptyTitle)}>No one is in this room</h3>
          <p {...stylex.props(styles.emptyText)}>{emptyDescription || "No active voice participants."}</p>
        </div>
      ) : null}
      {participants.map((participant) => {
        const label = participant.isLocal ? "Your room video" : `${participant.name} room video`;
        const participantCameraStream = cameraStream(participant);
        const hasVideo = Boolean(participantCameraStream);
        return (
          <article {...stylex.props(styles.tile, Boolean(participant.stream) && audioOn(participant) && styles.speaking)} aria-label={`${participant.name} participant`} key={participant.id}>
            <MemberContextMenu
              additionalActions={voiceParticipantActions(participant)}
              currentUserId={actorId}
              memberId={participant.memberId}
              memberName={participant.name}
              onDirectMessage={onDirectMessage}
            >
              {hasVideo ? (
                <VideoStream {...stylex.props(styles.video)} label={label} muted={true} stream={participantCameraStream} />
              ) : (
                <div {...stylex.props(styles.avatarPlaceholder)}>
                  <Avatar name={participant.name} avatar={participant.avatar} size="xl" />
                </div>
              )}
            </MemberContextMenu>
            {!participant.isLocal && onParticipantVolumeChange ? (
              <label style={{ position: "absolute", left: 10, right: 10, top: 8, display: "flex", alignItems: "center", gap: 8, background: "#000b", borderRadius: 6, padding: 6 }}>
                <span>Volume</span>
                <input aria-label={`Volume for ${participant.name}`} type="range" min="0" max="100" value={Math.round((participantVolumes?.[participant.memberId || participant.id] ?? 1) * 100)} onChange={(event) => onParticipantVolumeChange(participant.memberId || participant.id, Number(event.target.value) / 100)} />
                <output>{Math.round((participantVolumes?.[participant.memberId || participant.id] ?? 1) * 100)}%</output>
              </label>
            ) : null}
            <span {...stylex.props(styles.overlay)}>
              <Avatar name={participant.name} avatar={participant.avatar} size="xs" />
              <span {...stylex.props(styles.name)}>{participant.name}</span>
              {stateBadge(participant)}
            </span>
          </article>
        );
      })}
      {inlinedShares ? inlinedShares.map(renderInlineShare) : null}
    </div>
  );
}
