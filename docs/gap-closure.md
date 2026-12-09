# Mosh gap closure report

Date: 2026-12-08.

## Result

The patches address all 43 feature rows from the supplied gap list, including all 12 P2 rows. They implement 41 rows and verify the existing Matterhorn contracts for G03 and G04. The seven release gates R01–R07 still require live deployment or physical-device observations. No production deployment or real multi-browser media session was performed.

Source implementation and automated regression results are separate from release acceptance. This report does not mark unobserved device, push, network or multi-user behavior as passed.

## Deliverables and baseline

- `mosh-close-gaps.patch`: Mosh source, UI, schema, generated descriptor/types, tests and this report.
- `matterhorn-close-gaps.patch`: matching SDK, authority, protocol, relay, native folds, tests and acceptance documentation.
- `mosh-gap-closure.csv`: 43 rows with the original acceptance criteria, implementation, source files, tests, limits and remaining live gates.
- `validation-summary.txt`: exact final commands, outcomes and patch-application verification.
- `mosh-gap-closure-bundle.zip`: both patches, this report, the CSV, validation summary and application instructions.

The patches target the supplied snapshots. The local baseline identifiers are Mosh `4956ecce2e3b75c1b159f9883bcbc87211000453` and Matterhorn `1526f63a0827deafbaa1443b91548e15d1422e6d`. These identify the local snapshot baselines; they are not claimed as upstream release revisions. Keep the repositories side by side as `mosh/` and `matterhorn/` because Mosh links the sibling SDK package.

## Automated validation

| Check | Result |
| --- | --- |
| Mosh frontend suite | 606 passed across 98 test files; no failures or skips |
| Core schema, base plugins, authority and protocol | 390 passed; no failures or skips |
| SDK, relay, room security and client boundaries | 347 passed; no failures or skips |
| Mosh Node suite | 21 passed; no failures or skips |
| Mosh app doctor | 253 passed; 0 failed; 0 warnings |
| Mosh type and dependency checks | TypeScript passed; no dependency violations across 322 modules |
| SDK release build | Passed declarations, CommonJS adapters and browser client bundle |
| Mosh generated schema and types | Generated gg.mtn.mosh.json and types.d.ts from patched SDK |
| Mosh production frontend build | Passed TypeScript and Vite production build |
| Matterhorn launcher production build | Passed site build and five self-contained browser entries |
| V3 contract invariant | Passed |
| Deterministic ordering | Passed |
| Worker transport boundaries | 4 tests passed and production transport graph passed |
| Documentation checks | Confidentiality lint and 21 tests passed |

Test suites overlap. Their counts must not be added as unique coverage. Browser unit tests use jsdom and controlled media transports. They do not establish actual microphone, RTP, push or operating-system behavior. Playwright browser installation was unavailable in this environment, so no browser E2E result is claimed.

## Implementation contracts and limits

- Application state remains on `mtn.operation.v3` and `encrypted-event-v3-mls`. MLS membership, application roles, operation grants, relay policy and history capabilities remain separate.
- New delegated role assignments use signed historical receipts. The existing administrator-only scoped-control path still requires the issuer's current owner or administrator authority during replay. Removing that issuer can exclude its old controls from rebuilt scoped state. This work does not migrate those old controls to historical signed receipts or infer past authority from a claimed timestamp.
- G03 bridge recovery and G04 encrypted replica discovery already exist in the supplied Matterhorn snapshot. Their relevant automated regressions pass. Mosh uses the accepted, rejected and uncertain operation outcomes without replacing the host contracts.
- Drafts and pending attachment bytes use encrypted IndexedDB storage in the current browser profile. Draft recovery is local to that profile. The non-exportable browser key does not protect against compromised application-origin JavaScript.
- Account contacts and private conversations use verified root identities and encrypted account state. Initial friend and invitation delivery requires an authenticated shared route. Each recipient must accept canonical admission to an independent MLS room.
- The cross-room activity inbox includes the authenticated rooms selected in the launcher stack. An unstacked room shows its own activity. Each room retains its own actor, cursor and authorization.
- Ordinary feeds render at most 200 rich message rows; thread feeds render at most 100. Pins use 50 items per page. Attachment metadata passes inspect at most 200 files with four concurrent requests. Complete history repair remains bounded at 10,000 encrypted events and rejects incomplete repair.
- The group-call inviter remains roster authority. Host migration is not implemented. Ongoing-call discovery uses a bounded online probe, so a partition or unavailable owner can prevent discovery.
- Announcement receipts verify a pinned publisher attestation and destination consent. They are not independent proof of the entire source control chain. Delivery requires the following moderator's source and destination runtimes to be open. Source revisions require a current source moderator runtime. Offline copies remain unchanged until authorized reconciliation. See `matterhorn/docs/ANNOUNCEMENT_DELIVERY.md`.
- Runtime, physical-device and capacity observations remain under the gates below. See [MOSH_PLATFORM_ACCEPTANCE.md](MOSH_PLATFORM_ACCEPTANCE.md) for the procedures and result record.

## Feature closure index

| ID | Priority | Feature | Source result | Live gates |
| --- | --- | --- | --- | --- |
| G01 | P0 | Recoverable sends and attachment commits | Implemented | R01 R07 |
| G02 | P0 | Direct-call mute and capture preferences | Implemented | R05 R06 |
| G03 | P0 | Authoritative recovery after app-bridge loss | Existing implementation verified | R01 R07 |
| G04 | P0 | Files remain readable after relay changes | Existing implementation verified | R01 R07 |
| G05 | P1 | Effective block, ignore and incoming-contact controls | Implemented | R02 R04 |
| G06 | P1 | Separate durable drafts for each conversation | Implemented | R05 |
| G07 | P1 | Read cursors reflect messages actually viewed | Implemented | R03 R05 |
| G08 | P1 | Deep links open the correct group, thread and message | Implemented | R01 R02 |
| G09 | P1 | Role/mass mentions and deliberate reply notifications | Implemented | R02 R03 |
| G10 | P1 | Actionable, paginated search with a correct DM scope | Implemented | R02 R07 |
| G11 | P1 | Older messages and permalinks work as normal chat | Implemented | R02 R07 |
| G12 | P1 | Full thread participation and private-thread creation | Implemented | R02 R07 |
| G13 | P1 | Production typing indicators | Implemented | R02 |
| G14 | P1 | Screenshot paste, file drop and inline video | Implemented | R05 R07 |
| G15 | P1 | Chat navigation and background audio during direct calls | Implemented | R05 R06 |
| G16 | P1 | Start, join and extend a call from a group DM | Implemented | R02 R06 |
| G17 | P1 | Per-listener participant mute and volume | Implemented | R05 R06 |
| G18 | P1 | Reconnect offer survives normal-length calls | Implemented | R05 R06 |
| G19 | P1 | Failed joins must not be reported as joined | Implemented | R06 |
| G20 | P1 | Invitations land in the chosen text or voice channel | Implemented | R01 R02 |
| G21 | P1 | Narrow invite permission for ordinary members | Implemented | R02 |
| G22 | P1 | Bounded role delegation and custom-role hierarchy | Implemented | R02 |
| G23 | P1 | Moderators can reach each permitted safety action | Implemented | R02 |
| G24 | P1 | Human kick/removal and an explicit ban contract | Implemented | R02 R04 |
| G25 | P1 | Contextual reporting and evidence in the review inbox | Implemented | R02 |
| G26 | P1 | A usable audit-history browser | Implemented | R02 |
| G27 | P1 | Reachable rules acceptance and guided first use | Implemented | R02 |
| G28 | P1 | Spam/raid protection beyond term matching | Implemented | R02 R07 |
| G29 | P1 | Members can use polls and scheduled events | Implemented | R02 R03 |
| G30 | P1 | Readable focused/fullscreen share viewing | Implemented | R05 R06 |
| G31 | P1 | Keyboard-safe call-switch dialog | Implemented | R05 |
| G32 | P2 | Camera source selection and direct-call camera flip | Implemented | R05 R06 |
| G33 | P2 | Missed-call records and return-call entry points | Implemented | R03 R04 |
| G34 | P2 | Call-quality status and actionable recovery | Implemented | R06 |
| G35 | P2 | Account-level contacts and conversations across rooms | Implemented | R01 R04 |
| G36 | P2 | Commands usable inside normal conversations | Implemented | R02 |
| G37 | P2 | Bounded feed rendering and lazy media loading | Implemented | R05 R07 |
| G38 | P2 | Publish/follow announcements between rooms | Implemented | R01 R02 R07 |
| G39 | P2 | Organizer edit/cancel and attendee updates | Implemented | R02 R03 |
| G40 | P2 | Category privacy editing and faithful duplication | Implemented | R02 |
| G41 | P2 | Permission-aware reaction display and reactor lists | Implemented | R02 |
| G42 | P2 | A complete pins browser with jump-to-context | Implemented | R02 R07 |
| G43 | P2 | Unified mentions and unread inbox | Implemented | R02 R03 R04 |

## Evidence by feature

### G01 — Recoverable sends and attachment commits

