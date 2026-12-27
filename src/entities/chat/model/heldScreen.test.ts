import type { SfuCallState } from "@mtngg/sdk/browser/types";
import { describe, expect, it, vi } from "vitest";
import { createHeldScreen } from "./heldScreen";

/** With `stop()` a track gives no "ended" event, and all copies of a track end when the person stops the capture. */
class Track extends EventTarget {
  readonly kind = "video";
  readyState: "live" | "ended" = "live";
  copies: Track[] = [];
  constructor(readonly id: string) { super(); }
  clone() {
    const copy = new Track(`${this.id}-copy-${this.copies.length + 1}`);
    this.copies.push(copy);
    return copy;
  }
  stop() { this.readyState = "ended"; }
  stopInBrowser() {
    for (const track of [this, ...this.copies]) {
      if (track.readyState === "ended") continue;
      track.readyState = "ended";
      track.dispatchEvent(new Event("ended"));
    }
  }
}

function relayCall(screen: Track | undefined, status: SfuCallState["status"] = "connected"): SfuCallState {
  const camera = new Track("camera");
  const tracks = screen ? [camera, screen] : [camera];
  return {
    status,
    remoteStreams: [],
    media: { audio: true, video: true, screen: Boolean(screen) },
    localStream: { getVideoTracks: () => tracks },
    localMediaTracks: tracks.map((track, index) => ({ id: track.id, index, kind: "video", role: track === screen ? "screen" : "camera" }))
  } as unknown as SfuCallState;
}

describe("screen track that is held for a direct call", () => {
  it("stays live when the relay call stops its own track", () => {
    const held = createHeldScreen({ onEnded: vi.fn() });
    const screen = new Track("screen");
    held.follow(relayCall(screen));
    held.follow(relayCall(screen));
    expect(screen.copies).toHaveLength(1);

    screen.stop();
    held.follow({ status: "unavailable", remoteStreams: [] });
    expect(held.track()).toBe(screen.copies[0]);

    held.release();
    expect(held.track()).toBeUndefined();
    expect(screen.copies[0].readyState).toBe("ended");
  });

  it("holds nothing for a camera", () => {
    const held = createHeldScreen({ onEnded: vi.fn() });
    held.follow(relayCall(undefined));
    expect(held.track()).toBeUndefined();
  });

  it("stops the copy when the person stops the share in the app", () => {
    const onEnded = vi.fn();
    const held = createHeldScreen({ onEnded });
    const screen = new Track("screen");
    held.follow(relayCall(screen));
    held.follow(relayCall(undefined));
    expect(screen.copies[0].readyState).toBe("ended");
    expect(held.track()).toBeUndefined();
    expect(onEnded).not.toHaveBeenCalled();
  });

  it("follows a second share", () => {
    const held = createHeldScreen({ onEnded: vi.fn() });
    const first = new Track("first");
    const second = new Track("second");
    held.follow(relayCall(first));
    held.follow(relayCall(second));
    expect(first.copies[0].readyState).toBe("ended");
    expect(held.track()).toBe(second.copies[0]);
  });

  it("reports a share that the person stopped in the browser", () => {
    const onEnded = vi.fn();
    const held = createHeldScreen({ onEnded });
    const screen = new Track("screen");
    held.follow(relayCall(screen));
    screen.stopInBrowser();
    expect(onEnded).toHaveBeenCalledOnce();
    expect(held.track()).toBeUndefined();
  });
});
