import React, { useEffect, useRef } from "react";
import * as stylex from "@stylexjs/stylex";
import { sectionShell } from "./sectionShell";
import { SidebarHead } from "./SidebarHead";
import { SearchInput } from "./SearchInput";
import type { DotTone } from "./StatusDot";
import { MOBILE_QUERY, useIsMobile } from "../useIsMobile";

/**
 * Full left column, composed entirely of atoms. Owns only the column shell
 * (flex column + surface bg + right border) and the scroll body padding.
 *
 * Optional header slots let the live app inject the MtnHome launch-home
 * button, a role-gated manage button, and a mobile close button; when all
 * are omitted the demo head (Wordmark + status + ConnPill) is used.
 */
export function Sidebar({
  appName,
  statusLabel,
  tone,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  showSearch = true,
  showPill = true,
  homeButton,
  manageButton,
  closeButton,
  open,
  onClose,
  groups,
  user,
}: {
  appName: string;
  statusLabel: string;
  tone: DotTone;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  showSearch?: boolean;
  showPill?: boolean;
  homeButton?: React.ReactNode;
  manageButton?: React.ReactNode;
  closeButton?: React.ReactNode;
  open?: boolean;
  onClose?: () => void;
  groups: React.ReactNode;
  user: React.ReactNode;
}) {
  const isMobile = useIsMobile();
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isMobile || !open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    const sidebar = sidebarRef.current;
    const frame = requestAnimationFrame(() => {
      sidebar?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex="0"]')?.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (window.matchMedia(MOBILE_QUERY).matches && (sidebar?.contains(document.activeElement) || document.activeElement === document.body)) {
        previous?.focus({ preventScroll: true });
      }
    };
  }, [isMobile, open]);

  function handleDrawerKeys(event: React.KeyboardEvent<HTMLElement>) {
    if (!isMobile || !open || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target) || target.closest('[role="dialog"]') !== event.currentTarget) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onClose?.();
    }
    if (event.key !== "Tab") return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]'))
      .filter((element) => element.getClientRects().length > 0 && !element.closest('[inert]'));
    const next = event.shiftKey ? controls[controls.length - 1] : controls[0];
    const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
    if (next && (document.activeElement === boundary || document.activeElement === event.currentTarget)) {
      event.preventDefault();
      next.focus();
    }
  }

  const sidebar = stylex.props(sectionShell.sidebar, open && sectionShell.sidebarOpen);
  const scroll = stylex.props(sectionShell.sidebarScroll);
  return (
    <aside
      ref={sidebarRef}
      id="mosh-navigation"
      className={sidebar.className}
      style={sidebar.style}
      aria-label="Room navigation"
      role={isMobile ? "dialog" : undefined}
      aria-modal={isMobile && open ? true : undefined}
      inert={isMobile && !open ? true : undefined}
      onKeyDown={handleDrawerKeys}
    >
      <SidebarHead
        appName={appName}
        statusLabel={statusLabel}
        tone={tone}
        showPill={showPill}
        homeButton={homeButton}
        manageButton={manageButton}
        closeButton={closeButton}
      />
      {showSearch && (
        <div className={scroll.className} style={scroll.style}>
          <SearchInput
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange?.(e.target.value)}
          />
          {groups}
        </div>
      )}
      {!showSearch && <div className={scroll.className} style={scroll.style}>{groups}</div>}
      {user}
    </aside>
  );
}

export default Sidebar;
