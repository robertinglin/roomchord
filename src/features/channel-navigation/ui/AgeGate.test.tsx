import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AgeGate, ageGateConfirmed } from "./AgeGate";

describe("AgeGate", () => {
  it("remembers confirmation per room and channel", () => {
    localStorage.clear();
    const onConfirm = vi.fn();
    render(<AgeGate roomId="r1" channelId="c1" channelName="late-night" onConfirm={onConfirm} />);
    expect(screen.getByRole("heading").textContent).toBe("#late-night is age-restricted");
    expect(ageGateConfirmed("r1", "c1")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "I'm 18 or older, continue" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(ageGateConfirmed("r1", "c1")).toBe(true);
    expect(ageGateConfirmed("r1", "c2")).toBe(false);
  });
});
