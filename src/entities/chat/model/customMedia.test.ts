import { describe, expect, it } from "vitest";
import { customEmojiSegments, customMediaItems, customMediaRef, emojiNameFromFile, validateCustomMediaUpload } from "./customMedia";

const record = (id: string, name: string, mediaType = "emoji", extra = {}) => ({ id, name, mediaType, scopeType: "room", scopeId: "room", reference: { kind: "files-v2", id: `file-${id}` }, render: { mode: "image" }, ...extra });

describe("custom media", () => {
  it("keeps live room emoji, stickers and sounds only", () => {
    const items = customMediaItems([
      record("m2", "wave", "sticker"),
      record("m1", "party"),
      record("m3", "gone", "emoji", { removedAt: 5 }),
      record("m4", "voice", "voice"),
      record("m5", "other", "emoji", { scopeType: "channel", scopeId: "general" })
    ]);
    expect(items.map((item) => [item.id, item.mediaType, item.fileId])).toEqual([["m1", "emoji", "file-m1"], ["m4", "voice", "file-m4"], ["m2", "sticker", "file-m2"]]);
    expect(customMediaRef(items[2])).toEqual({ mediaId: "m2", scopeType: "room", scopeId: "room", mediaType: "sticker" });
  });

  it("finds :name: tokens for known emoji only", () => {
    const [party] = customMediaItems([record("m1", "party")]);
    const segments = customEmojiSegments("hi :party: and :nope: ok", new Map([["party", party]]));
    expect(segments.map((part) => part.emoji ? `<${part.emoji.name}>` : part.text).join("")).toBe("hi <party> and :nope: ok");
  });

  it("validates uploads", () => {
    const png = new File([new Uint8Array(10)], "Party Parrot!.png", { type: "image/png" });
    expect(emojiNameFromFile(png.name)).toBe("party_parrot");
    expect(validateCustomMediaUpload(png, "emoji", "party_parrot", [])).toBeUndefined();
    expect(validateCustomMediaUpload(png, "emoji", "Bad Name", [])).toMatch(/lowercase/);
    expect(validateCustomMediaUpload(new File(["x"], "a.svg", { type: "image/svg+xml" }), "emoji", "ok", [])).toMatch(/PNG/);
    expect(validateCustomMediaUpload(png, "emoji", "party", customMediaItems([record("m1", "party")]))).toMatch(/already/);
    expect(validateCustomMediaUpload(new File([new Uint8Array(300 * 1024)], "a.png", { type: "image/png" }), "emoji", "big", [])).toMatch(/256 KB/);
  });
});
