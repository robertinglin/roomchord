# Mosh platform acceptance

## Scope

This procedure tests Mosh with the Matterhorn host on physical devices.
The source tests do not establish browser, operating system, network, or device acceptance.
Record each physical result separately.

Application state uses `mtn.operation.v3` and `encrypted-event-v3-mls`.
Messaging Layer Security (MLS) membership does not assign a mtn role.
An operation-role grant does not replace relay policy or a history capability.

The host retains full canonical application collections.
The Mosh message view displays a bounded selection from those collections.
History recovery verifies relay events before it resolves them to current application records.
Recovery keeps the current state if the relay cannot return all previously applied operations.

## Required environment

Use a signed Mosh app release with its retained release catalog.
Use four disposable accounts and three enrolled devices.
Use test content without personal information.
Use two trusted relays with the required signed room policy.
Use a direct network path and a restricted path that requires TURN.

Prepare these device combinations:

| Device | Required checks |
| --- | --- |
| Desktop Chromium | Bridge closure, reconnect, history, files, voice, video, screen sharing |
| Desktop Firefox or Safari | Interoperability, device selection, incoming calls |
| Physical iPhone | Installed app, keyboard, safe area, background notifications, audio route |
| Physical Android phone | Installed app, keyboard, background notifications, audio route |
| Second enrolled device | Encrypted account state merge, recovery, device removal |

Do not send plaintext, private keys, exporter material, or client OpenMLS state to a relay or diagnostics service.
Record public release identifiers, error codes, and test outcomes.
Do not attach private account stores or raw decrypted event history to a test report.

## Source regression commands

Run these commands from `packages/mtn-sdk`:

```sh
node --experimental-test-module-mocks --test test/app-bridge-backpressure.test.cjs test/browser-uncertain-write.test.cjs test/browser-optimistic-actions.test.cjs test/files-v2-peer-session-regression.test.cjs
node --test --test-concurrency=2 test/social-contacts.test.cjs test/personal-conversations.test.cjs test/saved-room-navigation.test.cjs test/native-comments.test.cjs test/room-history-records.test.cjs test/browser-create-verified-replay-callback.test.cjs test/relay-session-port.test.cjs test/personal-conversation-transport.test.cjs test/room-search-entities.test.cjs
node --test test/operation-v3-client-convergence.test.cjs
```

Run these commands from `packages/mtn-relay`:

```sh
node --test test/files-v2-relay-discovery.test.cjs test/files-v2-replica-discovery-validation-contracts.test.cjs test/files-v2-replica-recovery-contracts.test.cjs
node --test test/relay-persisted-room-restore.test.cjs test/storage-backup-files-v2.test.cjs test/sqlite-storage-mls-and-worker-recovery.test.cjs test/mls-epoch-fork-partition.test.cjs test/self-hosted-signaling-turn-deploy.test.cjs
```

Set `TMPDIR` to an existing writable directory when the execution environment has no `/tmp` directory.
The TURN deployment tests check configuration contracts.
They do not establish network connectivity.

## Account contacts and private conversations

1. Open the same community with accounts A and B.
2. Send a friend request from A to B.
3. Verify that A remains pending before B accepts.
4. Accept the request as B.
5. Verify the accepted relationship on both accounts.
6. Block B from A's contacts panel.
7. Open another shared community with the same accounts.
8. Verify that the block follows B's verified account identity.
9. Attempt a message and an incoming call from B.
10. Verify that A receives no body preview or call alert.
11. Unblock B by its account contact entry.
12. Set A's incoming contact policy to requests.
13. Send a new message from an unaccepted contact.
14. Verify that the request remains pending until A accepts.
15. Create an independent private conversation with B.
16. Verify the real private room route and canonical invitation.
17. Remove the original shared community from B's saved rooms.
18. Accept the stored conversation invitation as B from another room.
19. Verify that both accounts can open the independent conversation.
20. Reload the launcher and repeat the open action.
21. Add account C as a friend of A in an authenticated shared room.
22. Create a named private group with A, B, and C from the contacts panel.
23. Accept each canonical invitation with the intended account.
24. Verify that each account enters the same private MLS room.
25. Remove the original shared community from all three accounts.
26. Verify that the private group remains available from the saved conversation entries.
27. Add account D as a friend of A in another shared room.
28. Invite D to the existing private group from that room's contacts panel.
29. Accept the invitation as D and verify admission to the same private room.
30. Repeat invitation delivery with the source connection unavailable.
31. Verify an explicit pending delivery state and a retry on the existing room.
32. Remove a friend whose original community is no longer available.
33. Verify that the encrypted account state records removal immediately.
34. Verify the pending remote update until an authenticated shared route becomes available.

