import React from "react";
import * as stylex from "@stylexjs/stylex";
import { ChatContent } from "@widgets/chat-shell/ui/ChatContent";
import { ChatManageDialog } from "@widgets/chat-shell/ui/ChatManageDialog";
import { ChatPresenceRail } from "@widgets/chat-shell/ui/ChatPresenceRail";
import { ChatSidebar } from "@widgets/chat-shell/ui/ChatSidebar";
import { useChatUiActions, useChatUiStore } from "@entities/chat/model/chatUiStore";
import { sectionShell } from "@shared/ui/design/sectionShell";
import { useVisualViewport } from "@shared/ui/useVisualViewport";
import type { ChatProps } from "@entities/chat/model/types";

const styles = stylex.create({
  // Mobile sidebar backdrop — covers the viewport behind the open drawer.
  backdrop: {
    display: "none",
  },
  backdropShow: {
    "@media (max-width: 767px)": {
      display: "block",
      position: "fixed",
      inset: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      zIndex: 35,
    },
  },
});

export function ChatShell({ launchHome, onOpenLaunchHomeRoom }: Pick<ChatProps, "launchHome" | "onOpenLaunchHomeRoom">) {
  useVisualViewport();
  const sidebarOpen = useChatUiStore((value) => value.sidebarOpen);
  const ui = useChatUiActions();
  const shell = stylex.props(sectionShell.shell);
  const backdrop = stylex.props(styles.backdrop, sidebarOpen && styles.backdropShow);

  return (
    <main
      className={`mosh-shell ${shell.className}`}
      style={shell.style}
    >
      <ChatSidebar
        launchHome={launchHome}
        onClose={() => ui.closeSidebar()}
        onNavigate={() => ui.closeSidebar()}
        onOpenLaunchHomeRoom={onOpenLaunchHomeRoom}
      />
      <div
        className={backdrop.className}
        style={backdrop.style}
        role="presentation"
        onClick={() => ui.closeSidebar()}
      />
      <ChatContent />
      <ChatPresenceRail />
      <ChatManageDialog />
    </main>
  );
}
