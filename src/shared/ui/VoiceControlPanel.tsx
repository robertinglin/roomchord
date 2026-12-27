import React, { useEffect, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Button, ExpandGlyph, HangUpGlyph, HeadphonesGlyph, MicGlyph, MicOffGlyph, ScreenGlyph, SignalGlyph, UserPlusGlyph, VideoGlyph } from "@shared/ui/design";
import { tokens } from "./theme.stylex";

const COARSE = "@media (max-width: 767px), (pointer: coarse)";

const styles = stylex.create({
  panel: {
    position: "relative",
    display: "grid",
    minWidth: 0,
    gap: "8px",
    padding: "10px",
    borderBottom: `1px solid ${tokens.borderSoft}`,
  },
  header: {
    display: "grid",
    gridTemplateColumns: "18px minmax(0, 1fr) auto",
    alignItems: "center",
    gap: "8px",
  },
  signal: { display: "grid", placeItems: "center" },
  good: { color: tokens.success },
  busy: { color: tokens.warning },
  bad: { color: tokens.danger },
  copy: { minWidth: 0, display: "grid", justifyItems: "start", gap: "1px" },
  title: {
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "13px",
    fontWeight: 600,
    lineHeight: 1.3,
  },
  name: {
    maxWidth: "100%",
    overflow: "hidden",
    color: tokens.quiet,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "11.5px",
    lineHeight: 1.3,
  },
  nameLink: {
    padding: 0,
    border: 0,
    borderRadius: "3px",
    background: "transparent",
    fontFamily: "inherit",
    cursor: "pointer",
    textAlign: "left",
    ":hover": { color: tokens.fg, textDecoration: "underline" },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
  },
  actions: { display: "flex", minWidth: 0, gap: "6px" },
  action: {
    display: "inline-grid",
    placeItems: "center",
    flex: "1 1 0",
    minWidth: 0,
    height: { default: "32px", [COARSE]: "44px" },
    padding: 0,
    border: 0,
    borderRadius: tokens.radiusItem,
    backgroundColor: { default: tokens.panelHover, ":hover": tokens.panelActive, ":disabled": tokens.panelHover },
    color: { default: tokens.muted, ":hover": tokens.fg, ":disabled": tokens.quiet },
    fontFamily: "inherit",
    fontSize: "12.5px",
    fontWeight: 600,
    cursor: { default: "pointer", ":disabled": "not-allowed" },
    opacity: { default: 1, ":disabled": 0.5 },
    transition: { default: "background 140ms, color 140ms", "@media (prefers-reduced-motion: reduce)": "none" },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
  },
  actionOn: { color: { default: tokens.success, ":hover": tokens.success } },
  actionOff: { color: { default: tokens.danger, ":hover": tokens.danger } },
  problem: { margin: 0, color: tokens.muted, fontSize: "12px", lineHeight: 1.4, overflowWrap: "anywhere" },
  problemBad: { color: tokens.danger },
  remedy: {
    padding: 0,
    marginLeft: "8px",
    border: 0,
    background: "transparent",
    color: tokens.fg,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: 600,
    cursor: "pointer",
    ":hover": { textDecoration: "underline" },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
  },
  people: {
    position: "absolute",
    right: "10px",
    bottom: "calc(100% - 4px)",
    left: "10px",
    zIndex: 60,
    display: "grid",
    maxHeight: "240px",
    padding: "4px",
    overflowY: "auto",
    border: `1px solid ${tokens.border}`,
    borderRadius: tokens.radiusPanel,
    backgroundColor: tokens.panelHover,
    boxShadow: tokens.elevPanel,
  },
  peopleBelow: { top: "calc(100% - 4px)", bottom: "auto" },
  person: {
    minWidth: 0,
    minHeight: { default: "32px", [COARSE]: "44px" },
    padding: "0 8px",
    overflow: "hidden",
    border: 0,
    borderRadius: tokens.radiusItem,
    backgroundColor: { default: "transparent", ":hover": tokens.panelActive },
    color: tokens.fg,
    fontFamily: "inherit",
    fontSize: "13px",
    textAlign: "left",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    cursor: "pointer",
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "-2px" },
  },
  bar: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: "10px" },
  barProblem: { flexBasis: "100%", textAlign: "center" },
});

function Action({ label, state, children, ...rest }: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style"> & { label: string; state?: "on" | "off" }) {
  return (
    <button type="button" aria-label={label} title={label} {...stylex.props(styles.action, state === "on" && styles.actionOn, state === "off" && styles.actionOff)} {...rest}>
      {children}
    </button>
  );
}