Pass conditions:

- The private conversation uses its own MLS room and accepted saved route.
- The conversation does not depend on the original community's membership.
- The app does not receive invitation secrets or private account object payloads.
- A failed or uncertain invitation delivery remains retryable with the same creation identity.
- A blocked account cannot be accepted through a stored conversation invitation.
- Each group invitation targets one verified account and permits one admission.
- A pending delivery is not proof of recipient admission.
- Adding a member uses current room authority and canonical admission.

Friend requests use an authenticated shared room for delivery.
Remote relationship updates require an available authenticated route.
Local friend removal does not require membership in the original community.
The implementation does not provide a public account directory.

## Reconnect and files

1. Send a message while the relay connection becomes unavailable.
2. Verify that the composer preserves its recoverable content.
3. Close the host bridge while its publication is pending.
4. Verify that the pending request settles with a connection error.
5. Restore the authenticated relay connection.
6. Retry an uncertain write with the same client operation identity.
7. Verify that the canonical history contains one message.
8. Upload a file to relay A.
9. Verify the encrypted file replica on trusted relay B.
10. Remove relay A from the active route.
11. Open the attachment through relay B.
12. Compare the downloaded bytes with the original test file.
13. Repeat with a missing replica.
14. Verify an explicit unavailable result when recovery cannot obtain the committed ciphertext.
15. Repeat with altered ciphertext on the replica.
16. Verify that commitment validation rejects the altered ciphertext.

Do not change the trusted relay allowlist to make a failed test pass.
Relay custody does not give file decryption authority.

## History and comment threads

1. Create more than 400 channel messages with unique test labels.
2. Edit an early message.
3. Delete another early message.
4. Reload the app with a message window of 200 rows.
5. Search for the edited message's current text.
6. Open the exact result and its permalink.
7. Verify the current message body and exact conversation.
8. Load an older history page.
9. Verify that the deleted message does not regain its previous body.
10. Cancel a history request while another request remains active.
11. Verify that the second request completes independently.
12. Repeat with an older cache that lacks the verified event map.
13. Verify automatic authenticated history recovery.
14. Repeat with a relay that lacks required canonical history.
15. Verify an explicit recovery error and preservation of the current state.
16. Create two named threads in the same channel.
17. Reply to each thread with text and an attachment.
18. Verify that each reply retains its exact named thread.
19. Lock one thread as an authorized moderator.
20. Verify that an ordinary member cannot add or edit its replies.
21. Reopen the thread and repeat the reply.
22. Remove a participant from a private thread.
23. Verify that its title, replies, activity, and scoped file metadata disappear for that participant.
24. Open the same old-message permalink twice.
25. Verify that each action selects the exact conversation and message.
26. Open a reply whose original message is outside the current window.
27. Verify that the Open action restores the original message through authenticated history.
28. Open a bookmark and a reminder for messages outside the current window.
29. Repeat with an authorized message in another saved room.
30. Verify the owning room, exact scope, and message.
31. Repeat after the message is deleted or access to its scope is removed.
32. Verify a visible unavailable result without stale body content.
33. Search for an uploaded file by its filename.
34. Open the result and compare the downloaded bytes with the original file.
35. Search for a provider asset and open it through its authorized provider route.
36. Delete the file record, then repeat the previous result action.
37. Verify that the stale result cannot open the removed file.

The host currently bounds one complete encrypted replay at 10,000 events.
Treat a larger deployment as a separate capacity test.
Do not treat this procedure as proof of unbounded history capacity.

## Device lifecycle

1. Enroll a second device through the launcher account flow.
2. Verify that enrollment completes before publication reports success.
3. Change a contact note on one device.
4. Block that contact on the other device.
5. Reconnect both devices.
6. Verify that the merge preserves both changes.
7. Export the encrypted profile with a disposable recovery credential.
8. Recover the profile on a clean test installation.
9. Verify profile identity before testing room admission.
10. Verify the separate current-membership and operation-grant checks.
11. Remove a test device through the installed-device management panel.
12. Verify that the removed device cannot resume authorized writes.
13. Remove the local disposable profile.
14. Verify that its local secrets and credentials are unavailable.

The encrypted profile export excludes application snapshots and operator-held data.
Local profile removal does not establish global deletion of every remote ciphertext replica.
Record those outcomes separately from device sign-out and profile recovery.

## Physical mobile and media checks