Priority: **P0**. Source result: **Implemented**. Live gates: R01 R07.

Keep drafts and prepared operations until authoritative acceptance. Encrypt device drafts, freeze the payload and client operation ID for uncertain retries, reuse completed uploads, distinguish attachment failures before message publication, and show per-file errors and cancellation.

**Acceptance criteria:** Retain body, destination, reply, tags and attachment references until authoritative acceptance. Show pending/sent/failed and a recoverable retry state; preserve failed work across reload. Reuse successful partial uploads and make message retries idempotent. Distinguish rejection from an unknown outcome after disconnect, and reconcile the latter before retrying. Apply consistent validation to channel, DM and thread writes.

**Source files:**

- `mosh/src/entities/chat/model/recoverableSend.ts`
- `mosh/src/shared/lib/draftStorage.ts`
- `mosh/src/features/messages/ui/MessageComposer.tsx`
- `mosh/src/features/attachments/model/useAttachments.ts`

**Automated evidence:**

- recoverableSend.test.ts
- draftStorage.test.ts
- MessageComposer.recovery.test.tsx
- useAttachments.test.ts
- messageActions.test.ts

**Limits:** Device-local draft recovery requires IndexedDB and WebCrypto. Storage failures stay visible. End-to-end disconnect and relay acceptance require R01/R07.

### G02 — Direct-call mute and capture preferences

Priority: **P0**. Source result: **Implemented**. Live gates: R05 R06.

One current capture policy now controls outgoing, incoming, restored and ongoing direct calls, plus listed calls. Mute/deafen, push-to-talk, processing, settings suspension and holds apply through the real SDK. Local audio tracks are disabled before asynchronous transport removal. Late capture is gated before media-leg attachment. Private processing/device preferences are removed from signals. The settings microphone test suspends outgoing call audio through the shared runtime.

**Acceptance criteria:** Starting and accepting while muted/deafened/PTT must obey capture preferences. Changing mute/PTT must affect outgoing audio immediately without toggling another control. Mic tests must not transmit to the peer. Validate remote audio/RTP or actual track gating with the matching SDK, rather than only checking icons.

**Source files:**

- `mosh/src/entities/chat/model/useChatDirectCalls.ts`
- `mosh/src/entities/chat/model/useChatMediaRooms.ts`
- `mosh/src/widgets/chat-shell/ui/ChatManageDialog.tsx`
- `mosh/src/features/user-controls/ui/UserControls.tsx`
- `matterhorn/packages/mtn-sdk/src/browser/directCalls.ts`
- `matterhorn/packages/mtn-sdk/src/browser/localAudioControls.ts`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- invitation_eligibility

**Limits:** Tests use controlled media tracks and transport fixtures. No two-device live RTP capture or physical microphone test was performed. Browser permission and autoplay behavior still require deployment/device acceptance.

### G03 — Authoritative recovery after app-bridge loss

Priority: **P0**. Source result: **Existing implementation verified**. Live gates: R01 R07.

The iframe bridge settles pending and queued promises on close, retains bounded backpressure without duplicate replay, rolls back rejected optimistic actions, and distinguishes an uncertain canonical outcome from a confirmed failure. The supplied Matterhorn implementation already had these paths; no redundant replacement was added.

**Acceptance criteria:** On bridge loss, settle pending work with a typed result and transition out of connected. Remove unaccepted optimistic effects, preserve accepted operations after reconciliation, and refresh committed state before writes resume. Exercise simultaneous send/edit/delete/upload failures and loss immediately before and after acceptance.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/documentBootstrap.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgePort.ts`
- `matterhorn/packages/mtn-sdk/src/browser/optimisticState.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`

**Automated evidence:**

- reliability_final: 37 passed, including bridge close/backpressure, uncertain writes, optimistic state and file transport

**Limits:** This is source and automated fixture evidence. A live app/launcher/relay disconnect and reconnect exercise remains required. Root owns the Mosh pending-send/draft acceptance behavior.

### G04 — Files remain readable after relay changes

Priority: **P0**. Source result: **Existing implementation verified**. Live gates: R01 R07.

The supplied Files transport resolves committed encrypted manifests/chunks through current authenticated relay routes. Replica discovery, custody and repair retain room/file commitment validation, byte validation, bounded manifest ranges, and distinct unavailable failures. No relay validator or trusted relay allowlist was weakened.

**Acceptance criteria:** Upload on relay A, reconnect through authorized relay B and inspect/download/play the same encrypted file. Recover from a missing/offline recorded replica while validating room authorization, trust/revocation and content integrity. Make durability/replica policy explicit and show actionable failures.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/browser/filesV2PeerTransport.ts`
- `matterhorn/packages/mtn-sdk/src/browser/filesV2Service.ts`
- `matterhorn/packages/mtn-relay/src/filesV2ReplicaDiscovery.cjs`
- `matterhorn/packages/mtn-relay/src/filesV2ReplicaMesh.cjs`
- `matterhorn/packages/mtn-relay/src/filesV2ReplicaCoordinator.cjs`

**Automated evidence:**

- reliability_final: 37 passed (includes file peer migration/download/abort/owned-session lifecycle)
- replica_final: 21 passed across discovery, validation and recovery

**Limits:** Tests cover real crypto/commitment checks with controlled transports. Physical relay migration and durable replica availability were not observed in a deployment. An absent committed replica remains an explicit failure.

### G05 — Effective block, ignore and incoming-contact controls

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R04.

Contacts, privacy settings, requests, blocks and ignores now use encrypted host account state keyed by verified account root identity and mapped room aliases. Host ingress and projected state apply current privacy policy before body previews and call alerts. Request/friend transitions require authenticated controls; local account changes never pretend that transport or recipient admission succeeded. Block and ignore remain distinct, and ignored authors do not hide unrelated group authors.

