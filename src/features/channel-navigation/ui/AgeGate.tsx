import React, { useState } from "react";

const storageKey = (roomId: string, channelId: string) => `mosh.ageGate.${roomId}.${channelId}`;

export function ageGateConfirmed(roomId: string, channelId: string) {
  try { return localStorage.getItem(storageKey(roomId, channelId)) === "1"; } catch { return false; }
}

/** Shown instead of an age-restricted channel until the member confirms they are 18 or older. */
export function AgeGate({ roomId, channelId, channelName, onConfirm, onLeave }: { roomId: string; channelId: string; channelName: string; onConfirm: () => void; onLeave?: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <section className="age-gate" aria-label="Age-restricted channel">
      <h2>#{channelName} is age-restricted</h2>
      <p>This channel may contain content that isn't suitable for everyone. You need to be 18 or older to view it.</p>
      <div className="age-gate-actions">
        {onLeave ? <button type="button" className="ghost-action" onClick={onLeave}>Go back</button> : null}
        <button
          type="button"
          disabled={confirmed}
          onClick={() => {
            setConfirmed(true);
            try { localStorage.setItem(storageKey(roomId, channelId), "1"); } catch { /* still allow this session */ }
            onConfirm();
          }}
        >
          I'm 18 or older, continue
        </button>
      </div>
    </section>
  );
}
