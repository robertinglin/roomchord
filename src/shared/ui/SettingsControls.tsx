import React from "react";
import { switchStyle } from "@shared/ui/manage.styles";
import * as stylex from "@stylexjs/stylex";

/**
 * Toggle switch used throughout the settings/management dialogs. The checked
 * state is React-driven (no `:checked` pseudo-selector), so the knob/track
 * recolor via the `on` variants.
 */
export function Switch({
  checked,
  onChange,
  disabled,
  "aria-label": ariaLabel,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
  id?: string;
}) {
  return (
    <label {...stylex.props(switchStyle.switch, disabled && switchStyle.switchDisabled)}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.checked)}
        {...stylex.props(switchStyle.input)}
      />
      <span {...stylex.props(switchStyle.track, checked && switchStyle.trackOn)} />
      <span {...stylex.props(switchStyle.knob, checked && switchStyle.knobOn)} />
    </label>
  );
}
