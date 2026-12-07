# Responsive layout audit and fixes

## Scope

Reviewed the global stylesheet, community CSS, StyleX layout and control styles, production chat/navigation, messages and composer, attachments, threads, search/productivity, member details, voice views, management dialogs, and the standalone settings page. The existing dark theme and application operations are preserved.

## Layout rules

| CSS viewport width | Navigation | Conversation | Member details |
| --- | --- | --- | --- |
| Below 768px | Dismissible drawer, at most 320px wide with a visible backdrop | Full available width | Members & activity disclosure in navigation |
| 768–1199px | Permanent 240px sidebar | Remaining width | Members & activity disclosure in navigation |
| 1200px and above | Permanent 272px sidebar | Flexible center column | Permanent 304px rail |

These rules are shared by the production shell and the design components. Content has explicit shrinkable grid/flex tracks; each long surface owns its scrolling. Small screens receive larger touch targets, while coarse-pointer devices receive the same touch treatment at wider sizes.

## Findings and changes

| Area | Finding | Resolution and source |
| --- | --- | --- |
| App shell | Navigation, header, and voice views used different breakpoints. The production presence rail stayed in a two-column grid and created an extra row, displacing the composer. | Unified the drawer boundary at 768px and rail boundary at 1200px; made the grid's only content row explicitly shrinkable; hid the production rail at smaller sizes. [Shared shell](../src/shared/ui/design/sectionShell.ts), [ChatShell](../src/widgets/chat-shell/ui/ChatShell.tsx), [PresencePanel](../src/features/presence/ui/PresencePanel.tsx). |
| Keyboard and viewport | The app forced keyboard overlay mode and used a static small viewport height. | Use content resizing, dynamic viewport fallbacks, and VisualViewport height/offset updates. Pinch zoom leaves the existing layout intact. Add safe-area spacing and remove listeners/styles on unmount. [Viewport hook](../src/shared/ui/useVisualViewport.ts), [mount code](../src/app/matterhornChat.tsx). |
| Navigation | Hidden drawer controls could still receive keyboard focus; member details lacked a useful mobile route. | Make the closed drawer inert, move/contain focus when open, support Escape and focus return, and lazy-mount member details when expanded. Member actions work by tap. [Sidebar](../src/shared/ui/design/Sidebar.tsx), [ChatSidebar](../src/widgets/chat-shell/ui/ChatSidebar.tsx). |
| Messages | Long names, unbroken text, URLs, and code could widen or clip the feed. Hover actions were undiscoverable on touch. | Allow wrapping, keep code scrolling inside its message, and expose a compact More control with the complete action menu on touch. [Stylesheet](../src/app/styles.css), [MessageRow](../src/features/messages/ui/MessageRow.tsx). |
| Composer | Mobile CSS targeted a class the composer did not have. Tools could crowd out Send; long placeholders expanded the empty editor. | Add stable component hooks, flexible toolbar layout, bounded editor/attachment heights, mobile-safe input sizes, single-line empty placeholders, and a compact file control. [MessageComposer](../src/features/messages/ui/MessageComposer.tsx), [AttachmentPicker](../src/shared/ui/AttachmentPicker.tsx). |
| Scroll position | Initial scrolling could happen before the message viewport had its final height, leaving chat at the oldest message. Keyboard/composer resizing could also displace the latest message. | Observe the message viewport size and retain bottom anchoring only while the reader is already at the bottom. Preserve deliberate scrolling into older history. [MessageFeed](../src/features/messages/ui/MessageFeed.tsx). |
| Menus and overlays | Fixed menus could sit behind the drawer, extend beyond the visible area, close while scrolling, or be clipped by transformed ancestors. | Portal affected overlays, bound their dimensions/position to the visible viewport, keep menu scrolling local, and give portaled menus their own keyboard focus lifecycle. Mobile notification submenus use a Back action. [Menu focus](../src/shared/ui/useMenuFocus.ts), [notification menu](../src/shared/ui/NotificationControlsMenu.tsx), [channel creation](../src/features/channel-navigation/ui/ChannelCreateDialog.tsx). |
| Threads and attachments | An open thread competed with the main conversation on phones and short landscape windows; thread/history controls crowded out message text above the keyboard; file rows, media, and pickers had rigid dimensions. | Group collapsed Threads and History disclosures into one mobile row; keep forwarding feedback visible; give an open thread the content pane below 768px wide or at most 500px high; constrain comments and picker content; wrap file details/actions. [MessageFeed](../src/features/messages/ui/MessageFeed.tsx), [ThreadPanel](../src/shared/ui/ThreadPanel.tsx), [styles](../src/app/styles.css). |
| Settings | A 164px mobile side rail left too little space for forms. Rows/actions could overflow; dialogs used 100vh. | Replace the mobile rail with a Section selector; stack editors; correct row tracks; wrap actions; retain reachable headers/footers around scrollable bodies. Use 44px touch controls, 16px touch inputs, and visible focus states. [Management styles](../src/shared/ui/manage.styles.ts), [management dialog](../src/features/management/ui/ManageOverviewDialog.tsx), [standalone settings](../settings.html). |
| Voice | Participant grids, screen shares, and control bars could exceed narrow or short screens. | Allow grids to shrink, scroll participant content, preserve video aspect ratios, and wrap controls. [VoiceRoomView](../src/features/voice-room/ui/VoiceRoomView.tsx), [VoiceControlPanel](../src/shared/ui/VoiceControlPanel.tsx). |
| Stylesheet maintenance | Repeated token blocks and obsolete shell rules competed with the component styles. | Consolidate effective global tokens, remove obsolete shell declarations, and align remaining responsive rules. Respect reduced motion and add consistent focus styling. |

