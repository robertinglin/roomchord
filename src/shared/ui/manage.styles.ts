import * as stylex from "@stylexjs/stylex";
import { tokens } from "./theme.stylex";

/**
 * Settings/management dialog vocabulary, transcribed from settings.html into
 * StyleX. These styles are shared by the room management dialog and the voice
 * settings dialog — one coherent set of primitives (shell, rail, panels,
 * fields, rows, switches, sliders, buttons).
 *
 * Compound/interactive states that StyleX can't express declaratively
 * (checked switches, disabled rows) are driven by React via small variant
 * keys instead of pseudo-selectors.
 */

/* ───────────────────────────── shell ───────────────────────────── */

export const shell = stylex.create({
  shroud: {
    position: "fixed",
    inset: 0,
    top: "var(--mosh-viewport-top, 0px)",
    height: ["100vh", "var(--mosh-viewport-height, 100dvh)"],
    minWidth: 0,
    zIndex: 70,
    display: "grid",
    placeItems: "center",
    padding: "max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))",
    backgroundColor: "rgb(6 8 11 / 0.74)",
    "@media (max-width: 767px)": {
      padding: 0,
    },
  },
  dialog: {
    width: "min(1040px, 100%)",
    height: "min(720px, 100%)",
    minWidth: 0,
    minHeight: 0,
    maxHeight: "100%",
    display: "grid",
    gridTemplateColumns: "236px minmax(0, 1fr)",
    gridTemplateRows: "minmax(0, 1fr)",
    overflow: "hidden",
    border: 0,
    borderRadius: "14px",
    color: tokens.fg,
    backgroundColor: "#15171a",
    boxShadow: tokens.elevPanel,
    overflowWrap: "anywhere",
    "@media (max-width: 767px)": {
      width: "100%",
      height: "100%",
      gridTemplateColumns: "minmax(0, 1fr)",
      borderRadius: 0,
      padding: "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
    },
  },
  profileDialog: {
    width: "min(720px, 100%)",
    height: "auto",
    maxHeight: "min(640px, 100%)",
    gridTemplateColumns: "minmax(0, 1fr)",
    "@media (max-width: 767px)": {
      width: "100%",
      height: "100%",
      maxHeight: "100%",
    },
  },
});

/* ───────────────────────────── nav rail ───────────────────────────── */

export const rail = stylex.create({
  rail: {
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
    overscrollBehavior: "contain",
    padding: "20px 12px 16px",
    borderRight: "1px solid oklch(0.11 0.006 250 / 0.72)",
    backgroundColor: "#0e1013",
    "@media (max-width: 767px)": {
      display: "none",
    },
  },
  head: {
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "34px minmax(0, 1fr)",
    gap: "11px",
    alignItems: "center",
    padding: "0 6px 22px",
  },
  mark: {
    width: "34px",
    height: "34px",
    display: "grid",
    placeItems: "center",
    borderRadius: "9px",
    color: tokens.accent,
    backgroundColor: tokens.accentSoft,
  },
  id: { minWidth: 0, display: "grid", gap: "2px" },
  idTitle: {
    minWidth: 0,
    overflow: "hidden",
    color: tokens.fg,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontFamily: tokens.fontDisplay,
    fontSize: "15px",
    fontWeight: 700,
    lineHeight: 1.1,
  },
  idSub: {
    minWidth: 0,
    overflow: "hidden",
    color: tokens.quiet,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "12px",
  },
  group: {
    display: "grid",
    gap: 0,
    marginTop: "14px",
  },
  groupFirst: { marginTop: 0 },
  groupLabel: {
    padding: "6px 8px 7px",
    color: tokens.quiet,
    fontSize: "10.5px",
    fontWeight: 700,
    letterSpacing: "0.09em",
    textTransform: "uppercase",
  },
  item: {
    width: "100%",
    minHeight: "40px",
    display: "grid",
    gridTemplateColumns: "22px minmax(0, 1fr) auto",
    gap: "10px",
    alignItems: "center",
    padding: "0 11px",
    border: 0,
    borderRadius: tokens.radiusItem,
    color: tokens.muted,
    backgroundColor: "transparent",
    cursor: "pointer",
    textAlign: "left",
    fontSize: "14.5px",
    fontWeight: 600,
    transition: "background 140ms ease, color 140ms ease",
    ":hover": { backgroundColor: tokens.panelHover, color: tokens.fg },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "@media (any-pointer: coarse)": { minHeight: "44px" },
  },
  itemActive: {
    backgroundColor: tokens.panelActive,
    color: tokens.fg,
    ":hover": { backgroundColor: tokens.panelActive, color: tokens.fg },
  },
  itemIcon: { width: "18px", height: "18px", color: tokens.quiet },
  itemIconActive: { color: tokens.accent },
  itemLabel: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  itemCount: {
    color: tokens.quiet,
    fontFamily: tokens.fontMono,
    fontSize: "11.5px",
    fontWeight: 500,
  },
  mobileNav: {
    display: "none",
    "@media (max-width: 767px)": {
      display: "grid",
      minWidth: 0,
      gridColumn: "1 / -1",
      gap: "6px",
    },
  },
});

