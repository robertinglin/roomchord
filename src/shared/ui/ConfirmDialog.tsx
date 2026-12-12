import React, { useCallback, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Glyph } from "@shared/ui/design";
import { button } from "@shared/ui/manage.styles";
import { Modal } from "@shared/ui/Modal";

export type ConfirmRequest = {
  title: string;
  description?: string;
  confirmLabel: string;
};

/**
 * Asks before a destructive action. `confirm` resolves true only when the
 * person presses the confirm button; closing or cancelling resolves false.
 */
export function useConfirm(): [React.ReactNode, (request: ConfirmRequest) => Promise<boolean>] {
  const [request, setRequest] = useState<ConfirmRequest>();
  const resolver = useRef<(value: boolean) => void>(undefined);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = undefined;
    setRequest(undefined);
  }, []);

  const confirm = useCallback((next: ConfirmRequest) => {
    resolver.current?.(false);
    setRequest(next);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  const element = request ? (
    <Modal
      open
      onClose={() => settle(false)}
      icon={<Glyph size={18}><><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></></Glyph>}
      title={request.title}
      description={request.description}
      footer={<>
        <button type="button" onClick={() => settle(false)} {...stylex.props(button.btn, button.secondary)}>Cancel</button>
        <button type="button" onClick={() => settle(true)} {...stylex.props(button.btn, button.danger)}>{request.confirmLabel}</button>
      </>}
    >
      {null}
    </Modal>
  ) : null;

  return [element, confirm];
}
