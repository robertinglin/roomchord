import React, { useEffect, useRef, useState } from "react";
import type { MediaDeviceController, MediaDeviceState } from "@mtngg/sdk/browser/mediaDevices";
import { VideoStream } from "@shared/ui/CallMedia";
import { Button } from "@shared/ui/design";

export function CameraDeviceControls({ controller, state }: { controller?: MediaDeviceController; state: MediaDeviceState }) {
  const [previewOn, setPreviewOn] = useState(false);
  const [stream, setStream] = useState<MediaStream>();
  const [error, setError] = useState("");
  const preview = useRef<MediaStream | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    const stop = () => { preview.current?.getTracks().forEach((track) => track.stop()); preview.current = undefined; };
    stop();
    setStream(undefined);
    if (previewOn) {
      setError("");
      const devices = navigator.mediaDevices;
      if (!devices?.getUserMedia) setError("Camera preview is unavailable in this browser.");
      else void devices.getUserMedia({ audio: false, video: controller?.videoConstraints(true) ?? true }).then((captured) => {
        if (cancelled) { captured.getTracks().forEach((track) => track.stop()); return; }
        preview.current = captured;
        setStream(captured);
        void controller?.refresh();
      }).catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not start the camera. Check browser camera permission."); });
    }
    return () => { cancelled = true; stop(); };
  }, [controller, previewOn, state.selectedCameraDeviceId]);
  async function changeCamera(deviceId: string) {
    setError("");
    try { await controller?.setCameraDevice(deviceId || undefined); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not select the camera."); }
  }
  return <section aria-label="Camera settings" style={{ display: "grid", gap: 8 }}>
    <label>Camera device <select aria-label="Camera device" value={state.selectedCameraDeviceId || ""} onChange={(event) => { void changeCamera(event.target.value); }} disabled={!controller}><option value="">System default</option>{state.devices.filter((device) => device.kind === "videoinput").map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label || "Camera"}</option>)}</select></label>
    <Button onClick={() => setPreviewOn(!previewOn)}>{previewOn ? "Stop camera preview" : "Preview camera"}</Button>
    {stream ? <VideoStream label="Private camera preview" stream={stream} muted={true} style={{ width: "100%", maxHeight: 240, objectFit: "contain", background: "#111" }} /> : null}
    {state.fallback === "camera-missing" ? <p role="status">The selected camera is no longer available. The system default is selected.</p> : null}
    {error ? <p role="alert">{error}</p> : null}
  </section>;
}
