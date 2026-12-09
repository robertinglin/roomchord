import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("./callQuality", () => ({ readCallQuality: vi.fn() }));
import { readCallQuality } from "./callQuality";
import { useCallQuality } from "./useCallQuality";

afterEach(() => { vi.restoreAllMocks(); });

it("does not show the previous call's quality when a new call starts", async () => {
  const read = vi.mocked(readCallQuality);
  read.mockResolvedValue({ status: "poor", message: "Poor connection" } as any);
  const peers = () => [];
  const { result, rerender } = renderHook(({ active, key }) => useCallQuality(active, peers, key), { initialProps: { active: true, key: "call-1" } });
  await waitFor(() => expect(result.current.status).toBe("poor"));
  let resolveNext: (value: any) => void = () => undefined;
  read.mockReturnValueOnce(new Promise((resolve) => { resolveNext = resolve; }));
  rerender({ active: true, key: "call-2" });
  expect(result.current.status).toBe("checking");
  await act(async () => { resolveNext({ status: "good", message: "Good connection" }); });
  expect(result.current.status).toBe("good");
  rerender({ active: false, key: "call-2" });
  expect(result.current.status).toBe("checking");
});
