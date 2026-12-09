export const OPEN_CONVERSATION_COMMANDS_EVENT = "mosh:open-app-commands";
export function openConversationCommands() {
  window.dispatchEvent(new CustomEvent(OPEN_CONVERSATION_COMMANDS_EVENT));
}
