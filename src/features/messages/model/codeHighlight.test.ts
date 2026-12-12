import { describe, expect, it } from "vitest";
import { highlightCode } from "./codeHighlight";

const kinds = (code: string, language: string) => highlightCode(code, language).filter((token) => token.kind !== "plain").map((token) => `${token.kind}:${token.text}`);

describe("highlightCode", () => {
  it("highlights keywords, strings, numbers and comments", () => {
    expect(kinds('const x = "hi"; // note\nreturn 42;', "ts")).toEqual(["keyword:const", "string:\"hi\"", "comment:// note", "keyword:return", "number:42"]);
    expect(kinds("def f():\n    return None  # done", "python")).toEqual(["keyword:def", "keyword:return", "literal:None", "comment:# done"]);
    expect(kinds("SELECT id FROM users -- all", "sql")).toEqual(["keyword:SELECT", "keyword:FROM", "comment:-- all"]);
  });

  it("keeps the original text intact", () => {
    const code = "let s = 'it\\'s'; /* block */ x2 = 0x1F;";
    expect(highlightCode(code, "rust").map((token) => token.text).join("")).toBe(code);
  });

  it("leaves plain text alone", () => {
    expect(highlightCode("const x", "text")).toEqual([{ kind: "plain", text: "const x" }]);
  });
});
