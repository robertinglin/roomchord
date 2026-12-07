import React from "react";
import styles from "@app/styles.css?inline";

import { createRoot, type Root } from "react-dom/client";
import { ChatApp } from "@pages/chat/ui/ChatPage";
import type { ChatProps } from "@entities/chat/model/types";

function ensureChatStyles() {
  const id = "mtn-mosh-styles";
  if (document.getElementById(id)) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = styles;
  document.head.appendChild(style);
}

function ensureKeyboardResizeMode() {
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (viewport) {
    const content = viewport.content.replace(/,?\s*interactive-widget\s*=\s*[^,]+/g, "");
    viewport.content = `${content}, interactive-widget=resizes-content${content.includes("viewport-fit") ? "" : ", viewport-fit=cover"}`;
  }
  const keyboard = (navigator as Navigator & { virtualKeyboard?: { overlaysContent: boolean } }).virtualKeyboard;
  if (keyboard) keyboard.overlaysContent = false;
}

export function mountChat(target: HTMLElement, options: ChatProps = {}) {
  ensureChatStyles();
  ensureKeyboardResizeMode();
  const root: Root = createRoot(target);
  root.render(<ChatApp {...options} />);
  return () => root.unmount();
}

export function mountApp(target: HTMLElement, options: ChatProps = {}) {
  return mountChat(target, options);
}

const autoMountTarget = typeof document !== "undefined"
  ? document.getElementById("mtn-mosh-root")
  : null;
if (autoMountTarget) mountApp(autoMountTarget);
