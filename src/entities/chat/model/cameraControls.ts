import type { MediaDeviceController } from "@mtngg/sdk/browser/mediaDevices";

export function swappableCameraTrack(stream?: MediaStream): MediaStreamTrack | undefined {
  return stream?.getVideoTracks().find((track) => {
    const modes = track.getCapabilities?.().facingMode;
    return modes?.includes("user") && modes.includes("environment");
  });
}

export function canSwapCamera(stream?: MediaStream, controller?: MediaDeviceController): boolean {
  return Boolean(stream?.getVideoTracks().length && (swappableCameraTrack(stream) || (controller?.state().devices.filter((device) => device.kind === "videoinput").length || 0) > 1));
}

export async function swapCameraFacing(stream?: MediaStream, controller?: MediaDeviceController): Promise<boolean> {
  const track = swappableCameraTrack(stream);
  if (track) {
    const current = track.getSettings?.().facingMode;
    await track.applyConstraints({ facingMode: { exact: current === "environment" ? "user" : "environment" } });
    return true;
  }
  const state = controller?.state();
  const devices = state?.devices.filter((device) => device.kind === "videoinput") || [];
  if (!stream?.getVideoTracks().length || !controller || devices.length < 2) return false;
  const currentId = state?.selectedCameraDeviceId || stream.getVideoTracks()[0].getSettings?.().deviceId;
  const index = devices.findIndex((device) => device.deviceId === currentId);
  await controller.setCameraDevice(devices[(Math.max(0, index) + 1) % devices.length].deviceId);
  return true;
}
