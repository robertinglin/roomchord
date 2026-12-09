/** Long enough for the browser to start reading the blob after a synthetic click. */
export const DOWNLOAD_URL_LIFETIME_MS = 60_000;

/**
 * Save a blob through a temporary link. Revoking the object URL right after click() can cancel
 * the download in some browsers, because the click only queues navigation. Revoke it later instead.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  try { anchor.click(); }
  finally { setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS); }
}
