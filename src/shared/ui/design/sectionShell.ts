import * as stylex from "@stylexjs/stylex";
import { tokens } from "../theme.stylex";

/**
 * Structural shell styles shared by the composed sections (Sidebar,
 * ChatColumn, MemberRail, AppShell). These are layout-only — column backdrops,
 * borders, scroll containers, and the app grid. They never restyle atoms.
 */
export const sectionShell = stylex.create({
  sidebar: {
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    backgroundColor: tokens.surface,
    borderRight: "1px solid oklch(0.11 0.006 250 / 0.72)",
    paddingLeft: "env(safe-area-inset-left, 0px)",
    "@media (max-width: 767px)": {
      position: "fixed",
      left: 0,
      top: "var(--mosh-viewport-top, 0px)",
      height: ["100vh", "var(--mosh-viewport-height, 100dvh)"],
      width: "min(320px, calc(100% - 24px))",
      zIndex: 40,
      transform: "translateX(-100%)",
      transition: "transform 200ms ease",
      visibility: "hidden",
    },
    "@media (prefers-reduced-motion: reduce)": {
      transition: "none",
    },
  },
  sidebarOpen: {
    "@media (max-width: 767px)": {
      transform: "translateX(0)",
      visibility: "visible",
      boxShadow: tokens.elevPanel,
    },
  },
  sidebarScroll: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflowY: "auto",
    overscrollBehaviorY: "contain",
    padding: "12px 10px 24px",
    "@media (min-width: 768px) and (max-width: 1199px)": {
      padding: "8px 10px 14px",
    },
  },
  chat: {
    flex: "1 1 auto",
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    backgroundColor: tokens.bg,
    position: "relative",
    paddingRight: "env(safe-area-inset-right, 0px)",
    "@media (max-width: 767px)": { paddingLeft: "env(safe-area-inset-left, 0px)" },
  },
  chatScroll: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflowY: "auto",
    overscrollBehaviorY: "contain",
    padding: "16px 0 8px",
    "@media (max-width: 767px)": { padding: "12px 0" },
    "@media (prefers-reduced-motion: reduce)": { scrollBehavior: "auto" },
  },
  rail: {
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto",
    backgroundColor: tokens.surface,
    borderLeft: "1px solid oklch(0.11 0.006 250 / 0.72)",
    padding: "16px 8px 24px",
    "@media (max-width: 1199px)": {
      display: "none",
    },
  },
  shell: {
    position: "relative",
    top: "var(--mosh-viewport-top, 0px)",
    display: "grid",
    gridTemplateColumns: `${tokens.sidebarWidth} minmax(0, 1fr) ${tokens.railWidth}`,
    gridTemplateRows: "minmax(0, 1fr)",
    width: "100%",
    minWidth: 0,
    height: ["100vh", "var(--mosh-viewport-height, 100dvh)"],
    overflow: "hidden",
    backgroundColor: tokens.bg,
    color: tokens.fg,
    "@media (min-width: 768px) and (max-width: 1199px)": {
      gridTemplateColumns: "240px minmax(0, 1fr)",
    },
    "@media (max-width: 767px)": {
      gridTemplateColumns: "minmax(0, 1fr)",
    },
  },
});
