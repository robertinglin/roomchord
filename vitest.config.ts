import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import styleX from "@stylexjs/rollup-plugin";
import path from "node:path";

export default defineConfig({
  root: path.resolve(__dirname),
  plugins: [react(), styleX({ runtimeInjection: true })],
  resolve: {
    alias: {
      "@app": path.resolve(__dirname, "src", "app"),
      "@pages": path.resolve(__dirname, "src", "pages"),
      "@widgets": path.resolve(__dirname, "src", "widgets"),
      "@features": path.resolve(__dirname, "src", "features"),
      "@entities": path.resolve(__dirname, "src", "entities"),
      "@shared": path.resolve(__dirname, "src", "shared")
    },
    dedupe: ["react", "react-dom"]
  },
  test: {
    // Vitest suites live next to the frontend source. test/ and services/ use
    // node:test (`pnpm test`), and e2e/ uses Playwright.
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["src/shared/testing/setup.ts"],
    globals: true,
    css: true,
    coverage: {
      provider: "v8",
      reporter: ["text"],
      // Coverage is enforced on these modules. Add a module here when its
      // tests reach the thresholds.
      include: [
        "src/features/attachments/**",
        "src/features/search/**",
        "src/features/community/**",
        "src/features/custom-media/ui/CustomMediaCatalog.tsx",
        "src/features/custom-media/model/customMediaMessage.ts",
        "src/features/direct-messages/ui/DirectMessages.tsx",
        "src/features/personal-productivity/model/usePersonalProductivity.ts",
        "src/features/personal-productivity/ui/PersonalProductivityPanel.tsx",
        "src/features/management/ui/manage/AutoModControls.tsx",
        "src/features/management/ui/manage/SafetyControls.tsx",
        "src/features/management/ui/manage/ManageBotsTab.tsx",
        "src/features/management/ui/manage/ManageCommunityTab.tsx",
        "src/features/management/ui/manage/ManageIntegrationsTab.tsx",
        "src/features/messages/model/useRoomHistory.ts",
        "src/features/messages/ui/MessageComposer.tsx",
        "src/features/messages/ui/MessageFeed.tsx",
        "src/features/messages/ui/MessageRow.tsx",
        "src/features/user-controls/ui/VoiceSettingsDialog.tsx",
        "src/features/voice-room/model/voiceModeration.ts",
        "src/features/voice-room/model/voiceParticipants.ts",
        "src/features/voice-room/ui/VoiceParticipantGrid.tsx",
        "src/features/voice-room/ui/VoiceRoomView.tsx",
        "src/features/channel-navigation/ui/ChannelContextMenus.tsx",
        "src/shared/ui/Attachment*.tsx",
        "src/shared/ui/NotificationControlsMenu.tsx",
        "src/shared/ui/ThreadPanel.tsx",
        "src/entities/chat/model/actions/communityActions.ts",
        "src/entities/chat/model/actions/directThreadActions.ts",
        "src/entities/chat/model/actions/messageActions.ts",
        "src/entities/chat/model/actions/safetyActions.ts",
        "src/entities/chat/model/actions/threadActions.ts",
        "src/entities/chat/model/actions/voiceModerationActions.ts",
        "src/entities/chat/model/chatActions.ts",
        "src/entities/chat/model/chatRuntime.tsx",
        "src/entities/chat/model/chatUiStore.ts",
        "src/entities/chat/model/chatViewModel.ts",
        "src/entities/chat/model/state.ts",
        "src/entities/chat/model/useChatViewData.ts",
        "src/entities/chat/model/useNotificationPreferences.ts",
        "src/entities/chat/model/usePersonalUnread.ts",
        "src/entities/chat/ui/VoiceSettingsPanel.tsx",
        "src/widgets/chat-shell/ui/ChatContent.tsx"
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 }
    }
  }
});
