import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const runtime = vi.hoisted(() => ({ value: {} as any }));
const selectChannel = vi.hoisted(() => vi.fn());
vi.mock("@entities/chat/model/chatRuntime", () => ({ useChatRuntime: () => runtime.value }));
vi.mock("@entities/chat/model/chatUiStore", () => ({ useChatUiActions: () => ({ selectChannel }) }));
import { RoomRulesGate } from "./RoomRulesGate";

const channels = [{ id: "general", name: "general" }, { id: "random", name: "random" }];

beforeEach(() => { selectChannel.mockReset(); });

it("renders nothing when there are no rules and no error, even with channels", async () => {
  const activeRules = vi.fn().mockResolvedValue(undefined);
  runtime.value = { actions: { activeRules, acceptRules: vi.fn() }, live: { state: {} }, view: { channels } };
  const { container } = render(<RoomRulesGate />);
  await waitFor(() => expect(activeRules).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});

it("gates on rules, then offers channel links without any interest choices", async () => {
  let accepted = false;
  const activeRules = vi.fn(async () => ({ text: "Be kind.", version: 2, required: true, accepted }));
  const acceptRules = vi.fn(async () => { accepted = true; });
  runtime.value = { actions: { activeRules, acceptRules }, live: { state: {} }, view: { channels } };
  render(<RoomRulesGate />);
  await screen.findByText("Accept the room rules to participate");
  expect(screen.queryByText(/choose a channel/i)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Accept rules" }));
  await screen.findByText(/Choose a channel to join the conversation/);
  expect(acceptRules).toHaveBeenCalledWith(2);
  expect(screen.queryByText(/interest/i)).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "#random" }));
  expect(selectChannel).toHaveBeenCalledWith("random");
});
