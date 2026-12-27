import { mediaTrackRole } from "@mtngg/sdk/browser/mediaCapture";
import type { SfuCallState } from "@mtngg/sdk/browser/types";

export type HeldScreen = {
  /** Keeps a copy of the screen track that the relay call sends now, and drops the copy when it sends none. */
  follow(state: SfuCallState): void;
  /** The copy, while the browser still captures the screen. */
  track(): MediaStreamTrack | undefined;
  release(): void;
};

export function relayCallActive(state: Pick<SfuCallState, "status">): boolean {
  return state.status === "connecting" || state.status === "connected";
}

function sentScreenTrack(state: SfuCallState): MediaStreamTrack | undefined {
  if (!state.media?.screen) return undefined;
  return state.localStream?.getVideoTracks().find((track, index) =>
    track.readyState === "live" && mediaTrackRole(track, index, state.localMediaTracks) === "screen");
}

/**
 * A browser asks the person before each screen capture. A relay call stops its
 * screen track when it closes, so a copy must exist before that. The browser
 * shows that it captures the screen while a copy is live: release it when no
 * change of the call can use it.
 */
export function createHeldScreen(options: { onEnded: () => void }): HeldScreen {
  let source: MediaStreamTrack | undefined;
  let copy: MediaStreamTrack | undefined;

  function release(): void {
    const held = copy;
    source = undefined;
    copy = undefined;
    held?.stop();
  }

  return {
    follow(state) {
      // A closed relay call has no track. The copy is then the only one, and a change can need it.
      if (!relayCallActive(state)) return;
      const sent = sentScreenTrack(state);
      if (sent && sent === source) return;
      release();
      if (!sent) return;
      const held = sent.clone();
      source = sent;
      copy = held;
      // `stop()` gives no "ended" event, so this event means that the person stopped the capture in the browser.
      held.addEventListener("ended", () => {
        if (copy !== held) return;
        release();
        options.onEnded();
      }, { once: true });
    },
    track: () => copy?.readyState === "live" ? copy : undefined,
    release
  };
}
