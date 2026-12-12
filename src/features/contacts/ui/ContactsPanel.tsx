import React, { useState } from "react";
import { useConfirm } from "@shared/ui/ConfirmDialog";
import * as stylex from "@stylexjs/stylex";
import type { IncomingContactPolicy, SocialConversation } from "@mtngg/sdk/browser/socialContacts";
import type { SocialContactsController } from "@entities/chat/model/useSocialContacts";
import { tokens } from "../../../shared/ui/theme.stylex";

const styles = stylex.create({
  root: { padding: "24px", overflowY: "auto", minWidth: 0, color: tokens.fg, display: "grid", gap: "20px", alignContent: "start" },
  heading: { margin: 0, fontSize: "22px" },
  section: { display: "grid", gap: "10px" },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", padding: "12px", border: `1px solid ${tokens.borderSoft}`, borderRadius: tokens.radiusItem },
  label: { flexGrow: 1, minWidth: "120px", overflowWrap: "anywhere" },
  muted: { color: tokens.muted, fontSize: "13px", margin: 0 },
  control: { minHeight: "44px", color: tokens.fg, backgroundColor: tokens.surface, border: `1px solid ${tokens.border}`, borderRadius: tokens.radiusItem, padding: "8px 12px", ":focus-visible": { outline: `2px solid ${tokens.accent}`, outlineOffset: "2px" } },
  button: { cursor: "pointer", ":hover": { backgroundColor: tokens.panelHover }, ":disabled": { opacity: 0.5, cursor: "default" } },
  error: { color: tokens.danger, margin: 0 },
});

