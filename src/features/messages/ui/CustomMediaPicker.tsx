import React, { useRef, useState } from "react";
import { emojiNameFromFile, useCustomMediaContext, validateCustomMediaUpload, type CustomMediaItem, type CustomMediaKind } from "@entities/chat/model/customMedia";
import { CustomMediaImage } from "@entities/chat/ui/CustomMediaImage";

type Props = {
  /** Custom emoji insert `:name:` into the draft. */
  onEmoji: (item: CustomMediaItem) => void;
  /** Stickers send straight away; undefined where stickers can't be sent (DMs). */
  onSticker?: (item: CustomMediaItem) => void;
};

export function CustomMediaPicker({ onEmoji, onSticker }: Props) {
  const media = useCustomMediaContext();
  const [kind, setKind] = useState<CustomMediaKind>("emoji");
  const [adding, setAdding] = useState(false);
  const [file, setFile] = useState<File>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!media?.available) return null;
  const items = media.items.filter((item) => item.mediaType === kind);
  const showStickers = Boolean(onSticker);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file || !media) return;
    const problem = validateCustomMediaUpload(file, kind, name, media.items);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    try {
      await media.upload({ file, kind, name });
      setAdding(false);
      setFile(undefined);
      setName("");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "That didn't upload. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="custom-media-picker" aria-label="Room emoji and stickers">
      <div className="custom-media-picker-head">
        <div role="tablist" aria-label="Custom media type">
          <button type="button" role="tab" aria-selected={kind === "emoji"} onClick={() => { setKind("emoji"); setError(""); }}>Room emoji</button>
          {showStickers ? <button type="button" role="tab" aria-selected={kind === "sticker"} onClick={() => { setKind("sticker"); setError(""); }}>Stickers</button> : null}
        </div>
        <button type="button" className="custom-media-add" aria-expanded={adding} onClick={() => { setAdding((open) => !open); setError(""); }}>
          {adding ? "Cancel" : kind === "emoji" ? "Add emoji" : "Add sticker"}
        </button>
      </div>
      {adding ? (
        <form className="custom-media-form" onSubmit={submit} aria-label={kind === "emoji" ? "Add a room emoji" : "Add a sticker"}>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/gif,image/webp,image/jpeg"
            aria-label="Image"
            onChange={(event) => {
              const next = event.target.files?.[0];
              setFile(next);
              setError("");
              if (next && !name) setName(kind === "emoji" ? emojiNameFromFile(next.name) : next.name.replace(/\.[^.]+$/, ""));
            }}
          />
          <label>
            <span>Name</span>
            <input value={name} maxLength={kind === "emoji" ? 32 : 80} onChange={(event) => setName(kind === "emoji" ? event.target.value.toLowerCase() : event.target.value)} placeholder={kind === "emoji" ? "party_parrot" : "Wave"} />
          </label>
          <small>{kind === "emoji" ? "Up to 256 KB. Use it by typing :name: in a message." : "Up to 512 KB. Stickers send as their own message."}</small>
          <button type="submit" disabled={!file || !name.trim() || busy}>{busy ? "Adding…" : "Add"}</button>
        </form>
      ) : null}
      {error ? <p role="alert" className="custom-media-error">{error}</p> : null}
      {items.length ? (
        <div className={`custom-media-grid custom-media-grid-${kind}`}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={kind === "emoji" ? `Insert :${item.name}:` : `Send sticker ${item.name}`}
              title={kind === "emoji" ? `:${item.name}:` : item.name}
              onClick={() => (kind === "emoji" ? onEmoji(item) : onSticker?.(item))}
            >
              <CustomMediaImage item={item} size="tile" />
            </button>
          ))}
        </div>
      ) : !adding ? (
        <p className="custom-media-empty">{kind === "emoji" ? "No room emoji yet. Add one and everyone here can use it." : "No stickers yet. Add one for the whole room."}</p>
      ) : null}
    </section>
  );
}
