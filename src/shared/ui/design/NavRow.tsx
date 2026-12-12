import React from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "../theme.stylex";
import { Badge } from "./Badge";

const styles = stylex.create({
  base: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "20px minmax(0, 1fr) auto",
    alignItems: "center",
    gap: "8px",
    minHeight: "32px",
    padding: "0 8px",
    borderRadius: tokens.radiusItem,
    color: tokens.muted,
    backgroundColor: "transparent",
    textAlign: "left",
    fontSize: "14px",
    fontWeight: 500,
    border: 0,
    cursor: "pointer",
    transition: "background 140ms, color 140ms",
    ":hover": { backgroundColor: tokens.panelHover, color: tokens.fg },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "-2px" },
    "@media (max-width: 767px), (pointer: coarse)": { minHeight: "44px" },
  },
  active: { backgroundColor: tokens.panelActive, color: tokens.fg },
  icon: { color: tokens.quiet, display: "inline-flex", width: "18px", height: "18px" },
  label: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  hint: { fontSize: "11.5px", color: tokens.quiet, fontVariantNumeric: "tabular-nums" },
});

/**
 * A quiet sidebar launcher row (Inbox, Saved, Call history …). Matches the
 * channel row rhythm so the tools read as navigation, not as a form.
 */
export function NavRow({ icon, label, badge, hint, active, onClick, ...rest }: {
  icon: React.ReactNode;
  label: string;
  /** Accent count for things that need attention (unread). */
  badge?: number;
  /** Muted trailing text for plain totals. */
  hint?: string;
  active?: boolean;
  onClick: () => void;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  return (
    <button type="button" aria-label={badge ? `${label} (${badge})` : undefined} {...rest} onClick={onClick} {...stylex.props(styles.base, active && styles.active)}>
      <span aria-hidden="true" {...stylex.props(styles.icon)}>{icon}</span>
      <span {...stylex.props(styles.label)}>{label}</span>
      {badge ? <Badge count={badge > 99 ? "99+" : badge} /> : hint ? <span {...stylex.props(styles.hint)}>{hint}</span> : null}
    </button>
  );
}

export default NavRow;
