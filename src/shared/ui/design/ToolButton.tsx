import React from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "../theme.stylex";

const styles = stylex.create({
  base: {
    position: "relative",
    width: "34px",
    height: "34px",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    border: 0,
    borderRadius: tokens.radiusItem,
    backgroundColor: "transparent",
    color: tokens.quiet,
    cursor: "pointer",
    transition: "background 140ms, color 140ms",
    ":hover": { color: tokens.fg, backgroundColor: tokens.panelHover },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "@media (max-width: 767px), (pointer: coarse)": { width: "44px", height: "44px" },
  },
  active: { color: tokens.fg, backgroundColor: tokens.panelActive },
  count: {
    position: "absolute",
    top: "2px",
    right: "1px",
    minWidth: "15px",
    height: "15px",
    padding: "0 4px",
    display: "inline-grid",
    placeItems: "center",
    borderRadius: "999px",
    fontSize: "9.5px",
    fontWeight: 700,
    lineHeight: 1,
    color: tokens.fg,
    backgroundColor: tokens.panelActive,
    boxShadow: `0 0 0 2px ${tokens.bg}`,
  },
  hidden: {
    position: "absolute",
    width: "1px",
    height: "1px",
    margin: "-1px",
    padding: 0,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
    border: 0,
  },
});

/**
 * Icon-only header/tool button. The label is kept as real (visually hidden)
 * text so it names the button and remains findable; the tooltip repeats it.
 */
export const ToolButton = React.forwardRef<HTMLButtonElement, {
  icon: React.ReactNode;
  label: string;
  count?: number;
  active?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">>(function ToolButton({ icon, label, count, active, title, type = "button", ...rest }, ref) {
  const text = count ? `${label} (${count})` : label;
  return (
    <button ref={ref} type={type} title={title ?? text} {...rest} {...stylex.props(styles.base, active && styles.active)}>
      <span aria-hidden="true" style={{ display: "inline-flex" }}>{icon}</span>
      {count ? <span aria-hidden="true" {...stylex.props(styles.count)}>{count > 99 ? "99+" : count}</span> : null}
      <span {...stylex.props(styles.hidden)}>{text}</span>
    </button>
  );
});

export default ToolButton;
