import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";
import { CameraDeviceControls } from "./CameraDeviceControls";

afterEach(() => vi.restoreAllMocks());
it("requests only the selected camera after explicit preview and stops late or active tracks on close", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const stop = vi.fn();
  let resolve!: (stream: MediaStream) => void;
  const getUserMedia = vi.fn(() => new Promise<MediaStream>((r) => { resolve = r; }));
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  const controller = { videoConstraints: () => ({ deviceId: { exact: "camera-2" } }), refresh: vi.fn(), setCameraDevice: vi.fn() } as unknown as MediaDeviceController;
  const { unmount } = render(<CameraDeviceControls controller={controller} state={{ devices: [], outputVolume: 1, outputSelectionSupported: false, selectedCameraDeviceId: "camera-2" }} />);
  expect(getUserMedia).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Preview camera" }));
  expect(getUserMedia).toHaveBeenCalledWith({ audio: false, video: { deviceId: { exact: "camera-2" } } });
  unmount();
  await act(async () => { resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream); });
  expect(stop).toHaveBeenCalledOnce();
});
