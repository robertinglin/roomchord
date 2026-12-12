import React from "react";
import { Button } from "@shared/ui/design";
import { PhoneGlyph } from "@shared/ui/design/icons";
import { Modal } from "./Modal";

type Props = {
  currentLabel: string;
  targetLabel: string;
  onCancel: () => void;
  onEnd: () => void;
  onHold: () => void;
  allowHold?: boolean;
};

export function CallSwitchDialog({ currentLabel, targetLabel, onCancel, onEnd, onHold, allowHold = true }: Props) {
  return (
    <Modal
      open
      onClose={onCancel}
      icon={<PhoneGlyph size={18} />}
      title="Switch calls?"
      description={allowHold ? `Hold ${currentLabel} to join ${targetLabel}, or end the current call first.` : `End ${currentLabel} to start ${targetLabel}.`}
      footer={<>
        <Button tone="muted" variant="etched" onClick={onCancel}>Cancel</Button>
        <Button tone="danger" variant="solid" onClick={onEnd}>End</Button>
        {allowHold ? <Button tone="accent" variant="solid" onClick={onHold}>Hold</Button> : null}
      </>}
    >
      {null}
    </Modal>
  );
}
