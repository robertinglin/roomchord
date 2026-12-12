import { describe, expect, it } from "vitest";
import { runSlashCommand, slashSuggestions } from "./slashCommands";
import { parseInlineFormat } from "./inlineFormat";

describe("slash commands", () => {
  it("suggests commands by prefix", () => {
    expect(slashSuggestions("/").length).toBeGreaterThan(5);
    expect(slashSuggestions("/sh").map((command) => command.name)).toEqual(["shrug"]);
    expect(slashSuggestions("/shrug hi")).toEqual([]);
    expect(slashSuggestions("hello")).toEqual([]);
  });

  it("rewrites text commands", () => {
    expect(runSlashCommand("/me waves")).toEqual({ kind: "send", body: "*waves*" });
    expect(runSlashCommand("/spoiler the end")).toEqual({ kind: "send", body: "||the end||" });
    expect(runSlashCommand("/gif happy dance")).toEqual({ kind: "gif", query: "happy dance" });
    expect(runSlashCommand("/apps")).toEqual({ kind: "apps" });
    expect(runSlashCommand("/gif")?.kind).toBe("error");
  });

  it("keeps the shrug intact through inline formatting", () => {
    const result = runSlashCommand("/shrug ok");
    expect(result?.kind).toBe("send");
    const body = result?.kind === "send" ? result.body : "";
    const text = parseInlineFormat(body).map((node) => (node.type === "text" ? node.value : "")).join("");
    expect(text).toBe("ok ¯\\_(ツ)_/¯");
  });

  it("leaves ordinary text and unknown commands alone", () => {
    expect(runSlashCommand("hello")).toBeUndefined();
    expect(runSlashCommand("/notacommand x")).toBeUndefined();
    expect(runSlashCommand("// comment")).toBeUndefined();
  });
});
