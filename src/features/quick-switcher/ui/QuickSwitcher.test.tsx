import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { QuickSwitcher, rankQuickSwitch, type QuickSwitchItem } from "./QuickSwitcher";

const items: QuickSwitchItem[] = [
  { id: "c1", kind: "channel", label: "general" },
  { id: "c2", kind: "channel", label: "game-night", unread: 3 },
  { id: "t1", kind: "dm", label: "Gina" },
  { id: "m1", kind: "member", label: "Bob" }
];

describe("rankQuickSwitch", () => {
  it("ranks prefix matches first and filters by # and @", () => {
    expect(rankQuickSwitch(items, "ga").map((item) => item.id)).toEqual(["c2", "c1", "t1"]);
    expect(rankQuickSwitch(items, "g").map((item) => item.id)).toEqual(["c2", "c1", "t1"]);
    expect(rankQuickSwitch(items, "#g").map((item) => item.id)).toEqual(["c2", "c1"]);
    expect(rankQuickSwitch(items, "@").map((item) => item.id)).toEqual(["t1", "m1"]);
    expect(rankQuickSwitch(items, "gnrl").map((item) => item.id)).toEqual(["c1"]);
  });
});

describe("QuickSwitcher", () => {
  it("opens the highlighted match with the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<QuickSwitcher items={items} onSelect={onSelect} onClose={onClose} />);
    const input = screen.getByRole("combobox", { name: "Jump to a channel or conversation" });
    await user.type(input, "g");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(items[0]);
    expect(onClose).toHaveBeenCalled();
  });
});
