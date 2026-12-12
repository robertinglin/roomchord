import React, { useId, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Modal } from "@shared/ui/Modal";
import { ChipPicker } from "@shared/ui/ChipPicker";
import { ThreadGlyph } from "@shared/ui/design/icons";
import { button, field, misc } from "@shared/ui/manage.styles";
import { friendlyError } from "@shared/lib/friendlyError";
import type { CommentThreadCreateOptions } from "@entities/chat/model/actions/threadActions";

export function ThreadCreateDialog({ initialTitle, members, currentUserId, onCreate, onClose }: {
  initialTitle: string;
  members: Record<string, string>;
  currentUserId: string;
  onCreate: (title: string, options: CommentThreadCreateOptions) => Promise<void>;
  onClose: () => void;
}) {
  const formId = useId();
  const [title, setTitle] = useState(initialTitle);
  const [visibility, setVisibility] = useState<"members" | "private">("members");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const memberOptions = Object.entries(members).filter(([id]) => id !== currentUserId).map(([id, name]) => ({ id, name }));

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !title.trim()) return;
    if (visibility === "private" && !selected.length) { setError("Add at least one person to a private thread."); return; }
    setBusy(true);
    setError("");
    void onCreate(title.trim(), { visibility, privateMemberIds: visibility === "private" ? [...new Set([currentUserId, ...selected])] : [] })
      .catch((cause: unknown) => { setError(friendlyError(cause, "The thread couldn't be created. Try again.")); setBusy(false); });
  }

  return (
    <Modal
      open
      onClose={() => { if (!busy) onClose(); }}
      icon={<ThreadGlyph size={18} />}
      title="Create thread"
      description="Start a side conversation from this message."
      footer={<>
        <button type="button" disabled={busy} onClick={onClose} {...stylex.props(button.btn, button.secondary)}>Cancel</button>
        <button type="submit" form={formId} disabled={busy || !title.trim()} {...stylex.props(button.btn, button.primary)}>{busy ? "Creating…" : "Create thread"}</button>
      </>}
    >
      <form id={formId} onSubmit={submit} aria-label="Create thread">
        <label {...stylex.props(field.field)}>
          <span {...stylex.props(field.label)}>Title</span>
          <input {...stylex.props(field.input)} value={title} maxLength={160} required disabled={busy} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label {...stylex.props(field.field)}>
          <span {...stylex.props(field.label)}>Who can participate</span>
          <select {...stylex.props(field.input)} value={visibility} disabled={busy} onChange={(event) => setVisibility(event.target.value as "members" | "private")}>
            <option value="members">Everyone who can see this channel</option>
            <option value="private">Only people I choose</option>
          </select>
        </label>
        {visibility === "private" ? (
          <label {...stylex.props(field.field, field.fieldLast)}>
            <span {...stylex.props(field.label)}>People in this thread</span>
            <ChipPicker label="Private thread members" options={memberOptions} value={selected} onChange={setSelected} placeholder="Add a person" emptyText="No one else matches." />
            <span {...stylex.props(misc.hint)}>You're always included.</span>
          </label>
        ) : null}
        {error ? <p role="alert" {...stylex.props(misc.hint)}>{error}</p> : null}
      </form>
    </Modal>
  );
}
