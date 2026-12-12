import React, { useRef, useState } from "react";
import { useOptionalChatRuntime } from "@entities/chat/model/chatRuntime";
import { useCustomMediaContext } from "@entities/chat/model/customMedia";
import { friendlyError } from "@shared/lib/friendlyError";
import { Button } from "@shared/ui/design";

/** Room soundboard: short clips everyone in the voice room hears. Clips are end-to-end encrypted room files. */
export function Soundboard() {
  const runtime = useOptionalChatRuntime();
  const customMedia = useCustomMediaContext();
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File>();
  const [message, setMessage] = useState("");
  const clips = useRef(new Map<string, ArrayBuffer>());
  if (!runtime || !customMedia?.available) return null;
  const sounds = customMedia.items.filter((item) => item.mediaType === "voice");
  const media = runtime.media as unknown as { playSoundClip?: (audio: ArrayBuffer, volume?: number) => Promise<boolean> };

  async function play(item: (typeof sounds)[number]) {
    if (playing) return;
    setPlaying(item.id);
    setMessage("");
    try {
      let audio = clips.current.get(item.fileId);
      if (!audio) {
        const url = await customMedia!.imageUrl(item);
        audio = await (await fetch(url)).arrayBuffer();
        clips.current.set(item.fileId, audio);
      }
      const sent = await media.playSoundClip?.(audio);
      if (!sent) setMessage("Turn your microphone on to play sounds for everyone.");
    } catch (error) {
      setMessage(friendlyError(error, "That sound couldn't play."));
    } finally {
      setPlaying(undefined);
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    setMessage("");
    try {
      await customMedia!.upload({ file, kind: "voice", name });
      setAdding(false); setName(""); setFile(undefined);
    } catch (error) {
      setMessage(friendlyError(error, "The sound couldn't be added."));
    }
  }

  return (
    <div className="soundboard">
      <Button aria-label="Soundboard" title="Soundboard" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span aria-hidden="true">♪</span> Sounds
      </Button>
      {open ? (
        <div className="soundboard-panel" role="dialog" aria-label="Soundboard">
          <div className="soundboard-head">
            <strong>Soundboard</strong>
            <button type="button" onClick={() => setAdding((value) => !value)}>{adding ? "Cancel" : "Add sound"}</button>
          </div>
          {adding ? (
            <form className="soundboard-form" onSubmit={add} aria-label="Add a sound">
              <input type="file" accept="audio/*" aria-label="Sound file" onChange={(event) => { const next = event.target.files?.[0]; setFile(next); if (next && !name) setName(next.name.replace(/\.[^.]+$/, "")); }} />
              <input value={name} maxLength={40} placeholder="Name" aria-label="Sound name" onChange={(event) => setName(event.target.value)} />
              <button type="submit" disabled={!file || !name.trim()}>Add</button>
              <small>Up to 1 MB. Everyone in the room can play it.</small>
            </form>
          ) : null}
          {sounds.length ? (
            <div className="soundboard-grid">
              {sounds.map((item) => (
                <button key={item.id} type="button" aria-label={`Play ${item.name}`} disabled={Boolean(playing)} aria-busy={playing === item.id} onClick={() => void play(item)}>{item.name}</button>
              ))}
            </div>
          ) : <p className="soundboard-empty">No sounds yet. Add one for the whole room.</p>}
          {message ? <p role="status" className="soundboard-empty">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
