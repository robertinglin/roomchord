import React, { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import type { ScreenPreviewSnapshot } from "@mtngg/sdk/browser/types";
import { VideoStream } from "@shared/ui/CallMedia";
import { tokens } from "../../../shared/ui/theme.stylex";
import type { VoiceParticipant } from "@features/voice-room/model/types";
import { useModalFocus } from "@shared/ui/useModalFocus";
import { RemoteAudioSink } from "./RemoteAudioSink";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";

export type ActiveScreenShare = {
  participant: VoiceParticipant;
  preview: ScreenPreviewSnapshot | undefined;
  stream: MediaStream;
};

const styles = stylex.create({
  wrap: {
    minWidth: 0,
    minHeight: 0,
    flex: "0 0 auto",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "12px",
  },
  stage: {
    minWidth: 0,
    minHeight: 0,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
    gap: "12px",
  },
  card: {
    position: "relative",
    minWidth: 0,
    minHeight: 0,
    maxWidth: "100%",
    width: "100%",
    height: "auto",
    aspectRatio: "16 / 9",
    overflow: "hidden",
    border: `1px solid ${tokens.surfaceDeep}`,
    borderRadius: tokens.radiusPanel,
    backgroundColor: tokens.surfaceDeep,
  },
  video: {
    width: "100%",
    height: "100%",
    display: "block",
    objectFit: "contain",
    backgroundColor: tokens.surfaceDeep,
  },
  overlay: {
    position: "absolute",
    left: "10px",
    right: "10px",
    bottom: "10px",
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: "10px",
    alignItems: "center",
    padding: "8px 10px",
    borderRadius: tokens.radiusItem,
    color: tokens.fg,
    backgroundColor: "oklch(0.16 0.006 260 / 0.84)",
  },
  overlayCopy: {
    minWidth: 0,
    display: "grid",
    gap: "2px",
  },
  overlayTitle: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "13px",
  },
  overlayHint: {
    color: tokens.quiet,
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
  },
  stopButton: {
    minHeight: "32px",
    padding: "0 10px",
    border: 0,
    borderRadius: tokens.radiusItem,
    color: tokens.fg,
    backgroundColor: tokens.surface,
    fontSize: "12px",
    fontWeight: 900,
    cursor: "pointer",
    "@media (pointer: coarse)": { minHeight: "44px", minWidth: "44px" },
    ":focus-visible": {
      outline: `2px solid ${tokens.fg}`,
      outlineOffset: "2px",
    },
    ":hover": {
      backgroundColor: tokens.panelHover,
    },
  },
});

export function VoiceScreenShares({
  activeShares,
  onStopWatching,
  voiceDeafened,
  mediaDeviceController,
  mutedVoiceParticipantIds,
  participantVolumes,
  focusedCallControls
}: {
  activeShares: ActiveScreenShare[];
  onStopWatching: (participantId: string) => void;
  voiceDeafened: boolean;
  mediaDeviceController?: MediaDeviceController;
  mutedVoiceParticipantIds?: Record<string, boolean>;
  participantVolumes?: Record<string, number>;
  focusedCallControls?: React.ReactNode;
}) {
  const [focusedId, setFocusedId] = useState<string>();
  const focused = activeShares.find((share) => share.participant.id === focusedId);
  const focusRef = useModalFocus<HTMLElement>(() => closeFocus(), Boolean(focused));
  function closeFocus() {
    if (document.fullscreenElement === focusRef.current) void document.exitFullscreen?.().catch(() => undefined);
    setFocusedId(undefined);
  }
  useEffect(() => { if (focusedId && !focused) setFocusedId(undefined); }, [focusedId, focused]);
  if (!activeShares.length) return null;

  return (
    <div {...stylex.props(styles.wrap)}>
      <RemoteAudioSink mediaDeviceController={mediaDeviceController} muted={voiceDeafened} streams={activeShares.filter(share => !share.participant.isLocal).map(({ participant, stream }) => {
        const key = participant.memberId || participant.id;
        return { id: `screen:${participant.id}`, label: `${participant.name} screen audio`, stream,
          volume: mutedVoiceParticipantIds?.[key] || mutedVoiceParticipantIds?.[participant.id] ? 0 : participantVolumes?.[key] ?? participantVolumes?.[participant.id] ?? 1 };
      })} />
      <div {...stylex.props(styles.stage)} aria-label="Active screen shares">
        {activeShares.map(({ participant, stream }) => (
          <article {...stylex.props(styles.card)} key={participant.id}>
            <VideoStream
              {...stylex.props(styles.video)}
              label={participant.isLocal ? "Your screen share" : `${participant.name} screen share`}
              muted={true}
              stream={stream}
            />
            <div {...stylex.props(styles.overlay)}>
              <span {...stylex.props(styles.overlayCopy)}>
                <strong {...stylex.props(styles.overlayTitle)}>{participant.isLocal ? "Your screen" : `${participant.name}'s screen`}</strong>
                <small {...stylex.props(styles.overlayHint)}>{participant.isLocal ? "Sharing now" : "Watching"}</small>
              </span>
              <button {...stylex.props(styles.stopButton)} type="button" aria-label={`Focus ${participant.name} screen share`} onClick={() => setFocusedId(participant.id)}>Focus</button>
              {!participant.isLocal ? (
                <button
                  {...stylex.props(styles.stopButton)}
                  type="button"
                  aria-label={`Stop watching ${participant.name} screen share`}
                  onClick={() => onStopWatching(participant.id)}
                >
                  Stop
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      {focused ? (
        <section ref={focusRef} role="dialog" aria-modal="true" aria-label={`${focused.participant.name} screen share`} tabIndex={-1} style={{ position: "fixed", inset: 0, zIndex: 2147482001, background: "#08090b", display: "flex", flexDirection: "column", padding: 12 }}>
          <header style={{ display: "flex", alignItems: "center", gap: 12, padding: 8 }}>
            <strong style={{ flex: 1 }}>{focused.participant.name}’s screen</strong>
            <button {...stylex.props(styles.stopButton)} type="button" onClick={() => { const element = focusRef.current; if (element?.requestFullscreen) void element.requestFullscreen().catch(() => undefined); }}>Full screen</button>
            <button {...stylex.props(styles.stopButton)} type="button" onClick={closeFocus}>Close focused share</button>
            <button {...stylex.props(styles.stopButton)} type="button" onClick={() => { onStopWatching(focused.participant.id); closeFocus(); }}>Stop watching</button>
          </header>
          <VideoStream label={`${focused.participant.name} focused screen share`} stream={focused.stream} muted={true} style={{ flex: 1, minHeight: 0, width: "100%", objectFit: "contain" }} />
          {focusedCallControls ? <footer aria-label="Focused share call controls" style={{ padding: 8 }}>{focusedCallControls}</footer> : null}
        </section>
      ) : null}
    </div>
  );
}
