# Mosh community controls

## Scope

This document describes the community changes for Mosh and Matterhorn. The changes use the existing signed room authority and encrypted application state. They do not add a plaintext application transport.

`mtn.operation.v3` and `encrypted-event-v3-mls` remain the application-state protocol. OpenMLS membership, base room roles, scoped roles, verifier grants, and relay admission policy remain separate authority layers.

The main source files are:

- `packages/mtn-sdk/src/launcher/appBridgeManagement.ts`
- `packages/mtn-sdk/src/launcher/appBridgeScopedVerifier.ts`
- `packages/mtn-sdk/src/launcher/appBridgeEncryptedReplay.ts`
- `packages/mtn-sdk/src/launcher/appBridgeModeration.ts`
- `packages/mtn-sdk/src/launcher/appBridgeAudit.ts`
- `packages/mtn-sdk/src/launcher/appBridgeCommunity.ts`
- `packages/mtn-sdk/src/launcher/appBridgeIntegrations.ts`

## Invitation destinations

An invitation can contain a bounded `landingTarget`. The signed, encrypted invitation grant contains this value. The value selects a text channel or a media room. It does not grant access to that scope.

The launcher removes reserved routing fields from unsigned application context. The management host checks that a destination exists and is active. Invitation retries must use the same destination. Target-member binding and maximum uses remain part of the invitation contract.

An ordinary member can create an invitation only when the signed invitation policy permits the requested role. The invitation cannot grant a higher base room role than the issuer can grant. The Mosh invitation dialog uses the host policy snapshot.

## Bounded custom-role delegation

An administrator can authorize a manager to assign an existing, lower custom role. This authority does not permit role creation, role editing, permission overrides, scope-parent changes, or further delegation.

The signed `scoped-role.delegate` control contains:

| Field | Purpose |
| --- | --- |
| `delegationId` | Pseudonym for the bounded delegation |
| `roleGeneration`, `roleRevision` | Exact custom-role version |
| `delegates` | Approved managers and approved target member IDs |
| `templates` | Exact application, scope, and operation grant templates |
| `expiresAt` | Certificate expiry, or the certificate's explicit no-expiry value |

The protocol rejects unknown fields, duplicate entries, invalid generations, invalid revisions, and invalid expiry values. The certificate uses pseudonyms for role and scope identifiers at the relay.

The manager must have a higher active custom role. The manager must have the effective permissions of the assigned role at each target scope. This check includes inherited scopes, multiple roles, and explicit member denies. Wildcard templates and roles with deny rules are not eligible for this delegation path.

A manager cannot change their own assignment. A manager cannot assign a role to an equal or higher target. A manager cannot promote a target to a built-in owner, administrator, or moderator role. Removing an assignment must not restore permissions that exceed the manager's permissions.

Each delegated assignment or removal needs a signed `scoped-role.assignment` receipt:

| Field | Purpose |
| --- | --- |
| `delegationControlId` | Exact administrator certificate |
| `operationId`, `operationHash` | Exact encrypted application operation |
| `targetMemberId` | Exact assignment recipient |
| `roleGeneration`, `roleRevision` | Exact custom-role version |
| `assignmentAction` | `assign` or `unassign` |

The outer signed control binds the room, issuer, and issuer assignment. The operation hash also binds the actor, device, payload, and operation time. A receipt is required even when the role has no explicit verifier-grant templates. Reuse with different operation data fails.

### Historical validation and current authority

Historical delegated operations use the authenticated certificate and receipt history at the signed operation time. Expiry or removal of the manager must not change that historical validation result.

Current authority uses the current certificate, current base membership, and current custom-role assignments. Role changes, assignment removal, manager removal, identity bans, expiry, and certificate revocation invalidate future delegated authority. Reassignment of the manager role does not reactivate earlier downstream grants.

The native scoped-role state keeps assignment history and role history. Fresh replay can use authenticated room assignments before presence records exist. The temporary replay roster does not create durable presence records.

For scoped-role assignments, an omitted expiry means no expiry. An explicit null or malformed assignment expiry fails closed. This rule differs from the explicit nullable expiry field of a delegation certificate.

The older administrator-only scoped-control path still requires a currently authorized administrator. If the original administrator is removed, a fresh replay can omit that administrator's historical role definitions or assignments. This change does not migrate those controls or infer historical administrator authority from a claimed timestamp. New delegated operations use the signed receipt path described above.

## Membership removal and bans

Human removal uses the membership host and OpenMLS removal. A ban also publishes a signed `member.ban` control for the identity root. Admission checks this root before it accepts another invitation or another device. A signed `member.unban` control removes that admission restriction.

