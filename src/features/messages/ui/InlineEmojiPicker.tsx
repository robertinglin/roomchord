import React, { useEffect, useRef } from "react";
import { createEmojiPicker, type EmojiPicker } from "@mtngg/sdk/browser/emojiPicker";
import type { Emoji } from "@mtngg/sdk/browser/emojiData";

export function InlineEmojiPicker({ ariaLabel, searchPlaceholder, onSelect }: { ariaLabel: string; searchPlaceholder: string; onSelect: (emoji: string) => void }) {
  const targetRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<EmojiPicker | undefined>(undefined);
  const selectRef = useRef(onSelect);

  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return undefined;
    pickerRef.current = createEmojiPicker({
      target,
      floating: false,
      ariaLabel,
      searchPlaceholder,
      onSelect(emoji: Emoji) {
        selectRef.current(emoji.emoji);
      }
    });
    pickerRef.current.focus();
    return () => {
      pickerRef.current?.destroy();
      pickerRef.current = undefined;
    };
  }, []);

  return <div className="message-reaction-picker" ref={targetRef} />;
}