/* ───────────────────────────── content ───────────────────────────── */

export const content = stylex.create({
  content: {
    minWidth: 0,
    minHeight: 0,
    display: "grid",
    gridTemplateRows: "auto minmax(0, 1fr)",
    backgroundColor: "#15171a",
  },
  head: {
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: "14px",
    alignItems: "center",
    padding: "22px 28px 18px",
    borderBottom: `1px solid ${tokens.borderSoft}`,
    backgroundColor: "#15171a",
    "@media (max-width: 767px)": {
      padding: "12px 16px",
      gap: "10px",
    },
  },
  title: { minWidth: 0 },
  h2: {
    margin: 0,
    fontFamily: tokens.fontDisplay,
    fontSize: "21px",
    fontWeight: 700,
    lineHeight: 1.1,
  },
  desc: {
    marginTop: "4px",
    color: tokens.muted,
    fontSize: "13.5px",
  },
  close: {
    width: "34px",
    height: "34px",
    display: "grid",
    placeItems: "center",
    border: 0,
    borderRadius: tokens.radiusItem,
    color: tokens.muted,
    backgroundColor: "#1b1e22",
    cursor: "pointer",
    ":hover": { color: tokens.fg, backgroundColor: tokens.panelHover },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "@media (max-width: 767px), (any-pointer: coarse)": { width: "44px", height: "44px" },
  },
  body: {
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollPaddingBlock: "16px",
    padding: "24px 28px 32px",
    "@media (max-width: 767px)": {
      padding: "16px",
    },
  },
});

/* ───────────────────────────── panel ───────────────────────────── */

export const panel = stylex.create({
  panel: {
    minWidth: 0,
    overflow: "hidden",
    marginBottom: "18px",
    borderRadius: tokens.radiusPanel,
    backgroundColor: "#202428",
    boxShadow: tokens.elevCtrl,
  },
  panelLast: { marginBottom: 0 },
  head: {
    minWidth: 0,
    minHeight: "50px",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "12px",
    padding: "15px 18px",
    borderBottom: `1px solid ${tokens.borderSoft}`,
  },
  h3: {
    flex: 1,
    minWidth: 0,
    margin: 0,
    color: tokens.fg,
    fontFamily: tokens.fontDisplay,
    fontSize: "15px",
    fontWeight: 700,
    lineHeight: 1.2,
  },
  meta: {
    flex: "0 0 auto",
    color: tokens.quiet,
    fontFamily: tokens.fontMono,
    fontSize: "12px",
    maxWidth: "100%",
  },
  body: { padding: "18px" },
  bodyFlush: { padding: "8px" },
  bodyTight: { padding: "14px 18px" },
});

/* ───────────────────────────── modal ───────────────────────────── */

const modalPop = stylex.keyframes({
  "0%": { opacity: 0, transform: "translateY(10px) scale(.98)" },
  "100%": { opacity: 1, transform: "none" },
});

