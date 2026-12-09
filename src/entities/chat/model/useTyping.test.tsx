import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useTyping } from "./useTyping";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it("throttles a burst to one claim and releases on idle, scope changes and disconnect", () => {
  vi.useFakeTimers();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const release = vi.fn();
  const media = { getEphemeralTokens: () => [], subscribeEphemeralTokens: () => () => undefined, claimEphemeralToken: vi.fn(() => ({ release })) };
  const live = { status: "connected", actor: { memberId: "alice" }, media } as any;
  const { result, rerender, unmount } = renderHook(({ scope }) => useTyping(live, scope), { initialProps: { scope: "channel:one" } });
  act(() => { for (let index = 0; index < 100; index++) result.current.setTyping(true); });
  expect(media.claimEphemeralToken).toHaveBeenCalledTimes(1);
  act(() => vi.advanceTimersByTime(5000));
  expect(release).toHaveBeenCalledTimes(1);
  act(() => result.current.setTyping(true));
  rerender({ scope: "direct.thread:private" });
  expect(release).toHaveBeenCalledTimes(2);
  act(() => result.current.setTyping(true));
  live.status = "connecting"; rerender({ scope: "direct.thread:private" });
  expect(release).toHaveBeenCalledTimes(3);
  act(() => result.current.setTyping(true));
  expect(media.claimEphemeralToken).toHaveBeenCalledTimes(3);
  unmount();
});

it("renews the claim, throttled, while the user keeps typing past the TTL", () => {
  vi.useFakeTimers();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const release = vi.fn(), update = vi.fn();
  const media = { getEphemeralTokens: () => [], subscribeEphemeralTokens: () => () => undefined, claimEphemeralToken: vi.fn(() => ({ release, update })) };
  const live = { status: "connected", actor: { memberId: "alice" }, media } as any;
  const { result, unmount } = renderHook(() => useTyping(live, "channel:one"));
  // One keystroke every 500ms for 12 seconds.
  for (let elapsed = 0; elapsed < 12_000; elapsed += 500) {
    act(() => result.current.setTyping(true));
    act(() => vi.advanceTimersByTime(500));
  }
  expect(media.claimEphemeralToken).toHaveBeenCalledTimes(1);
  expect(release).not.toHaveBeenCalled();
  expect(update.mock.calls.length).toBeGreaterThanOrEqual(3);
  expect(update.mock.calls.length).toBeLessThanOrEqual(4);
  unmount();
});

it("aggregates authorized typists by member and hides other scopes, ignored members and expired claims", () => {
  const now = Date.now();
  const token = (ownerId: string, scope = "thread:one", expiresAt = now + 8000) => ({ id: Math.random().toString(), kind: "chat.typing", ownerId, ownerName: ownerId, scope, updatedAt: now, expiresAt });
  const media = { getEphemeralTokens: () => [token("bob"), token("bob"), token("alice"), token("carol"), token("hidden", "thread:two"), token("old", "thread:one", now - 1)] };
  const live = { status: "connected", actor: { memberId: "alice" }, media } as any;
  const { result } = renderHook(() => useTyping(live, "thread:one", ["carol"]));
  expect(result.current.names).toEqual(["bob"]);
});