function AddPerson({ people, onAdd, below }: { people: Array<{ id: string; name: string }>; onAdd: (id: string) => void; below: boolean }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (!button.current?.contains(target) && !list.current?.contains(target)) setOpen(false);
    }
    function dismissEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.querySelector("button")?.focus();
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissEscape);
    };
  }, [open]);
  return (
    <>
      <span ref={button} style={{ display: "flex", flex: "1 1 0", minWidth: 0 }}>
        <Action label="Add person to call" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}><UserPlusGlyph size={16} /></Action>
      </span>
      {open ? (
        <div ref={list} role="group" aria-label="People to add" {...stylex.props(styles.people, below && styles.peopleBelow)}>
          {people.map((person) => (
            <button key={person.id} type="button" {...stylex.props(styles.person)} onClick={() => { setOpen(false); onAdd(person.id); }}>{person.name}</button>
          ))}
        </div>
      ) : null}
    </>
  );
}

export type VoiceControlPanelProps = {
  canUseVideo: boolean;
  canSwapCamera?: boolean;
  /** Measured values of the connection. They show in the tooltip of the signal icon only. */
  detail?: string;
  ended?: boolean;
  error?: string;
  holdActive?: boolean;
  label?: string;
  notice?: string;
  openLabel?: string;
  people?: Array<{ id: string; name: string }>;
  peopleBelow?: boolean;
  roomName: string;
  sfuActive: boolean;
  sfuStatus: string;
  shareActive: boolean;
  showScreenShare?: boolean;
  title?: string;
  variant?: "panel" | "bar";
  videoOn: boolean;
  viewOpen?: boolean;
  weak?: boolean;
  muted?: boolean;
  deafened?: boolean;
  onAddPerson?: (id: string) => void;
  onDismiss?: () => void;
  onLeave: () => void;
  onOpen?: () => void;
  onResumeHold?: () => void;
  onRetry?: () => void;
  onToggleCameraSwap?: () => void;
  onToggleDeafen?: () => void;
  onToggleMute?: () => void;
  onToggleScreenShare: () => void;
  onToggleVideo: () => void;
  onToggleView?: () => void;
};

/** The state and the controls of a call: a quiet block above the account row, or a bar of large buttons in a call view. */
export function VoiceControlPanel(props: VoiceControlPanelProps) {
  return props.variant === "bar" ? <CallBar {...props} /> : <CallPanel {...props} />;
}

function CallPanel({
  canUseVideo, canSwapCamera = false, detail, ended = false, error, holdActive = false, label = "Voice controls", notice, openLabel, people = [], peopleBelow = false,
  roomName, sfuActive, sfuStatus, shareActive, showScreenShare = true, title, videoOn, viewOpen = false, weak = false, muted, deafened,
  onAddPerson, onDismiss, onLeave, onOpen, onResumeHold, onRetry, onToggleCameraSwap, onToggleDeafen, onToggleMute, onToggleScreenShare, onToggleVideo, onToggleView
}: VoiceControlPanelProps) {
  const connected = sfuActive && sfuStatus === "connected";
  const heading = title || (holdActive ? "Voice on hold" : sfuStatus === "connecting" ? "Voice connecting" : sfuStatus === "connected" ? "Voice connected" : "Voice not connected");
  const level = ended ? styles.bad : connected && !weak && !holdActive ? styles.good : styles.busy;
  const line = error || notice;
  return (
    <section {...stylex.props(styles.panel)} aria-label={label}>
      <div {...stylex.props(styles.header)}>
        <span {...stylex.props(styles.signal, level)} title={detail} role={detail ? "img" : undefined} aria-label={detail} aria-hidden={detail ? undefined : true}>
          <SignalGlyph size={18} />
        </span>
        <span {...stylex.props(styles.copy)}>
          <strong role="status" {...stylex.props(styles.title, level)}>{heading}</strong>
          {onOpen
            ? <button type="button" {...stylex.props(styles.name, styles.nameLink)} aria-label={openLabel} title={openLabel} onClick={onOpen}>{roomName}</button>
            : <small {...stylex.props(styles.name)}>{roomName}</small>}
        </span>
        {ended ? null : (
          <Button size="sm" tone="danger" aria-label="Leave voice room" title="Leave voice room" onClick={onLeave}>
            <HangUpGlyph size={18} />
          </Button>
        )}
      </div>

      {line ? (
        <p role="status" {...stylex.props(styles.problem, Boolean(error) && !weak && styles.problemBad)}>
          {line}
          {error && !ended && videoOn && weak ? <button type="button" {...stylex.props(styles.remedy)} onClick={onToggleVideo}>Turn off video</button> : null}
          {error && !ended && onRetry ? <button type="button" {...stylex.props(styles.remedy)} aria-label="Reconnect call" onClick={onRetry}>Reconnect</button> : null}
        </p>
      ) : null}

      <div {...stylex.props(styles.actions)}>
        {ended ? (
          <>
            {onRetry ? <Action label="Call again" onClick={onRetry}>Call again</Action> : null}
            <Action label="Dismiss call" onClick={onDismiss || onLeave}>Dismiss</Action>
          </>
        ) : holdActive && onResumeHold ? (
          <Action label="Resume call" onClick={onResumeHold}>Resume</Action>
        ) : (
          <>
            {onToggleMute ? <Action label={muted ? "Unmute microphone" : "Mute microphone"} aria-pressed={Boolean(muted)} state={muted ? "off" : undefined} onClick={onToggleMute}>{muted ? <MicOffGlyph size={16} /> : <MicGlyph size={16} />}</Action> : null}
            {onToggleDeafen ? <Action label={deafened ? "Undeafen" : "Deafen"} aria-pressed={Boolean(deafened)} state={deafened ? "off" : undefined} onClick={onToggleDeafen}><HeadphonesGlyph size={16} /></Action> : null}
            <Action label={videoOn ? "Turn camera off" : "Turn camera on"} state={videoOn ? "on" : undefined} disabled={!canUseVideo} onClick={onToggleVideo}><VideoGlyph size={16} /></Action>
            {canSwapCamera ? <Action label="Flip camera" onClick={onToggleCameraSwap}><VideoGlyph size={16} /></Action> : null}
            {showScreenShare ? <Action label={shareActive ? "Stop screen share" : "Share screen"} state={shareActive ? "on" : undefined} onClick={onToggleScreenShare}><ScreenGlyph size={16} /></Action> : null}
            {people.length && onAddPerson ? <AddPerson people={people} onAdd={onAddPerson} below={peopleBelow} /> : null}
            {onToggleView ? <Action label={viewOpen ? "Hide call view" : "Show call view"} aria-expanded={viewOpen} state={viewOpen ? "on" : undefined} onClick={onToggleView}><ExpandGlyph size={16} /></Action> : null}
          </>
        )}
      </div>
    </section>
  );
}