export function ContactsPanel({ social, onMessage, onOpenConversation, onOpenRoom }: {
  social: SocialContactsController;
  onMessage(memberId: string): void;
  onOpenConversation(conversation: SocialConversation): void;
  onOpenRoom?(roomId: string): void;
}) {
  const [filter, setFilter] = useState("");
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [participantByConversation, setParticipantByConversation] = useState<Record<string, string>>({});
  const { state, roomId, pending } = social;
  const act = (work: () => Promise<unknown>) => { void work().catch(() => undefined); };
  const contacts = (state?.contacts || []).filter((contact) => `${contact.nickname || ""} ${contact.displayName}`.toLocaleLowerCase().includes(filter.toLocaleLowerCase()));
  const friends = contacts.filter((contact) => contact.relationship === "friend" && !contact.blocked);
  const friendRequests = contacts.filter((contact) => ["incoming", "outgoing"].includes(contact.relationship) && !contact.blocked);
  const controls = (label: string, action: () => void, disabled = false) => <button type="button" disabled={pending || disabled} onClick={action} {...stylex.props(styles.control, styles.button)}>{label}</button>;
  const [confirmDialog, confirm] = useConfirm();
  return <>{confirmDialog}<section aria-label="Friends and contacts" {...stylex.props(styles.root)}>
    <h2 {...stylex.props(styles.heading)}>Friends and contacts</h2>
    {social.error && <p role="alert" {...stylex.props(styles.error)}>{social.error}</p>}
    {!state && <p role="status">{social.error ? "Contact settings are unavailable." : "Loading contacts…"}</p>}
    {state?.syncPending && <p role="status" {...stylex.props(styles.muted)}>Changes are saved on this device. Account sync will retry when a relay is available.</p>}
    <label {...stylex.props(styles.section)}>Who can contact you
      <select aria-label="Who can contact you" value={state?.policy || "everyone"} disabled={!state || pending} onChange={(event) => act(() => social.setPolicy(event.target.value as IncomingContactPolicy))} {...stylex.props(styles.control)}>
        <option value="everyone">Everyone in shared rooms</option><option value="requests">Review message requests</option><option value="friends">Friends only</option><option value="none">No incoming messages or calls</option>
      </select>
    </label>
    {state?.contacts.some(contact => contact.removalPending) && <p role="status" {...stylex.props(styles.muted)}>Friend removal is saved. The other person will be notified when a verified shared room is available.</p>}
    <input aria-label="Find a contact" placeholder="Find a contact" value={filter} onChange={(event) => setFilter(event.target.value)} {...stylex.props(styles.control)} />
    <section aria-labelledby="friends-heading" {...stylex.props(styles.section)}>
      <h3 id="friends-heading">Friends ({friends.length})</h3>
      {!friends.length && <p {...stylex.props(styles.muted)}>Send a friend request from a member’s menu.</p>}
      {friends.map((contact) => <div key={contact.id} {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.label)}>{contact.nickname || contact.displayName}</span>
        {contact.memberIds[roomId] ? controls("Message", () => onMessage(contact.memberIds[roomId])) : contact.requestRoomId && onOpenRoom && controls("Open shared room", () => onOpenRoom(contact.requestRoomId!))}
        {contact.memberIds[roomId] && controls("Private conversation", () => act(async () => onOpenConversation(await social.createConversation(contact.memberIds[roomId]))))}
        {controls("Remove friend", () => { void confirm({ title: `Remove ${contact.nickname || contact.displayName}?`, description: "You can send a new friend request later.", confirmLabel: "Remove friend" }).then((ok) => { if (ok) act(() => social.removeFriend(contact.id)); }); })}
      </div>)}
    </section>
    <section aria-labelledby="new-private-group-heading" {...stylex.props(styles.section)}>
      <h3 id="new-private-group-heading">New private group</h3>
      <p {...stylex.props(styles.muted)}>This group has its own private room and stays available after you leave a community. People join through their invitations.</p>
      <input aria-label="Private group name" value={groupTitle} maxLength={80} onChange={event => setGroupTitle(event.target.value)} {...stylex.props(styles.control)} />
      {(state?.contacts || []).filter(contact => contact.relationship === "friend" && !contact.blocked && contact.memberIds[roomId]).map(contact => <label key={contact.id} {...stylex.props(styles.row)}>
        <input type="checkbox" aria-label={`Add ${contact.nickname || contact.displayName} to private group`} checked={groupMembers.includes(contact.memberIds[roomId])}
          onChange={event => setGroupMembers(current => event.target.checked ? [...current, contact.memberIds[roomId]] : current.filter(id => id !== contact.memberIds[roomId]))} />
        {contact.nickname || contact.displayName}
      </label>)}
      {controls("Create private group", () => act(async () => { const conversation = await social.createGroupConversation(groupMembers, groupTitle || undefined); setGroupMembers([]); setGroupTitle(""); onOpenConversation(conversation); }), groupMembers.length < 2)}
    </section>
    <section aria-labelledby="friend-requests-heading" {...stylex.props(styles.section)}>
      <h3 id="friend-requests-heading">Friend requests ({friendRequests.length})</h3>
      {friendRequests.map((contact) => <div key={contact.id} {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.label)}>{contact.nickname || contact.displayName} <small>{contact.relationship === "outgoing" ? "Request sent" : "Wants to be your friend"}</small></span>
        {contact.relationship === "incoming" && contact.requestRoomId === roomId && <>{controls("Accept", () => act(() => social.respondFriend(contact.id, "accept")))}{controls("Decline", () => act(() => social.respondFriend(contact.id, "decline")))}</>}
        {contact.relationship === "incoming" && contact.requestRoomId !== roomId && onOpenRoom && controls("Review in room", () => onOpenRoom(contact.requestRoomId!))}
        {contact.relationship === "outgoing" && controls("Cancel request", () => act(() => social.removeFriend(contact.id)))}
      </div>)}
    </section>
    <section aria-labelledby="message-requests-heading" {...stylex.props(styles.section)}>
      <h3 id="message-requests-heading">Message requests ({state?.requests.length || 0})</h3>
      {state?.requests.map((request) => <div key={request.id} {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.label)}>{request.title || "Direct message"}</span>
        {request.independent ? <>{controls("Join private conversation", () => act(async () => { await social.respondConversation(request.id, "accept"); onOpenConversation(request); }))}{controls("Decline conversation", () => act(() => social.respondConversation(request.id, "decline")))}</>
          : request.roomId === roomId ? <>{controls("Accept message", () => act(() => social.acceptRequest(request.threadId)))}{controls("Decline message", () => act(() => social.declineRequest(request.threadId)))}</> : onOpenRoom && controls("Review in room", () => onOpenRoom(request.roomId))}
      </div>)}
    </section>
    <section aria-labelledby="conversations-heading" {...stylex.props(styles.section)}>
      <h3 id="conversations-heading">Conversations</h3>
      {state?.conversations.map((conversation) => <div key={conversation.id} {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.label)}>{conversation.title || "Saved messages"}{conversation.pendingContactIds?.length ? <small> · {conversation.pendingContactIds.length} invitation deliveries pending</small> : null}</span>
        {controls("Open conversation", () => onOpenConversation(conversation))}
        {conversation.independent && <>
          <select aria-label={`Add participant to ${conversation.title || "conversation"}`} value={participantByConversation[conversation.id] || ""} onChange={event => setParticipantByConversation(current => ({ ...current, [conversation.id]: event.target.value }))} {...stylex.props(styles.control)}>
            <option value="">Choose a friend to invite</option>
            {(state?.contacts || []).filter(contact => contact.relationship === "friend" && !contact.blocked && contact.memberIds[roomId]
              && (!conversation.contactIds.includes(contact.id) || conversation.pendingContactIds?.includes(contact.id))).map(contact => <option key={contact.id} value={contact.memberIds[roomId]}>{contact.nickname || contact.displayName}</option>)}
          </select>
          {controls("Invite to conversation", () => act(async () => { await social.inviteConversationMember(conversation.id, participantByConversation[conversation.id]); setParticipantByConversation(current => ({ ...current, [conversation.id]: "" })); }), !participantByConversation[conversation.id])}
        </>}
      </div>)}
    </section>
    <section aria-labelledby="blocked-heading" {...stylex.props(styles.section)}>
      <h3 id="blocked-heading">Blocked and ignored</h3>
      {contacts.filter((contact) => contact.blocked || contact.ignored).map((contact) => <div key={contact.id} {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.label)}>{contact.nickname || contact.displayName} <small>{contact.blocked ? "Blocked" : "Ignored"}</small></span>
        {controls(contact.blocked ? "Unblock" : "Stop ignoring", () => act(() => social.setContact(contact.id, contact.blocked ? { blocked: false } : { ignored: false })))}
      </div>)}
    </section>
  </section></>;
}
