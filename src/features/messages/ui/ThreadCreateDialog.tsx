import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useModalFocus } from "@shared/ui/useModalFocus";
import type { CommentThreadCreateOptions } from "@entities/chat/model/actions/threadActions";

export function ThreadCreateDialog({ initialTitle, members, currentUserId, onCreate, onClose }: {
  initialTitle: string;
  members: Record<string, string>;
  currentUserId: string;
  onCreate: (title: string, options: CommentThreadCreateOptions) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [visibility, setVisibility] = useState<"members" | "private">("members");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useModalFocus<HTMLFormElement>(() => { if (!busy) onClose(); });
  return createPortal(<div className="modal-backdrop" style={{ position: "fixed", inset: 0, zIndex: 90, background: "#0009", display: "grid", placeItems: "center" }}>
    <form ref={ref} role="dialog" aria-modal="true" aria-label="Create thread" tabIndex={-1} style={{ background: "var(--surface, #202127)", padding: 24, maxWidth: 500, width: "min(94vw, 500px)", maxHeight: "85vh", overflow: "auto", display: "grid", gap: 14 }} onSubmit={(event) => {
      event.preventDefault(); if (busy || !title.trim()) return;
      setBusy(true); setError("");
      void onCreate(title.trim(), { visibility, privateMemberIds: visibility === "private" ? [...new Set([currentUserId, ...selected])] : [] }).catch((cause: unknown) => { setError(cause instanceof Error ? cause.message : "The thread could not be created."); setBusy(false); });
    }}>
      <h2>Create thread</h2>
      <label>Title<input value={title} maxLength={160} required disabled={busy} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Who can participate<select value={visibility} disabled={busy} onChange={(event) => setVisibility(event.target.value as "members" | "private")}><option value="members">Everyone with channel access</option><option value="private">Selected members</option></select></label>
      {visibility === "private" ? <fieldset><legend>Private thread members</legend>{Object.entries(members).filter(([id]) => id !== currentUserId).map(([id, name]) => <label key={id} style={{ display: "block" }}><input type="checkbox" checked={selected.includes(id)} disabled={busy} onChange={() => setSelected((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id])} />{name}</label>)}</fieldset> : null}
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit" disabled={busy || !title.trim()}>{busy ? "Creating…" : "Create thread"}</button>
      <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
    </form>
  </div>, document.body);
}
