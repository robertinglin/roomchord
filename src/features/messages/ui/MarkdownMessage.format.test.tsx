import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownMessage } from "./MarkdownMessage";

describe("MarkdownMessage inline formatting", () => {
  it("renders bold, italic, code and a hidden spoiler that reveals on click", () => {
    const { container } = render(<MarkdownMessage body="**big** *soft* `x = 1` ||the end||" memberNamesById={{}} />);
    expect(container.querySelector("strong")?.textContent).toBe("big");
    expect(container.querySelector("em")?.textContent).toBe("soft");
    expect(container.querySelector("code.message-inline-code")?.textContent).toBe("x = 1");
    const spoiler = screen.getByRole("button", { name: "Spoiler, select to reveal" });
    fireEvent.click(spoiler);
    expect(screen.queryByRole("button", { name: "Spoiler, select to reveal" })).toBeNull();
    expect(screen.getByText("the end")).toBeVisible();
  });
});