**Acceptance criteria:** Define and enforce block/ignore across incoming DMs, calls, notifications and shared groups; sync the roster across devices. Offer accept/reject for unsolicited contact and a usable unblock screen. Keep shared-room visibility policy explicit, and do not hide unrelated group messages merely because one author is ignored.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/socialContacts.ts`
- `matterhorn/packages/mtn-sdk/src/browser/socialContacts.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/personalState.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/documentBootstrap.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/iframeBridgePolicy.ts`
- `mosh/src/entities/chat/model/useSocialContacts.ts`
- `mosh/src/features/contacts/ui/ContactsPanel.tsx`

**Automated evidence:**

- sdk_final: social-contacts.test.cjs (17 cases) within 90 passed
- frontend_final: useSocialContacts.test.tsx and ContactsPanel.test.tsx within 63 passed
- Prior encrypted personal-state merge/storage regressions passed; final suite includes concurrent block/relationship merge, alias changes, unavailable account state, delivery failure, and impostor root rejection.

**Limits:** Control delivery needs an authenticated route to the peer. Account changes persist locally in encrypted state when publication is pending, with explicit pending sync. The implementation does not create a public account directory or bypass revoked room access. Physical second-device synchronization remains an acceptance item.

### G06 — Separate durable drafts for each conversation

Priority: **P1**. Source result: **Implemented**. Live gates: R05.

Persist body, reply reference, tags, reply notification choice, pending operation, file bytes and successful upload references under account, room and conversation keys. Restore replies even when the original is outside the local message window.

**Acceptance criteria:** Keep independent body/reply/tag/attachment drafts per authorized conversation. Restore when returning and after restart; never reuse a previous conversation’s recipient or reply target. Clear only on confirmed send, and handle private-content storage deliberately.

**Source files:**

- `mosh/src/shared/lib/draftStorage.ts`
- `mosh/src/features/messages/ui/MessageComposer.tsx`
- `mosh/src/features/attachments/model/useAttachments.ts`
- `mosh/src/entities/chat/model/actions/messageActions.ts`

**Automated evidence:**

- draftStorage.test.ts
- MessageComposer.recovery.test.tsx
- useAttachments.test.ts
- messageActions.test.ts

**Limits:** Drafts are local to this browser profile. The non-exportable browser key protects stored bytes; it does not protect against compromised app-origin JavaScript.

### G07 — Read cursors reflect messages actually viewed

Priority: **P1**. Source result: **Implemented**. Live gates: R03 R05.

Advance monotonic read cursors only after a message is visible in a focused active feed or thread. Do not consume unread state behind a modal or while the reader has scrolled into history. Use deterministic ID ordering for equal timestamps, retain explicit mark-unread, and use encrypted host read-state synchronization.

**Acceptance criteria:** Advance only through messages actually visible in an active reading surface. Background tabs, scroll-back and a covering call view must not consume unread messages. Preserve explicit mark-unread and reconcile authoritative cursors across devices, including equal timestamps.

**Source files:**

- `mosh/src/entities/chat/model/channelRead.ts`
- `mosh/src/features/messages/ui/MessageFeed.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatContent.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatThreadConversation.tsx`

**Automated evidence:**

- channelRead.test.ts
- MessageFeed.visibility.test.tsx
- ChatContent.test.tsx

**Limits:** Physical background-tab and second-device acceptance remains under R03/R05.

### G08 — Deep links open the correct group, thread and message

Priority: **P1**. Source result: **Implemented**. Live gates: R01 R02.

Message links retain exact channel, named direct-group, and comment-thread scope. Repeated clicks dispatch explicit navigation even if the canonical URL is unchanged. Missing current records resolve through verified host history; superseded requests cancel independently, revoked/deleted targets show an unavailable error, and stable account-room context routes through the saved-room host. Reply previews, bookmarks, reminders, pins and call history use the same exact conversation context where applicable.

**Acceptance criteria:** Carry canonical room/scope/thread/message identity through push and click handling. Open the original group or thread, load missing history, support repeated clicks, and handle revoked or archived targets without leaking private metadata.

**Source files:**

- `mosh/src/entities/chat/model/messageLinks.ts`
- `mosh/src/entities/chat/model/conversationNavigation.ts`
- `mosh/src/entities/chat/model/useChatSyncEffects.ts`
- `mosh/src/entities/chat/model/chatViewModel.ts`
- `mosh/src/shared/model/conversationNavigation.ts`
- `mosh/src/features/messages/ui/MessageRow.tsx`
- `mosh/src/features/personal-productivity/ui/PersonalProductivityPanel.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatSidebar.tsx`
- `matterhorn/packages/mtn-sdk/src/launcher/savedRoomNavigation.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/roomHistoryRecords.ts`

**Automated evidence:**

- frontend_final: 63 passed across 10 files, including scoped/repeated links, asynchronous history recovery, unavailable replies, bookmark/reminder actions and exact named threads
- sdk_final: saved-room-navigation.test.cjs and room-history-records.test.cjs within 90 passed

**Limits:** Cross-room navigation requires a currently accepted saved route. The frontend does not resolve unavailable scope membership by trusting URL data. Full replay and device acceptance limits listed under G11 apply.

### G09 — Role/mass mentions and deliberate reply notifications

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R03.

Add stable role/everyone/here mentions, explicit reply-author suppression and authorized channel references. Resolve an uncached original author from verified same-scope state. Native moderation checks mention authority; notification audience resolution intersects current channel, category, thread and participant access before preferences.

**Acceptance criteria:** Use stable mention tokens, resolve permitted role/audience membership, require authority for mass mentions and honor recipient suppression. Add explicit reply-author notification behavior and a toggle. Channel references should navigate to an authorized destination.

**Source files:**

- `mosh/mosh.cjs`
- `mosh/src/entities/chat/model/mentions.ts`
- `mosh/src/features/messages/ui/MessageComposer.tsx`
- `mosh/src/features/messages/ui/MarkdownMessage.tsx`
- `matterhorn/packages/mtn-sdk/src/browser/notifications.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeModeration.ts`
- `matterhorn/packages/mtn-schema/src/notifications.cjs`

**Automated evidence:**

- MarkdownMessage.channels.test.tsx
- messageActions.test.ts
- notification-delivery-preferences.test.cjs
- coverage-browser-notifications-runtime.test.cjs
- native-community-safety.test.cjs
- schema-runtime-contracts.test.cjs

**Limits:** Background push delivery and operating-system behavior still require R03/R05.

### G10 — Actionable, paginated search with a correct DM scope

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R07.

Search combines authorized encrypted-index message hits with current projected channels, members, named threads, file metadata and provider assets. File metadata decrypts locally through the existing file service with at most four concurrent inspections. Results retain real entity type and exact scope. File actions resolve the current authoritative record and use files.download or the authorized provider asset route; a stale result URL is not used as authority. Requested score or newest ordering is preserved after mixed result assembly and before page slicing.

**Acceptance criteria:** Keep source identity, author/time and context for each result; open the matching message/file/thread. Add pagination and a clear completion state. Support current channel, current DM and other authorized scopes, with permission changes handled safely.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/roomSearchEntities.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/roomDataHost.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`
- `mosh/src/features/search/model/openSearchAsset.ts`
- `mosh/src/features/search/ui/SearchResults.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatSidebar.tsx`

**Automated evidence:**

- search_final: 15 passed, including real later-page collection with one final page slice, mixed relevance/newest ordering, scope revocation during metadata lookup and explicit manifest failure
- sdk_final: room-search-entities.test.cjs within 90 passed (before the final fourth score-order case)
- frontend_final: openSearchAsset.test.ts and SearchResults.test.tsx within 63 passed

**Limits:** This is current authorized room search, not a public or account-wide plaintext index. Broad file search still inspects candidate encrypted file metadata and has not been benchmarked at production scale. Provider and physical download behavior require deployment acceptance. Missing metadata fails explicitly.

### G11 — Older messages and permalinks work as normal chat

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R07.

Verified replay records encrypted event identifiers and semantic message/comment operation identifiers. History resolves those identifiers to the current authorized record so edits and tombstones win. Missing cache records trigger a coalesced complete authenticated replay; the host preserves its current state unless all previously applied canonical event IDs are present and verified. Exact-message history resolution restores records outside the bounded feed before navigation. Concurrent callers cancel independently, failed replay is retryable, and explicit jumps supersede older-page requests.

**Acceptance criteria:** Page history into one chronological rich feed with deduplication, stable scroll anchoring and clear exhaustion. Fetch around a message ID for search, reply, pin, bookmark and notification links. Honor current authorization and tombstones on every path.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/roomHistoryRecords.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeEncryptedReplay.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`
- `matterhorn/packages/mtn-sdk/src/browser/encryptedSearch.ts`
- `mosh/src/features/messages/model/useRoomHistory.ts`
- `mosh/src/entities/chat/model/conversationNavigation.ts`
- `mosh/src/entities/chat/model/useChatSyncEffects.ts`

**Automated evidence:**

- sdk_final: room-history-records.test.cjs (9 cases) and browser-create-verified-replay-callback.test.cjs within 90 passed
- canonical_convergence: 19 passed with actual signed/encrypted canonical operation replay
- frontend_final: useRoomHistory.test.tsx and navigation/sync tests within 63 passed

**Limits:** One full encrypted replay is bounded at 10000 events. The host rejects incomplete repair and keeps current state; this work does not prove unbounded history capacity or deployed archival retention. No stale relay record body is substituted for current verified state. Live long-history latency and memory budgets remain unmeasured.

### G12 — Full thread participation and private-thread creation

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R07.

A native canonical comments fold enforces current parent-scope access, private thread membership, archived/locked lifecycle, scoped moderation permissions, same-thread reply parents, and exact-scope validated attachments. Named thread metadata survives later replies; multiple named threads in one channel remain distinct. Canonical thread and comment IDs derive from accepted operation identity. Actor-filtered query/projection hides private and orphaned thread content and related scoped metadata. Typed schema descriptors now generate array/object/boolean payloads, and replies retain explicit notifyReply suppression.

**Acceptance criteria:** Offer comparable reliable compose/render/edit/delete/react/mention/file behavior inside threads. Let authorized creators set title, privacy and initial members. Keep lifecycle and following controls, and support history navigation without widening access.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeComments.ts`
- `matterhorn/packages/mtn-sdk/src/browser/commentThreads.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeEncryptedReplay.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeProjection.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/messageReferenceValidation.ts`
- `matterhorn/packages/mtn-sdk/src/client/pluginContract.ts`
- `matterhorn/packages/mtn-sdk/src/client/standaloneReducer.ts`
- `matterhorn/packages/mtn-base-plugins/src/comments/schemas.cjs`
- `matterhorn/packages/mtn-base-plugins/src/comments/operation-model.cjs`
- `mosh/src/entities/chat/model/actions/threadActions.ts`

**Automated evidence:**

- sdk_final: native-comments.test.cjs (11 cases) within 90 passed
- canonical_convergence: 19 passed
- schema configured builders: 20 passed with exact generated array/object/boolean assertions; schema-composition updated and passed in the 38-case grouped run
- frontend_final: threadActions.test.ts within 63 passed

**Limits:** Authorization derives from current canonical state and the existing role/MLS authority layers. A privacy projection is not an MLS membership change. Physical simultaneous multiuser thread administration remains part of the acceptance runbook.

### G13 — Production typing indicators

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Publish recipient-encrypted, authenticated, scoped typing claims. Throttle claims, aggregate typists, expire stale entries, and release on send, idle, navigation, hidden document or disconnect. Reject plaintext carriers and replayed updates that predate a release.

**Acceptance criteria:** Publish scoped ephemeral typing with throttling and expiry for channels, DMs and threads. Clear it on send/navigation/disconnect, aggregate multiple typists and expose an accessible status without persisting it as message history.

**Source files:**

- `mosh/src/entities/chat/model/useTyping.ts`
- `matterhorn/packages/mtn-sdk/src/browser/scopedTyping.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`

**Automated evidence:**

- useTyping.test.tsx
- scoped-typing.test.cjs

**Limits:** Typing is ephemeral and best effort. It is not stored as message history.

### G14 — Screenshot paste, file drop and inline video

Priority: **P1**. Source result: **Implemented**. Live gates: R05 R07.