export const modal = stylex.create({
  scrim: {
    position: "fixed",
    inset: 0,
    top: "var(--mosh-viewport-top, 0px)",
    height: ["100vh", "var(--mosh-viewport-height, 100dvh)"],
    zIndex: 80,
    display: "grid",
    placeItems: "center",
    padding: "max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))",
    backgroundColor: "rgb(0 0 0 / 0.58)",
    backdropFilter: "blur(3px)",
    "@media (max-width: 767px), (max-height: 500px)": {
      padding: "max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left))",
    },
  },
  dialog: {
    width: "min(540px, 100%)",
    maxHeight: "100%",
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    borderRadius: "14px",
    backgroundColor: tokens.surface,
    boxShadow: tokens.elevPanel,
    animationName: modalPop,
    animationDuration: "200ms",
    animationTimingFunction: "cubic-bezier(.2,.85,.25,1)",
    overflowWrap: "anywhere",
    "@media (prefers-reduced-motion: reduce)": { animationName: "none" },
  },
  wide: { width: "min(680px, 100%)" },
  head: {
    minWidth: 0,
    flex: "0 0 auto",
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    padding: "20px 22px 17px",
    borderBottom: `1px solid ${tokens.borderSoft}`,
    "@media (max-width: 767px), (max-height: 500px)": { padding: "12px", gap: "10px" },
  },
  mhIc: {
    width: "38px",
    height: "38px",
    flex: "0 0 auto",
    display: "grid",
    placeItems: "center",
    borderRadius: "10px",
    color: tokens.accent,
    backgroundColor: tokens.accentSoft,
  },
  titleWrap: { minWidth: 0, flex: 1 },
  title: {
    margin: 0,
    fontFamily: tokens.fontDisplay,
    fontSize: "18px",
    fontWeight: 700,
    lineHeight: 1.15,
  },
  description: {
    margin: "3px 0 0",
    color: tokens.muted,
    fontSize: "13px",
  },
  body: {
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollPaddingBlock: "16px",
    padding: "20px 22px",
    "@media (max-width: 767px), (max-height: 500px)": { padding: "12px" },
  },
  foot: {
    flex: "0 0 auto",
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: "10px",
    padding: "15px 22px",
    borderTop: `1px solid ${tokens.borderSoft}`,
    backgroundColor: "#1b1e22",
    "@media (max-width: 767px), (max-height: 500px)": { padding: "12px" },
  },
});

/* ───────────────────────────── section label ───────────────────────────── */

export const section = stylex.create({
  label: {
    margin: "18px 0 9px",
    color: tokens.quiet,
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  labelFirst: { marginTop: 0 },
  heading: {
    margin: "4px 0 10px",
    color: tokens.fg,
    fontSize: "14px",
    fontWeight: 700,
  },
  description: {
    margin: "0 0 14px",
    color: tokens.muted,
    fontSize: "13px",
    lineHeight: 1.45,
  },
});

/* ───────────────────────────── field ───────────────────────────── */

export const field = stylex.create({
  field: {
    minWidth: 0,
    maxWidth: "100%",
    display: "block",
    margin: "0 0 16px",
  },
  fieldLast: { marginBottom: 0 },
  label: {
    display: "block",
    marginBottom: "7px",
    color: tokens.quiet,
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  input: {
    width: "100%",
    minWidth: 0,
    maxWidth: "100%",
    minHeight: "40px",
    padding: "9px 13px",
    border: "1px solid",
    borderLeftColor: tokens.dualLight,
    borderTopColor: tokens.dualLight,
    borderRightColor: tokens.dualDark,
    borderBottomColor: tokens.dualDark,
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.fieldBg,
    color: tokens.fg,
    fontSize: "14.5px",
    outline: "none",
    "::placeholder": { color: tokens.quiet },
    ":focus": {
      borderLeftColor: tokens.accent,
      borderTopColor: tokens.accent,
      borderRightColor: tokens.accent,
      borderBottomColor: tokens.accent,
    },
    "@media (max-width: 767px), (any-pointer: coarse)": { minHeight: "44px", fontSize: "16px" },
  },
  select: {
    width: "100%",
    minWidth: 0,
    maxWidth: "100%",
    minHeight: "40px",
    padding: "9px 34px 9px 13px",
    border: "1px solid",
    borderLeftColor: tokens.dualLight,
    borderTopColor: tokens.dualLight,
    borderRightColor: tokens.dualDark,
    borderBottomColor: tokens.dualDark,
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.fieldBg,
    color: tokens.fg,
    fontSize: "14.5px",
    cursor: "pointer",
    outline: "none",
    ":focus": {
      borderLeftColor: tokens.accent,
      borderTopColor: tokens.accent,
      borderRightColor: tokens.accent,
      borderBottomColor: tokens.accent,
    },
    "@media (max-width: 767px), (any-pointer: coarse)": { minHeight: "44px", fontSize: "16px" },
  },
  compactSelect: { width: "128px", maxWidth: "100%" },
  colorRow: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
  },
  colorSwatch: {
    width: "42px",
    height: "40px",
    flex: "0 0 auto",
    padding: "3px",
    border: 0,
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.fieldBg,
    cursor: "pointer",
  },
  colorHex: {
    flex: 1,
    minWidth: 0,
    fontFamily: tokens.fontMono,
  },
});

/* ───────────────────────────── buttons ───────────────────────────── */

export const button = stylex.create({
  btn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    minHeight: "38px",
    maxWidth: "100%",
    padding: "8px 16px",
    border: "1px solid transparent",
    borderRadius: tokens.radiusItem,
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    textAlign: "center",
    transition: "background 130ms, filter 130ms",
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "@media (max-width: 767px), (any-pointer: coarse)": { minHeight: "44px" },
  },
  primary: {
    borderColor: "#d98e61",
    backgroundColor: "#d98e61",
    color: "#17100d",
    ":hover": { borderColor: "#eba576", backgroundColor: "#eba576" },
  },
  secondary: {
    borderColor: "rgb(255 255 255 / 0.12)",
    backgroundColor: "#292d32",
    color: "#f0f1f2",
    ":hover": { backgroundColor: "#32373d" },
  },
  ghost: {
    borderColor: "rgb(255 255 255 / 0.12)",
    backgroundColor: "#292d32",
    color: "#f0f1f2",
    ":hover": { backgroundColor: "#32373d" },
  },
  danger: {
    borderColor: "rgb(255 255 255 / 0.1)",
    backgroundColor: "#292d32",
    color: "oklch(0.78 0.12 25)",
    ":hover": { backgroundColor: tokens.dangerSoft },
  },
  sm: { minHeight: "32px", padding: "6px 13px", fontSize: "13px", "@media (max-width: 767px), (any-pointer: coarse)": { minHeight: "44px" } },
  fullWidth: { width: "100%" },
  pushLeft: { marginRight: "auto" },
  disabled: { opacity: 0.45, cursor: "not-allowed" },
  actions: {
    display: "flex",
    minWidth: 0,
    flexWrap: "wrap",
    alignItems: "center",
    gap: "9px",
    marginTop: "18px",
  },
  actionsEnd: { justifyContent: "flex-end" },
  actionsPlain: { marginTop: 0 },
  actionsWrap: { flexWrap: "wrap" },
});

