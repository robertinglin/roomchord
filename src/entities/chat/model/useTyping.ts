import { useCallback, useEffect, useRef, useState } from "react";
import type { Room } from "@mtngg/sdk/client";
import type { EphemeralToken, EphemeralTokenHandle } from "@mtngg/sdk/browser/liveRoomConnector";
import { TYPING_KIND } from "@mtngg/sdk/browser/scopedTyping";
import type { Mosh } from "../../../../types";

const TYPING_TTL_MS = 8000;
/** Renew well before the TTL so continuous typing never lets the indicator lapse. */
const TYPING_RENEW_MS = 3000;

export function useTyping(live: Room<Mosh>, scope?: string, hiddenMemberIds: readonly string[] = []) {
  const [tokens, setTokens] = useState<EphemeralToken[]>([]);
  const handle = useRef<EphemeralTokenHandle | undefined>(undefined);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const renewedAt = useRef(0);
  const stop = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = undefined;
    handle.current?.release();
    handle.current = undefined;
  }, []);
  useEffect(() => {
    const apply = (next: typeof tokens) => setTokens((current) => sameTokens(current, next) ? current : next);
    const update = () => apply(live.media.getEphemeralTokens?.() || []);
    update();
    const unsubscribe = live.media.subscribeEphemeralTokens?.(apply);
    const expiry = setInterval(update, 1000);
    const hidden = () => { if (document.visibilityState !== "visible") stop(); };
    document.addEventListener("visibilitychange", hidden);
    return () => { stop(); clearInterval(expiry); unsubscribe?.(); document.removeEventListener("visibilitychange", hidden); };
  }, [live.media, live.status, scope, stop]);
  useEffect(() => { if (live.status !== "connected") stop(); }, [live.status, stop]);
  const setTyping = useCallback((typing: boolean) => {
    if (!typing || !scope || live.status !== "connected" || document.visibilityState !== "visible") { stop(); return; }
    if (!handle.current) {
      try { handle.current = live.media.claimEphemeralToken({ kind: TYPING_KIND, scope, ttlMs: TYPING_TTL_MS }); } catch { return; }
      renewedAt.current = Date.now();
    } else if (Date.now() - renewedAt.current >= TYPING_RENEW_MS) {
      // Throttled renewal: update() rewrites the claim with a fresh expiry.
      try { handle.current.update(); } catch { /* the next keystroke retries */ }
      renewedAt.current = Date.now();
    }
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(stop, 5000);
  }, [live.media, live.status, scope, stop]);
  const names = [...new Map(tokens.filter((token) => live.status === "connected" && token.kind === TYPING_KIND && token.scope === scope
    && token.ownerId !== live.actor.memberId && !hiddenMemberIds.includes(token.ownerId) && token.expiresAt > Date.now())
    .map((token) => [token.ownerId, token.ownerName])).values()];
  return { setTyping, names };
}

function sameTokens(left: readonly unknown[], right: readonly unknown[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((item, index) => JSON.stringify(item) === JSON.stringify(right[index]));
}
