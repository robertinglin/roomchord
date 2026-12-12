import React, { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { useOptionalChatRuntime } from "@entities/chat/model/chatRuntime";
import { friendlyError } from "@shared/lib/friendlyError";
import { panel, button, field, notice } from "@shared/ui/manage.styles";

type ProfileFields = { bio?: string; pronouns?: string };

export const BIO_MAX = 190;
export const PRONOUNS_MAX = 40;

/** "About me" and pronouns, shared with the whole room. Editable on your own profile. */
export function ProfileAbout({ memberId, memberName, editable }: { memberId: string; memberName: string; editable: boolean }) {
  const live = useOptionalChatRuntime()?.live;
  const guests = (live?.state as { guests?: Record<string, ProfileFields> } | undefined)?.guests || {};
  const saved = guests[memberId] || {};
  const [bio, setBio] = useState(saved.bio || "");
  const [pronouns, setPronouns] = useState(saved.pronouns || "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  useEffect(() => { setBio(saved.bio || ""); setPronouns(saved.pronouns || ""); }, [memberId, saved.bio, saved.pronouns]);

  if (!live) return null;
  if (!editable) {
    if (!saved.bio && !saved.pronouns) return null;
    return (
      <section {...stylex.props(panel.panel)} aria-label={`About ${memberName}`}>
        <header {...stylex.props(panel.head)}><h3 {...stylex.props(panel.h3)}>About {memberName}</h3></header>
        <div {...stylex.props(panel.body)}>
          {saved.pronouns ? <p {...stylex.props(field.label)}>{saved.pronouns}</p> : null}
          {saved.bio ? <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{saved.bio}</p> : null}
        </div>
      </section>
    );
  }

  const dirty = bio.trim() !== (saved.bio || "") || pronouns.trim() !== (saved.pronouns || "");
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!live) return;
    setStatus("saving");
    setError("");
    try {
      await live.dispatch("updateMemberProfile", { bio: bio.trim(), pronouns: pronouns.trim() });
      setStatus("saved");
    } catch (failure) {
      setStatus("idle");
      setError(friendlyError(failure, "Your profile wasn't saved. Try again."));
    }
  }

  return (
    <form {...stylex.props(panel.panel)} aria-label="About me" onSubmit={save}>
      <header {...stylex.props(panel.head)}><h3 {...stylex.props(panel.h3)}>About me</h3></header>
      <div {...stylex.props(panel.body)}>
        <p {...stylex.props(notice.info)}>Everyone in this room can see this.</p>
        <label {...stylex.props(field.field)}>
          <span {...stylex.props(field.label)}>Pronouns</span>
          <input {...stylex.props(field.input)} value={pronouns} maxLength={PRONOUNS_MAX} placeholder="they/them" onChange={(event) => { setPronouns(event.target.value); setStatus("idle"); }} />
        </label>
        <label {...stylex.props(field.field)}>
          <span {...stylex.props(field.label)}>About me ({bio.length}/{BIO_MAX})</span>
          <textarea {...stylex.props(field.input)} style={{ minHeight: 88, paddingBlock: 8, resize: "vertical" }} value={bio} maxLength={BIO_MAX} placeholder="A little about you" onChange={(event) => { setBio(event.target.value); setStatus("idle"); }} />
        </label>
        {error ? <p role="alert" {...stylex.props(notice.info)}>{error}</p> : null}
        <div>
          <button type="submit" {...stylex.props(button.btn, button.primary)} disabled={!dirty || status === "saving"}>
            {status === "saving" ? "Saving…" : status === "saved" && !dirty ? "Saved" : "Save profile"}
          </button>
        </div>
      </div>
    </form>
  );
}
