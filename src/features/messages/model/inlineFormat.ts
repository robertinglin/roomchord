// Discord-style inline formatting inside a plain text run.
//   `code`  **bold**  __underline__  *italic* / _italic_  ~~strike~~  ||spoiler||
// Code spans are literal. Markers must wrap non-space text on both sides and
// must close on the same run, so stray asterisks stay as typed.

export type InlineFormatNode =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "bold" | "italic" | "underline" | "strike" | "spoiler"; children: InlineFormatNode[] };

type Marker = { open: string; type: "bold" | "italic" | "underline" | "strike" | "spoiler" };

// Longest markers first so "**" wins over "*" and "__" over "_".
const MARKERS: Marker[] = [
  { open: "||", type: "spoiler" },
  { open: "**", type: "bold" },
  { open: "__", type: "underline" },
  { open: "~~", type: "strike" },
  { open: "*", type: "italic" },
  { open: "_", type: "italic" }
];

const MAX_DEPTH = 6;

function findClose(text: string, from: number, marker: string) {
  let index = text.indexOf(marker, from);
  while (index >= 0) {
    // In a run like "***", a doubled marker closes on the last two characters.
    while (marker.length > 1 && text[index + marker.length] === marker[0]) index += 1;
    // The closer must follow non-space text and, for single-char markers, not be part of a doubled marker.
    const before = text[index - 1];
    // A backslash-escaped marker never closes a span.
    if (before === "\\") { index = text.indexOf(marker, index + marker.length); continue; }
    const doubled = marker.length === 1 && (text[index + 1] === marker || text[index - 1] === marker);
    if (index > from && before && !/\s/.test(before) && !doubled) return index;
    index = text.indexOf(marker, index + marker.length);
  }
  return -1;
}

function wordChar(char: string | undefined) {
  return Boolean(char && /[\p{L}\p{N}]/u.test(char));
}

export function parseInlineFormat(text: string, depth = 0): InlineFormatNode[] {
  const nodes: InlineFormatNode[] = [];
  let buffer = "";
  const flush = () => { if (buffer) { nodes.push({ type: "text", value: buffer }); buffer = ""; } };
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === "\\" && index + 1 < text.length && /[*_~|`\\]/.test(text[index + 1])) {
      buffer += text[index + 1];
      index += 2;
      continue;
    }
    if (char === "`") {
      const close = text.indexOf("`", index + 1);
      if (close > index + 1) {
        flush();
        nodes.push({ type: "code", value: text.slice(index + 1, close) });
        index = close + 1;
        continue;
      }
    }
    if (depth < MAX_DEPTH) {
      const marker = MARKERS.find((item) => text.startsWith(item.open, index));
      // "_" inside words (snake_case, file_names) is not emphasis.
      const intraword = marker?.open === "_" && wordChar(text[index - 1]);
      const opensOnText = marker && text[index + marker.open.length] && !/\s/.test(text[index + marker.open.length]);
      if (marker && opensOnText && !intraword) {
        const start = index + marker.open.length;
        const close = findClose(text, start, marker.open);
        const after = close >= 0 ? text[close + marker.open.length] : undefined;
        if (close > start && !(marker.open === "_" && wordChar(after))) {
          flush();
          nodes.push({ type: marker.type, children: parseInlineFormat(text.slice(start, close), depth + 1) });
          index = close + marker.open.length;
          continue;
        }
      }
    }
    buffer += char;
    index += 1;
  }
  flush();
  return nodes;
}

export function hasInlineFormat(text: string) {
  return /[*_~|`\\]/.test(text);
}
