import { describe, expect, it, vi } from "vitest";
import { openSearchAsset } from "./openSearchAsset";

describe("search file access", () => {
  it("downloads only the current authenticated file record and ignores a result URL", async () => {
    const record = { id: "f", fileId: "f", scopeType: "channel", scopeId: "general", encryptedManifest: "current" };
    const download = vi.fn().mockResolvedValue({ blob: new Blob(["verified"]), fileName: "plan.txt" });
    const live = { state: { files: { f: record } }, files: { download } } as any;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:verified"), revokeObjectURL: vi.fn() }));
    await openSearchAsset(live, { id: "f", fileId: "f", url: "https://untrusted.test/file", encryptedManifest: "stale" });
    expect(download).toHaveBeenCalledWith(record); expect(click).toHaveBeenCalled(); click.mockRestore();
  });
  it("does not open removed or missing files and sends Drive assets to their authoritative resolver", async () => {
    const live = { state: { files: {}, attachments: { a: { id: "a", assetId: "asset", title: "Notes" } } }, files: { download: vi.fn() },
      driveManagement: { fetchRoomAsset: vi.fn().mockResolvedValue({ url: "https://provider.test/verified" }) } } as any;
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await expect(openSearchAsset(live, { fileId: "missing", url: "https://untrusted.test" })).rejects.toThrow("authenticated");
    await openSearchAsset(live, { id: "a", assetId: "asset", url: "https://untrusted.test" });
    expect(live.driveManagement.fetchRoomAsset).toHaveBeenCalledWith({ assetId: "asset", asset: live.state.attachments.a });
    expect(open).toHaveBeenCalledWith("https://provider.test/verified", "_blank", "noopener,noreferrer"); open.mockRestore();
  });
});
