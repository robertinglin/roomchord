import React, { useEffect, useRef, useState } from "react";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import type { VoicePreferences } from "@entities/chat/model/localVoicePreferences";
import { VoiceSettingsPanel } from "@entities/chat/ui/VoiceSettingsPanel";
import { Modal } from "@shared/ui/Modal";
import { MicGlyph } from "@shared/ui/design/icons";
import { tokens } from "../../../shared/ui/theme.stylex";
import * as stylex from "@stylexjs/stylex";

type Props = {
  mediaDeviceController?: MediaDeviceController;
  preferences: VoicePreferences;
  onChange: (preferences: VoicePreferences) => void;
  onClose: () => void;
};

const styles = stylex.create({
  tabs: {
    minWidth: 0,
    display: "flex",
    overflowX: "auto",
    gap: "6px",
    paddingBottom: "12px",
    marginBottom: "12px",
    borderBottom: `1px solid ${tokens.borderSoft}`,
  },
  tab: {
    minHeight: "34px",
    padding: "0 12px",
    border: 0,
    borderRadius: tokens.radiusItem,
    color: tokens.muted,
    backgroundColor: "transparent",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 650,
    flex: "0 0 auto",
    ":hover": { color: tokens.fg, backgroundColor: tokens.panelHover },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "@media (max-width: 767px), (any-pointer: coarse)": { minHeight: "44px" },
  },
  tabActive: { color: tokens.fg, backgroundColor: tokens.panelActive },
});

export function VoiceSettingsDialog({ mediaDeviceController, preferences, onChange, onClose }: Props) {
  const [tab, setTab] = useState<"voice" | "advanced">("voice");
  const panelRef = useRef<HTMLDivElement>(null);
  // Switching tabs starts the new section at its top.
  useEffect(() => { panelRef.current?.scrollIntoView?.({ block: "start" }); }, [tab]);
  return (
    <Modal
      open
      wide
      onClose={onClose}
      closeLabel="Close voice settings"
      icon={<MicGlyph size={18} />}
      title="Voice settings"
      description="Microphone, input mode, and audio processing."
    >
      <div ref={panelRef} {...stylex.props(styles.tabs)} role="tablist" aria-label="Voice settings sections">
        <button type="button" role="tab" aria-selected={tab === "voice"} onClick={() => setTab("voice")} {...stylex.props(styles.tab, tab === "voice" && styles.tabActive)}>Voice</button>
        <button type="button" role="tab" aria-selected={tab === "advanced"} onClick={() => setTab("advanced")} {...stylex.props(styles.tab, tab === "advanced" && styles.tabActive)}>Advanced</button>
      </div>
      <VoiceSettingsPanel mediaDeviceController={mediaDeviceController} preferences={preferences} onChange={onChange} view={tab} />
    </Modal>
  );
}
