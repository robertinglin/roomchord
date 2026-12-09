import { afterEach, expect, it, vi } from "vitest";
import { DOWNLOAD_URL_LIFETIME_MS, downloadBlob } from "./downloadBlob";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it("keeps the object URL alive after the click and revokes it later", () => {
  vi.useFakeTimers();
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:download");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  downloadBlob(new Blob(["x"]), "file.txt");
  expect(click).toHaveBeenCalledTimes(1);
  expect(revoke).not.toHaveBeenCalled();
  vi.advanceTimersByTime(DOWNLOAD_URL_LIFETIME_MS);
  expect(revoke).toHaveBeenCalledWith("blob:download");
});