1. Install the app on each physical phone.
2. Open the composer and display the software keyboard.
3. Verify the safe area, focused input, and visible send control.
4. Rotate the device during a long message draft.
5. Verify that the draft and selected conversation remain intact.
6. Background the app during an incoming message.
7. Verify notification preference and read-state behavior.
8. Background the app during an incoming call.
9. Record whether the operating system permits call delivery and wake behavior.
10. Start a voice call through the restricted network path.
11. Verify the selected TURN path without recording plaintext media.
12. Change from the built-in audio device to Bluetooth.
13. Verify microphone mute and speaker output after the route change.
14. Navigate between conversations while the call remains active.
15. Verify continuous remote audio and the persistent call controls.
16. Interrupt the network and restore it.
17. Verify the visible recovery state and call outcome.

Background call delivery requires physical operating-system acceptance.
Source tests and a service worker manifest do not prove this behavior.

## Access, moderation, and admission

Use an owner, a moderator, an ordinary member, and a guest.
Give the moderator only the permissions required for each test.
Repeat each denied action with direct SDK dispatch.
Do not use the absence of a button as proof of an authorization check.

| Case | Required result |
| --- | --- |
| Private category, channel, and thread | An unauthorized account receives no body, attachment reference, search result, or notification preview. |
| Permission removal during an open view | The view loses access. A subsequent write fails. History and search do not restore access. |
| Scoped allow and deny | The accepted role hierarchy and scope inheritance determine the result on every client. |
| Delegated role assignment and removal | The manager cannot grant or restore permissions above its authority. Self changes, higher targets, expired grants, and revoked grants fail. |
| Historical role replay | A valid past assignment replays after grant expiry. A new assignment cannot use the expired grant. |
| Rules acceptance | A required rules version blocks participation until that member accepts it. Another member cannot accept for that account. |
| Timeout and quarantine | The restriction applies to channel messages, threads, edits, and the permitted direct-message metadata checks. Expiry restores only the existing authority. |
| Kick and ban | Removal ends current membership. A ban prevents admission through a new invitation until an authorized actor removes the ban. |
| Invitation policy | Member invitations stay within the signed role policy. Used, expired, revoked, cross-room, and wrong-recipient invitations fail. |
| Join-rate limit and lockdown | Concurrent admission requests obey the durable counter. Only explicit policy exemptions and valid recovery devices use the documented exception. |
| AutoMod review | A denied or flagged action reaches the authorized review view. An override has the stated effect and records its actor and reason. |
| Reports and audit | Reviewers see permitted evidence. Other members cannot obtain report content through a direct query. Audit filters preserve actor, time, action, scope, and changed fields. |

Record the accepted operation identifiers and public policy revisions.
Do not export private report bodies or decrypted histories as test evidence.

## Notifications and read state

Use two enrolled devices for account A and a separate account B.
Enable the deployment's push route.
Set distinct preferences for a normal channel, a private channel, and a followed thread.
Test with the app open, in the background, and closed.

| Case | Required result |
| --- | --- |
| All Messages | An ordinary message from B reaches A under the selected channel preference. |
| Mentions | A permitted explicit, role, or mass mention reaches the eligible account once. An ordinary message does not. |
| Reply notification switch | A reply with author notification disabled does not notify the author unless a separate permitted mention includes that account. |
| Followed thread | A permitted thread reply reaches followers and opens the exact thread and message. |
| Nothing and mute expiry | Suppressed activity remains suppressed. Delivery resumes according to the saved preference after the mute expires. |
| Private access removal | A removed account receives no new body preview, attachment reference, or target content. |
| Block and ignore | The account policy suppresses the affected author's contact and activity. Other authors in the group remain visible. |
| Group destination | Activation opens the original group identifier. Another group with the same members is not selected. |
| Viewed message | A visible message advances the cursor. A hidden tab, covered modal, or older scrolled position does not mark newer messages read. |
| Second-device reconciliation | Read and dismissal changes merge on the second device without restoring stale unread entries. |
| Cross-room inbox | Each selected room uses its own actor and permissions. Identical message identifiers in separate rooms remain distinct. |
| Closed-app activation | The operating system delivers the notification and opens the intended authorized destination. |

Record the delivery mode and the actual observed result for each row.
A foreground notification test does not establish closed-app push delivery.

## Result record

Record these fields for each run:

| Field | Required value |
| --- | --- |
| Date | Local date and time zone |
| Release | Public app release identifier and SDK revision |
| Environment | Operating system, browser, installed-app mode, device model |
| Network | Direct or TURN path and trusted relay test configuration |
| Procedure | Section and step number |
| Result | Pass, fail, or not run |
| Evidence | Redacted status, error code, or test output |
| Remaining work | Exact missing platform or deployment condition |

A test is complete only when its expected behavior is observed in the stated environment.
