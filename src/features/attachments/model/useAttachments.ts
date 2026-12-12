import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FilesPublicRecord } from "@mtngg/sdk/browser";
import { friendlyError } from "@shared/lib/friendlyError";
import { DriveRoomUploadPartialError } from "@mtngg/sdk/file-picker";
import type { Room } from "@mtngg/sdk/client";
import type { Mosh } from "../../../../types";
import { attachmentScope, scopedRecords } from "@features/attachments/model/attachmentScope";
import { createDrivePickerAdapter } from "@features/attachments/model/drivePickerAdapter";
import type { DrivePickerAdapter } from "@shared/model/drivePickerAdapter";
import { createPendingAttachmentIds } from "@features/attachments/model/pendingAttachmentIds";
import type { AttachmentRecord, AttachmentTransferState, EncryptedFileRecord } from "@features/attachments/model/types";
import type { AdvancedPickerSelection, AttachmentPickerConfig } from "@shared/model/attachmentPicker";
import type { PendingAttachmentPreview } from "@shared/model/attachments";
import { draftScopeKey, readPrivateDraft, writePrivateDraft } from "@shared/lib/draftStorage";
import { downloadBlob } from "@shared/lib/downloadBlob";

type PendingAttachmentDraft = PendingAttachmentPreview & {
  scopeKey: string;
  uploadedId?: string;
  source:
    | { kind: "relay"; file: File }
    | { kind: "drive-upload"; file: File; connectionId?: string }
    | { kind: "drive-existing"; selection: Extract<AdvancedPickerSelection, { kind: "drive" }> };
};

type StoredAttachmentDraft = Omit<PendingAttachmentDraft, "source"> & {
  source: PendingAttachmentDraft["source"] | { kind: "relay" | "drive-upload"; bytes: string; name: string; type: string; lastModified: number; connectionId?: string };
};

async function storedDraft(draft: PendingAttachmentDraft): Promise<StoredAttachmentDraft> {
  if (draft.source.kind === "drive-existing") return draft;
  const file = draft.source.file;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  return { ...draft, source: { kind: draft.source.kind, bytes: btoa(binary), name: file.name, type: file.type, lastModified: file.lastModified, ...(draft.source.kind === "drive-upload" ? { connectionId: draft.source.connectionId } : {}) } };
}

function restoredDraft(draft: StoredAttachmentDraft): PendingAttachmentDraft {
  if (!("bytes" in draft.source)) return draft as PendingAttachmentDraft;
  const { bytes, name, type, lastModified, kind, connectionId } = draft.source;
  const file = new File([Uint8Array.from(atob(bytes), (character) => character.charCodeAt(0))], name, { type, lastModified });
  return { ...draft, source: kind === "relay" ? { kind, file } : { kind, file, connectionId } };
}

function errorMessage(error: unknown) {
  return friendlyError(error, "The file couldn't be sent. Try again.");
}

const UPLOAD_INACTIVITY_TIMEOUT_MS = 20_000;