The archive omitted the `icon.svg` imported by the production sidebar and referenced by the app manifest. The added SVG uses the existing [Wordmark](../src/shared/ui/design/Wordmark.tsx) path so the frontend can build.

Opening a thread's source message now closes the thread before revealing, scrolling to, and focusing the original message. This also disables automatic bottom anchoring for the explicit navigation. If the source is not loaded, the thread stays open.

## Verification

- TypeScript frontend check passes.
- Production frontend build passes.
- Full frontend unit/component suite: **529 tests passed across 73 files**.
- After the final thread layout/navigation fixes, the affected MessageFeed and ThreadPanel suites passed **23 tests**, including a new regression for source navigation and preservation of the requested scroll position. TypeScript was checked again on the final source.
- Responsive Chromium fixture suite: **49 checks passed** across **320×568, 375×667, 390×844, 600×800, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, and 844×390**. Another 31 scheduled cases were intentionally skipped where the interaction was specific to a different screen size.
- Checks exercise document/feed overflow, composer placement and submission, drawer navigation, message actions, settings sections, channel/voice dialogs, voice controls, attachments, Drive picking, thread replies, and a simulated reduced VisualViewport.
- Standalone settings received **42 additional browser checks** across six sections and seven viewport sizes, including **320×256**.
- Keyboard checks cover portaled menus/dialogs, Tab containment, Escape, focus restoration, and nested creation dialogs.
- `git diff --check` passes. The delivered patch is checked against the original archive contents.

The new deterministic browser fixture, configuration, and commands are documented in [e2e/responsive/README.md](../e2e/responsive/README.md). It renders production components with the real StyleX transform and mirrors production stylesheet insertion order.

## Validation environment and limits

The archive links `@mtngg/sdk` to `../matterhorn/packages/mtn-sdk`, which was not supplied. Validation used the published `@mtngg/sdk` version `0.1.1-alpha.20261022T155906053Z` in an isolated dependency directory; the project's dependency declarations and lockfile are unchanged.

Browser checks use Chromium with deterministic local fixture callbacks. They do not exercise a live relay, account permissions, real microphone/camera capture, or live calls. The keyboard check simulates VisualViewport resize/offset behavior; native iOS/Android keyboards and Safari/Firefox have not been device-tested.

## Apply the patch

From the root of an unchanged checkout matching the supplied archive:

```bash
git apply --check /path/to/mosh-responsive.patch
git apply /path/to/mosh-responsive.patch
```

The updated source ZIP contains the same changes and this audit. Dependency directories, build outputs, and temporary browser captures are excluded.
