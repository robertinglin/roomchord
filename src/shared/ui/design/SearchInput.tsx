import React from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "../theme.stylex";
import { SearchGlyph } from "./icons";

const styles = stylex.create({
  wrap: { position: "relative", marginBottom: "14px" },
  glyph: {
    position: "absolute",
    left: "10px",
    top: "50%",
    transform: "translateY(-50%)",
    color: tokens.quiet,
    pointerEvents: "none",
  },
  input: {
    width: "100%",
    minWidth: 0,
    height: "34px",
    padding: "0 12px 0 32px",
    borderRadius: tokens.radiusItem,
    backgroundColor: tokens.fieldBg,
    border: "1px solid transparent",
    color: tokens.fg,
    outline: "none",
    ":focus": { borderColor: tokens.accent },
    "::placeholder": { color: tokens.quiet },
    "@media (max-width: 767px), (pointer: coarse)": { height: "44px", fontSize: "16px" },
  },
});

export function SearchInput({ className, style, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  const wrap = stylex.props(styles.wrap);
  return (
    <div {...wrap} className={[wrap.className, className].filter(Boolean).join(" ")} style={style}>
      <span {...stylex.props(styles.glyph)}>
        <SearchGlyph size={14} />
      </span>
      <input {...stylex.props(styles.input)} type="search" aria-label={rest["aria-label"] || rest.placeholder || "Search"} {...rest} />
    </div>
  );
}

export default SearchInput;
