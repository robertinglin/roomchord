import React, { useEffect, useRef, useState } from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import type { IntegrationCommand, IntegrationCommandInvocation } from "@mtngg/sdk/browser/integrations";
import { OPEN_CONVERSATION_COMMANDS_EVENT } from "@shared/model/conversationCommands";

export function ConversationCommands() {
  const { live, view } = useChatRuntime();
  const [commands, setCommands] = useState<IntegrationCommand[]>([]);
  const [invocations, setInvocations] = useState<IntegrationCommandInvocation[]>([]);
  const [selected, setSelected] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const show = () => { setOpen(true); requestAnimationFrame(() => { panel.current?.scrollIntoView?.({ block: "nearest" }); panel.current?.querySelector("select")?.focus(); }); };
    window.addEventListener(OPEN_CONVERSATION_COMMANDS_EVENT, show);
    return () => window.removeEventListener(OPEN_CONVERSATION_COMMANDS_EVENT, show);
  }, []);
  // Both lists are read from these two state slices. Other room-state changes must not reload them.
  const integrationState = live.state as unknown as { integrationCommands?: unknown; integrationCommandInvocations?: unknown };
  const commandRecords = integrationState.integrationCommands;
  const invocationRecords = integrationState.integrationCommandInvocations;
  useEffect(() => {
    let active = true;
    void Promise.all([live.integrations.listCommands(), live.integrations.listCommandInvocations()]).then(([next, results]) => {
      if (!active) return;
      setCommands(next);
      setInvocations(results.filter(value => value.memberId === live.actor.memberId && (!value.scopeId || value.scopeId === view.currentChannelId)));
    }).catch(value => { if (active) setError(value instanceof Error ? value.message : "Commands could not be loaded."); });
    return () => { active = false; };
  }, [live.integrations, live.actor.memberId, commandRecords, invocationRecords, view.currentChannelId]);
  if (view.showingDm || !commands.length && !error && !open) return null;
  const scopeAvailable = view.channels.some(channel => channel.id === view.currentChannelId);
  const command = commands.find(value => `${value.integrationId}:${value.commandId}` === selected);
  async function invoke(event: React.FormEvent) {
    event.preventDefault();
    if (!command || busy || !scopeAvailable) return;
    setBusy(true); setError("");
    const args = Object.fromEntries((command.options || []).flatMap(option => {
      const raw = values[option.name];
      if (!raw && !option.required) return [];
      return [[option.name, option.type === "number" ? Number(raw) : option.type === "boolean" ? raw === "true" : raw || ""]];
    }));
    try {
      await live.integrations.invokeCommand({ integrationId: command.integrationId, commandId: command.commandId, args,
        scopeId: view.currentChannelId, operationId: `command_${crypto.randomUUID()}` });
      setInvocations(await live.integrations.listCommandInvocations());
    } catch (value) { setError(value instanceof Error ? value.message : "The command did not run."); }
    finally { setBusy(false); }
  }
  return <details ref={panel} open={open} onToggle={event => setOpen(event.currentTarget.open)} aria-label="App commands"><summary>App commands</summary>
    <p>Commands run in #{view.channels.find(channel => channel.id === view.currentChannelId)?.name || "unavailable channel"}. Results below belong to your requests in this channel.</p>
    {!commands.length ? <p>No commands are available to your role in this room.</p> : null}
    {error ? <p role="alert">{error}</p> : null}
    <form onSubmit={event => { void invoke(event); }}><fieldset disabled={busy}>
      <label>Command <select value={selected} onChange={event => { setSelected(event.target.value); setValues({}); }}><option value="">Choose a command</option>{commands.map(value => <option key={`${value.integrationId}:${value.commandId}`} value={`${value.integrationId}:${value.commandId}`}>/{value.name} · {value.integrationId}</option>)}</select></label>
      {command?.description ? <p>{command.description}</p> : null}
      {(command?.options || []).map(option => <label key={option.name}>{option.name}{option.required ? " (required)" : ""}
        {option.type === "boolean" ? <select value={values[option.name] || ""} required={option.required} onChange={event => setValues(current => ({ ...current, [option.name]: event.target.value }))}><option value="">Choose</option><option value="true">Yes</option><option value="false">No</option></select>
          : <input type={option.type === "number" ? "number" : "text"} maxLength={4000} required={option.required} value={values[option.name] || ""} onChange={event => setValues(current => ({ ...current, [option.name]: event.target.value }))} />}
      </label>)}
      <button type="submit" disabled={!command || !scopeAvailable}>{busy ? "Sending…" : "Run command"}</button>
    </fieldset></form>
    <div aria-live="polite">{invocations.filter(value => value.memberId === live.actor.memberId && value.scopeId === view.currentChannelId).slice(-10).reverse().map(value => <article key={value.invocationId}>
      <strong>{commands.find(command => command.commandId === value.commandId && command.integrationId === value.integrationId)?.name || value.commandId}</strong>
      {value.status === "pending" ? <p>Waiting for the app’s response…</p> : value.status === "error" ? <p role="alert">{value.error}</p> : <pre>{typeof value.result === "string" ? value.result : JSON.stringify(value.result, null, 2)}</pre>}
    </article>)}</div>
  </details>;
}
