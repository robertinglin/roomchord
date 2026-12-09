import React, { useEffect, useState } from "react";
import type { ActiveRules } from "@mtngg/sdk/browser";
import { useChatUiActions } from "@entities/chat/model/chatUiStore";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";

/** The host enforces rules. This surface makes its admission requirement reachable. */
export function RoomRulesGate() {
  const { actions, live, view } = useChatRuntime();
  const ui = useChatUiActions();
  const [rules, setRules] = useState<ActiveRules>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = (live.state as unknown as { moderation?: { rules?: { version?: number } } }).moderation?.rules?.version;
  useEffect(() => {
    let active = true;
    void actions.activeRules().then((value) => { if (active) { setRules(value); setError(""); } }, (value) => { if (active) setError(value instanceof Error ? value.message : "Room rules could not be loaded."); });
    return () => { active = false; };
  }, [live, version]);
  async function accept() {
    if (!rules || busy) return;
    setBusy(true); setError("");
    try { await actions.acceptRules(rules.version); setRules(await actions.activeRules()); }
    catch (value) { setError(value instanceof Error ? value.message : "Rules could not be accepted. Try again."); }
    finally { setBusy(false); }
  }
  if (!rules && !error) return null;
  return <section className="community-card" aria-label="Room rules and getting started">
    {error ? <p role="alert">{error}</p> : null}
    {rules ? <>
      <details open={rules.required && !rules.accepted}>
        <summary>{rules.required && !rules.accepted ? "Accept the room rules to participate" : "Room rules"}</summary>
        <p style={{ whiteSpace: "pre-wrap" }}>{rules.text}</p>
        <p>Rules version {rules.version}{rules.accepted ? " · Accepted" : ""}</p>
        {!rules.accepted ? <button type="button" disabled={busy} onClick={() => void accept()}>{busy ? "Accepting…" : "Accept rules"}</button> : null}
      </details>
      {rules.accepted ? <p>Choose a channel to join the conversation: {view.channels.slice(0, 5).map((channel, index) => <React.Fragment key={channel.id}>{index ? ", " : ""}<button type="button" onClick={() => ui.selectChannel(channel.id)}>#{channel.name}</button></React.Fragment>)}</p> : null}
    </> : null}
  </section>;
}