Accept screenshot paste and multiple dropped or selected files. Show per-file relay upload progress, cancel the active relay upload, preserve failed files and reuse completed uploads. Load supported video on explicit play and retain scoped Files v2 validation.

**Acceptance criteria:** Paste screenshots, drop/select multiple files, show per-file progress/cancel/errors and play supported video inline. Preserve explicit scope and file validation. Provide accessible descriptions and a recoverable failed-send path.

**Source files:**

- `mosh/src/features/messages/ui/MessageComposer.tsx`
- `mosh/src/features/attachments/model/useAttachments.ts`
- `mosh/src/shared/ui/AttachmentList.tsx`
- `matterhorn/packages/mtn-sdk/src/launcher/messageReferenceValidation.ts`

**Automated evidence:**

- MessageComposer.test.tsx
- useAttachments.test.ts
- files-v2-operation-acceptance.test.cjs

**Limits:** Drive operations use provider status and cleanup receipts. Browser codec, file picker and physical paste behavior need platform acceptance.

### G15 — Chat navigation and background audio during direct calls

Priority: **P1**. Source result: **Implemented**. Live gates: R05 R06.

DirectCallSession is mounted once outside chat/voice content branches. It retains a native direct-call audio sink, compact controls and optional expanded media while the selected DM/channel remains usable. The adapter reads actual SDK remoteParticipants streams. Audio does not depend on which conversation feed is mounted.

**Acceptance criteria:** Keep a persistent direct-call session/audio sink and reachable controls while showing whichever channel/DM the user selects. Permit text during the call. Verify navigation, hold/resume, another DM, settings and mobile sidebar behavior with two users; never mark an obscured feed read.

**Source files:**

- `mosh/src/features/voice-room/ui/DirectCallSession.tsx`
- `mosh/src/features/voice-room/model/directCallMedia.ts`
- `mosh/src/features/voice-room/ui/RemoteAudioSink.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatContent.tsx`
- `mosh/src/entities/chat/model/actions/mediaActions.ts`

**Automated evidence:**

- frontend_acceptance
- final_ui
- invitation_eligibility

**Limits:** DOM integration uses simulated MediaStreams. A real two-browser mobile/navigation playback test was not run.

### G16 — Start, join and extend a call from a group DM

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R06.

Group DMs start voice/video, ring current reachable members, show participant/ringing state and allow eligible additions. A signed encrypted call.conversation-join request asks current members for the existing session before creating a call. Invites and launcher restoration carry private conversationId. Current authenticated thread membership gates invitation, acceptance, roster processing and discovery. Removal closes the affected media legs synchronously; self/owner removal ends the call. Calls in distinct group threads do not merge merely because participant sets match.

**Acceptance criteria:** Start voice/video from a group DM, ring permitted members, join an ongoing call and invite another eligible participant. Show ringing/joined states and enforce current group membership when someone leaves or is removed.

**Source files:**

- `mosh/src/entities/chat/model/useChatDirectCalls.ts`
- `mosh/src/entities/chat/model/actions/mediaActions.ts`
- `mosh/src/features/voice-room/ui/DirectCallSession.tsx`
- `matterhorn/packages/mtn-sdk/src/browser/directCalls.ts`
- `matterhorn/packages/mtn-sdk/src/browser/types.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/callTransactionCoordinator.ts`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- final_ui
- invitation_eligibility

**Limits:** The inviter remains roster authority; host migration after the inviter leaves is not implemented. Ongoing-call discovery is a bounded online probe. An unavailable owner or network partition can cause a new session attempt after timeout. Discovery depends on current authenticated call routes and connected room runtimes. No real multi-device network test was run.

### G17 — Per-listener participant mute and volume

Priority: **P1**. Source result: **Implemented**. Live gates: R05 R06.

Listener mute and per-member volume are independent of moderator controls, persist by account/room, and apply to listed/direct foreground and background audio. SDK playback routing multiplies global volume by the listener factor, including during output-device changes. Watched screen-share audio uses the same listener rules through one persistent sink.

**Acceptance criteria:** Every listener can mute or adjust a participant locally without affecting others or needing moderator rights. Keep local and server mute distinct; apply preferences in foreground/background and direct/room calls.

**Source files:**

- `mosh/src/entities/chat/model/localVoiceListeners.ts`
- `mosh/src/features/voice-room/ui/VoiceParticipantGrid.tsx`
- `mosh/src/features/voice-room/ui/RemoteAudioSink.tsx`
- `mosh/src/features/voice-room/model/voiceParticipants.ts`
- `mosh/src/features/voice-room/ui/VoiceScreenShares.tsx`
- `matterhorn/packages/mtn-sdk/src/browser/mediaDevices.ts`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- final_ui

**Limits:** Output device selection depends on browser support for setSinkId. Physical speaker switching and acoustic output were not measured.

### G18 — Reconnect offer survives normal-length calls

Priority: **P1**. Source result: **Implemented**. Live gates: R05 R06.

A connected listed call refreshes the persisted reconnect hint every 30 seconds and on pagehide/visibility changes. Explicit leave stops refresh and clears restoration. Reconnect never automatically restarts screen sharing.

**Acceptance criteria:** Base restoration on last active/disconnected session state, preserve explicit-leave intent and restore only with appropriate camera/screen consent. Verify reload after a 10-minute call, sleep/wake, network changes and expired authorization.

**Source files:**

- `mosh/src/entities/chat/model/useChatMediaRooms.ts`
- `mosh/src/entities/chat/model/actions/mediaActions.ts`
- `mosh/src/entities/chat/model/useChatMediaRooms.test.tsx`

**Automated evidence:**

- frontend_acceptance
- final_ui

**Limits:** OS sleep, browser process termination and device/network changes require real browser acceptance. This preserves the application reconnect offer; it does not bypass expired membership or media authorization.

### G19 — Failed joins must not be reported as joined

Priority: **P1**. Source result: **Implemented**. Live gates: R06.

Join/update actions no longer invent joined state when the media bridge or signaling/controller is unavailable. Requested, connecting, active, held and failed states use controller results. Join failure remains visible and does not save a reconnect prompt.

**Acceptance criteria:** Keep requested/connecting/connected/error states distinct. Report joined only after media success, release stale participation state on failure and provide retry. Cover missing bridge, capture denial and controller failure.

**Source files:**

- `mosh/src/entities/chat/model/actions/mediaActions.ts`
- `mosh/src/entities/chat/model/useChatMediaRooms.ts`
- `mosh/src/shared/ui/VoiceControlPanel.tsx`
- `mosh/src/features/voice-room/ui/VoiceRoomView.tsx`
- `mosh/src/app/chat-frontend.test.tsx`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- final_ui
- app_voice_failure_fixtures

**Limits:** No real browser permission-denial or relay outage session was exercised.

### G20 — Invitations land in the chosen text or voice channel

Priority: **P1**. Source result: **Implemented**. Live gates: R01 R02.

Text and voice invitation entry points create a destination-aware invite dialog. InviteLandingTarget is bounded, signed inside the encrypted invitation grant, and included in exact retry identity. Unsigned appContext cannot override reserved routing fields; host validates active destination; landing selects a scope without granting scope authority.

**Acceptance criteria:** Create/copy an invitation bound to a stable text/media-room target. Redemption must validate admission first, then current target access; handle removed/archived/inaccessible targets safely and retain expiry, use limits, role and revocation guarantees.

**Source files:**

- `mosh/src/features/management/ui/InviteDialog.tsx`
- `mosh/src/entities/chat/model/actions/managementActions.ts`
- `matterhorn/packages/mtn-sdk/src/browser/inviteLandingTarget.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeManagement.ts`
- `matterhorn/packages/mtn-protocol/src/clientRoomAuthority.cjs`

**Automated evidence:**

- native-community-safety.test.cjs: invite destinations are bounded and exact retry identity binds the signed destination
- Final Mosh 606/606
- Final core 390/390

**Limits:** Actual invite opening across deployed launcher origins and a live admission authority remains a deployment acceptance check.

### G21 — Narrow invite permission for ordinary members

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Management snapshot exposes canCreateInvites and signed role invitation policy; UI no longer hardcodes all invitation creation to administrators. Member-issued invitations are constrained by signed policy, target role, exact recipient, maximum uses, expiry and existing cryptographic grant checks. Owner-controlled invitation policy upgrade preserves assignment hashes and owner-only policy authority.

**Acceptance criteria:** Offer member-facing invite sharing gated by explicit authority. Limit granted role, scope, lifetime and uses; prevent privilege escalation and preserve audit/rate policy.

**Source files:**

- `mosh/src/features/management/ui/InviteDialog.tsx`
- `mosh/src/entities/chat/model/actions/managementActions.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeManagement.ts`
- `matterhorn/packages/mtn-protocol/src/clientRoomAuthority.cjs`
- `matterhorn/packages/mtn-protocol/src/clientRoomAuthorityBrowser.mjs`

**Automated evidence:**

- managementActions.test.ts: policy-authorized member invitations and denied policy
- client-room-authority.test.cjs: signed member invites require pinned policy and cannot grant elevated or reusable access
- client-room-authority.test.cjs: owner invitation-policy upgrade

