import React from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "../theme.stylex";

const styles = stylex.create({
  head: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "12px",
    padding: "calc(13px + env(safe-area-inset-top, 0px)) 16px 13px",
    borderBottom: "1px solid oklch(0.11 0.006 250 / 0.72)",
    flex: "0 0 auto",
    minHeight: "56px",
    "@media (max-width: 767px)": {
      minHeight: "52px",
      padding: "calc(8px + env(safe-area-inset-top, 0px)) 12px 8px",
      gap: "8px",
    },
  },
  heading: {
    display: "flex",
    alignItems: "baseline",
    gap: "10px",
    flex: "1 1 0%",
    minWidth: 0,
    "@media (max-width: 767px)": { flexDirection: "column", alignItems: "stretch", gap: "2px" },
  },
  chanIcon: { width: "22px", height: "22px", color: tokens.muted, flex: "0 0 auto", display: "inline-flex" },
  title: {
    margin: 0,
    fontFamily: tokens.fontDisplay,
    fontSize: "16px",
    fontWeight: 700,
    minWidth: 0,
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  topic: {
    fontSize: "13px",
    color: tokens.quiet,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  sep: { width: "1px", height: "26px", backgroundColor: tokens.border, margin: "0 2px", flex: "0 0 auto" },
  members: {
    display: "flex",
    alignItems: "center",
    marginLeft: "auto",
    "@media (max-width: 767px)": {
      display: "none",
    },
  },
  mobileToggle: {
    display: "none",
    flexShrink: 0,
    "@media (max-width: 767px)": {
      display: "grid",
    },
  },
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px", minWidth: 0 },
  av: {
    width: "28px",
    height: "28px",
    borderRadius: "999px",
    objectFit: "cover",
    border: `2.5px solid ${tokens.bg}`,
    marginLeft: "-8px",
  },
});

export function ChatHeader({
  icon,
  title,
  topic,
  actions,
  memberAvatars,
  mobileToggle,
}: {
  icon?: React.ReactNode;
  title: string;
  topic?: string;
  actions?: React.ReactNode;
  memberAvatars?: string[];
  mobileToggle?: React.ReactNode;
}) {
  return (
    <header {...stylex.props(styles.head)}>
      {mobileToggle ? <span {...stylex.props(styles.mobileToggle)}>{mobileToggle}</span> : null}
      {icon && <span {...stylex.props(styles.chanIcon)}>{icon}</span>}
      <div {...stylex.props(styles.heading)}>
        <h2 {...stylex.props(styles.title)} title={title}>{title}</h2>
        {topic && <span {...stylex.props(styles.topic)} title={topic}>{topic}</span>}
      </div>
      {actions && (
        <>
          <span {...stylex.props(styles.sep)} />
          <div {...stylex.props(styles.actions)}>{actions}</div>
        </>
      )}
      {memberAvatars && memberAvatars.length > 0 && (
        <div {...stylex.props(styles.members)}>
          {memberAvatars.map((src, i) => (
            <img key={i} {...stylex.props(styles.av)} src={src} alt="" />
          ))}
        </div>
      )}
    </header>
  );
}

export default ChatHeader;
