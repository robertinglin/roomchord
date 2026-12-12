import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownMessage } from "./MarkdownMessage";

describe("timestamp tokens in messages", () => {
  it("renders <t:…> as a local time", () => {
    const { container } = render(<MarkdownMessage body={"Starts <t:1700000000:d> sharp"} />);
    const time = container.querySelector("time.message-timestamp");
    expect(time?.getAttribute("datetime")).toBe("2023-11-14T22:13:20.000Z");
    expect(container.textContent).not.toContain("<t:");
  });
});
