# Responsive component checks

Run from the project root after installing the normal project dependencies:

```bash
pnpm exec playwright install chromium
pnpm exec playwright test -c e2e/responsive/playwright.config.cjs
```

An existing compatible Chromium binary can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

The fixture renders the production sidebar, message feed and composer, presence rail, message and channel menus, channel creation, management dialog, voice settings, and voice room. It supplies deterministic room/member/message data and local callbacks. It uses the real SDK imports and StyleX transform, with the same global CSS insertion order as the app. It does not require a relay, access an account, or test networking, authorization, microphone capture, or a live call.

The screen matrix covers 320×568, 375×667, 390×844, 600×800, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, and 844×390. Checks cover overflow, a composer at the bottom of the app, a compact toolbar, message submission, drawer navigation, touch message actions, channel notification menus and focus restoration, settings sections, dialog bounds, thread replies, a file picker populated by a fixture adapter, and voice controls. A separate phone check simulates a reduced Visual Viewport to verify keyboard layout handling, latest-message visibility, and preservation of the scroll position while reading older messages; a real iOS/Android keyboard still needs device verification.

To review the fixture manually:

```bash
pnpm exec vite --config e2e/responsive/vite.config.mts
```

Open `http://127.0.0.1:42733/e2e/responsive/index.html`. Optional query parameters are `surface=voice`, `surface=forum`, `dialog=settings`, `dialog=voice-settings`, `dialog=create`, `tab=members`, and `longTitle=1`.

The dedicated config keeps these offline layout checks separate from the existing relay-backed E2E suite. Screenshots and failure traces are written under `test-results/responsive`.
