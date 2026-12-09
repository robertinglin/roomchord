import React from "react";
import * as stylex from "@stylexjs/stylex";
import { Button } from "@shared/ui/design";
import { tokens } from "./theme.stylex";
import { useModalFocus } from "./useModalFocus";

const styles = stylex.create({
  backdrop: {
    position: "fixed",
    inset: 0,
    top: "var(--mosh-viewport-top, 0px)",
    height: ["100vh", "var(--mosh-viewport-height, 100dvh)"],
    zIndex: 2147482000,
    display: "grid",
    placeItems: "center",
    padding: "18px",
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  dialog: {
    width: "min(420px, 100%)",
    minWidth: 0,
    maxHeight: "100%",
    overflowY: "auto",
    overflowWrap: "anywhere",
    display: "grid",
    gap: "14px",
    padding: "18px",
    border: `1px solid ${tokens.borderSoft}`,
    borderRadius: tokens.radiusPanel,
    backgroundColor: tokens.surfaceDeep,
    boxShadow: tokens.elevCtrl,
    color: tokens.fg,
  },
  copy: { display: "grid", gap: "6px" },
  title: { margin: 0, fontSize: "16px", lineHeight: 1.25 },
  text: { margin: 0, color: tokens.muted, fontSize: "13px", lineHeight: 1.45 },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: "8px",
  },
});

type Props = {
  currentLabel: string;
  targetLabel: string;
  onCancel: () => void;
  onEnd: () => void;
  onHold: () => void;
  allowHold?: boolean;
};

export function CallSwitchDialog({ currentLabel, targetLabel, onCancel, onEnd, onHold, allowHold = true }: Props) {
  const ref = useModalFocus<HTMLElement>(onCancel);
  return (
    <div {...stylex.props(styles.backdrop)} role="presentation">
      <section ref={ref} tabIndex={-1} {...stylex.props(styles.dialog)} aria-modal="true" role="dialog" aria-labelledby="call-switch-title">
        <div {...stylex.props(styles.copy)}>
          <h2 id="call-switch-title" {...stylex.props(styles.title)}>Switch calls?</h2>
          <p {...stylex.props(styles.text)}>
            {allowHold ? `Hold ${currentLabel} to join ${targetLabel}, or end the current call first.` : `End ${currentLabel} to start ${targetLabel}.`}
          </p>
        </div>
        <div {...stylex.props(styles.actions)}>
          <Button tone="muted" variant="etched" onClick={onCancel}>Cancel</Button>
          <Button tone="danger" variant="solid" onClick={onEnd}>End</Button>
          {allowHold ? <Button tone="accent" variant="solid" onClick={onHold}>Hold</Button> : null}
        </div>
      </section>
    </div>
  );
}
