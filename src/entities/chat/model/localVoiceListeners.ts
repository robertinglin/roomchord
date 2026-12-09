import { useCallback, useEffect, useState } from "react";

type ListenerPreferences = { muted: Record<string, boolean>; volumes: Record<string, number> };
const empty = (): ListenerPreferences => ({ muted: {}, volumes: {} });
export function voiceListenerStorageKey(roomId: string, memberId: string) {
  return `matterhorn:mosh:voice-listeners:${encodeURIComponent(roomId)}:${encodeURIComponent(memberId)}`;
}
export function readVoiceListeners(key: string): ListenerPreferences {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null") as Partial<ListenerPreferences> | null;
    if (!raw || typeof raw !== "object") return empty();
    const muted = Object.fromEntries(Object.entries(raw.muted || {}).filter(([id, value]) => id && value === true));
    const volumes = Object.fromEntries(Object.entries(raw.volumes || {}).filter(([id, value]) => id && typeof value === "number" && Number.isFinite(value)).map(([id, value]) => [id, Math.max(0, Math.min(1, value))]));
    return { muted, volumes };
  } catch { return empty(); }
}

/** Listener preferences remain on this browser and are keyed by the account and member, never the call route. */
export function useVoiceListenerPreferences(roomId: string, memberId: string) {
  const key = voiceListenerStorageKey(roomId, memberId);
  const [saved, setSaved] = useState(() => ({ key, value: readVoiceListeners(key) }));
  const value = saved.key === key ? saved.value : readVoiceListeners(key);
  useEffect(() => {
    setSaved({ key, value: readVoiceListeners(key) });
    const update = (event: StorageEvent) => { if (event.key === key) setSaved({ key, value: readVoiceListeners(key) }); };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [key]);
  const change = useCallback((update: (previous: ListenerPreferences) => ListenerPreferences) => {
    setSaved((previous) => {
      const next = update(previous.key === key ? previous.value : readVoiceListeners(key));
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Playback can still use preferences for this session. */ }
      return { key, value: next };
    });
  }, [key]);
  return {
    mutedVoiceParticipantIds: value.muted,
    participantVolumes: value.volumes,
    toggleParticipantMute: useCallback((id: string) => change((previous) => ({ ...previous, muted: { ...previous.muted, [id]: !previous.muted[id] } })), [change]),
    setParticipantVolume: useCallback((id: string, volume: number) => change((previous) => ({ ...previous, volumes: { ...previous.volumes, [id]: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1 } })), [change])
  };
}