**Limits:** An administrator or owner must first enable the bounded invitation policy; a member cannot change that policy.

### G22 — Bounded role delegation and custom-role hierarchy

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Custom role order, manager-role selection, explicit generation/revision, hierarchy checks, no self/equal/higher target assignment and no built-in admin/owner/moderator promotion. Administrator-signed scoped-role.delegate certificates enumerate managers, permitted recipient members and exact pseudonymized verifier templates. Each delegated assignment/removal has a signed scoped-role.assignment receipt binding room, manager, member/device, exact encrypted operation ID/hash, target and role generation/revision. Native evaluator proves the manager has every effective target permission, including inherited scope, compound denies and explicit member overrides. Unassign is checked against the permissions restored to the target; a delegate cannot remove a restriction to restore authority above their own. Current certificates, membership, bans, exact manager assignment and role revision gate future authority. Manager removal/reassignment does not revive downstream grants. Historical delegated operations verify authenticated receipt/control lineage and historical assignments; later expiry/removal does not rewrite that validation. Fresh replay uses an ephemeral authenticated roster before presence exists. Scoped assignment expiry fails closed for explicit null or malformed values.

**Acceptance criteria:** Define an authoritative bounded delegation model and expose role ordering if needed by that model. A delegate must not grant rights they lack, affect equal/higher protected roles or bypass owner rules. Preserve multi-role and scoped-deny semantics.

**Source files:**

- `mosh/src/features/management/ui/manage/ManageRolesTab.tsx`
- `mosh/src/entities/chat/model/actions/managementActions.ts`
- `matterhorn/packages/mtn-protocol/src/scopedRoleDelegation.mjs`
- `matterhorn/packages/mtn-authority/src/scopedRoles/operations.mjs`
- `matterhorn/packages/mtn-authority/src/scopedRoles/evaluator.mjs`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeScopedVerifier.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeEncryptedReplay.ts`
- `matterhorn/packages/mtn-relay/src/roomControlService.cjs`
- `matterhorn/packages/mtn-relay/src/roomGenesisService.cjs`

**Automated evidence:**

- mtn-sdk/test/scoped-role-delegation.test.cjs: 7 cases
- mtn-relay/test/scoped-role-delegation.test.cjs: signed certificate/receipt replay and rejection cases
- mtn-authority/test/scoped-role-expiry.test.cjs: Node/browser explicit-time and malformed/null expiry
- Final SDK/security 347/347 and core 390/390

**Limits:** IMPORTANT EXISTING CONTRACT: requestMlsScopedRoleControls still requires a currently authorized administrator for legacy administrator-created scoped controls. Removing the original administrator can cause those historical role definitions/assignments to be omitted from a fresh replay. This patch does not migrate that older path or infer historical administrator authority from a claimed timestamp. New delegated assignments use signed historical receipts. Delegation permits only existing exact-scope custom-role templates. Wildcard/deny-bearing role templates, permission creation, scope expansion and re-delegation are intentionally unavailable. Relay checks opaque signed bounds. Native canonical clients also enforce the decrypted hierarchy and effective-permission subset.

### G23 — Moderators can reach each permitted safety action

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Management entry uses individual capability checks and safety authority; staff no longer need an unrelated management permission to open permitted safety surfaces. Member management can be opened for bounded delegates, while role creation/editing remains administrator-only. Human removal, rules, reports, restrictions and AutoMod controls retain host/native authorization checks.

**Acceptance criteria:** Expose safety if any relevant capability exists and gate each action independently. Verify default moderator, slowmode-only moderator, full admin and ordinary member navigation plus authoritative rejection of unauthorized operations.

**Source files:**

- `mosh/src/features/management/ui/ManageOverviewDialog.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatManageDialog.tsx`
- `mosh/src/features/management/ui/manage/SafetyControls.tsx`
- `mosh/src/entities/chat/model/useChatViewData.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeModeration.ts`

**Automated evidence:**

- SafetyControls.test.tsx
- native-community-safety.test.cjs: canonical restriction/rules/report privacy
- Final Mosh 606/606

**Limits:** UI eligibility is a convenience; host/native authority remains required for each action.

### G24 — Human kick/removal and an explicit ban contract

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R04.

Human kick uses the SDK membership removal flow and OpenMLS membership removal. Ban/unban publishes signed member.ban/member.unban authority controls bound to the identity root. Admission rejects alternate invitations and devices for a banned identity until a signed unban; app flags alone are not authoritative.

**Acceptance criteria:** Add an authorized human remove/kick action. Demonstrate ban behavior for live sessions, voice, direct dispatch, reconnect and old invitations, with unban and hierarchy rules. Stop future unauthorized access without promising that already-decrypted history can be retracted.

**Source files:**

- `mosh/src/entities/chat/model/actions/managementActions.ts`
- `mosh/src/features/management/ui/ManageOverviewDialog.tsx`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeManagement.ts`
- `matterhorn/packages/mtn-protocol/src/clientRoomAuthority.cjs`
- `matterhorn/packages/mtn-relay/src/roomGenesisService.cjs`

**Automated evidence:**

- mtn-relay/test/scoped-role-delegation.test.cjs: signed identity bans reject alternate invitations and devices until signed unban
- relay-room-genesis-storage.test.cjs: device removal deactivates grants
- Final SDK/security 347/347

**Limits:** Live relay and multi-device epoch convergence after removal remains a deployment acceptance check.

### G25 — Contextual reporting and evidence in the review inbox

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Message, profile and listed/direct-call surfaces open contextual reports with target member, bounded references, scope and required reason. Guest report submission is declared explicitly; invalid/empty targets and reasons cannot submit. Review inbox shows reporter/target/time/scope/context/status and resolution reason; message links and media-room/profile context navigation are available. Private reports are projected only to authorized readers; call reports do not record audio or disclose private call content.

**Acceptance criteria:** Report from a message/profile/call participant with stable target and scope references. Give authorized reviewers reporter/target/time and appropriately preserved evidence, plus context navigation and resolution rationale. Keep reports private and submission reachable for ordinary users.

**Source files:**

- `mosh/src/features/management/ui/ReportMessageDialog.tsx`
- `mosh/src/features/management/ui/manage/SafetyControls.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatManageDialog.tsx`
- `mosh/mosh.cjs`
- `matterhorn/packages/mtn-sdk/src/browser/moderation.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeModeration.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeProjection.ts`

**Automated evidence:**

- SafetyControls.test.tsx
- native-community-safety.test.cjs: report privacy
- Voice agent contextual report callback tests
- Final Mosh 606/606 and SDK/security 347/347

**Limits:** Call context is a reference and user-authored reason, not a recording or transcript. Staff cannot enter a private direct call through a report; the fallback opens the reported profile.

### G26 — A usable audit-history browser

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Staff projection merges moderation audit, accepted channel/category/media-room changes, signed invitation/member/role/admission controls and encrypted scoped-role metadata. Rows expose actor, target, timestamp, scope, reason and whitelisted changed fields without invite capsules, tokens or grant secrets. Management UI supports actor/target/action/date filters and pages of 50.

**Acceptance criteria:** Show actor, target, time, action, reason and changes; filter/page by those fields. Include authoritative member/invite/role/channel events where supported, and enforce access to audit data.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeAudit.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeProjection.ts`
- `matterhorn/packages/mtn-sdk/src/browser/moderation.ts`
- `mosh/src/features/management/ui/manage/SafetyControls.tsx`

**Automated evidence:**

- native-community-safety.test.cjs: authorized audit covers signed controls and accepted channel changes without invite secrets
- coverage-launcher-app-bridge-projection.test.cjs
- Final Mosh 606/606

**Limits:** Audit covers available authenticated room history, not an independent external archival service or backfill. Page sequence is calculated over the current loaded projection; it is not an immutable snapshot cursor.

### G27 — Reachable rules acceptance and guided first use

Priority: **P1**. Source result: **Implemented**. Live gates: R02.

Member/guest entry surface displays current rules, requires current-version acceptance, provides errors and persists acceptance through canonical native operations. Default visible channel links guide first use. There is no algorithmic or interest-based channel selection.

**Acceptance criteria:** Show required rules at entry and after version changes, record acceptance and explain blocked participation. Give newcomers useful default channel links. Guests must be able to complete the intended admission path.

**Source files:**

- `mosh/src/features/community/ui/RoomRulesGate.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatContent.tsx`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeModeration.ts`
- `mosh/mosh.cjs`

**Automated evidence:**

- native-community-safety.test.cjs: required rules/version enforcement
- Final Mosh 606/606

**Limits:** Channel links after acceptance show the first five visible channels. They do not grant new roles or hidden-channel access.

### G28 — Spam/raid protection beyond term matching

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R07.

