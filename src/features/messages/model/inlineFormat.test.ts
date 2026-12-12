import { describe, expect, it } from "vitest";
import { parseInlineFormat } from "./inlineFormat";

describe("parseInlineFormat", () => {
  it("parses the Discord inline styles", () => {
    expect(parseInlineFormat("a **b** *c* __d__ ~~e~~ ||f|| `g`")).toEqual([
      { type: "text", value: "a " },
      { type: "bold", children: [{ type: "text", value: "b" }] },
      { type: "text", value: " " },
      { type: "italic", children: [{ type: "text", value: "c" }] },
      { type: "text", value: " " },
      { type: "underline", children: [{ type: "text", value: "d" }] },
      { type: "text", value: " " },
      { type: "strike", children: [{ type: "text", value: "e" }] },
      { type: "text", value: " " },
      { type: "spoiler", children: [{ type: "text", value: "f" }] },
      { type: "text", value: " " },
      { type: "code", value: "g" }
    ]);
  });

  it("nests styles and keeps code literal", () => {
    expect(parseInlineFormat("**bold *and italic***")).toEqual([
      { type: "bold", children: [{ type: "text", value: "bold " }, { type: "italic", children: [{ type: "text", value: "and italic" }] }] }
    ]);
    expect(parseInlineFormat("`**not bold**`")).toEqual([{ type: "code", value: "**not bold**" }]);
  });

  it("leaves stray and intraword markers alone", () => {
    expect(parseInlineFormat("2 * 3 * 4")).toEqual([{ type: "text", value: "2 * 3 * 4" }]);
    expect(parseInlineFormat("snake_case_name")).toEqual([{ type: "text", value: "snake_case_name" }]);
    expect(parseInlineFormat("**unclosed")).toEqual([{ type: "text", value: "**unclosed" }]);
    expect(parseInlineFormat("\\*literal\\*")).toEqual([{ type: "text", value: "*literal*" }]);
  });
});