The application ban flag is not the admission authority. The host must complete the signed authority change.

## Moderation and reports

The native application fold checks rules acceptance, timeouts, slowmode, AutoMod policy, and moderator authority. It applies these checks to supported channel messages, message edits, thread comments, and comment edits.

AutoMod rules support bounded message rates, repeated text, explicit link or domain rules, mention limits, exact scopes, and role exemptions. Role exemptions use active canonical assignments.

Direct-message content remains encrypted for its participants. Room AutoMod does not inspect that plaintext. Metadata rate limits and applicable participation restrictions can still apply to direct-message operations.

A review hold keeps the original operation in encrypted state and excludes the message from normal projection. A moderator can review only an existing held or visible message. A release uses the original operation. A redact decision changes the displayed content. A quarantine decision removes the visible body, attachments, and mentions. A stale policy or nonexistent target fails.

The review queue is bounded. A full queue fails closed. The management UI shows held items. A send rejected before acceptance returns an error to the sender; it does not create an accepted message or review item.

Reports include a reason, target member, scope, and bounded context references. Reviewers can record a resolution reason. Private reports and moderation history require authorized projection. Call reports contain call or room references; the application does not record audio for reports.

## Admission protection

An administrator can publish a signed `admission.policy` control. Its payload is closed:

```json
{
  "version": 1,
  "lockedUntil": null,
  "windowMs": 60000,
  "maxJoins": 100,
  "exemptRoleIds": []
}
```

The admission authority checks the lock and join limit after it verifies the invitation grant. The SQLite admission transaction counts distinct admitted member identities by server commit time. A configured policy fails closed when an authoritative count is unavailable.

A verified returning identity can recover without consuming a new-identity rate slot. Exempt roles come from the verified invitation grant. A client-supplied role does not provide an exemption.

A replica can accept an already verified signed admission receipt without applying a new receiver-time rate calculation. The replica must still verify that receipt. Deployments need the updated relay, SDK, and client for these controls.

These controls do not provide CAPTCHA, account-age checks, or external identity verification.

## Audit projection

Authorized staff can inspect accepted channel and category changes, moderation records, signed invitation controls, member authority changes, custom-role controls, and admission policy changes. The UI supports actor, target, action, and time filters with pages of 50 entries.

Audit records include selected changed fields. They exclude invitation capsules, tokens, grant secrets, and arbitrary operation payloads. The browser reads available authenticated room history. This feature is not a separate archival service or an immutable cursor over a fixed audit snapshot.

## Member community surfaces

Members and guests can read the active rules and submit required acceptance. Native posting checks enforce the current required version. New members can select visible channel interests. These selections change only their own notification preferences. They do not grant custom roles or access to hidden channels.

Poll participation and event RSVP use member-facing surfaces. Poll votes remain separate per voter. Event organizers and authorized moderators can edit or cancel events. Changes produce attendee notices.

Conversation commands use typed arguments and explicit channel scope. Discovery checks installation, enabled state, role eligibility, and visible channel access. Invocation checks effective scope permission and rate limits. Results bind to the invocation and authorized integration controller. Results remain limited to authorized requesters or controllers and accessible scopes.

The composer opens the command panel for a room channel. Direct-message command contexts are not supported. An installed integration still needs an actual command handler to produce a result.

Category privacy can be edited through the management surface. Duplication copies placement, privacy, applicable role and member rules, channel kind, and supported channel policies. A new duplicate starts restricted. A failed duplication archives the provisional target.

## Verification

The focused source suite covers native moderation, invitation destinations, commands, audit privacy, delegated authority, signed relay controls, historical replay, assignment expiry, and module ownership:

```sh
node --test packages/mtn-sdk/test/scoped-role-delegation.test.cjs packages/mtn-sdk/test/native-community-safety.test.cjs packages/mtn-relay/test/scoped-role-delegation.test.cjs packages/mtn-authority/test/scoped-role-expiry.test.cjs packages/mtn-protocol/test/single-source-modules.test.cjs packages/mtn-sdk/test/app-bridge-operation-scope.test.cjs packages/mtn-sdk/test/coverage-launcher-app-bridge-projection.test.cjs
```

The focused run passed 36 tests. The durable SQLite room-genesis suite passed 12 tests. The combined integration run also passed the Mosh frontend suite, core package suite, SDK security suite, SDK build, Mosh type and architecture checks, and launcher production build.

These checks do not prove a deployed multi-device session, live relay rollout, physical media capture, or external integration service behavior. Use the deployment acceptance checks for those paths.