Native canonical moderation checks rates, duplicates, explicit links/domains, mass/role mention permissions, scope, role exemptions, slowmode, required rules and restrictions. Checks include sends, edits, thread comments/edits and supported DM operation metadata. Held review queue suppresses normal visibility, stores original encrypted operation, restricts moderator review targets, and implements actual release/redact/quarantine changes. Administrator-signed admission.policy controls pause and new-identity windows with known-role exemptions. Relay SQLite admission transaction supplies authoritative distinct-identity counts; missing count fails closed. Verified recovery and already signed replicated receipts retain their appropriate exemptions. Mosh admin UI exposes admission rate controls, 15-minute pause/resume, AutoMod rule fields and review items.

**Acceptance criteria:** Provide authoritative rate/mention/join policy with explicit exemptions, moderator alerts and review/override. Cover send/edit/thread/DM surfaces as intended. Preserve the encrypted-room threat model: a zero-knowledge relay cannot be assumed to inspect plaintext.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeModeration.ts`
- `matterhorn/packages/mtn-protocol/src/roomAdmissionPolicy.mjs`
- `matterhorn/packages/mtn-relay/src/roomGenesisService.cjs`
- `matterhorn/packages/mtn-relay/src/sqliteRelayStorage.cjs`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeManagement.ts`
- `mosh/src/features/management/ui/manage/AdmissionControls.tsx`
- `mosh/src/features/management/ui/manage/AutoModControls.tsx`

**Automated evidence:**

- native-community-safety.test.cjs: spam/links/mentions/exemptions; edits/threads/DM privacy; exact existing review targets
- mtn-relay/test/scoped-role-delegation.test.cjs: signed lock/count/exemption/recovery
- relay-room-genesis-storage.test.cjs: durable distinct identities/time window
- Final SDK/security 347/347

**Limits:** DM plaintext remains recipient-encrypted. Room AutoMod applies metadata rates and applicable participation restrictions, not moderator plaintext inspection. Link policy is deterministic configured matching, not external threat intelligence or ML classification. In-app alerts cover held review items. Rejected preflight sends return a sender error and create no accepted message or review item. Policy rules and review queue are bounded; queue-full fails closed. Admission protection needs the updated signed admission authority/relay. It is not CAPTCHA, account-age verification or an external identity system.

### G29 — Members can use polls and scheduled events

Priority: **P1**. Source result: **Implemented**. Live gates: R02 R03.

Dedicated member-facing community panel exposes poll voting/results, event RSVP and the member's calendar notices. Creation capabilities are independent from unrelated management gates. Canonical poll fold preserves per-voter records and enforces authenticated member identity; event participation uses bounded native state. Calendar RSVP and notification schema entity types are concrete and generated from source.

**Acceptance criteria:** Expose authorized polls in conversation or a member-facing panel, with vote state. Show events/details and RSVP to ordinary members. Separate participation from administration and verify the normal member flow end to end.

**Source files:**

- `mosh/src/features/community/ui/CommunityParticipation.tsx`
- `mosh/src/features/management/ui/manage/ManageCommunityTab.tsx`
- `mosh/src/entities/chat/model/actions/communityActions.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeCommunity.ts`
- `matterhorn/packages/mtn-schema/src/types/standardPluginEntityTypes.cjs`
- `matterhorn/packages/mtn-schema/src/types/pluginEntities.cjs`
- `matterhorn/packages/mtn-schema/src/types/queryTypes.cjs`

**Automated evidence:**

- communityActions.test.ts
- ManageCommunityTab.test.tsx
- native-community-safety.test.cjs: separate poll voters and attendee changes
- Final Mosh 606/606

**Limits:** Participation remains subject to the room's configured creation and scope authority.

### G30 — Readable focused/fullscreen share viewing

Priority: **P1**. Source result: **Implemented**. Live gates: R05 R06.

Watched screen shares support a focused dialog, browser fullscreen, keyboard/touch close, focus restoration and ended-share cleanup. Call controls remain inside the focused dialog. A separate persistent screen-audio sink avoids double playback when focus changes and respects deafen, local mute and per-member volume.

**Acceptance criteria:** Enlarge the selected share into a readable focused/fullscreen view with keyboard/touch exit, persistent audio and accessible call controls. Handle ended shares and display changes. Popout/PiP can follow where supported.

**Source files:**

- `mosh/src/features/voice-room/ui/VoiceScreenShares.tsx`
- `mosh/src/features/voice-room/ui/VoiceRoomView.tsx`
- `mosh/src/features/voice-room/ui/DirectCallSession.tsx`
- `mosh/src/shared/ui/useModalFocus.ts`

**Automated evidence:**

- final_ui

**Limits:** Fullscreen requires browser support and user activation. Real desktop display changes, mobile fullscreen and picture-in-picture were not tested; picture-in-picture/popout was not added.

### G31 — Keyboard-safe call-switch dialog

Priority: **P1**. Source result: **Implemented**. Live gates: R05.

CallSwitchDialog now uses shared initial focus, Tab containment, Escape cancel and focus restoration. It hides Hold when switching between direct calls, because only one direct session can own the runtime.

**Acceptance criteria:** Use the shared accessible dialog behavior: place focus sensibly, keep Tab within the modal, allow Escape to cancel and restore the invoking focus. Verify keyboard and screen-reader announcements through actual call switching.

**Source files:**

- `mosh/src/shared/ui/CallSwitchDialog.tsx`
- `mosh/src/shared/ui/useModalFocus.ts`
- `mosh/src/entities/chat/model/actions/mediaActions.ts`

**Automated evidence:**

- frontend_acceptance
- final_ui

**Limits:** Screen-reader announcements were checked through accessible DOM roles, not an external screen-reader application.

### G32 — Camera source selection and direct-call camera flip

Priority: **P2**. Source result: **Implemented**. Live gates: R05 R06.

Audio settings include camera selection and an explicit private preview. Preview requests audio:false and stops active or late-granted tracks on close/change/unmount. Listed and direct calls can flip a camera using facing mode or the next enumerated camera. Mesh capture receives the selected device controller.

**Acceptance criteria:** Select/preview available cameras, switch during room and DM calls without dropping audio, support front/rear choice where available and recover from permission/device loss.

**Source files:**

- `mosh/src/entities/chat/ui/CameraDeviceControls.tsx`
- `mosh/src/entities/chat/ui/VoiceSettingsPanel.tsx`
- `mosh/src/entities/chat/model/cameraControls.ts`
- `mosh/src/entities/chat/model/useChatDirectCalls.ts`
- `mosh/src/entities/chat/model/useChatMediaRooms.ts`
- `matterhorn/packages/mtn-sdk/src/browser/meshRoomCalls.ts`
- `matterhorn/packages/mtn-sdk/src/browser/mediaDevices.ts`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance

**Limits:** Browser camera enumeration/permission support varies. Physical camera hot-plug, Android/iOS front/rear switching and uninterrupted live remote audio were not tested on devices.

### G33 — Missed-call records and return-call entry points

Priority: **P2**. Source result: **Implemented**. Live gates: R03 R04.

Call outcomes, participant/thread context, duration and timestamps persist in the account-encrypted personal self-object store. The UI provides return call, conversation navigation, deletion and retry. Storage absence is explicit; no plaintext history fallback was added. Same-session records merge monotonically: completed/answered-elsewhere survive later missed outcomes, and deletion tombstones survive delayed device writes.

**Acceptance criteria:** Record participant-private call outcomes in the correct DM with return-call controls, survive reload and avoid duplicate missed events when another device answers.

**Source files:**

- `mosh/src/entities/chat/model/useCallHistory.ts`
- `mosh/src/entities/chat/model/useChatDirectCalls.ts`
- `mosh/src/features/voice-room/ui/CallHistoryPanel.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatSidebar.tsx`
- `matterhorn/packages/mtn-sdk/src/browser/personalProductivity.ts`
- `matterhorn/packages/mtn-sdk/src/browser/directCalls.ts`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- final_ui

**Limits:** Encrypted host behavior is tested at the host API boundary; no real second-device storage sync session was run. Records remain scoped to the current room's personal document. Records can be session-only with a visible error if the encrypted host is unavailable.

### G34 — Call-quality status and actionable recovery

Priority: **P2**. Source result: **Implemented**. Live gates: R06.

Listed and direct calls sample actual SDK diagnostic peer getStats interfaces for RTT, jitter and packet-loss deltas. UI distinguishes unavailable, degraded and interrupted connections and explains permission/device failures. It offers video-off and reconnect. Direct reconnect restarts existing media-leg ICE without duplicate capture or another invitation.

**Acceptance criteria:** Distinguish permission/device loss, connection setup failure, degraded audio and reconnecting. Offer relevant recovery and bounded diagnostics; verify NAT/relay loss and packet-loss cases on the real transport.

**Source files:**

- `mosh/src/entities/chat/model/callQuality.ts`
- `mosh/src/entities/chat/model/useCallQuality.ts`
- `mosh/src/features/voice-room/ui/CallQualityStatus.tsx`
- `mosh/src/entities/chat/model/useChatDirectCalls.ts`
- `mosh/src/entities/chat/model/useChatMediaRooms.ts`
- `matterhorn/packages/mtn-sdk/src/browser/directCalls.ts`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- final_ui

