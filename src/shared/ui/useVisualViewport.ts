import { useEffect } from "react";

/** Keep the app and its portals inside the visible area above a software keyboard. */
export function useVisualViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const properties = ["--mosh-viewport-height", "--mosh-viewport-top"] as const;
    const previous = properties.map((property) => root.style.getPropertyValue(property));
    let frame = 0;

    function update() {
      frame = 0;
      // Pinch zoom must magnify the existing layout, not resize it under the user.
      if (viewport && Math.abs(viewport.scale - 1) > 0.01) return;
      root.style.setProperty(properties[0], `${viewport?.height ?? window.innerHeight}px`);
      root.style.setProperty(properties[1], `${Math.max(0, viewport?.offsetTop ?? 0)}px`);
    }

    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    update();
    viewport?.addEventListener("resize", scheduleUpdate);
    viewport?.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", scheduleUpdate);
      viewport?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      properties.forEach((property, index) => {
        if (previous[index]) root.style.setProperty(property, previous[index]);
        else root.style.removeProperty(property);
      });
    };
  }, []);
}
