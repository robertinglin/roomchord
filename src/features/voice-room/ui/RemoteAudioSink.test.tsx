import { afterEach, expect, it, vi } from "vitest";
import { RemoteAudioSinkController } from "./RemoteAudioSink";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";

afterEach(() => { document.getElementById("mtn-mosh-audio-sink")?.remove(); vi.restoreAllMocks(); });

it("combines listener and output volume, keeps independent peers, and silences all audio when deafened", () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  let outputVolume = 0.8;
  let subscriber = (_: { outputVolume: number }) => {};
  const releases = vi.fn();
  const controller = {
    state: () => ({ outputVolume }),
    subscribe: (callback: typeof subscriber) => { subscriber = callback; return releases; },
    registerPlaybackElement: vi.fn(() => releases)
  } as unknown as MediaDeviceController;
  const stream = {} as MediaStream;
  const sink = new RemoteAudioSinkController(controller);
  sink.sync([{ id: "bob", label: "Bob audio", stream, volume: 0.25 }, { id: "carol", label: "Carol audio", stream, volume: 1 }], false);
  const bob = document.querySelector<HTMLAudioElement>('[aria-label="Bob audio"]')!;
  const carol = document.querySelector<HTMLAudioElement>('[aria-label="Carol audio"]')!;
  expect(bob.volume).toBeCloseTo(0.2);
  expect(carol.volume).toBeCloseTo(0.8);
  outputVolume = 0.4;
  subscriber({ outputVolume });
  expect(bob.volume).toBeCloseTo(0.1);
  expect(carol.volume).toBeCloseTo(0.4);
  sink.sync([{ id: "bob", label: "Bob audio", stream, volume: 0.25 }], true);
  expect(carol.isConnected).toBe(false);
  expect(bob.muted).toBe(true);
  expect(bob.volume).toBe(0);
  sink.destroy();
  expect(bob.srcObject).toBeNull();
  expect(bob.isConnected).toBe(false);
  expect(releases).toHaveBeenCalledTimes(3);
});
