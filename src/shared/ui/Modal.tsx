import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import * as stylex from "@stylexjs/stylex";
import { Glyph } from "@shared/ui/design";
import { button, modal } from "@shared/ui/manage.styles";

export function Modal({
  open,
  onClose,
  icon,
  title,
  description,
  children,
  footer,
  wide,
  closeLabel = "Close dialog"
}: {
  open: boolean;
  onClose: () => void;
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Wider dialog for list-heavy tools such as the inbox. */
  wide?: boolean;
  /** Accessible name for the close button, e.g. "Close group DM dialog". */
  closeLabel?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const originalOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    document.body.style.overflow = "hidden";
    const input = dialogRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
    const initialFocus = window.matchMedia?.("(pointer: fine)").matches ? input || dialogRef.current : dialogRef.current;
    initialFocus?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = originalOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    // Skip controls that aren't rendered (collapsed <details>, display:none);
    // environments without layout report no boxes for anything.
    const hasLayout = event.currentTarget.getClientRects().length > 0;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'
    )).filter((element) => !hasLayout || element.getClientRects().length > 0)
      // Some selector engines return grouped-selector matches out of DOM order.
      .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === event.currentTarget)) {
      event.preventDefault();
      first?.focus();
    }
  }

  if (!open) return null;

  return createPortal(
    <div {...stylex.props(modal.scrim)} onMouseDown={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        {...stylex.props(modal.dialog, wide && modal.wide)}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <header {...stylex.props(modal.head)}>
          <div {...stylex.props(modal.mhIc)}>{icon}</div>
          <div {...stylex.props(modal.titleWrap)}>
            <h3 id={titleId} {...stylex.props(modal.title)}>{title}</h3>
            {description ? <p {...stylex.props(modal.description)}>{description}</p> : null}
          </div>
          <button type="button" aria-label={closeLabel} title="Close" onClick={onClose} {...stylex.props(button.btn, button.ghost, button.sm)}>
            <Glyph size={16}><><path d="M6 6l12 12M18 6 6 18" /></></Glyph>
          </button>
        </header>
        <div {...stylex.props(modal.body)}>{children}</div>
        {footer ? <footer {...stylex.props(modal.foot)}>{footer}</footer> : null}
      </div>
    </div>,
    document.body
  );
}