/* ───────────────────────────── row (reusable list item) ───────────────────────────── */

export const row = stylex.create({
  row: {
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: "13px",
    alignItems: "center",
    minHeight: "60px",
    padding: "11px 14px",
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.surface,
    boxShadow: tokens.elevCtrl,
    "@media (max-width: 600px)": { gridTemplateColumns: "minmax(0, 1fr)", gap: "10px" },
  },
  withLead: {
    gridTemplateColumns: "auto minmax(0, 1fr) auto",
    "@media (max-width: 600px)": { gridTemplateColumns: "auto minmax(0, 1fr)" },
  },
  leadEnd: { "@media (max-width: 600px)": { gridColumn: "2 / -1" } },
  checkboxRow: {
    gridTemplateColumns: "auto minmax(0, 1fr)",
    "@media (max-width: 600px)": { gridTemplateColumns: "auto minmax(0, 1fr)" },
  },
  rowLead: { flex: "0 0 auto", display: "flex", alignItems: "center" },
  rowLeadGrow: { flex: "0 0 auto", display: "flex", alignItems: "center", gap: "13px", minWidth: 0 },
  rowLeadIcon: { color: tokens.quiet, display: "inline-flex", alignItems: "center" },
  rowMain: { minWidth: 0, flex: 1 },
  rowTitle: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: tokens.fg,
    fontSize: "14.5px",
    fontWeight: 600,
    "@media (max-width: 767px)": { whiteSpace: "normal", flexWrap: "wrap", overflowWrap: "anywhere" },
  },
  rowSub: {
    display: "block",
    marginTop: "2px",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: tokens.muted,
    fontSize: "12.5px",
    lineHeight: 1.35,
    "@media (max-width: 767px)": { whiteSpace: "normal", overflowWrap: "anywhere" },
  },
  rowEnd: {
    flex: "0 0 auto",
    minWidth: 0,
    maxWidth: "100%",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "8px",
  },
  roleDot: {
    width: "10px",
    height: "10px",
    borderRadius: "999px",
    flex: "0 0 auto",
  },
  tap: {
    cursor: "pointer",
    transition: "background 130ms",
    ":hover": { backgroundColor: tokens.panelHover },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
  },
  sel: {
    backgroundColor: tokens.panelActive,
    boxShadow: `inset 0 0 0 1px ${tokens.accent}, ${tokens.elevCtrl}`,
    ":hover": { backgroundColor: tokens.panelActive },
  },
  danger: {
    boxShadow: `inset 3px 0 0 oklch(0.62 0.19 25), ${tokens.elevCtrl}`,
  },
});

