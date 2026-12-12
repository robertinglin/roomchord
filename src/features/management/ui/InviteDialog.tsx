import React, { useEffect, useState } from "react";
import type { ManagementSnapshot } from "@mtngg/sdk/browser";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { Modal } from "@shared/ui/Modal";

export type InviteTarget = { scopeType: "channel" | "media-room"; scopeId: string };

export function InviteDialog({ target, onClose }: { target?: InviteTarget; onClose: () => void }) {
  const { live, actions } = useChatRuntime();
  const [snapshot, setSnapshot] = useState<ManagementSnapshot>();
  const [roleId, setRoleId] = useState("member");
  const [maxUses, setMaxUses] = useState(1);
  const [hours, setHours] = useState(24);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let active = true;
    void live.management.getSnapshot().then(value => {
      if (!active) return;
      setSnapshot(value);
      setRoleId(value.invitePolicy?.defaultRole || "member");
    }).catch(value => { if (active) setError(value instanceof Error ? value.message : "Could not load invite permissions."); });
    return () => { active = false; };
  }, [live]);
  const permitted = snapshot?.canCreateInvites ?? snapshot?.canManageInvites ?? false;
  const roles = snapshot?.roles.filter(role => !role.disabledAt && role.id !== "owner"
    && (snapshot.canManageInvites || snapshot.invitePolicy?.roles.includes(role.id))) || [];
  // The select shows and the form submits this one value. A stored choice that is not offered falls back to the first offered role.
  const selectedRoleId = roles.some(role => role.id === roleId) ? roleId : roles[0]?.id || "";
  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!permitted || busy || !selectedRoleId) return;
    setBusy(true); setError("");
    try {
      const result = await actions.createInvite({ roleId: selectedRoleId, maxUses: snapshot?.canManageInvites ? maxUses : 1,
        expiresAt: Date.now() + hours * 60 * 60 * 1000, landingTarget: target });
      if (!result.url) throw new Error("The invitation has not been published yet. Retry to resume it.");
      setUrl(result.url);
    } catch (value) { setError(value instanceof Error ? value.message : "Could not create the invitation."); }
    finally { setBusy(false); }
  }
  return <Modal open onClose={onClose} icon={<span aria-hidden="true">+</span>} title="Invite people"
    description={target ? "The invitation opens this channel if the new member can access it." : "Create an invitation using the roles your room permits."}
    footer={<button type="button" onClick={onClose}>Close</button>}>
    {error ? <p role="alert">{error}</p> : null}
    {!snapshot ? <p>Loading invite permissions…</p> : !permitted ? <p>Your role cannot create invitations in this room.</p> :
      <form onSubmit={event => { void create(event); }}>
        <fieldset disabled={busy || Boolean(url)}>
          <label>Invite role <select value={selectedRoleId} onChange={event => setRoleId(event.target.value)}>{roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
          <label>Expires in <select value={hours} onChange={event => setHours(Number(event.target.value))}><option value={1}>1 hour</option><option value={24}>24 hours</option><option value={168}>7 days</option></select></label>
          {snapshot.canManageInvites ? <label>Maximum uses <input type="number" min={1} max={1000} value={maxUses} onChange={event => setMaxUses(Number(event.target.value))} /></label> : <p>This invitation can be used once.</p>}
          <button type="submit" disabled={!selectedRoleId}>{busy ? "Creating…" : "Create invitation"}</button>
        </fieldset>
      </form>}
    {url ? <div><label>Invitation link <input readOnly value={url} onFocus={event => event.currentTarget.select()} /></label><button type="button" onClick={() => {
      void navigator.clipboard.writeText(url).then(() => setCopied(true)).catch(() => setError("Select and copy the invitation link above."));
    }}>{copied ? "Copied" : "Copy link"}</button></div> : null}
  </Modal>;
}