**Limits:** No live NAT/relay-loss or packet-shaping experiment was performed. Statistics availability depends on the browser and transport implementation; UI states this explicitly.

### G35 — Account-level contacts and conversations across rooms

Priority: **P2**. Source result: **Implemented**. Live gates: R01 R04.

The account-level directory now contains independent private MLS conversations with accepted saved routes, not only server-local DM references. Contacts can create a 1:1 room or a named multi-contact group, receive separate root-bound single-use canonical invitations, explicitly accept them through standard admission, and add another friend to the same saved room from a different community. Protected durable workflows retain creation identity, owner room and pending recipient delivery across retries. Friend removal and cancellation persist globally even when the original community is gone, while remote updates remain visibly pending until an authenticated route is available. Safe saved-room appContext carries precise room/channel/direct/thread/message navigation.

**Acceptance criteria:** For the broader product, provide verified contacts, request approval/removal, global conversation access and continued personal/group DMs independent of one room. Otherwise explicitly retain the room-scoped product boundary.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/launcher/personalConversations.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/socialContacts.ts`
- `matterhorn/packages/mtn-sdk/src/browser/socialContacts.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/savedRoomNavigation.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/browserRoomCreationAdapters.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/browserRoomCreationSession.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/browserRoomOwnerAdmission.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/browserRoomReadinessAdapters.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/browserRoomGenesisPublisher.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/relaySessionPort.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/documentBootstrap.ts`
- `mosh/src/entities/chat/model/useSocialContacts.ts`
- `mosh/src/features/contacts/ui/ContactsPanel.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatSidebar.tsx`

**Automated evidence:**

- sdk_final: 90 passed, including social 17, personal-conversations 6, saved routing 2, relay-session-port 30, actual signed private-genesis publication over the injected port 2
- creation_regression: 22 passed across injected transport, readiness and private group creation
- frontend_final: contacts/hook tests within 63 passed
- worker transport boundary gate and deterministic ordering gate passed

**Limits:** Initial invitation/control delivery requires a currently authenticated shared route to the verified peer. Each recipient still must accept canonical room admission. Pending delivery is not reported as admitted membership. No public user lookup, arbitrary-account inbox transport or production deployment was added. Private group creation depends on a retained signed app release catalog and current room-creation/relay authority. Worker code does not own PeerJS; only verified public genesis publication crosses the narrow pre-admission window transport capability.

### G36 — Commands usable inside normal conversations

Priority: **P2**. Source result: **Implemented**. Live gates: R02.

Composer Apps trigger opens navigation and the ConversationCommands panel through a shared event; users no longer need an administrator tab to discover commands. Typed string, number and boolean fields include required/optional validation, pending/errors and result display. Discovery and execution check installed/enabled integration, active role eligibility, visible authorized channel and effective invocation scope permission. Host validates bounded typed args and invocation rate. Results bind to exact invocation/integration/command and authorized controller. Projection restricts results to authorized requester/controller and still-accessible scopes; panel shows current channel's own results.

**Acceptance criteria:** Discover permitted commands from the composer/context menu, collect typed arguments, display pending/errors/results in the correct visibility scope and preserve authorization checks.

**Source files:**

- `mosh/src/features/community/ui/ConversationCommands.tsx`
- `mosh/src/shared/model/conversationCommands.ts`
- `mosh/src/features/messages/ui/MessageComposer.tsx`
- `mosh/src/features/messages/ui/MessageFeed.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatContent.tsx`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeIntegrations.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeProjection.ts`

**Automated evidence:**

- native-community-safety.test.cjs: command args and authenticated result publication
- native-community-safety.test.cjs: hidden scopes and result recipient visibility
- Final Mosh 606/606 includes composer trigger
- Final SDK/security 347/347

**Limits:** Supported invocation context is a room channel. DM command contexts are not implemented. Installed integrations must have a real handler to produce a result; this patch does not create a marketplace or external execution service.

### G37 — Bounded feed rendering and lazy media loading

Priority: **P2**. Source result: **Implemented**. Live gates: R05 R07.

Bound ordinary feeds to 200 rich rows, thread feeds to 100 rows and pin lists to 50 items per page. Inspect at most 200 file records per metadata pass with four concurrent requests. Load image previews near the viewport and video only on explicit play.

**Acceptance criteria:** Bound the visible/history window and metadata concurrency, lazy-load media and preserve scroll/accessibility behavior. Define and measure memory, latency and scroll budgets using realistic long history and lower-powered devices.

**Source files:**

- `mosh/src/features/messages/ui/MessageFeed.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatThreadConversation.tsx`
- `mosh/src/features/attachments/model/useAttachments.ts`
- `mosh/src/shared/ui/AttachmentList.tsx`

**Automated evidence:**

- MessageFeed.visibility.test.tsx
- useAttachments.test.ts

**Limits:** The tests check work bounds with 1000 messages and 500 files. They do not establish memory, latency or scroll-frame budgets on low-powered physical devices. Host complete replay remains bounded at 10000 events.

### G38 — Publish/follow announcements between rooms

Priority: **P2**. Source result: **Implemented**. Live gates: R01 R02 R07.

Moderators can follow joined announcement sources, publish signed canonical message snapshots, retry delivery, unfollow and withdraw. Source publication and destination consent/delivery use scoped authenticated encrypted v3 operations. The trusted same-profile coordinator checks both live runtimes, canonical source publications, current source access/publisher authority and target moderator consent. Receipts deduplicate by followed source message, enter the normal timeline, and revise in place on edits/deletion. Native and generic reducers now enforce matching revise/deliver rules and safe identifier keys. Deterministic code-point ordering replaces all locale-sensitive sorts.

**Acceptance criteria:** Authorize source publication and destination subscriptions, propagate changes/deletions according to an explicit policy and preserve destination consent and visibility.

**Source files:**

- `matterhorn/packages/mtn-sdk/src/browser/announcements.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/announcementDelivery.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeAnnouncements.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridge.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeEncryptedReplay.ts`
- `matterhorn/packages/mtn-base-plugins/src/channels/announcements.cjs`
- `matterhorn/packages/mtn-base-plugins/src/channels/index.cjs`
- `matterhorn/docs/ANNOUNCEMENT_DELIVERY.md`
- `mosh/src/features/community/ui/AnnouncementPanel.tsx`
- `mosh/mosh.cjs`

**Automated evidence:**

- sdk_acceptance
- frontend_acceptance
- deterministic_ordering

**Limits:** Destination receipts prove a pinned publisher attestation plus destination consent, not the complete source membership/control chain. A removed publisher colluding with a destination moderator could submit a snapshot using still-pinned keys. The supplied coordinator rejects that path using current source state. This trust contract is explicit in ANNOUNCEMENT_DELIVERY.md. The following moderator must have both room runtimes open under the same profile; background server delivery was not added. Source edits/deletion need a current source moderator runtime to sign a new publication. Existing copies remain unchanged while all source moderators are offline, or after unfollow/access loss prevents later revisions. Attachments remain in the source channel; delivery does not copy bytes or source file keys. Coordinator tests use trusted in-process endpoints and actual signatures/folds, not a live two-room relay deployment.

### G39 — Organizer edit/cancel and attendee updates

Priority: **P2**. Source result: **Implemented**. Live gates: R02 R03.

Event organizer and authorized moderator can edit or cancel through community actions and member-facing participation UI. Canonical calendar fold enforces organizer/moderator ownership and validates update state. Event edits/cancellation create private attendee notices; generated notification types distinguish RSVP and event update/cancel statuses.

**Acceptance criteria:** Allow permitted organizers to edit/cancel events and update attendees clearly. Preserve RSVP state, time-zone clarity and access rules. Recurrence can follow when needed.

**Source files:**

- `mosh/src/features/community/ui/CommunityParticipation.tsx`
- `mosh/src/entities/chat/model/actions/communityActions.ts`
- `mosh/mosh.cjs`
- `matterhorn/packages/mtn-sdk/src/launcher/appBridgeCommunity.ts`
- `matterhorn/packages/mtn-schema/src/types/standardPluginEntityTypes.cjs`

**Automated evidence:**

- communityActions.test.ts
- native-community-safety.test.cjs: event changes notify attendees
- Final Mosh 606/606 and core 390/390

**Limits:** Attendee updates are in-app encrypted calendar notices. External calendar export and email delivery are outside this change.

### G40 — Category privacy editing and faithful duplication

Priority: **P2**. Source result: **Implemented**. Live gates: R02.

Category privacy is editable through management. Text and media duplicate actions preserve category/order/privacy, supported kind settings, forum tags, slowmode and channel policies. Scoped role rules and explicit member overrides are copied by source ID mapping. Provisional targets begin private/restricted; a failed multi-operation duplication archives the target and returns an actionable error.

**Acceptance criteria:** Make category privacy changes and permission inheritance/sync explicit. Duplicate the promised settings or disclose deliberate exceptions, with before/after effective-access verification.

**Source files:**

