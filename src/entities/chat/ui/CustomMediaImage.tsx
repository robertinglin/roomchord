import React from "react";
import { useCustomMediaContext, useCustomMediaUrl, type CustomMediaItem } from "@entities/chat/model/customMedia";

/** A decrypted room emoji or sticker. Shows the :name: text until the image is ready. */
export function CustomMediaImage({ item, size = "emoji" }: { item: CustomMediaItem; size?: "emoji" | "sticker" | "tile" }) {
  const api = useCustomMediaContext();
  const url = useCustomMediaUrl(api, item);
  const label = item.mediaType === "emoji" ? `:${item.name}:` : item.name;
  if (!url) return <span className={`custom-media custom-media-${size} custom-media-loading`} aria-label={label} title={label}>{size === "emoji" ? label : null}</span>;
  return <img className={`custom-media custom-media-${size}`} src={url} alt={item.altText || label} title={label} draggable={false} />;
}
