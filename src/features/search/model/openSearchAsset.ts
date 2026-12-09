import type { Room } from "@mtngg/sdk/client";
import type { Mosh } from "../../../../types";
import type { FilesPublicRecord } from "@mtngg/sdk/browser/filesV2Service";
import { downloadBlob as saveBlob } from "@shared/lib/downloadBlob";


/** Result metadata never authorizes a URL or a download. The current host does. */
export async function openSearchAsset(live: Room<Mosh>, result: Record<string, unknown>) {
  const id = String(result.fileId || result.id || "");
  const state = live.state as unknown as Record<string, any>;
  const files = Object.values(state.files || {}) as Record<string, any>[];
  const file = files.find(item => item.fileId === id || item.id === id);
  if (file) {
    if (file.removedAt || file.revokedAt) throw new Error("This file is no longer shared with you.");
    const downloaded = await live.files.download(file as FilesPublicRecord);
    saveBlob(downloaded.blob, downloaded.fileName || downloaded.title || id); return;
  }
  const attachments = Object.values(state.attachments || {}) as Record<string, any>[];
  const attachment = attachments.find(item => item.id === result.id || item.assetId === result.assetId && typeof item.assetId === "string");
  if (!attachment || attachment.removedAt || !attachment.assetId || !live.driveManagement) throw new Error("This file is no longer available through an authenticated attachment.");
  const resolved = await live.driveManagement.fetchRoomAsset({ assetId: attachment.assetId, asset: attachment as never });
  if ("blob" in resolved) saveBlob(resolved.blob, resolved.fileName || resolved.title);
  else window.open(resolved.url, "_blank", "noopener,noreferrer");
}
