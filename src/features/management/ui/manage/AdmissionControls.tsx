import React, { useEffect, useState } from "react";
import type { RoomAdmissionPolicy } from "@mtngg/sdk/browser/management";
import { friendlyError } from "@shared/lib/friendlyError";
import { ChipPicker, type ChipOption } from "@shared/ui/ChipPicker";

export function AdmissionControls({ policy, onUpdate, roleOptions = [] }: { policy?: RoomAdmissionPolicy; onUpdate?: (policy: RoomAdmissionPolicy) => Promise<unknown>; roleOptions?: ChipOption[] }) {
  const [maximum, setMaximum] = useState(String(policy?.maxJoins || 20));
  const [windowSeconds, setWindowSeconds] = useState(String((policy?.windowMs || 60000) / 1000));
  const [exemptRoles, setExemptRoles] = useState((policy?.exemptRoleIds || ["admin", "moderator"]).join(", "));
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => { if (policy) { setMaximum(String(policy.maxJoins)); setWindowSeconds(String(policy.windowMs / 1000)); setExemptRoles(policy.exemptRoleIds.join(", ")); } }, [policy?.maxJoins, policy?.windowMs, policy?.exemptRoleIds.join("|")]);
  if (!onUpdate) return null;
  async function save(lockedUntil: number | null) {
    if (busy || !onUpdate) return;
    setBusy(true); setStatus("");
    try { await onUpdate({ version: 1, maxJoins: Number(maximum), windowMs: Number(windowSeconds) * 1000, lockedUntil,
      exemptRoleIds: exemptRoles.split(",").map(value => value.trim()).filter(Boolean) }); setStatus(lockedUntil ? "New admissions paused for 15 minutes." : "Admission controls saved."); }
    catch (error) { setStatus(friendlyError(error, "Admission controls could not be saved.")); }
    finally { setBusy(false); }
  }
  return <section aria-label="Admission protection"><h3>Admission protection</h3>
    <p>{policy?.lockedUntil && policy.lockedUntil > Date.now() ? `Admissions are paused until ${new Date(policy.lockedUntil).toLocaleString()}.` : "Admissions are open."} Existing members can recover their devices while admission limits are active.</p>
    <form onSubmit={event => { event.preventDefault(); void save(policy?.lockedUntil && policy.lockedUntil > Date.now() ? policy.lockedUntil : null); }}><fieldset disabled={busy}>
      <label>Maximum new members<input type="number" min={1} max={10000} value={maximum} onChange={event => setMaximum(event.target.value)} /></label>
      <label>Window in seconds<input type="number" min={1} max={3600} value={windowSeconds} onChange={event => setWindowSeconds(event.target.value)} /></label>
      <label>Roles that skip the limit<ChipPicker label="Roles that skip the limit" options={roleOptions} value={exemptRoles.split(",").map(value => value.trim()).filter(Boolean)} onChange={ids => setExemptRoles(ids.join(", "))} placeholder="Add a role" emptyText="No more roles." /></label>
      <button type="submit">Save admission limits</button><button type="button" onClick={() => { void save(Date.now() + 15 * 60000); }}>Pause new admissions for 15 minutes</button><button type="button" onClick={() => { void save(null); }}>Resume admissions</button>
    </fieldset></form><p role="status">{status}</p>
  </section>;
}
