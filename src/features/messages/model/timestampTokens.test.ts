import { describe, expect, it } from "vitest";
import { formatTimestamp, splitTimestamps } from "./timestampTokens";

describe("timestamp tokens", () => {
  it("splits text around timestamp tokens", () => {
    expect(splitTimestamps("Meet <t:1700000000:R> or <t:1700000000>!")).toEqual([
      "Meet ", { seconds: 1700000000, style: "R" }, " or ", { seconds: 1700000000, style: "f" }, "!"
    ]);
    expect(splitTimestamps("no tokens <t:abc>")).toEqual(["no tokens <t:abc>"]);
  });

  it("formats relative and absolute times", () => {
    const now = 1700000000 * 1000;
    expect(formatTimestamp(1700000000 + 3 * 3600, "R", now, "en")).toBe("in 3 hours");
    expect(formatTimestamp(1700000000 - 2 * 86400, "R", now, "en")).toBe("2 days ago");
    expect(formatTimestamp(1700000000, "d", now, "en-US")).toMatch(/11\/1[45]\/23/);
  });
});
