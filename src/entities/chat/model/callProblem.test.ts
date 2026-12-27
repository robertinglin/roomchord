import { expect, it } from "vitest";
import { callProblem, callQualityDetail } from "./callProblem";

const good = { status: "good" as const, message: "Connection quality is good.", roundTripMs: 12.4, jitterMs: 2, packetLossPercent: 0 };

it("reports no problem for a call that works", () => {
  expect(callProblem()).toBeUndefined();
  expect(callProblem(good)).toBeUndefined();
  expect(callProblem({ status: "checking", message: "Checking" })).toBeUndefined();
});

it("reports a weak connection in a few words and an error before it", () => {
  expect(callProblem({ status: "poor", message: "long text" })).toBe("Poor connection");
  expect(callProblem({ status: "reconnecting", message: "long text" })).toBe("Connection interrupted");
  expect(callProblem({ status: "poor", message: "long text" }, "Permission denied.")).toBe("Permission denied. Allow microphone and camera access in the browser site settings, then reconnect.");
  expect(callProblem(good, "The call ended.")).toBe("The call ended.");
});

it("keeps the measured values for the tooltip", () => {
  expect(callQualityDetail(good)).toBe("Connection quality is good. 12 ms round trip · 2 ms jitter · 0.0% packet loss");
  expect(callQualityDetail({ status: "checking", message: "Checking" })).toBe("Checking");
  expect(callQualityDetail()).toBeUndefined();
});