function CallBar({ canUseVideo, canSwapCamera = false, error, holdActive = false, label = "Voice controls", shareActive, showScreenShare = true, videoOn, muted, deafened, onLeave, onResumeHold, onToggleCameraSwap, onToggleDeafen, onToggleMute, onToggleScreenShare, onToggleVideo }: VoiceControlPanelProps) {
  return (
    <section {...stylex.props(styles.bar)} aria-label={label}>
      {onToggleMute ? <Button shape="round" size="lg" variant="etched" tone={muted ? "danger" : "muted"} aria-label={muted ? "Unmute microphone" : "Mute microphone"} aria-pressed={Boolean(muted)} onClick={onToggleMute}>{muted ? <MicOffGlyph size={18} /> : <MicGlyph size={18} />}</Button> : null}
      {onToggleDeafen ? <Button shape="round" size="lg" variant="etched" tone={deafened ? "danger" : "muted"} aria-label={deafened ? "Undeafen" : "Deafen"} aria-pressed={Boolean(deafened)} onClick={onToggleDeafen}><HeadphonesGlyph size={18} /></Button> : null}
      <Button shape="round" size="lg" variant="etched" tone={videoOn ? "success" : "muted"} aria-label={videoOn ? "Turn camera off" : "Turn camera on"} disabled={!canUseVideo} onClick={onToggleVideo}><VideoGlyph size={18} /></Button>
      {showScreenShare ? <Button shape="round" size="lg" variant="etched" tone={shareActive ? "success" : "muted"} aria-label={shareActive ? "Stop screen share" : "Share screen"} onClick={onToggleScreenShare}><ScreenGlyph size={18} /></Button> : null}
      {canSwapCamera ? <Button shape="round" size="lg" variant="etched" tone="muted" aria-label="Flip camera" onClick={onToggleCameraSwap}><VideoGlyph size={18} /></Button> : null}
      {holdActive && onResumeHold ? <Button size="lg" variant="solid" tone="accent" aria-label="Resume call" onClick={onResumeHold}>Resume</Button> : null}
      <Button shape="round" size="lg" variant="solid" tone="danger" aria-label="Leave voice room" title="Leave voice room" onClick={onLeave}><HangUpGlyph size={18} /></Button>
      {error ? <p {...stylex.props(styles.problem, styles.problemBad, styles.barProblem)}>{error}</p> : null}
    </section>
  );
}
