import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Room } from "@mtngg/sdk/client";
import type { FilesPublicRecord } from "@mtngg/sdk/browser";
import type { Mosh } from "../../../../types";
import { friendlyError } from "@shared/lib/friendlyError";

// Custom emoji and stickers are room-wide: everyone in the room can use them,
// members can add them, and the files stay end-to-end encrypted in the room.
export const CUSTOM_MEDIA_SCOPE = { scopeType: "room", scopeId: "room" } as const;

export type CustomMediaKind = "emoji" | "sticker" | "voice";

export type CustomMediaItem = {
  id: string;
  name: string;
  mediaType: CustomMediaKind;
  fileId: string;
  altText?: string;
  width?: number;
  height?: number;
  createdBy?: string;
};

export type CustomMediaRef = { mediaId: string; scopeType: string; scopeId: string; mediaType: "emoji" | "sticker" | "gif" | "voice" };

type RawMedia = {
  id?: string;
  name?: string;
  mediaType?: string;
  scopeType?: string;
  scopeId?: string;
  removedAt?: number | null;
  createdBy?: string;
  reference?: { kind?: string; id?: string };
  render?: { altText?: string; dimensions?: { width?: number; height?: number } };
};

export const CUSTOM_EMOJI_NAME = /^[a-z0-9_]{2,32}$/;
export const MAX_EMOJI_BYTES = 256 * 1024;
export const MAX_STICKER_BYTES = 512 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/gif", "image/webp", "image/jpeg"];
export const MAX_SOUND_BYTES = 1024 * 1024;
const ACCEPTED_SOUND_TYPES = ["audio/mpeg", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm", "audio/mp4", "audio/aac", "audio/flac"];

export function customMediaItems(records: RawMedia[]): CustomMediaItem[] {
  return records
    .filter((record) => !record.removedAt && record.id && record.name && record.reference?.kind === "files-v2" && record.reference.id
      && (record.mediaType === "emoji" || record.mediaType === "sticker" || record.mediaType === "voice")
      && record.scopeType === CUSTOM_MEDIA_SCOPE.scopeType && record.scopeId === CUSTOM_MEDIA_SCOPE.scopeId)
    .map((record) => ({
      id: record.id as string,
      name: record.name as string,
      mediaType: record.mediaType as CustomMediaKind,
      fileId: record.reference!.id as string,
      altText: record.render?.altText,
      width: record.render?.dimensions?.width,
      height: record.render?.dimensions?.height,
      createdBy: record.createdBy
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function validateCustomMediaUpload(file: File, kind: CustomMediaKind, name: string, existing: CustomMediaItem[]): string | undefined {
  if (kind === "voice") {
    if (!ACCEPTED_SOUND_TYPES.includes(file.type)) return "Use an MP3, OGG, WAV, WebM, M4A or FLAC sound.";
    if (file.size > MAX_SOUND_BYTES) return "Sounds can be at most 1 MB (a few seconds).";
    if (!name.trim()) return "Give the sound a name.";
    if (existing.some((item) => item.mediaType === "voice" && item.name.toLowerCase() === name.trim().toLowerCase())) return `There is already a sound called ${name.trim()}.`;
    return undefined;
  }
  if (!ACCEPTED_TYPES.includes(file.type)) return "Use a PNG, GIF, WebP or JPEG image.";
  const max = kind === "emoji" ? MAX_EMOJI_BYTES : MAX_STICKER_BYTES;
  if (file.size > max) return `${kind === "emoji" ? "Emoji" : "Stickers"} can be at most ${Math.round(max / 1024)} KB.`;
  if (kind === "emoji" && !CUSTOM_EMOJI_NAME.test(name)) return "Emoji names use 2–32 lowercase letters, numbers or underscores.";
  if (kind === "sticker" && !name.trim()) return "Give the sticker a name.";
  if (existing.some((item) => item.mediaType === kind && item.name.toLowerCase() === name.trim().toLowerCase())) return `There is already ${kind === "emoji" ? "an emoji" : "a sticker"} called ${name.trim()}.`;
  return undefined;
}

export function emojiNameFromFile(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "emoji";
}

async function imageDimensions(file: File): Promise<{ width: number; height: number } | undefined> {
  if (typeof createImageBitmap !== "function") return undefined;
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close?.();
    return size;
  } catch {
    return undefined;
  }
}

// Decrypted image URLs are shared across every message that shows the same emoji.
const urlCache = new Map<string, Promise<string>>();

export function useCustomMedia(live: Room<Mosh>) {
  const records = (live.state as unknown as { media?: Record<string, RawMedia> }).media;
  const items = useMemo(() => customMediaItems(Object.values(records || {})), [records]);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const byEmojiName = useMemo(() => new Map(items.filter((item) => item.mediaType === "emoji").map((item) => [item.name, item])), [items]);
  const available = Boolean((live as unknown as { customMedia?: unknown }).customMedia) && Boolean(live.files);

  const imageUrl = useCallback((item: CustomMediaItem): Promise<string> => {
    let url = urlCache.get(item.fileId);
    if (!url) {
      const file = (live.state.files as Record<string, unknown> | undefined)?.[item.fileId];
      url = (file
        ? live.files.download(file as FilesPublicRecord).then((result) => URL.createObjectURL(result.blob))
        : Promise.reject(new Error("The image for this emoji is not available yet.")));
      urlCache.set(item.fileId, url);
      url.catch(() => urlCache.delete(item.fileId));
    }
    return url;
  }, [live.files, live.state.files]);

  const upload = useCallback(async (input: { file: File; kind: CustomMediaKind; name: string }) => {
    const client = (live as unknown as { customMedia?: { upload(input: Record<string, unknown>): Promise<unknown> } }).customMedia;
    if (!client) throw new Error("Custom emoji aren't available in this room.");
    const problem = validateCustomMediaUpload(input.file, input.kind, input.name, items);
    if (problem) throw new Error(problem);
    const dimensions = input.kind === "voice" ? undefined : await imageDimensions(input.file);
    const name = input.kind === "emoji" ? input.name : input.name.trim();
    try {
      await client.upload({
        file: input.file,
        title: name,
        ...CUSTOM_MEDIA_SCOPE,
        mediaType: input.kind,
        name,
        render: { mode: input.kind === "voice" ? "audio" : "image", altText: input.kind === "emoji" ? `:${name}:` : name, ...(dimensions ? { dimensions } : {}) }
      });
    } catch (error) {
      throw new Error(friendlyError(error, `The ${input.kind} could not be added. Try again.`));
    }
  }, [items, live]);

  const remove = useCallback(async (item: CustomMediaItem) => {
    const client = (live as unknown as { customMedia?: { remove(id: string): Promise<unknown> } }).customMedia;
    if (!client) return;
    await client.remove(item.id);
  }, [live]);

  return { available, items, byId, byEmojiName, imageUrl, upload, remove };
}

export type CustomMediaApi = ReturnType<typeof useCustomMedia>;

export function customMediaRef(item: CustomMediaItem): CustomMediaRef {
  return { mediaId: item.id, ...CUSTOM_MEDIA_SCOPE, mediaType: item.mediaType };
}

/** Resolves a decrypted object URL for a custom emoji or sticker image. */
export function useCustomMediaUrl(api: Pick<CustomMediaApi, "imageUrl"> | undefined, item: CustomMediaItem | undefined) {
  const [url, setUrl] = useState<string>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    if (!api || !item) { setUrl(undefined); return; }
    api.imageUrl(item).then((value) => { if (mounted.current) setUrl(value); }).catch(() => undefined);
    return () => { mounted.current = false; };
  }, [api, item]);
  return url;
}

/** Room custom emoji/stickers for components deep in the feed; undefined outside a room. */
export const CustomMediaContext = createContext<CustomMediaApi | undefined>(undefined);
export function useCustomMediaContext() { return useContext(CustomMediaContext); }

/** Splits text on :name: tokens that match a room custom emoji. */
export function customEmojiSegments(text: string, byName: Map<string, CustomMediaItem>): Array<{ text: string; emoji?: CustomMediaItem }> {
  if (!byName.size || !text.includes(":")) return [{ text }];
  const out: Array<{ text: string; emoji?: CustomMediaItem }> = [];
  let last = 0;
  for (const match of text.matchAll(/:([a-z0-9_]{2,32}):/g)) {
    const emoji = byName.get(match[1]);
    if (!emoji || match.index === undefined) continue;
    if (match.index > last) out.push({ text: text.slice(last, match.index) });
    out.push({ text: match[0], emoji });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}
