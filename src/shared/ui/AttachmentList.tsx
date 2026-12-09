import React, { useEffect, useRef, useState } from "react";
import type { AttachmentPreviewLoader, AttachmentRecord, EncryptedFileRecord } from "@shared/model/attachments";
import { AudioWaveformPlayer } from "@shared/ui/AudioWaveformPlayer";

function useEncryptedPreview(file: EncryptedFileRecord, load: AttachmentPreviewLoader, enabled = true) {
  const [url, setUrl] = useState<string>();
  const [blob, setBlob] = useState<Blob>();
  const [failed, setFailed] = useState(false);
  const objectUrlRef = useRef<string | undefined>(undefined);
  const fileRef = useRef(file);
  const loadRef = useRef(load);
  fileRef.current = file;
  loadRef.current = load;
  const contentVersion = file.revision !== undefined
    ? `revision:${file.revision}`
    : `manifest:${file.manifestSha256 || "initial"}`;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let objectUrl: string | undefined;
    setUrl(undefined);
    setBlob(undefined);
    setFailed(false);
    void loadRef.current(fileRef.current).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      objectUrlRef.current = objectUrl;
      setBlob(blob);
      setUrl(objectUrl);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      if (objectUrl && objectUrlRef.current === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrlRef.current = undefined;
      }
    };
  }, [file.fileId, contentVersion, enabled]);

  function fail() {
    setFailed(true);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = undefined;
    setBlob(undefined);
    setUrl(undefined);
  }

  return { blob, failed, fail, url };
}

function EncryptedImagePreview({ file, load }: { file: EncryptedFileRecord; load: AttachmentPreviewLoader }) {
  const { failed, url } = useEncryptedPreview(file, load);
  if (failed) return <span className="attachment-preview-status">Preview unavailable</span>;
  if (!url) return <span className="attachment-preview-status" role="status">Loading preview…</span>;
  return <img className="attachment-preview" src={url} alt={`Preview of ${file.title || file.fileName || "image"}`} />;
}

function EncryptedAudioPreview({ file, load }: { file: EncryptedFileRecord; load: AttachmentPreviewLoader }) {
  const { blob, failed, fail, url } = useEncryptedPreview(file, load);
  if (failed) return <span className="attachment-preview-status" role="status">Playback unavailable</span>;
  if (!url) return <span className="attachment-preview-status" role="status">Loading audio…</span>;
  return <AudioWaveformPlayer src={url} label={file.title || file.fileName || "audio"} waveformSource={blob} onError={fail} />;
}

function EncryptedVideoPreview({ file, load }: { file: EncryptedFileRecord; load: AttachmentPreviewLoader }) {
  const [requested, setRequested] = useState(false);
  const { failed, fail, url } = useEncryptedPreview(file, load, requested);
  if (!requested) return <button type="button" onClick={() => setRequested(true)}>Load video {file.title || file.fileName || "attachment"}</button>;
  if (failed) return <span role="status">Video preview unavailable. Download the file to play it.</span>;
  if (!url) return <span role="status">Loading video…</span>;
  return <video controls playsInline preload="metadata" src={url} onError={fail} aria-label={file.title || file.fileName || "Video attachment"} style={{ maxWidth: "100%", maxHeight: 480 }} />;
}

function VisiblePreview({ children }: { children: React.ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (visible || !container.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: "160px" });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [visible]);
  return <div ref={container} style={{ minHeight: visible ? undefined : 40 }}>{visible ? children : <span>Media preview</span>}</div>;
}

export function AttachmentList({ attachments, files, onDownload, onOpenAttachment, onPreview }: { attachments: AttachmentRecord[]; files: EncryptedFileRecord[]; onDownload: (file: EncryptedFileRecord) => void; onOpenAttachment: (attachment: AttachmentRecord) => void; onPreview?: AttachmentPreviewLoader }) {
  if (attachments.length === 0 && files.length === 0) return null;
  return (
    <aside className="attachment-list" aria-label="Shared files">
      {files.map((file) => {
        const image = file.mimeType?.startsWith("image/") && onPreview;
        const audio = file.mimeType?.startsWith("audio/") && onPreview;
        const video = file.mimeType?.startsWith("video/") && onPreview;
        return (
          <div className={`attachment-card${image ? " attachment-card-image" : audio ? " attachment-card-audio" : ""}`} key={file.fileId}>
            {image ? <VisiblePreview><EncryptedImagePreview file={file} load={onPreview} /></VisiblePreview> : null}
            {audio ? <VisiblePreview><EncryptedAudioPreview file={file} load={onPreview} /></VisiblePreview> : null}
            {video ? <VisiblePreview><EncryptedVideoPreview file={file} load={onPreview} /></VisiblePreview> : null}
            <div className="attachment-card-details">
              <span className="attachment-card-icon" aria-hidden="true">↗</span>
              <span className="attachment-card-copy"><strong>{file.title || file.fileName || "File"}</strong><small>{file.mimeType || "File attachment"}</small></span>
              <button type="button" onClick={() => onDownload(file)}>Download</button>
            </div>
          </div>
        );
      })}
      {attachments.map((attachment) => (
        <button className="attachment-card" type="button" onClick={() => onOpenAttachment(attachment)} key={attachment.id}>
          <span className="attachment-card-icon" aria-hidden="true">↗</span>
          <span className="attachment-card-copy"><strong>{attachment.title}</strong><small>{attachment.provider || "Shared file"}</small></span>
          <span aria-hidden="true">Open</span>
        </button>
      ))}
    </aside>
  );
}