async function withUploadInactivityTimeout<T>(controller: AbortController, upload: (signal: AbortSignal, keepAlive: () => void) => Promise<T>) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const aborted = new Promise<never>((_, reject) => {
    const rejectAbort = () => reject(controller.signal.reason instanceof Error ? controller.signal.reason : new DOMException("Upload cancelled.", "AbortError"));
    if (controller.signal.aborted) rejectAbort();
    else controller.signal.addEventListener("abort", rejectAbort, { once: true });
  });
  const keepAlive = () => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      controller.abort(new Error("Upload stopped because the connection is no longer responding. Try again."));
    }, UPLOAD_INACTIVITY_TIMEOUT_MS);
  };
  keepAlive();
  try {
    return await Promise.race([upload(controller.signal, keepAlive), aborted]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export function useAttachments(live: Room<Mosh>, input: { showingDm: boolean; channelId?: string; threadId?: string; commentThreadId?: string; committedDm?: boolean; roomName?: string }) {
  const scope = useMemo(() => attachmentScope(input), [input.channelId, input.showingDm, input.threadId, input.commentThreadId, input.committedDm]);
  const rawFiles = useMemo(() => scopedRecords(live.select.records("files") as unknown as EncryptedFileRecord[], scope), [live.select, live.state.files, scope]);
  const [fileMetadata, setFileMetadata] = useState<Record<string, { title: string; fileName: string; mimeType: string }>>({});
  const attachments = useMemo(() => scopedRecords(live.select.records("attachments") as unknown as AttachmentRecord[], scope), [live.select, live.state.attachments, scope]);
  const [transfer, setTransfer] = useState<AttachmentTransferState>({ phase: "idle" });
  const [, setPendingRevision] = useState(0);
  const pendingAttachmentIds = useRef(createPendingAttachmentIds());
  const activeUploadRef = useRef<{ controller: AbortController; draftId: string } | undefined>(undefined);
  const [pendingDrafts, setPendingDrafts] = useState<PendingAttachmentDraft[]>([]);
  const [fileTransfers, setFileTransfers] = useState<Record<string, Pick<PendingAttachmentPreview, "status" | "progress" | "error" | "canCancel">>>({});
  const currentScopeKey = scope ? JSON.stringify([live.actor.memberId, input.roomName || "", scope.scopeType, scope.scopeId]) : "";
  const draftsRef = useRef<PendingAttachmentDraft[]>([]);
  const restorations = useRef(new Map<string, Promise<void>>());
  const persistence = useRef(new Map<string, Promise<void>>());
  const uploads = useRef(new Map<string, Promise<string[]>>());
  const uploadedIds = useRef(new Map<string, string>());
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftStorageError, setDraftStorageError] = useState<string>();
  const storageKey = (key: string) => draftScopeKey(live.actor.memberId, input.roomName || "", `attachments:${key}`);

  function persistDrafts(key: string, values = draftsRef.current) {
    const captured = values.filter((draft) => draft.scopeKey === key);
    const ownerId = live.actor.memberId;
    const destination = storageKey(key);
    const work = (persistence.current.get(key) || Promise.resolve()).catch(() => undefined).then(async () => {
      try {
        const stored = await Promise.all(captured.map(storedDraft));
        await writePrivateDraft(ownerId, destination, stored.length ? stored : undefined);
        setDraftStorageError(undefined);
      } catch (cause) {
        setDraftStorageError(cause instanceof Error ? cause.message : "Attachments could not be saved on this device.");
      }
    });
    persistence.current.set(key, work);
    void work.finally(() => { if (persistence.current.get(key) === work) persistence.current.delete(key); });
    return work;
  }

  function updateDrafts(update: (current: PendingAttachmentDraft[]) => PendingAttachmentDraft[], key: string) {
    draftsRef.current = update(draftsRef.current);
    setPendingDrafts(draftsRef.current);
    void persistDrafts(key);
  }

  useEffect(() => {
    if (!currentScopeKey) { setDraftsLoading(false); return; }
    let active = true;
    setDraftsLoading(true);
    let restore = restorations.current.get(currentScopeKey);
    if (!restore) {
      restore = readPrivateDraft<StoredAttachmentDraft[]>(live.actor.memberId, storageKey(currentScopeKey)).then((stored) => {
        const restored = (stored || []).map(restoredDraft);
        for (const draft of restored) if (draft.uploadedId) uploadedIds.current.set(draft.id, draft.uploadedId);
        const existing = new Set(draftsRef.current.map((draft) => draft.id));
        draftsRef.current = [...draftsRef.current, ...restored.filter((draft) => draft.scopeKey === currentScopeKey && !existing.has(draft.id))];
        setPendingDrafts(draftsRef.current);
      }).catch((cause: unknown) => { setDraftStorageError(cause instanceof Error ? cause.message : "Could not restore attachments."); });
      restorations.current.set(currentScopeKey, restore);
    }
    void restore.finally(() => { if (active) setDraftsLoading(false); });
    return () => { active = false; };
  }, [currentScopeKey, input.roomName, live.actor.memberId]);

  useEffect(() => () => { activeUploadRef.current?.controller.abort(new DOMException("Upload interrupted. Retry when the conversation opens.", "AbortError")); }, []);
  const drivePickerAdapter = useMemo<DrivePickerAdapter | undefined>(
    () => live.driveManagement ? createDrivePickerAdapter(live.driveManagement) : undefined,
    [live.driveManagement]
  );

  useEffect(() => {
    if (typeof live.files.inspect !== "function" || rawFiles.length === 0) return;
    let active = true;
    const pending = rawFiles.filter((file) => !file.removedAt && !fileMetadata[file.fileId]).slice(-200);
    const entries: Array<readonly [string, { title: string; fileName: string; mimeType: string }] | undefined> = [];
    void Promise.all(Array.from({ length: Math.min(4, pending.length) }, async () => {
      while (active && pending.length) {
        const file = pending.shift()!;
      try {
        const metadata = await live.files.inspect(file as unknown as FilesPublicRecord);
        entries.push([file.fileId, { title: metadata.title, fileName: metadata.fileName, mimeType: metadata.mimeType }]);
      } catch {
        // The download action remains available when metadata is temporarily unavailable.
      }
      }
    })).then(() => {
      if (!active) return;
      const next = Object.fromEntries(entries.filter((entry) => entry !== undefined));
      setFileMetadata((current) => {
        const nextKeys = Object.keys(next);
        if (nextKeys.length === Object.keys(current).length && nextKeys.every((key) => (
          current[key]?.title === next[key].title
          && current[key]?.fileName === next[key].fileName
          && current[key]?.mimeType === next[key].mimeType
        ))) return current;
        return { ...current, ...next };
      });
    });
    return () => { active = false; };
  }, [live.files, rawFiles]);

  const files = useMemo(() => rawFiles.map((file) => ({ ...file, ...fileMetadata[file.fileId] })), [fileMetadata, rawFiles]);

  const queueDraft = useCallback((draft: Omit<PendingAttachmentDraft, "id" | "scopeKey">) => {
    if (!scope) return;
    updateDrafts((current) => [...current, { ...draft, id: crypto.randomUUID(), scopeKey: currentScopeKey }], currentScopeKey);
    setTransfer({ phase: "idle" });
  }, [currentScopeKey, scope]);

  const uploadFile = useCallback(async (file: File) => {
    queueDraft({ name: file.name, mimeType: file.type || "application/octet-stream", destination: "relay", source: { kind: "relay", file } });
  }, [queueDraft]);

  const consumePendingAttachmentIds = useCallback(() => {
    const ids = pendingAttachmentIds.current.take(currentScopeKey);
    setPendingRevision((revision) => revision + 1);
    return ids;
  }, [currentScopeKey]);

  const uploadLocalToDrive = useCallback(async (file: File, selectedConnectionId?: string) => {
    if (!scope || !drivePickerAdapter || !input.roomName) throw new Error("Google Drive room sharing is unavailable for this scope.");
    const connections = await drivePickerAdapter.listConnections();
    const connection = connections.find((item) => item.connectionId === selectedConnectionId) || (selectedConnectionId ? undefined : connections[0]);
    if (!connection) throw new Error("No eligible Google Drive account is connected.");
    const uploaded = await drivePickerAdapter.uploadLocalFile({
      connectionId: connection.connectionId,
      roomId: input.roomName,
      file,
      mimeType: file.type || "application/octet-stream"
    });
    let asset;
    try {
      asset = await drivePickerAdapter.shareToRoom(connection.connectionId, {
        id: uploaded.file.id,
        name: uploaded.file.name,
        mimeType: uploaded.file.mimeType,
        size: uploaded.file.size,
        isFolder: false
      }, scope);
    } catch (error) {
      let cleanupFailed = false;
      try { await drivePickerAdapter.remove(connection.connectionId, uploaded.file.id); } catch { cleanupFailed = true; }
      throw new DriveRoomUploadPartialError(
        cleanupFailed ? "Google Drive sharing failed, and the uploaded file could not be removed." : "Google Drive sharing failed. The uploaded file was removed.",
        uploaded.file.id,
        cleanupFailed,
        { cause: error }
      );
    }
    return asset;
  }, [drivePickerAdapter, input.roomName, scope]);

  const shareToGoogleDrive = useCallback(async (file: File) => {
    queueDraft({ name: file.name, mimeType: file.type || "application/octet-stream", destination: "google-drive", source: { kind: "drive-upload", file } });
  }, [queueDraft]);

  const shareAdvancedSelection = useCallback(async (selection: AdvancedPickerSelection) => {
    if (selection.kind === "local") {
      queueDraft({ name: selection.file.name, mimeType: selection.file.type || "application/octet-stream", destination: "relay", source: { kind: "relay", file: selection.file } });
      return;
    }
    queueDraft({ name: selection.file.name, mimeType: selection.file.mimeType, destination: "google-drive", source: { kind: "drive-existing", selection } });
  }, [queueDraft]);

  const attachAdvancedLocalFile = useCallback(async (file: File) => {
    await uploadFile(file);
  }, [uploadFile]);

  const uploadAdvancedLocalToDrive = useCallback(async (file: File, connectionId: string) => {
    queueDraft({ name: file.name, mimeType: file.type || "application/octet-stream", destination: "google-drive", source: { kind: "drive-upload", file, connectionId } });
  }, [queueDraft]);

  const advancedPicker = useMemo<AttachmentPickerConfig | undefined>(() => {
    // Keep the ordinary encrypted picker available when Drive is not exposed;
    // the advanced surface must never intercept a local file and then fail
    // because its authoritative Drive host is absent.
    if (!drivePickerAdapter) return undefined;
    return {
      adapter: drivePickerAdapter,
      onSelect: shareAdvancedSelection,
      onLocalFile: attachAdvancedLocalFile,
      onLocalDriveUpload: uploadAdvancedLocalToDrive,
      roomName: input.roomName,
      scopeId: scope?.scopeId,
      scopeType: scope?.scopeType
    };
  }, [attachAdvancedLocalFile, drivePickerAdapter, input.roomName, scope?.scopeId, scope?.scopeType, shareAdvancedSelection, uploadAdvancedLocalToDrive]);

  const pendingAttachments = useMemo<PendingAttachmentPreview[]>(
    () => pendingDrafts.filter((draft) => draft.scopeKey === currentScopeKey).map(({ id, name, mimeType, destination, uploadedId }) => ({ id, name, mimeType, destination, status: uploadedId ? "uploaded" : "queued", ...fileTransfers[id] })),
    [currentScopeKey, pendingDrafts, fileTransfers]
  );

  const removePendingAttachment = useCallback((id: string) => {
    if (activeUploadRef.current?.draftId === id) {
      activeUploadRef.current.controller.abort(new DOMException("Upload cancelled.", "AbortError"));
      setTransfer({ phase: "idle" });
    }
    updateDrafts((current) => current.filter((draft) => draft.id !== id || draft.scopeKey !== currentScopeKey), currentScopeKey);
    uploadedIds.current.delete(id);
    setFileTransfers((current) => { const next = { ...current }; delete next[id]; return next; });
  }, [currentScopeKey]);

  const clearPendingAttachments = useCallback(() => {
    const cleared = draftsRef.current.filter((draft) => draft.scopeKey === currentScopeKey).map((draft) => draft.id);
    for (const id of cleared) uploadedIds.current.delete(id);
    setFileTransfers((current) => { const next = { ...current }; cleared.forEach((id) => { delete next[id]; }); return next; });
    updateDrafts((current) => current.filter((draft) => draft.scopeKey !== currentScopeKey), currentScopeKey);
    pendingAttachmentIds.current.take(currentScopeKey);
  }, [currentScopeKey]);

  const publishPendingAttachments = useCallback(async () => {
    if (!scope) return [];
    const existing = uploads.current.get(currentScopeKey);
    if (existing) return existing;
    const operation = (async () => {
    await restorations.current.get(currentScopeKey);
    const drafts = draftsRef.current.filter((draft) => draft.scopeKey === currentScopeKey);
    const attachmentIds: string[] = [];
    let activeDraft: PendingAttachmentDraft | undefined;
    const progress = (draft: PendingAttachmentDraft, value: Pick<PendingAttachmentPreview, "status" | "progress" | "error" | "canCancel">) => setFileTransfers((current) => ({ ...current, [draft.id]: value }));
    const remember = async (draft: PendingAttachmentDraft, id: string) => {
      uploadedIds.current.set(draft.id, id);
      draftsRef.current = draftsRef.current.map((item) => item.id === draft.id ? { ...item, uploadedId: id } : item);
      setPendingDrafts(draftsRef.current);
      attachmentIds.push(id);
      progress(draft, { status: "uploaded", progress: 1, canCancel: false });
      await persistDrafts(currentScopeKey);
    };
    try {
      for (const draft of drafts) {
        activeDraft = draft;
        const uploadedId = uploadedIds.current.get(draft.id) || draft.uploadedId;
        if (uploadedId) { attachmentIds.push(uploadedId); progress(draft, { status: "uploaded", progress: 1, canCancel: false }); continue; }
        const source = draft.source;
        progress(draft, { status: "uploading", progress: 0, canCancel: source.kind === "relay" });
        if (source.kind === "relay") {
          setTransfer({ phase: "uploading", name: draft.name, progress: 0 });
          const controller = new AbortController();
          activeUploadRef.current = { controller, draftId: draft.id };
          const result = await withUploadInactivityTimeout(controller, (signal, keepAlive) => live.files.upload({
              file: source.file,
              title: draft.name,
              scopeType: scope.scopeType,
              scopeId: scope.scopeId,
              signal,
              onProgress: (progress) => {
                keepAlive();
                const fraction = progress.totalBytes ? Math.max(0, Math.min(1, progress.completedBytes / progress.totalBytes)) : 0;
                setTransfer((current) => ({ ...current, progress: fraction }));
                setFileTransfers((current) => ({ ...current, [draft.id]: { status: "uploading", progress: fraction, canCancel: true } }));
              }
            })).finally(() => {
              if (activeUploadRef.current?.controller === controller) activeUploadRef.current = undefined;
            });
          await remember(draft, result.record.fileId);
          continue;
        }
        setTransfer({ phase: "sharing", name: draft.name, progress: 0 });
        if (source.kind === "drive-upload") {
          const asset = await uploadLocalToDrive(source.file, source.connectionId);
          await remember(draft, asset.assetId);
          continue;
        }
        if (!drivePickerAdapter) throw new Error("Google Drive room sharing is unavailable for this scope.");
        const selection = source.selection;
        const asset = await drivePickerAdapter.shareToRoom(selection.connectionId, selection.file, scope);
        await remember(draft, asset.assetId);
      }
      for (const attachmentId of attachmentIds) pendingAttachmentIds.current.add(currentScopeKey, attachmentId);
      setPendingRevision((revision) => revision + 1);
      setTransfer({ phase: "idle" });
      return attachmentIds;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setTransfer({ phase: "idle" });
        if (activeDraft) progress(activeDraft, { status: "failed", error: "Upload cancelled. The message has not been sent.", canCancel: false });
        throw Object.assign(new Error("Upload cancelled. The message has not been sent."), { code: "attachment", cause: error });
      }
      if (activeDraft) progress(activeDraft, { status: "failed", error: errorMessage(error), canCancel: false });
      setTransfer({ phase: "idle", error: errorMessage(error), ...(error instanceof DriveRoomUploadPartialError ? { recovery: { fileId: error.fileId, cleanupFailed: error.cleanupFailed } } : {}) });
      // The message operation has not started. The user can edit the draft or
      // remove the failed file while completed uploads remain reusable.
      throw Object.assign(new Error(errorMessage(error)), { code: "attachment", cause: error });
    }
    })();
    uploads.current.set(currentScopeKey, operation);
    try { return await operation; } finally { uploads.current.delete(currentScopeKey); }
  }, [currentScopeKey, drivePickerAdapter, live, pendingDrafts, scope, uploadLocalToDrive]);

  const downloadFile = useCallback(async (record: EncryptedFileRecord) => {
    setTransfer({ phase: "downloading", name: record.fileId });
    try {
      const result = await live.files.download(record as unknown as FilesPublicRecord);
      downloadBlob(result.blob, result.fileName || result.title || record.fileId);
      setTransfer({ phase: "idle" });
    } catch (error) {
      setTransfer({ phase: "idle", error: errorMessage(error) });
    }
  }, [live]);

  const previewFile = useCallback(async (record: EncryptedFileRecord) => {
    const result = await live.files.download(record as unknown as FilesPublicRecord);
    return result.blob;
  }, [live.files]);

  const openAttachment = useCallback(async (attachment: AttachmentRecord) => {
    if (attachment.assetId) {
      if (!live.driveManagement) {
        setTransfer({ phase: "idle", error: "Google Drive room asset access is unavailable." });
        return;
      }
      setTransfer({ phase: "downloading", name: attachment.title || attachment.assetId });
      try {
        const result = await live.driveManagement.fetchRoomAsset({ assetId: attachment.assetId, asset: attachment as never });
        if ("blob" in result) {
          downloadBlob(result.blob, result.fileName || result.title);
        } else {
          window.open(result.url, "_blank", "noopener,noreferrer");
        }
        setTransfer({ phase: "idle" });
      } catch (error) {
        setTransfer({ phase: "idle", error: errorMessage(error) });
      }
      return;
    }
    setTransfer({ phase: "idle", error: "Attachment access requires an authoritative Drive asset id." });
  }, [live]);

  const pendingAttachmentCount = pendingAttachments.length;
  return { advancedPicker, attachments, clearPendingAttachments, consumePendingAttachmentIds, downloadFile, draftStorageError, draftsLoading, drivePickerAdapter, files, openAttachment, pendingAttachmentCount, pendingAttachments, previewFile, publishPendingAttachments, removePendingAttachment, scope, shareToGoogleDrive, transfer, uploadFile };
}

export type AttachmentsRuntime = ReturnType<typeof useAttachments>;
