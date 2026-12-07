import { useLayoutEffect, type KeyboardEvent, type RefObject } from "react";

/** Portaled menus must take focus out of a navigation drawer and return it on dismissal. */
export function useMenuFocus(
  open: boolean,
  menuRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useLayoutEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      const active = document.activeElement;
      if (active === document.body || active instanceof Element && active.closest("[data-mosh-menu]")) {
        previous?.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]')?.focus({ preventScroll: true });
  }, [open, menuRef]);

  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (!["Tab", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]'))
      .filter((item) => !item.hidden && getComputedStyle(item).display !== "none");
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLElement);
    const backwards = event.key === "ArrowUp" || event.key === "Tab" && event.shiftKey;
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (current + (backwards ? -1 : 1) + items.length) % items.length;
    event.preventDefault();
    event.stopPropagation();
    items[next].focus();
  };
}
