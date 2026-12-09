import { describe, expect, it } from "vitest";
import { canonicalMentions } from "@entities/chat/model/mentions";

describe("canonicalMentions", () => {
  const names = { lee: "Lee", guest_650: "Guest 650" };

  it("rewrites typed display-name mentions as platform tokens", () => {
    expect(canonicalMentions("@Lee, can you look? cc @Guest 650", names)).toBe("@[lee], can you look? cc @[guest_650]");
  });

  it("keeps existing tokens, mass mentions and unknown names as written", () => {
    expect(canonicalMentions("@[lee] @everyone @here @nobody mail@lee.example", names)).toBe("@[lee] @everyone @here @nobody mail@lee.example");
  });
});