- `mosh/src/entities/chat/model/actions/managementActions.ts: duplicateTextChannel and duplicateMediaRoom`
- `mosh/src/features/management/ui/ManageOverviewDialog.tsx`
- `mosh/src/features/channel-navigation/ui/ChannelSidebar.tsx`
- `mosh/mosh.cjs`
- `matterhorn/packages/mtn-base-plugins/src/media-rooms/schemas.cjs`

**Automated evidence:**

- managementActions.test.ts
- communityActions.test.ts
- Final Mosh 606/606 and core 390/390

**Limits:** Duplication uses multiple authorized encrypted operations with compensation, not a cross-plugin transaction. Media controls not present in the source room contract, such as bitrate/capacity management, are not invented or copied.

### G41 — Permission-aware reaction display and reactor lists

Priority: **P2**. Source result: **Implemented**. Live gates: R02.

Keep reaction counts readable when the actor cannot react. Expose a separate reactor roster, hide unknown identities, enforce send permission independently, and recover optimistic toggles after failure.

**Acceptance criteria:** Separate reading reactions from permission to add one, and show an authorized participant roster without leaking hidden identities.

**Source files:**

- `mosh/src/features/messages/ui/MessageRow.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatContent.tsx`
- `mosh/src/widgets/chat-shell/ui/ChatThreadConversation.tsx`

**Automated evidence:**

- MessageRow.test.tsx
- ChatContent.test.tsx
- coverage-launcher-app-bridge-projection.test.cjs

**Limits:** Rosters use the current authorized projection. Unknown names render as unavailable members.

### G42 — A complete pins browser with jump-to-context

Priority: **P2**. Source result: **Implemented**. Live gates: R02 R07.

Provide a paginated browser for authorized pins across the current canonical conversation, including pins outside the 200-row feed window. Jump to their context, show each message once in the feed and expose unpin only with the relevant capability.

**Acceptance criteria:** List authorized pinned messages across history, open their surrounding context and manage pins without duplicating full messages in the ordinary feed.

**Source files:**

- `mosh/src/features/messages/ui/MessageFeed.tsx`
- `mosh/src/features/messages/model/useRoomHistory.ts`
- `matterhorn/packages/mtn-sdk/src/launcher/roomHistoryRecords.ts`

**Automated evidence:**

- MessageFeed.visibility.test.tsx
- useRoomHistory.test.tsx
- room-history-records.test.cjs

**Limits:** History completeness depends on current authorization and available verified canonical events. The host reports incomplete recovery instead of resurrecting stale records.

### G43 — Unified mentions and unread inbox

Priority: **P2**. Source result: **Implemented**. Live gates: R02 R03 R04.

Provide mentions, unread and all-activity filters with explicit mark-read and exact scope jumps. Combine activity from launcher-selected authenticated Mosh room stacks, preserving each room's actor, cursor and permissions. Navigate other-room messages through a verified saved route and recheck the live projection after access changes.

**Acceptance criteria:** Offer an authorized inbox with mentions/unread filters, mark-read and reliable jumps to room/thread/message. Reuse host navigation if available and keep cross-device state consistent.

**Source files:**

- `mosh/mosh.cjs`
- `mosh/src/features/notifications/ui/ActivityInbox.tsx`
- `mosh/src/entities/chat/model/chatRuntime.tsx`
- `matterhorn/packages/mtn-sdk/src/browser/socialContacts.ts`

**Automated evidence:**

- ActivityInbox.test.tsx
- saved-room-navigation.test.cjs
- notification-delivery-preferences.test.cjs

**Limits:** The aggregate includes rooms selected in the launcher's stack. An unstacked room shows its own activity. Unavailable or revoked rooms do not provide previews.

## Release acceptance gates

All seven gates remain **not run on a live deployment**. The source and automated parts described above are complete; the observations below remain required.

### R01 — Matching runtime and reproducible validation

Run the signed Mosh release with the matching launcher, SDK, relay and retained release catalog. Complete the multi-user browser journeys with upload and forwarding enabled. No required feature path may be skipped.

**Original acceptance:** Obtain the exact linked Matterhorn revision, SDK, relay and launcher. Run the existing Node/frontend/build checks and the relevant multi-user E2E journeys with required capabilities enabled. A skipped upload/forwarding path cannot count as a successful feature test. Pin or document the supported SDK version for a reproducible checkout.

### R02 — Authoritative access, moderation and admission

Use real owner, moderator, member and guest accounts. Test UI and direct dispatch, private history removal, hierarchy, delegation expiry and revocation, rules, timeout, quarantine, kick, ban, invitation limits, AutoMod review, and concurrent admission.

**Original acceptance:** Verify private channel/thread history projection, scoped allow/deny and custom-role precedence, owner/target protections, rules acceptance, ban/kick/session revocation, timeout/quarantine, archived scopes, invite expiry/revoke and AutoMod. Exercise a non-UI client/direct dispatch as well as the intended UI. Existing declarations and tests are useful evidence of intent; the missing runtime prevents a live guarantee.

### R03 — Complete notifications and multi-device read behavior

Observe normal-channel All Messages, followed-thread replies, mute expiry, suppressed mentions, exact group destinations, closed-app push, activation, and read/dismissal reconciliation on a second device.

**Original acceptance:** The UI offers all/mentions/nothing, but Mosh channel declarations name only explicit mention recipients and contain no separate comment-thread notification definition. Determine whether the SDK synthesizes wider audiences. Demonstrate normal-channel All Messages, followed-thread replies, mute expiry, suppressed mentions, closed-app push, correct group destinations and dismissal/read reconciliation on a second device. Do not infer all push is missing.

### R04 — Identity, account and device lifecycle

Use disposable accounts to test clean-device enrollment, recovery, lost-device revocation, logout, local profile removal and encrypted export. Keep removal of local secrets separate from remote ciphertext retention.

**Original acceptance:** The host supplies actor/room and MtnHome; no account implementation is included. Verify joining/sign-in, new-device enrollment, recovery, lost-device revocation, logout and the product’s data/export/deletion controls. Do not prescribe passwords/2FA as missing in an unseen identity design, and do not label host room switching absent.

### R05 — Actual mobile and desktop host behavior

Use physical iPhone and Android installations and desktop browsers. Observe software keyboards, safe areas, rotation, notifications, background calls, suspend/resume, Bluetooth and audio-route changes.

**Original acceptance:** Responsive web layout is implemented. The archive does not contain a native app, PWA/service-worker delivery system or proof of host background behavior. Verify the intended iOS/Android/desktop delivery route, notification activation, background incoming calls, Bluetooth/device changes, lock-screen/suspend/resume and real software keyboards. A separate native client is only needed if the host cannot satisfy these requirements.

### R06 — Real media networks, confidentiality and revocation

Establish live calls on direct and TURN-required networks. Observe mute/capture/playback, network and relay failure, recovery, membership removal, confidentiality and target fanout/load. TURN configuration tests do not establish connectivity.

**Original acceptance:** SFU/mesh controllers are genuinely integrated but implemented outside this archive. Validate restrictive networks/NAT, any required TURN fallback, relay failover, fanout/load, authorization revocation and the actual confidentiality/signaling contract. The skipLegacySignalSigning flag alone does not establish insecure calls because the bridge owns the current path.

### R07 — Concurrent state, history bounds and operational durability

Use multiple clients and two trusted relays to test duplicate/reordered writes, concurrent changes, accepted-but-unprojected writes, persistent storage restart, and file recovery. Measure capacity and recovery budgets, including the 10,000-event complete-replay bound.

**Original acceptance:** Verify duplicate/reordered operations, concurrent edits/reactions, offline accepted-but-unprojected writes, history/window limits and restore after relay/runtime loss. A descriptor comment describes stream/CRDT annotations as intent and says integration is incomplete; the absent SDK prevents establishing whether that comment is still current. Establish target history/member/voice load and storage recovery budgets; no benchmark or deployment infrastructure was supplied.

## Apply and build

Apply each patch to its matching snapshot. Do not apply both patches inside one repository.

```sh
git -C matterhorn apply --check ../matterhorn-close-gaps.patch
git -C mosh apply --check ../mosh-close-gaps.patch
git -C matterhorn apply ../matterhorn-close-gaps.patch
git -C mosh apply ../mosh-close-gaps.patch
```

Use a supported Node 22.13 or newer release and the repository's pnpm version. Validation used Node 24.22.3 and pnpm 11.25.0. Install from each lockfile before building. Build the patched SDK before generating or building Mosh.

```sh
cd matterhorn
pnpm install --frozen-lockfile --ignore-scripts
node packages/mtn-sdk/scripts/release-build.cjs
pnpm run build:client
cd ../mosh
pnpm install --frozen-lockfile --ignore-scripts
node mosh.cjs
pnpm run check
pnpm test
pnpm exec vitest run --config vitest.config.ts src --maxWorkers=2
pnpm exec mtn app doctor .
pnpm run build:frontend
```

If the host has no `/tmp`, set `TMPDIR` to an existing writable directory before the Node regression commands. Use the commands in `validation-summary.txt` for the final SDK and protocol regressions. Build and stage the complete launcher bundle from one source state; retain matching workers, WASM and integrity metadata. Follow the repository deployment instructions before activating a release.
