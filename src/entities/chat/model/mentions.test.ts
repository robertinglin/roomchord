import { describe, expect, it } from "vitest";
import { ambiguousMentionNames, canonicalMentions, memberNameIndex, mentionSegments, parseMentionedMemberIds } from "@entities/chat/model/mentions";

describe("mentions", () => {
  const names = { lee: "Lee", lee_2: "Lee", guest_650: "Guest 650" };

  it("reads mentions only from picked @[memberId] tokens", () => {
    expect(parseMentionedMemberIds("@[lee_2] and @Lee and @[lee_2]")).toEqual(["lee_2"]);
    expect(mentionSegments("hi @[lee_2]!", names)).toEqual([
      { type: "text", text: "hi " },
      { type: "mention", memberId: "lee_2", text: "@Lee" },
      { type: "text", text: "!" },
    ]);
  });

  it("turns a name only one member has into a mention and reports shared names", () => {
    const index = memberNameIndex(names, { guest_650: "guest650", lee: "leeroy" });
    expect(ambiguousMentionNames("@Lee, can you look? cc @Guest 650", index)).toEqual(["Lee"]);
    expect(canonicalMentions("@Guest 650, can you look? @leeroy too", index)).toBe("@[guest_650], can you look? @[lee] too");
    expect(canonicalMentions("@Lee stays text; @[lee] @everyone @nobody mail@guest650.example", index)).toBe("@Lee stays text; @[lee] @everyone @nobody mail@guest650.example");
    // A username shared with another member's nickname is ambiguous too.
    expect(ambiguousMentionNames("@Lee", memberNameIndex({ a: "Lee" }, { b: "lee" }))).toEqual(["Lee"]);
  });
});
