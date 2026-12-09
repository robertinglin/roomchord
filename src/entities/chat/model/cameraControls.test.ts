import { expect, it, vi } from "vitest";
import { canSwapCamera, swapCameraFacing } from "./cameraControls";
it("uses the other camera when individual facing capabilities expose only the current side", async () => {
  const track = { getCapabilities: () => ({ facingMode: ["user"] }), getSettings: () => ({ facingMode: "user", deviceId: "front" }) };
  const stream = { getVideoTracks: () => [track] } as any;
  const setCameraDevice = vi.fn();
  const controller = { state: () => ({ devices: [{ kind: "videoinput", deviceId: "front" }, { kind: "videoinput", deviceId: "back" }], selectedCameraDeviceId: "front" }), setCameraDevice } as any;
  expect(canSwapCamera(stream, controller)).toBe(true);
  expect(await swapCameraFacing(stream, controller)).toBe(true);
  expect(setCameraDevice).toHaveBeenCalledWith("back");
});
it("uses facing mode constraints when the active camera can switch sides", async () => {
  const applyConstraints = vi.fn();
  const stream = { getVideoTracks: () => [{ getCapabilities: () => ({ facingMode: ["user", "environment"] }), getSettings: () => ({ facingMode: "environment" }), applyConstraints }] } as any;
  expect(await swapCameraFacing(stream)).toBe(true);
  expect(applyConstraints).toHaveBeenCalledWith({ facingMode: { exact: "user" } });
});
