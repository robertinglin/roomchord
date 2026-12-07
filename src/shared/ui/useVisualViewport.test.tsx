import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useVisualViewport } from "./useVisualViewport";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.documentElement.style.removeProperty("--mosh-viewport-height");
  document.documentElement.style.removeProperty("--mosh-viewport-top");
});

describe("useVisualViewport", () => {
  it("resizes above the keyboard, follows viewport panning, and restores previous styles", () => {
    vi.useFakeTimers();
    const viewport = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", viewport);
    document.documentElement.style.setProperty("--mosh-viewport-height", "100dvh");
    const { unmount } = renderHook(useVisualViewport);
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-height")).toBe("844px");

    act(() => {
      viewport.height = 360;
      viewport.offsetTop = 42;
      viewport.dispatchEvent(new Event("resize"));
      viewport.dispatchEvent(new Event("scroll"));
      vi.runAllTimers();
    });
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-height")).toBe("360px");
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-top")).toBe("42px");

    unmount();
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-height")).toBe("100dvh");
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-top")).toBe("");
  });

  it("preserves the layout during pinch zoom and updates after zoom is reset", () => {
    vi.useFakeTimers();
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", viewport);
    const { unmount } = renderHook(useVisualViewport);
    act(() => {
      viewport.scale = 2;
      viewport.height = 400;
      viewport.offsetTop = 100;
      viewport.dispatchEvent(new Event("resize"));
      vi.runAllTimers();
    });
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-height")).toBe("800px");
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-top")).toBe("0px");
    act(() => {
      viewport.scale = 1;
      viewport.height = 700;
      viewport.offsetTop = 0;
      viewport.dispatchEvent(new Event("resize"));
      vi.runAllTimers();
    });
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-height")).toBe("700px");
    unmount();
  });

  it("uses the window height when VisualViewport is unavailable", () => {
    vi.stubGlobal("visualViewport", undefined);
    const { unmount } = renderHook(useVisualViewport);
    expect(document.documentElement.style.getPropertyValue("--mosh-viewport-height")).toBe(`${window.innerHeight}px`);
    unmount();
  });
});