export const notice = stylex.create({
  info: {
    margin: "0 0 16px",
    padding: "11px 13px",
    borderRadius: tokens.radiusItem,
    color: tokens.muted,
    backgroundColor: tokens.accentSoft,
    fontSize: "13px",
    lineHeight: 1.45,
  },
  warning: {
    margin: "0 0 16px",
    padding: "11px 13px",
    borderRadius: tokens.radiusItem,
    color: "oklch(0.83 0.13 80)",
    backgroundColor: "oklch(0.24 0.05 80 / 0.5)",
    fontSize: "13px",
    lineHeight: 1.45,
  },
});

/* ───────────────────────────── option line (label/desc left, control right) ───────────────────────────── */

export const option = stylex.create({
  opt: {
    minWidth: 0,
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
    padding: "14px 0",
    flexWrap: "wrap",
  },
  optFirst: { paddingTop: 0 },
  optLast: { paddingBottom: 0 },
  optDivider: { borderTop: `1px solid ${tokens.borderSoft}` },
  optMain: { flex: "1 1 180px", minWidth: 0 },
  optTitle: {
    display: "block",
    color: tokens.fg,
    fontSize: "14.5px",
    fontWeight: 600,
  },
  optDesc: {
    display: "block",
    marginTop: "3px",
    color: tokens.muted,
    fontSize: "13px",
    lineHeight: 1.45,
  },
  optEnd: {
    flex: "0 0 auto",
    maxWidth: "100%",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "12px",
    paddingTop: "1px",
  },
});

/* ───────────────────────────── switch ───────────────────────────── */

export const switchStyle = stylex.create({
  switch: {
    position: "relative",
    display: "inline-block",
    width: "42px",
    height: "24px",
    flex: "0 0 auto",
    cursor: "pointer",
    borderRadius: "8px",
    ":focus-within": { outline: `2px solid ${tokens.accent}`, outlineOffset: "3px" },
    "@media (max-width: 767px), (any-pointer: coarse)": { width: "44px", height: "44px" },
  },
  switchDisabled: {
    cursor: "not-allowed",
    opacity: 0.5,
  },
  input: {
    position: "absolute",
    opacity: 0,
    width: 0,
    height: 0,
  },
  track: {
    position: "absolute",
    inset: 0,
    borderRadius: "999px",
    backgroundColor: "#1b1e22",
    transition: "background 150ms ease",
    "@media (max-width: 767px), (any-pointer: coarse)": { inset: "10px 1px" },
  },
  trackOn: { backgroundColor: "#ec8a67" },
  knob: {
    position: "absolute",
    top: "3px",
    left: "3px",
    width: "18px",
    height: "18px",
    borderRadius: "999px",
    backgroundColor: "#aeb2b7",
    transition: "transform 150ms ease, background 150ms ease",
    "@media (max-width: 767px), (any-pointer: coarse)": { top: "13px", left: "4px" },
  },
  knobOn: { transform: "translateX(18px)", backgroundColor: "#230802" },
});

/* ───────────────────────────── custom checkbox ───────────────────────────── */

export const checkboxStyle = stylex.create({
  chk: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    cursor: "pointer",
    userSelect: "none",
    flex: "0 0 auto",
    justifyContent: "center",
    borderRadius: "5px",
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "@media (max-width: 767px), (any-pointer: coarse)": { minWidth: "44px", minHeight: "44px" },
  },
  box: {
    width: "20px",
    height: "20px",
    borderRadius: "5px",
    display: "grid",
    placeItems: "center",
    backgroundColor: "#1b1e22",
    transition: "background 120ms",
  },
  boxOn: { backgroundColor: "#ec8a67" },
  check: {
    width: "13px",
    height: "13px",
    color: tokens.accentInk,
    opacity: 0,
    transform: "scale(.6)",
    transition: "all 130ms",
  },
  checkOn: { opacity: 1, transform: "none" },
});

/* ───────────────────────────── range slider ───────────────────────────── */
export const range = stylex.create({
  rangeRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    marginTop: "11px",
  },
  range: {
    flex: 1,
    minWidth: 0,
    width: "100%",
    height: "32px",
    borderRadius: "999px",
    outline: "none",
    appearance: "none",
    // Track + fill: the accent fill is a no-repeat gradient whose size is
    // driven by the `--fill` custom property (0–100%) set inline per input.
    backgroundImage: `linear-gradient(${tokens.accent}, ${tokens.accent}), linear-gradient(${tokens.fieldBg}, ${tokens.fieldBg})`,
    backgroundRepeat: "no-repeat",
    backgroundColor: "transparent",
    backgroundPosition: "left center",
    backgroundSize: "var(--fill, 50%) 5px, 100% 5px",
    cursor: "pointer",
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
    "::-webkit-slider-thumb": { appearance: "none", width: "20px", height: "20px", borderRadius: "999px", backgroundColor: tokens.fg },
    "::-moz-range-thumb": { width: "20px", height: "20px", border: 0, borderRadius: "999px", backgroundColor: tokens.fg },
    "@media (any-pointer: coarse)": { height: "44px" },
  },
  rangeVal: {
    fontFamily: tokens.fontMono,
    fontSize: "13px",
    color: tokens.muted,
    minWidth: "46px",
    textAlign: "right",
  },
});

/* ───────────────────────────── overview stats ───────────────────────────── */

export const stats = stylex.create({
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "10px",
    marginBottom: "18px",
    "@media (max-width: 900px)": {
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    },
  },
  stat: {
    minWidth: 0,
    padding: "15px 16px",
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.surface,
    boxShadow: tokens.elevCtrl,
    border: 0,
    cursor: "pointer",
    textAlign: "left",
    ":hover": { backgroundColor: tokens.panelHover },
    ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" },
  },
  num: {
    fontFamily: tokens.fontDisplay,
    fontSize: "26px",
    fontWeight: 700,
    lineHeight: 1,
    color: tokens.fg,
    display: "block",
  },
  numAccent: { color: tokens.accent },
  lbl: {
    marginTop: "6px",
    fontSize: "12px",
    color: tokens.muted,
    display: "block",
  },
});

/* ───────────────────────────── misc ───────────────────────────── */

export const misc = stylex.create({
  hint: {
    margin: 0,
    padding: "18px",
    fontSize: "13.5px",
    overflowWrap: "anywhere",
    color: tokens.quiet,
    textAlign: "center",
  },
  kbd: {
    fontFamily: tokens.fontMono,
    fontSize: "12px",
    padding: "4px 9px",
    borderRadius: "5px",
    backgroundColor: tokens.fieldBg,
    color: tokens.fg,
    boxShadow: tokens.elevCtrl,
  },
  textMuted: { color: tokens.muted },
  textQuiet: { color: tokens.quiet },
  textSmall: { fontSize: "12px" },
  note: { fontSize: "13px", lineHeight: 1.45, color: tokens.muted, marginTop: 0 },
  diagPass: { fontSize: "13px", color: tokens.success },
  diagFail: { fontSize: "13px", color: tokens.danger },
  emptyList: {
    padding: "18px",
    borderRadius: tokens.radiusPanel,
    color: tokens.quiet,
    backgroundColor: tokens.bg,
    boxShadow: tokens.elevCtrl,
    textAlign: "center",
    fontSize: "13.5px",
  },
});

/* ───────────────────────────── layout splits ───────────────────────────── */

export const layout = stylex.create({
  section: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "18px",
  },
  rowStack: {
    display: "grid",
    gap: "8px",
  },
  split: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.1fr)",
    gap: "18px",
    alignItems: "start",
    "@media (max-width: 1023px)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
  col: { minWidth: 0 },
  accessGrid: {
    display: "grid",
    gap: "8px",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    alignItems: "end",
    marginBottom: "12px",
    "@media (max-width: 767px)": {
      gridTemplateColumns: "minmax(0, 1fr)",
    },
  },
  field: { minWidth: 0, display: "grid", gap: "5px" },
  fieldWide: { minWidth: 0, display: "grid", gap: "5px", gridColumn: "1 / -1", marginBottom: "12px" },
  checkbox: { display: "flex", gap: "8px", alignItems: "center", marginBottom: "12px", minHeight: "44px" },
  permission: {
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(100px, 140px)",
    alignItems: "center",
    gap: "10px",
    "@media (max-width: 600px)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});
